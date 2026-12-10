import type mysql from "mysql2/promise";
import type { Clock } from "../clock.ts";
import type { TabContent } from "./read-tab.ts";

const ROWS_PER_INSERT = 500;
const MAX_ERROR_LENGTH = 1000;

/** Records a new Sync run as running and returns its id. */
export async function startRun(pool: mysql.Pool, trigger: string, clock: Clock): Promise<number> {
  const [created] = await pool.query<mysql.ResultSetHeader>(
    "INSERT INTO sync_runs (trigger_source, status, started_at) VALUES (?, 'running', ?)",
    [trigger, clock.now()],
  );
  return created.insertId;
}

/** Saves one Tab's Snapshot (D-019), inside the caller's transaction. */
export async function saveSnapshot(conn: mysql.PoolConnection, syncRunId: number, tab: string, content: TabContent) {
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

/** Marks a Sync run as finished. Returns the stored error message, if any. */
export async function finish(
  pool: mysql.Pool,
  syncRunId: number,
  status: "succeeded" | "failed",
  clock: Clock,
  error: unknown = null,
): Promise<string | null> {
  const message =
    error === null ? null : (error instanceof Error ? error.message : String(error)).slice(0, MAX_ERROR_LENGTH);
  await pool.query("UPDATE sync_runs SET status = ?, finished_at = ?, error_message = ? WHERE id = ?", [
    status,
    clock.now(),
    message,
    syncRunId,
  ]);
  return message;
}
