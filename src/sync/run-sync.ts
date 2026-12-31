import type mysql from "mysql2/promise";
import type { Clock } from "../clock.ts";
import { planTabSync, type KnownRecord, type TabPlan } from "./plan-tab-sync.ts";
import { findGaps, readTab, ROW_ID_HEADER, type TabContent } from "./read-tab.ts";
import { newRowIds, type RandomBytes } from "./row-id.ts";
import type { SheetSource } from "./sheet-source.ts";
import type { SheetWriter } from "./sheet-writer.ts";
import { mappedHeaders } from "./mapping.ts";
import { finish, saveSnapshot, startRun } from "./sync-run-store.ts";
import { decideTable, latestConfirmation } from "./table-end.ts";

export interface SyncInput {
  pool: mysql.Pool;
  sheet: SheetSource & SheetWriter;
  tabs: string[];
  clock: Clock;
  trigger: string;
  random?: RandomBytes;
}

export interface TabResult {
  tab: string;
  status: "synced" | "paused";
  /** Why the Tab paused; only when it did. */
  reason?: string;
  rowsSeen: number;
  newRowIds: number;
  duplicatesReplaced: number;
  conflicts: number;
  pendingDeletions: number;
  emptyRowsSkipped: number;
  /** Rows with content below the table's end, not read (D-028). */
  rowsOutsideTable: number;
}

export interface SyncResult {
  syncRunId: number;
  status: "succeeded" | "failed";
  tabs: TabResult[];
  error?: string;
}

interface TabWork {
  tab: string;
  values: string[][];
  content: TabContent;
  records: KnownRecord[];
  plan: TabPlan;
  /** New Row ids, in the order of plan.newRows. */
  ids: string[];
}

/** The content of a Tab that was not read (paused for its gaps, D-028). */
const NOTHING_READ: TabContent = {
  headers: [],
  idColumn: null,
  nextColumn: 0,
  rows: [],
  emptyRowsSkipped: 0,
  missingColumns: [],
  unmappedColumns: [],
  rowsOutsideTable: [],
};

export class SheetChangedError extends Error {
  override name = "SheetChangedError";
}

/**
 * One Sync run with Row ids (D-007, D-009, D-011, D-025, D-026). Order, so a failure halfway leaves
 * no inconsistent state:
 * 1. read every Tab and decide what to do (planTabSync);
 * 2. reserve the new Row ids in `issued_row_ids` and commit, so an id is never issued twice;
 * 3. re-read each Row id column and write to the Sheet only if it is unchanged since step 1;
 * 4. save Snapshots, records, Pending deletions, Conflicts and the log in one transaction.
 * If step 4 fails after step 3, the next run adopts the issued ids it finds in the Sheet.
 */
export async function runSync(input: SyncInput): Promise<SyncResult> {
  const { pool, sheet, tabs, clock, trigger, random } = input;
  const syncRunId = await startRun(pool, trigger, clock);

  let conn: mysql.PoolConnection | undefined;
  let inTransaction = false;
  try {
    const work: TabWork[] = [];
    for (const tab of tabs) {
      const values = await sheet.readTab(tab);
      const table = decideTable(findGaps(values), await latestConfirmation(pool, tab));
      if (table.kind === "paused") {
        work.push({ tab, values, content: NOTHING_READ, records: [], plan: { ...table }, ids: [] });
        continue;
      }
      const columns = await mappedHeaders(pool, tab);
      const content = readTab(values, {
        ...(table.gapsInside === undefined ? {} : { gapsInside: table.gapsInside }),
        ...(columns === undefined ? {} : { columns }),
      });
      if (content.missingColumns.length > 0) {
        const plan: TabPlan = { kind: "paused", reason: "mapped_column_missing", columns: content.missingColumns };
        work.push({ tab, values, content, records: [], plan, ids: [] });
        continue;
      }
      const records = await loadRecords(pool, tab);
      const issued = await issuedHere(pool, tab, content);
      const plan = planTabSync({ content, records, isIssuedHere: (id) => issued.has(id) });
      work.push({ tab, values, content, records, plan, ids: [] });
    }

    await reserveRowIds(pool, work, syncRunId, clock, random);

    for (const w of work) await writeToSheet(sheet, w);

    conn = await pool.getConnection();
    await conn.beginTransaction();
    inTransaction = true;
    for (const w of work) await saveTab(conn, syncRunId, w, clock);
    await conn.commit();
    inTransaction = false;

    await finish(pool, syncRunId, "succeeded", clock);
    return { syncRunId, status: "succeeded", tabs: work.map(summary) };
  } catch (error) {
    if (inTransaction) await conn?.rollback();
    const message = (await finish(pool, syncRunId, "failed", clock, error)) ?? "";
    return { syncRunId, status: "failed", tabs: [], error: message };
  } finally {
    conn?.release();
  }
}

