import { afterAll, beforeAll, expect, it } from "vitest";
import type mysql from "mysql2/promise";
import { FakeClock } from "../../src/clock.ts";
import { migrate } from "../../src/db/migrate.ts";
import { connectTestPool, resetTestDatabase, testMysqlConfig } from "./test-db.ts";

let pool: mysql.Pool;
beforeAll(async () => {
  pool = await connectTestPool();
  await resetTestDatabase(pool);
  await migrate(testMysqlConfig(), "migrations", new FakeClock(new Date("2026-12-10T09:00:00Z")));
});
afterAll(async () => {
  await pool?.end();
});

it.each(["records", "issued_row_ids", "conflicts", "sync_run_events"])(
  "the project's migrations create %s",
  async (table) => {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      "SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?",
      [table],
    );
    expect(rows).toHaveLength(1);
  },
);

it("an issued Row id cannot be issued twice", async () => {
  await pool.query("INSERT INTO sync_runs (trigger_source, status, started_at) VALUES ('test', 'running', NOW())");
  const insert = "INSERT INTO issued_row_ids (row_id, tab_name, sync_run_id, issued_at) VALUES ('ABCDEFGHJK', 'T', 1, NOW())";
  await pool.query(insert);
  await expect(pool.query(insert)).rejects.toThrow(/Duplicate/);
});
