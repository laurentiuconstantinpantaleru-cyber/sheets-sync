import { existsSync } from "node:fs";
import mysql from "mysql2/promise";
import { loadConfig, type MysqlConfig } from "../../src/config.ts";

/** The test database created by docker/mysql/init (never the development database). */
export const TEST_DATABASE = "sheets_sync_test";

export function testMysqlConfig(): MysqlConfig {
  if (existsSync(".env")) process.loadEnvFile(".env");
  return { ...loadConfig().mysql, database: TEST_DATABASE };
}

export async function connectTestPool(): Promise<mysql.Pool> {
  const { createPool } = await import("../../src/db/pool.ts");
  const pool = createPool(testMysqlConfig());
  try {
    await pool.query("SELECT 1");
  } catch (error) {
    await pool.end();
    throw new Error(
      "MySQL test database is not reachable: run `docker compose up -d` (and copy .env.example to .env).",
      { cause: error },
    );
  }
  return pool;
}

/** Drops every table in the test database, so each test file starts empty. */
export async function resetTestDatabase(pool: mysql.Pool): Promise<void> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = ?",
    [TEST_DATABASE],
  );
  await pool.query("SET FOREIGN_KEY_CHECKS = 0");
  for (const row of rows) {
    await pool.query("DROP TABLE ??", [row.name]);
  }
  await pool.query("SET FOREIGN_KEY_CHECKS = 1");
}
