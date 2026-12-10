import type mysql from "mysql2/promise";
import type { Clock } from "../clock.ts";
import { readTab, type TabContent } from "./read-tab.ts";
import type { SheetSource } from "./sheet-source.ts";

export interface ReadOnlySyncInput {
  pool: mysql.Pool;
  source: SheetSource;
  tabs: string[];
  clock: Clock;
  trigger: string;
}

export interface ReadOnlySyncResult {
  syncRunId: number;
  status: "succeeded" | "failed";
  tabs: { tab: string; rowsSaved: number; emptyRowsSkipped: number }[];
  error?: string;
}

const ROWS_PER_INSERT = 500;
const MAX_ERROR_LENGTH = 1000;

/**
 * One read-only Sync run (D-019): reads each Tab and saves its Snapshot. All Snapshots
 * of the run are written in one transaction: on any error nothing is saved and the run
 * is recorded as failed.
 */
export async function runReadOnlySync(input: ReadOnlySyncInput): Promise<ReadOnlySyncResult> {
  const { pool, source, tabs, clock, trigger } = input;

  const [created] = await pool.query<mysql.ResultSetHeader>(
    "INSERT INTO sync_runs (trigger_source, status, started_at) VALUES (?, 'running', ?)",
    [trigger, clock.now()],
  );
  const syncRunId = created.insertId;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const summary: ReadOnlySyncResult["tabs"] = [];
    for (const tab of tabs) {
      const content = readTab(await source.readTab(tab));
      await saveSnapshot(conn, syncRunId, tab, content);
      summary.push({ tab, rowsSaved: content.rows.length, emptyRowsSkipped: content.emptyRowsSkipped });
    }
    await conn.commit();
    await finish(pool, syncRunId, "succeeded", clock, null);
    return { syncRunId, status: "succeeded", tabs: summary };
  } catch (error) {
    await conn.rollback();
    const message = (error instanceof Error ? error.message : String(error)).slice(0, MAX_ERROR_LENGTH);
    await finish(pool, syncRunId, "failed", clock, message);
    return { syncRunId, status: "failed", tabs: [], error: message };
  } finally {
    conn.release();
  }
}

async function saveSnapshot(conn: mysql.PoolConnection, syncRunId: number, tab: string, content: TabContent) {
  const [snapshot] = await conn.query<mysql.ResultSetHeader>(
    `INSERT INTO snapshots (sync_run_id, tab_name, headers, row_count, empty_rows_skipped)
     VALUES (?, ?, ?, ?, ?)`,
    [syncRunId, tab, JSON.stringify(content.headers), content.rows.length, content.emptyRowsSkipped],
  );
  for (let i = 0; i < content.rows.length; i += ROWS_PER_INSERT) {
    const values = content.rows
      .slice(i, i + ROWS_PER_INSERT)
      .map((row) => [
        snapshot.insertId,
        row.position,
        row.rowId,
        JSON.stringify(row.cells),
        JSON.stringify(row.cellHashes),
        row.rowHash,
      ]);
    await conn.query(
      "INSERT INTO snapshot_rows (snapshot_id, position, row_id, cells, cell_hashes, row_hash) VALUES ?",
      [values],
    );
  }
}

async function finish(
  pool: mysql.Pool,
  syncRunId: number,
  status: "succeeded" | "failed",
  clock: Clock,
  error: string | null,
) {
  await pool.query("UPDATE sync_runs SET status = ?, finished_at = ?, error_message = ? WHERE id = ?", [
    status,
    clock.now(),
    error,
    syncRunId,
  ]);
}
