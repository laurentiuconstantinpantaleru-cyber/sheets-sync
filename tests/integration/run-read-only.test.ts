import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type mysql from "mysql2/promise";
import { FakeClock } from "../../src/clock.ts";
import { migrate } from "../../src/db/migrate.ts";
import { CsvSheetSource } from "../../src/sync/csv-sheet-source.ts";
import { runReadOnlySync } from "../../src/sync/run-read-only.ts";
import type { SheetSource } from "../../src/sync/sheet-source.ts";
import { confirmTable } from "../../src/sync/table-end.ts";
import { connectTestPool, resetTestDatabase, testMysqlConfig } from "./test-db.ts";

let pool: mysql.Pool;
const fixtures = new CsvSheetSource({
  Membri: "tests/fixtures/test-sheet.membri.csv",
  Evenimente: "tests/fixtures/test-sheet.evenimente.csv",
});

beforeAll(async () => {
  pool = await connectTestPool();
});
afterAll(async () => {
  await pool?.end();
});
beforeEach(async () => {
  await resetTestDatabase(pool);
  const clock = new FakeClock(new Date("2026-12-10T09:00:00Z"));
  await migrate(testMysqlConfig(), "migrations", clock);
  // The test Sheet's empty rows are part of its tables (D-028): 2 gaps in Membri, 1 in Evenimente.
  for (const [tab, gapsInside] of [["Membri", 2], ["Evenimente", 1]] as const) {
    await confirmTable(pool, { tab, values: await fixtures.readTab(tab), gapsInside, confirmedBy: "cli", clock });
  }
});

async function count(table: string): Promise<number> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT COUNT(*) AS n FROM ??", [table]);
  return Number(rows[0]?.n);
}

async function runRow(id: number): Promise<mysql.RowDataPacket> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT * FROM sync_runs WHERE id = ?", [id]);
  return rows[0] as mysql.RowDataPacket;
}

describe("runReadOnlySync (D-019)", () => {
  it("saves a Snapshot of each Tab and marks the Sync run succeeded", async () => {
    const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));
    const result = await runReadOnlySync({ pool, source: fixtures, tabs: ["Membri", "Evenimente"], clock, trigger: "fixtures" });

    expect(result.status).toBe("succeeded");
    expect(result.tabs).toEqual([
      { tab: "Membri", rowsSaved: 9, emptyRowsSkipped: 2 },
      { tab: "Evenimente", rowsSaved: 6, emptyRowsSkipped: 1 },
    ]);
    expect(await count("snapshots")).toBe(2);
    expect(await count("snapshot_rows")).toBe(15);

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.position, r.row_id, r.cells, r.cell_hashes, r.row_hash FROM snapshot_rows r
       JOIN snapshots s ON s.id = r.snapshot_id
       WHERE s.tab_name = 'Membri' AND JSON_UNQUOTE(JSON_EXTRACT(r.cells, '$.Nume')) = 'Test Membru 6'`,
    );
    expect(rows[0]?.position).toBe(8);
    expect(rows[0]?.row_id).toBeNull();
    expect(rows[0]?.cells.Status).toBe("✓");
    expect(rows[0]?.cell_hashes.Status).toMatch(/^[0-9a-f]{64}$/);
    expect(rows[0]?.row_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("takes the Sync run's times from the injected clock", async () => {
    const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));
    const slow: SheetSource = {
      readTab: async (tab) => {
        clock.advance(1500);
        return fixtures.readTab(tab);
      },
    };
    const result = await runReadOnlySync({ pool, source: slow, tabs: ["Membri"], clock, trigger: "fixtures" });
    const run = await runRow(result.syncRunId);
    expect((run.started_at as Date).toISOString()).toBe("2026-12-10T10:00:00.000Z");
    expect((run.finished_at as Date).toISOString()).toBe("2026-12-10T10:00:01.500Z");
  });

  it("a failure while reading the second Tab saves nothing and marks the run failed", async () => {
    const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));
    const failing: SheetSource = {
      readTab: async (tab) => {
        if (tab === "Evenimente") throw new Error("source broke mid-run");
        return fixtures.readTab(tab);
      },
    };
    const result = await runReadOnlySync({ pool, source: failing, tabs: ["Membri", "Evenimente"], clock, trigger: "fixtures" });

    expect(result.status).toBe("failed");
    expect(await count("snapshots")).toBe(0);
    expect(await count("snapshot_rows")).toBe(0);
    const run = await runRow(result.syncRunId);
    expect(run.status).toBe("failed");
    expect(run.error_message).toContain("source broke mid-run");
    expect(run.finished_at).not.toBeNull();
  });

  it("a Database error while writing the second Tab saves nothing and marks the run failed", async () => {
    const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));
    const tooLong = "x".repeat(300); // longer than snapshots.tab_name allows
    const source: SheetSource = {
      // A Tab without gaps, so it is read without a confirmation (D-028).
      readTab: async (tab) => (tab === tooLong ? [["Eveniment"], ["Gala"]] : fixtures.readTab(tab)),
    };
    const result = await runReadOnlySync({ pool, source, tabs: ["Membri", tooLong], clock, trigger: "fixtures" });

    expect(result.status).toBe("failed");
    expect(await count("snapshots")).toBe(0);
    expect(await count("snapshot_rows")).toBe(0);
    expect((await runRow(result.syncRunId)).status).toBe("failed");
  });

  it("two runs give two Snapshots of the same rows, nothing else", async () => {
    const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));
    const first = await runReadOnlySync({ pool, source: fixtures, tabs: ["Membri"], clock, trigger: "fixtures" });
    clock.advance(5 * 60_000);
    const second = await runReadOnlySync({ pool, source: fixtures, tabs: ["Membri"], clock, trigger: "fixtures" });

    expect(await count("sync_runs")).toBe(2);
    expect(await count("snapshots")).toBe(2);
    expect(await count("snapshot_rows")).toBe(18);
    const hashes = async (runId: number) => {
      const [rows] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT r.row_hash FROM snapshot_rows r JOIN snapshots s ON s.id = r.snapshot_id
         WHERE s.sync_run_id = ? ORDER BY r.position`,
        [runId],
      );
      return rows.map((r) => r.row_hash as string);
    };
    expect(await hashes(second.syncRunId)).toEqual(await hashes(first.syncRunId));
  });
});

describe("runReadOnlySync and the table's end (D-028)", () => {
  it("does not read a Tab whose gaps are not confirmed, and saves no Snapshot of it", async () => {
    await pool.query("DELETE FROM table_confirmations WHERE tab_name = 'Evenimente'");
    const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));
    const result = await runReadOnlySync({ pool, source: fixtures, tabs: ["Membri", "Evenimente"], clock, trigger: "fixtures" });

    expect(result.status).toBe("succeeded");
    expect(result.tabs[1]).toEqual({ tab: "Evenimente", rowsSaved: 0, emptyRowsSkipped: 0, paused: "table_end_unconfirmed" });
    expect(await count("snapshots")).toBe(1);
  });
});

