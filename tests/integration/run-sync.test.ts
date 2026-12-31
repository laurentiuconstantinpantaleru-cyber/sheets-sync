import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type mysql from "mysql2/promise";
import { FakeClock } from "../../src/clock.ts";
import { migrate } from "../../src/db/migrate.ts";
import { ROW_ID_HEADER } from "../../src/sync/read-tab.ts";
import { ROW_ID_PATTERN } from "../../src/sync/row-id.ts";
import { runSync } from "../../src/sync/run-sync.ts";
import { confirmTable } from "../../src/sync/table-end.ts";
import { saveMapping } from "../../src/sync/mapping.ts";
import { MemorySheet } from "../fakes/memory-sheet.ts";
import { connectTestPool, resetTestDatabase, testMysqlConfig } from "./test-db.ts";

let pool: mysql.Pool;
const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));

beforeAll(async () => {
  pool = await connectTestPool();
});
afterAll(async () => {
  await pool?.end();
});
beforeEach(async () => {
  await resetTestDatabase(pool);
  await migrate(testMysqlConfig(), "migrations", clock);
});

const membri = () => ({
  Membri: [
    ["Nume", "Status"],
    ["Ana", "plătit"],
    ["Bogdan", "neplătit"],
    ["Carmen", "plătit"],
    ["Dan", "plătit"],
  ],
});

async function rows(sql: string, params: unknown[] = []): Promise<mysql.RowDataPacket[]> {
  const [result] = await pool.query<mysql.RowDataPacket[]>(sql, params);
  return result;
}
const count = async (table: string) => Number((await rows("SELECT COUNT(*) AS n FROM ??", [table]))[0]?.n);
const sync = (sheet: MemorySheet, extra: Partial<Parameters<typeof runSync>[0]> = {}) =>
  runSync({ pool, sheet, tabs: ["Membri"], clock, trigger: "test", ...extra });

/** Sheet rows as [Nume, Row id], header excluded. */
const idsOf = (sheet: MemorySheet) => sheet.tabs.Membri!.slice(1).map((r) => [r[0], r[2]]);