async function loadRecords(pool: mysql.Pool, tab: string): Promise<KnownRecord[]> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    "SELECT row_id, sheet_row_hash, status FROM records WHERE tab_name = ?",
    [tab],
  );
  return rows.map((r) => ({ rowId: r.row_id, sheetRowHash: r.sheet_row_hash, status: r.status }));
}

/** The Row ids in this Tab that the app issued for this Tab. */
async function issuedHere(pool: mysql.Pool, tab: string, content: TabContent): Promise<Set<string>> {
  const ids = [...new Set(content.rows.flatMap((r) => (r.rowId === null ? [] : [r.rowId])))];
  if (ids.length === 0) return new Set();
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    "SELECT row_id FROM issued_row_ids WHERE tab_name = ? AND row_id IN (?)",
    [tab, ids],
  );
  return new Set(rows.map((r) => r.row_id as string));
}

async function reserveRowIds(
  pool: mysql.Pool,
  work: TabWork[],
  syncRunId: number,
  clock: Clock,
  random: RandomBytes | undefined,
) {
  const total = work.reduce((n, w) => n + (w.plan.kind === "sync" ? w.plan.newRows.length : 0), 0);
  if (total === 0) return;

  const taken = new Set<string>();
  const accepted: string[] = [];
  while (accepted.length < total) {
    const candidates = newRowIds(total - accepted.length, (id) => taken.has(id), random);
    const [existing] = await pool.query<mysql.RowDataPacket[]>(
      "SELECT row_id FROM issued_row_ids WHERE row_id IN (?)",
      [candidates],
    );
    const issued = new Set(existing.map((r) => r.row_id as string));
    for (const id of candidates) {
      taken.add(id);
      if (!issued.has(id)) accepted.push(id);
    }
  }

  const now = clock.now();
  const rows: unknown[][] = [];
  for (const w of work) {
    if (w.plan.kind !== "sync") continue;
    w.ids = accepted.splice(0, w.plan.newRows.length);
    for (const id of w.ids) rows.push([id, w.tab, syncRunId, now]);
  }
  // Committed on its own: these ids are spent even if the rest of the run fails.
  await pool.query("INSERT INTO issued_row_ids (row_id, tab_name, sync_run_id, issued_at) VALUES ?", [rows]);
}

async function writeToSheet(sheet: SheetWriter, w: TabWork) {
  const { plan } = w;
  if (plan.kind !== "sync" || (plan.createIdColumn === null && plan.newRows.length === 0)) return;

  // Write only from the state that was read (the brief: a known starting Snapshot).
  const current = await sheet.readIdColumn(w.tab, plan.idColumn);
  const rows = Math.max(current.length, w.values.length);
  for (let i = 0; i < rows; i++) {
    const expected = plan.createIdColumn === null ? (w.values[i]?.[plan.idColumn] ?? "") : "";
    if ((current[i] ?? "").trim() !== expected.trim()) {
      throw new SheetChangedError(`Tab "${w.tab}" changed after it was read (row ${i + 1}); nothing was written.`);
    }
  }

  if (plan.createIdColumn !== null) {
    await sheet.writeHeader(w.tab, plan.idColumn, ROW_ID_HEADER);
    await sheet.protectColumn(w.tab, plan.idColumn, { warningOnly: true });
  }
  const cells = plan.newRows.map((r, i) => ({ position: r.position, rowId: w.ids[i]! }));
  if (cells.length > 0) await sheet.writeRowIds(w.tab, plan.idColumn, cells);
}

