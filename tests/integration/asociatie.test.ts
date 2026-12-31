import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type mysql from "mysql2/promise";
import { FakeClock } from "../../src/clock.ts";
import { migrate } from "../../src/db/migrate.ts";
import { saveMapping, type ColumnMapping } from "../../src/sync/mapping.ts";
import { ROW_ID_HEADER } from "../../src/sync/read-tab.ts";
import { ROW_ID_PATTERN } from "../../src/sync/row-id.ts";
import { runSync } from "../../src/sync/run-sync.ts";
import { confirmTable } from "../../src/sync/table-end.ts";
import { MemorySheet } from "../fakes/memory-sheet.ts";
import { readXlsx } from "../fakes/xlsx-sheet.ts";
import { connectTestPool, resetTestDatabase, testMysqlConfig } from "./test-db.ts";

// The association's anonymized Sheet, end to end (D-028, D-029, D-030, D-031). Values of the
// identity-document columns are only compared, never written into an assertion (D-029).
const TAB = "Răspunsuri la formular 1";
const IDENTITY_COLUMNS = [5, 6, 7, 8, 9, 10]; // F–K (docs/SHEET.md)

let pool: mysql.Pool;
const clock = new FakeClock(new Date("2026-12-31T10:00:00Z"));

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

async function rows(sql: string): Promise<mysql.RowDataPacket[]> {
  const [result] = await pool.query<mysql.RowDataPacket[]>(sql);
  return result;
}

describe("the association's anonymized Sheet, synced", () => {
  it("confirmed with 0 gaps inside its table and mapped: 30 records, Row ids in column P on rows 2-31 only", async () => {
    const { values, formulas } = (await readXlsx("tests/fixtures/asociatie/membri-activi.anon.xlsx"))[TAB]!;
    const sheet = new MemorySheet({ [TAB]: values });
    const mapping = JSON.parse(await readFile("mappings/asociatie.json", "utf8")) as ColumnMapping;

    const gaps = await confirmTable(pool, { tab: TAB, values, gapsInside: 0, confirmedBy: "cli", clock });
    expect(gaps[0]).toMatchObject({ from: 32 });
    await saveMapping(pool, mapping, clock);
    const result = await runSync({ pool, sheet, tabs: [TAB], clock, trigger: "test" });

    expect(result.status).toBe("succeeded");
    expect(result.tabs[0]).toMatchObject({ status: "synced", rowsSeen: 30, newRowIds: 30, conflicts: 0 });
    expect(sheet.cell(TAB, 1, 15)).toBe(ROW_ID_HEADER);
    for (let position = 2; position <= 31; position++) expect(sheet.cell(TAB, position, 15)).toMatch(ROW_ID_PATTERN);
    for (let position = 32; position <= values.length; position++) expect(sheet.cell(TAB, position, 15)).toBe("");

    expect((await rows("SELECT headers FROM snapshots"))[0]?.headers).toEqual(Object.keys(mapping.columns));
    expect(await rows("SELECT kind FROM sync_run_events WHERE kind = 'unmapped_column'")).toEqual([]);

    // Nothing of the identity-document columns, and no formula, anywhere in the Database.
    const forbidden = new Set<string>();
    values.slice(1).forEach((row, r) => {
      for (const c of IDENTITY_COLUMNS) if ((row[c] ?? "").trim() !== "") forbidden.add(row[c]!.trim());
      for (const formula of formulas[r + 1] ?? []) if (formula !== "") forbidden.add(formula);
    });
    expect(forbidden.size).toBeGreaterThan(100);
    const stored = [
      ...(await rows("SELECT cells AS v FROM records")),
      ...(await rows("SELECT cells AS v FROM snapshot_rows")),
      ...(await rows("SELECT headers AS v FROM snapshots")),
      ...(await rows("SELECT details AS v FROM sync_run_events WHERE details IS NOT NULL")),
      ...(await rows("SELECT gaps AS v FROM table_confirmations")),
    ].map((r) => JSON.stringify(r.v));
    const leaks = [...forbidden].filter((value) => stored.some((text) => text.includes(value)));
    expect(leaks).toEqual([]);
  });
});