describe("runSync (D-007, D-009, D-025)", () => {
  it("first run: adds the Row id column after the last header, protects it with a warning, gives every row an id", async () => {
    const sheet = new MemorySheet(membri());
    const result = await sync(sheet);

    expect(result.status).toBe("succeeded");
    expect(sheet.tabs.Membri![0]).toEqual(["Nume", "Status", ROW_ID_HEADER]);
    expect(sheet.protections).toEqual([{ tab: "Membri", column: 2, warningOnly: true }]);
    const ids = idsOf(sheet).map(([, id]) => id);
    for (const id of ids) expect(id).toMatch(ROW_ID_PATTERN);
    expect(new Set(ids).size).toBe(4);

    expect(await count("records")).toBe(4);
    expect(await count("issued_row_ids")).toBe(4);
    const kinds = (await rows("SELECT kind, COUNT(*) AS n FROM sync_run_events GROUP BY kind ORDER BY kind")).map(
      (r) => [r.kind, Number(r.n)],
    );
    expect(kinds).toEqual([
      ["row_id_assigned", 4],
      ["row_id_column_created", 1],
      ["row_id_column_protected", 1],
    ]);
  });

  it("a second run without changes does nothing (idempotent)", async () => {
    const sheet = new MemorySheet(membri());
    await sync(sheet);
    const after = structuredClone(sheet.tabs);
    const second = await sync(sheet);

    expect(second.status).toBe("succeeded");
    expect(sheet.tabs).toEqual(after);
    expect(sheet.protections).toHaveLength(1);
    expect(await count("records")).toBe(4);
    expect(await count("issued_row_ids")).toBe(4);
    expect(await count("conflicts")).toBe(0);
    expect(Number((await rows("SELECT COUNT(*) AS n FROM sync_run_events WHERE sync_run_id = ?", [second.syncRunId]))[0]?.n)).toBe(0);
  });

  it("a fully sorted Tab changes nothing", async () => {
    const sheet = new MemorySheet(membri());
    await sync(sheet);
    const [header, ...body] = sheet.tabs.Membri!;
    sheet.tabs.Membri = [header!, ...body.reverse()];
    const result = await sync(sheet);

    expect(result.tabs[0]).toMatchObject({ newRowIds: 0, conflicts: 0, pendingDeletions: 0 });
    expect(await count("records")).toBe(4);
  });

  it("two deleted rows become Pending deletions and the run still succeeds", async () => {
    const sheet = new MemorySheet(membri());
    await sync(sheet);
    const gone = [sheet.cell("Membri", 3, 2), sheet.cell("Membri", 4, 2)];
    sheet.tabs.Membri!.splice(2, 2);
    const result = await sync(sheet);

    expect(result.status).toBe("succeeded");
    const pending = await rows("SELECT row_id FROM records WHERE status = 'pending_deletion' ORDER BY row_id");
    expect(pending.map((r) => r.row_id)).toEqual([...gone].sort());
    expect(await count("records")).toBe(4);
  });

  it("a deleted row put back (Undo) cancels its Pending deletion and is logged (D-026)", async () => {
    const sheet = new MemorySheet(membri());
    await sync(sheet);
    const removed = sheet.tabs.Membri!.splice(2, 1)[0]!;
    await sync(sheet);
    expect((await rows("SELECT status FROM records WHERE row_id = ?", [removed[2]]))[0]?.status).toBe("pending_deletion");

    sheet.tabs.Membri!.splice(2, 0, removed);
    const result = await sync(sheet);
    expect(result.status).toBe("succeeded");
    expect((await rows("SELECT status FROM records WHERE row_id = ?", [removed[2]]))[0]?.status).toBe("active");
    const events = await rows("SELECT row_id FROM sync_run_events WHERE kind = 'pending_deletion_cancelled'");
    expect(events.map((e) => e.row_id)).toEqual([removed[2]]);
  });

  it("a copied row keeps the id on the original and gives the copy a new id, in the log", async () => {
    const sheet = new MemorySheet(membri());
    await sync(sheet);
    const original = sheet.tabs.Membri![1]!;
    sheet.tabs.Membri!.push([...original]);
    await sync(sheet);

    expect(sheet.cell("Membri", 2, 2)).toBe(original[2]);
    expect(sheet.cell("Membri", 6, 2)).toMatch(ROW_ID_PATTERN);
    expect(sheet.cell("Membri", 6, 2)).not.toBe(original[2]);
    const events = await rows("SELECT row_id, details FROM sync_run_events WHERE kind = 'duplicate_row_id_replaced'");
    expect(events).toHaveLength(1);
    expect(events[0]?.details).toEqual({ duplicateOf: original[2] });
  });

  it("a cleared Row id goes to the Conflict queue once, not again on the next run", async () => {
    const sheet = new MemorySheet(membri());
    await sync(sheet);
    const cleared = sheet.cell("Membri", 3, 2);
    sheet.tabs.Membri![2]![2] = "";
    await sync(sheet);
    await sync(sheet);

    const conflicts = await rows("SELECT kind, row_id, position, status FROM conflicts");
    expect(conflicts).toEqual([{ kind: "row_id_cleared", row_id: cleared, position: 3, status: "open" }]);
    expect(sheet.cell("Membri", 3, 2)).toBe("");
    expect(await count("records")).toBe(4);
  });

  it("does not write when the Row id column changed after it was read", async () => {
    const sheet = new MemorySheet(membri());
    sheet.beforeIdColumnRead = (s) => {
      s.tabs.Membri![1]![2] = "typed by a person";
    };
    const result = await sync(sheet);

    expect(result.status).toBe("failed");
    expect(sheet.tabs.Membri![0]).toEqual(["Nume", "Status"]);
    expect(sheet.protections).toEqual([]);
    expect(await count("records")).toBe(0);
    expect((await rows("SELECT status FROM sync_runs"))[0]?.status).toBe("failed");
  });

  it("a failed Sheet write creates no records, and the ids reserved for it are never used again", async () => {
    const sheet = new MemorySheet(membri());
    sheet.failRowIdWrite = true;
    expect((await sync(sheet)).status).toBe("failed");
    expect(await count("records")).toBe(0);
    const reserved = (await rows("SELECT row_id FROM issued_row_ids")).map((r) => r.row_id as string);
    expect(reserved).toHaveLength(4);

    sheet.failRowIdWrite = false;
    expect((await sync(sheet)).status).toBe("succeeded");
    const written = idsOf(sheet).map(([, id]) => id as string);
    expect(written.filter((id) => reserved.includes(id))).toEqual([]);
    expect(await count("records")).toBe(4);
  });

  it("a Database failure after the Sheet write: the next run adopts the written ids, without duplicates or conflicts", async () => {
    const sheet = new MemorySheet(membri());
    sheet.afterRowIdWrite = async () => {
      await pool.query("RENAME TABLE records TO records_off");
    };
    expect((await sync(sheet)).status).toBe("failed");
    await pool.query("RENAME TABLE records_off TO records");
    sheet.afterRowIdWrite = undefined;
    const written = idsOf(sheet).map(([, id]) => id as string);

    const result = await sync(sheet);
    expect(result.status).toBe("succeeded");
    expect(idsOf(sheet).map(([, id]) => id)).toEqual(written);
    expect((await rows("SELECT row_id FROM records ORDER BY row_id")).map((r) => r.row_id)).toEqual([...written].sort());
    expect(await count("conflicts")).toBe(0);
    expect(Number((await rows("SELECT COUNT(*) AS n FROM sync_run_events WHERE kind = 'record_adopted'"))[0]?.n)).toBe(4);
  });

  it("never issues an id again, even after its record is gone", async () => {
    const sheet = new MemorySheet({ Membri: [["Nume"], ["Ana"]] });
    // Every draw would give "0000000000" until the source moves on to "1111111111".
    let draws = 0;
    const random = (n: number) => new Uint8Array(n).fill(draws++ < 2 ? 0 : 1);
    await sync(sheet, { random });
    expect(sheet.cell("Membri", 2, 1)).toBe("0000000000");

    await pool.query("DELETE FROM records");
    sheet.tabs.Membri!.push(["Bogdan"]);
    await sync(sheet, { random });
    expect(sheet.cell("Membri", 3, 1)).toBe("1111111111");
  });

  it("pauses a Tab whose Row id column disappeared, and writes nothing (D-011)", async () => {
    const sheet = new MemorySheet(membri());
    await sync(sheet);
    sheet.tabs.Membri = sheet.tabs.Membri!.map((r) => r.slice(0, 2));
    const before = structuredClone(sheet.tabs);
    const result = await sync(sheet);

    expect(result.status).toBe("succeeded");
    expect(result.tabs[0]?.status).toBe("paused");
    expect(sheet.tabs).toEqual(before);
    expect(Number((await rows("SELECT COUNT(*) AS n FROM sync_run_events WHERE kind = 'tab_paused'"))[0]?.n)).toBe(1);
  });
});