async function saveTab(conn: mysql.PoolConnection, syncRunId: number, w: TabWork, clock: Clock) {
  const { tab, content, plan } = w;

  const event = (kind: string, rowId: string | null, position: number | null, details: object | null = null) =>
    conn.query(
      "INSERT INTO sync_run_events (sync_run_id, tab_name, kind, row_id, position, details) VALUES (?, ?, ?, ?, ?, ?)",
      [syncRunId, tab, kind, rowId, position, details === null ? null : JSON.stringify(details)],
    );

  if (plan.kind === "paused" && (plan.reason === "table_end_unconfirmed" || plan.reason === "gaps_changed")) {
    // Not read past its header: no Snapshot (D-031); the gaps, without values, for a person.
    await event("tab_paused", null, null, { reason: plan.reason, gaps: plan.gaps });
    return;
  }
  await saveSnapshot(conn, syncRunId, tab, content);
  // Rows with content the table leaves out: how many and where, never their values (D-028).
  if (content.rowsOutsideTable.length > 0) {
    const count = content.rowsOutsideTable.reduce((n, r) => n + r.to - r.from + 1, 0);
    await event("rows_outside_table", null, null, { count, rows: content.rowsOutsideTable });
  }
  // A header nobody mapped: a notice with the header only, never its values (D-011, D-031).
  for (const header of content.unmappedColumns) await event("unmapped_column", null, null, { header });
  if (plan.kind === "paused") {
    await event("tab_paused", null, null, plan.reason === "mapped_column_missing" ? { reason: plan.reason, columns: plan.columns } : { reason: plan.reason });
    return;
  }

  if (plan.createIdColumn !== null) {
    await event("row_id_column_created", null, null, { column: plan.idColumn + 1 });
    await event("row_id_column_protected", null, null, { column: plan.idColumn + 1, warningOnly: true });
  }

  const byPosition = new Map(content.rows.map((r) => [r.position, r]));
  const insertRecord = (rowId: string, position: number) => {
    const row = byPosition.get(position)!;
    return conn.query(
      `INSERT INTO records (row_id, tab_name, cells, row_hash, sheet_row_hash, status, created_sync_run_id, updated_sync_run_id)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
      [rowId, tab, JSON.stringify(row.cells), row.rowHash, row.rowHash, syncRunId, syncRunId],
    );
  };

  for (const [i, newRow] of plan.newRows.entries()) {
    const rowId = w.ids[i]!;
    await insertRecord(rowId, newRow.position);
    if (newRow.reason === "duplicate") {
      await event("duplicate_row_id_replaced", rowId, newRow.position, { duplicateOf: newRow.duplicateOf });
    } else {
      await event("row_id_assigned", rowId, newRow.position);
    }
  }

  const known = new Map(w.records.map((r) => [r.rowId, r]));
  for (const kept of plan.keep) {
    if (kept.adopt) {
      await insertRecord(kept.rowId, kept.position);
      await event("record_adopted", kept.rowId, kept.position);
    } else if (known.get(kept.rowId)?.sheetRowHash !== kept.row.rowHash) {
      await conn.query("UPDATE records SET sheet_row_hash = ?, updated_sync_run_id = ? WHERE row_id = ?", [
        kept.row.rowHash,
        syncRunId,
        kept.rowId,
      ]);
    }
  }

  for (const rowId of plan.pendingDeletions) {
    await conn.query("UPDATE records SET status = 'pending_deletion', updated_sync_run_id = ? WHERE row_id = ?", [
      syncRunId,
      rowId,
    ]);
    await event("pending_deletion", rowId, null);
  }

  for (const rowId of plan.reactivations) {
    await conn.query("UPDATE records SET status = 'active', updated_sync_run_id = ? WHERE row_id = ?", [
      syncRunId,
      rowId,
    ]);
    await event("pending_deletion_cancelled", rowId, null);
  }

  // A Conflict already open for the same row is not queued again.
  const [open] = await conn.query<mysql.RowDataPacket[]>(
    "SELECT kind, row_id, details FROM conflicts WHERE tab_name = ? AND status = 'open'",
    [tab],
  );
  const key = (kind: string, rowId: string | null, found: string | null) => JSON.stringify([kind, rowId, found]);
  const openKeys = new Set(open.map((c) => key(c.kind, c.row_id, c.details?.foundRowId ?? null)));
  for (const c of plan.conflicts) {
    if (openKeys.has(key(c.kind, c.rowId, c.foundRowId))) continue;
    await conn.query(
      `INSERT INTO conflicts (sync_run_id, tab_name, kind, row_id, position, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [syncRunId, tab, c.kind, c.rowId, c.position, JSON.stringify({ foundRowId: c.foundRowId }), clock.now()],
    );
  }
}

function summary(w: TabWork): TabResult {
  const outside = w.content.rowsOutsideTable.reduce((n, r) => n + r.to - r.from + 1, 0);
  const base = { tab: w.tab, rowsSeen: w.content.rows.length, emptyRowsSkipped: w.content.emptyRowsSkipped, rowsOutsideTable: outside };
  if (w.plan.kind === "paused") {
    return { ...base, status: "paused", reason: w.plan.reason, newRowIds: 0, duplicatesReplaced: 0, conflicts: 0, pendingDeletions: 0 };
  }
  return {
    ...base,
    status: "synced",
    newRowIds: w.plan.newRows.length,
    duplicatesReplaced: w.plan.newRows.filter((r) => r.reason === "duplicate").length,
    conflicts: w.plan.conflicts.length,
    pendingDeletions: w.plan.pendingDeletions.length,
  };
}
