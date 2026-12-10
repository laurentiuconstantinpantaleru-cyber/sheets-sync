import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import mysql from "mysql2/promise";
import type { Clock } from "../clock.ts";
import type { MysqlConfig } from "../config.ts";

const FILE_NAME = /^(\d{4})_[a-z0-9_]+\.sql$/;

/**
 * Applies the numbered SQL files in `dir` that are not recorded yet, in order (D-015).
 * Stops at the first failure; the failed file is not recorded. MySQL commits DDL
 * implicitly, so a failed file with several statements may be half applied and must
 * be repaired by hand. Returns the names of the files applied.
 */
export async function migrate(config: MysqlConfig, dir: string, clock: Clock): Promise<string[]> {
  const files = listMigrations(dir);

  // A separate connection: only migrations may send several statements at once.
  const conn = await mysql.createConnection({
    ...config,
    multipleStatements: true,
    timezone: "Z",
    allowPublicKeyRetrieval: true, // D-024
  });
  try {
    await conn.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         version CHAR(4) NOT NULL PRIMARY KEY,
         name VARCHAR(255) NOT NULL,
         applied_at DATETIME(3) NOT NULL
       ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    );
    const [rows] = await conn.query<mysql.RowDataPacket[]>("SELECT version FROM schema_migrations");
    const done = new Set(rows.map((r) => r.version as string));

    const applied: string[] = [];
    for (const { version, name } of files) {
      if (done.has(version)) continue;
      try {
        await conn.query(readFileSync(join(dir, name), "utf8"));
      } catch (error) {
        throw new Error(`Migration ${name} failed; later migrations were not run.`, { cause: error });
      }
      await conn.query("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)", [
        version,
        name,
        clock.now(),
      ]);
      applied.push(name);
    }
    return applied;
  } finally {
    await conn.end();
  }
}

function listMigrations(dir: string): { version: string; name: string }[] {
  const files = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();
  const seen = new Map<string, string>();
  return files.map((name) => {
    const version = FILE_NAME.exec(name)?.[1];
    if (version === undefined) {
      throw new Error(`Migration file ${name} must be named NNNN_lowercase_name.sql.`);
    }
    const other = seen.get(version);
    if (other !== undefined) {
      throw new Error(`Migrations ${other} and ${name} share the number ${version}.`);
    }
    seen.set(version, name);
    return { version, name };
  });
}