describe("runSync and the table's end (D-028)", () => {
  /** Ana and Bogdan, an empty row, then two rows that are not members. */
  const withBlock = () => ({
    Membri: [["Nume", "Status"], ["Ana", "plătit"], ["Bogdan", "neplătit"], ["", ""], ["formula 1", ""], ["formula 2", ""]],
  });
  const confirm = (sheet: MemorySheet, gapsInside: number) =>
    confirmTable(pool, { tab: "Membri", values: sheet.tabs.Membri!, gapsInside, confirmedBy: "cli", clock });
  const events = async (kind: string) =>
    rows("SELECT details FROM sync_run_events WHERE kind = ? ORDER BY id", [kind]);

  it("stops a Tab whose gaps are not confirmed: nothing written, no Snapshot, the gaps in the log", async () => {
    const sheet = new MemorySheet({ ...withBlock(), Evenimente: [["Eveniment"], ["Gala"]] });
    const before = structuredClone(sheet.tabs.Membri);
    const result = await sync(sheet, { tabs: ["Membri", "Evenimente"] });

    expect(result.status).toBe("succeeded");
    expect(result.tabs.map((t) => [t.tab, t.status])).toEqual([["Membri", "paused"], ["Evenimente", "synced"]]);
    expect(sheet.tabs.Membri).toEqual(before);
    expect(await rows("SELECT tab_name FROM snapshots")).toEqual([{ tab_name: "Evenimente" }]);
    expect(await rows("SELECT tab_name FROM records GROUP BY tab_name")).toEqual([{ tab_name: "Evenimente" }]);
    expect((await events("tab_paused"))[0]?.details).toEqual({ reason: "table_end_unconfirmed", gaps: [{ from: 4, to: 4, rowsAfter: 2 }] });
  });

  it("after confirmation, gives Row ids only to the rows of the table", async () => {
    const sheet = new MemorySheet(withBlock());
    await confirm(sheet, 0);
    const result = await sync(sheet);

    expect(result.tabs[0]).toMatchObject({ status: "synced", newRowIds: 2 });
    expect(idsOf(sheet).map(([, id]) => id === undefined || id === "")).toEqual([false, false, true, true, true]);
    expect(await count("records")).toBe(2);
  });

  it("stops the Tab again when an empty row appears inside the table, and changes no record", async () => {
    const sheet = new MemorySheet(withBlock());
    await confirm(sheet, 0);
    await sync(sheet);
    sheet.tabs.Membri!.splice(2, 0, ["", "", ""]);
    const result = await sync(sheet);

    expect(result.tabs[0]?.status).toBe("paused");
    expect((await events("tab_paused"))[0]?.details).toMatchObject({ reason: "gaps_changed" });
    expect(await rows("SELECT status, COUNT(*) AS n FROM records GROUP BY status")).toEqual([{ status: "active", n: 2 }]);
  });

  it("keeps syncing when a new row fills part of the gap, not all of it", async () => {
    const sheet = new MemorySheet({
      Membri: [["Nume", "Status"], ["Ana", "plătit"], ["", ""], ["", ""], ["formula 1", ""]],
    });
    await confirm(sheet, 0);
    await sync(sheet);
    sheet.tabs.Membri![2] = ["Carmen", "plătit"];
    const result = await sync(sheet);

    expect(result.tabs[0]).toMatchObject({ status: "synced", newRowIds: 1 });
    expect(sheet.cell("Membri", 3, 2)).toMatch(ROW_ID_PATTERN);
    expect(sheet.cell("Membri", 5, 2)).toBe("");
  });

  it("records each confirmation; the latest one counts", async () => {
    const sheet = new MemorySheet(withBlock());
    await confirm(sheet, 1);
    await confirm(sheet, 0);
    expect(await rows("SELECT gaps_inside, gaps_total, gaps, confirmed_by FROM table_confirmations ORDER BY id")).toEqual([
      { gaps_inside: 1, gaps_total: 1, gaps: [{ from: 4, to: 4, rowsAfter: 2 }], confirmed_by: "cli" },
      { gaps_inside: 0, gaps_total: 1, gaps: [{ from: 4, to: 4, rowsAfter: 2 }], confirmed_by: "cli" },
    ]);
    await sync(sheet);
    expect(await count("records")).toBe(2);
  });

  it("refuses to confirm more gaps inside the table than the Tab has", async () => {
    const sheet = new MemorySheet(withBlock());
    await expect(confirm(sheet, 2)).rejects.toThrow(/has 1 gap/);
  });
});

