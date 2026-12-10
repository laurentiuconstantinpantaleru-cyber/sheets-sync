import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type mysql from "mysql2/promise";
import { FakeClock } from "../../src/clock.ts";
import { migrate } from "../../src/db/migrate.ts";
import { connectTestPool, resetTestDatabase, testMysqlConfig } from "./test-db.ts";

let pool: mysql.Pool;
let dir: string;
const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));

beforeAll(async () => {
  pool = await connectTestPool();
});
afterAll(async () => {
  await pool?.end();
});
beforeEach(async () => {
  await resetTestDatabase(pool);
  dir = mkdtempSync(join(tmpdir(), "migrations-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const write = (name: string, sql: string) => writeFileSync(join(dir, name), sql);

async function tableExists(name: string): Promise<boolean> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    "SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?",
    [name],
  );
  return rows.length > 0;
}

async function appliedVersions(): Promise<string[]> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    "SELECT version FROM schema_migrations ORDER BY version",
  );
  return rows.map((r) => r.version as string);
}

describe("migrate", () => {
  it("applies the files in numeric order and records them", async () => {
    write("0002_b.sql", "CREATE TABLE b (id INT PRIMARY KEY, a_id INT, FOREIGN KEY (a_id) REFERENCES a(id));");
    write("0001_a.sql", "CREATE TABLE a (id INT PRIMARY KEY);");
    const applied = await migrate(testMysqlConfig(), dir, clock);
    expect(applied).toEqual(["0001_a.sql", "0002_b.sql"]);
    expect(await appliedVersions()).toEqual(["0001", "0002"]);
    expect(await tableExists("b")).toBe(true);
  });

  it("applies nothing on a second run", async () => {
    write("0001_a.sql", "CREATE TABLE a (id INT PRIMARY KEY);");
    await migrate(testMysqlConfig(), dir, clock);
    expect(await migrate(testMysqlConfig(), dir, clock)).toEqual([]);
    expect(await appliedVersions()).toEqual(["0001"]);
  });

  it("stops at a broken file: it is not recorded and later files do not run", async () => {
    write("0001_a.sql", "CREATE TABLE a (id INT PRIMARY KEY);");
    write("0002_broken.sql", "CREATE TABLE broken (id INT PRIMARY KEY,,);");
    write("0003_c.sql", "CREATE TABLE c (id INT PRIMARY KEY);");
    await expect(migrate(testMysqlConfig(), dir, clock)).rejects.toThrow(/0002_broken\.sql/);
    expect(await appliedVersions()).toEqual(["0001"]);
    expect(await tableExists("c")).toBe(false);
  });

  it("refuses a badly named or duplicate-numbered file before applying anything", async () => {
    write("0001_a.sql", "CREATE TABLE a (id INT PRIMARY KEY);");
    write("2_b.sql", "CREATE TABLE b (id INT PRIMARY KEY);");
    await expect(migrate(testMysqlConfig(), dir, clock)).rejects.toThrow(/2_b\.sql/);
    expect(await tableExists("a")).toBe(false);

    rmSync(join(dir, "2_b.sql"));
    write("0001_again.sql", "CREATE TABLE b (id INT PRIMARY KEY);");
    await expect(migrate(testMysqlConfig(), dir, clock)).rejects.toThrow(/0001/);
    expect(await tableExists("a")).toBe(false);
  });

  it("records the time from the injected clock", async () => {
    write("0001_a.sql", "CREATE TABLE a (id INT PRIMARY KEY);");
    await migrate(testMysqlConfig(), dir, clock);
    const [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT applied_at FROM schema_migrations");
    expect((rows[0]?.applied_at as Date).toISOString()).toBe("2026-12-10T10:00:00.000Z");
  });

  it("applies the project's migrations to an empty database", async () => {
    await migrate(testMysqlConfig(), "migrations", clock);
    for (const table of ["sync_runs", "snapshots", "snapshot_rows"]) {
      expect(await tableExists(table)).toBe(true);
    }
  });
});