describe("runSync with a Column mapping (D-011, D-031)", () => {
  const sheetWith = () => new MemorySheet({ Membri: [["Nume", "Status", "Notițe"], ["Ana", "plătit", "x"], ["Bogdan", "neplătit", "y"]] });
  const map = (columns: Record<string, string>) => saveMapping(pool, { tab: "Membri", columns }, clock);

  it("keeps only the mapped columns in records and Snapshots, and logs the unmapped one by its header", async () => {
    await map({ Nume: "last_name", Status: "status" });
    const result = await sync(sheetWith());

    expect(result.tabs[0]).toMatchObject({ status: "synced", newRowIds: 2 });
    for (const r of await rows("SELECT cells FROM records")) expect(Object.keys(r.cells).sort()).toEqual(["Nume", "Status"]);
    for (const r of await rows("SELECT cells FROM snapshot_rows")) expect(Object.keys(r.cells).sort()).toEqual(["Nume", "Status"]);
    expect(await rows("SELECT details FROM sync_run_events WHERE kind = 'unmapped_column'")).toEqual([{ details: { header: "Notițe" } }]);
  });

  it("puts the Row id column after the last header, mapped or not", async () => {
    await map({ Nume: "last_name" });
    const sheet = sheetWith();
    await sync(sheet);
    expect(sheet.tabs.Membri![0]).toEqual(["Nume", "Status", "Notițe", ROW_ID_HEADER]);
  });

  it("pauses the Tab when a mapped column is missing, and writes nothing", async () => {
    await map({ Nume: "last_name", Email: "email" });
    const sheet = sheetWith();
    const before = structuredClone(sheet.tabs);
    const result = await sync(sheet);

    expect(result.tabs[0]?.status).toBe("paused");
    expect(sheet.tabs).toEqual(before);
    expect(await count("records")).toBe(0);
    expect(await rows("SELECT details FROM sync_run_events WHERE kind = 'tab_paused'")).toEqual([
      { details: { reason: "mapped_column_missing", columns: ["Email"] } },
    ]);
  });

  it("saving a Tab's mapping again replaces it, and refuses an invalid one", async () => {
    await map({ Nume: "last_name", Status: "status" });
    await map({ Nume: "last_name" });
    expect(await rows("SELECT header, field FROM column_mappings ORDER BY header")).toEqual([{ header: "Nume", field: "last_name" }]);
    await expect(map({ CNP: "cnp" })).rejects.toThrow(/never mapped \(D-029\)/);
    expect(await count("column_mappings")).toBe(1);
  });
});

describe("runSync reports rows outside the table (D-028)", () => {
  it("logs, on every run, how many rows with content lie below the table and where", async () => {
    const sheet = new MemorySheet({ Membri: [["Nume"], ["Ana"], [""], ["formula 1"], ["formula 2"]] });
    await confirmTable(pool, { tab: "Membri", values: sheet.tabs.Membri!, gapsInside: 0, confirmedBy: "cli", clock });
    const first = await sync(sheet);
    const second = await sync(sheet);

    expect(first.tabs[0]).toMatchObject({ status: "synced", rowsOutsideTable: 2 });
    expect(second.tabs[0]).toMatchObject({ rowsOutsideTable: 2 });
    expect(await rows("SELECT sync_run_id, details FROM sync_run_events WHERE kind = 'rows_outside_table' ORDER BY id")).toEqual([
      { sync_run_id: first.syncRunId, details: { count: 2, rows: [{ from: 4, to: 5 }] } },
      { sync_run_id: second.syncRunId, details: { count: 2, rows: [{ from: 4, to: 5 }] } },
    ]);
  });

  it("logs nothing when the table is the whole Tab", async () => {
    await sync(new MemorySheet(membri()));
    expect(await rows("SELECT id FROM sync_run_events WHERE kind = 'rows_outside_table'")).toEqual([]);
  });
});

