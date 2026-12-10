import type mysql from "mysql2/promise";
import type { Clock } from "../clock.ts";
import { readTab } from "./read-tab.ts";
import type { SheetSource } from "./sheet-source.ts";
import { finish, saveSnapshot, startRun } from "./sync-run-store.ts";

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

/**
 * One read-only Sync run (D-019): reads each Tab and saves its Snapshot. All Snapshots
 * of the run are written in one transaction: on any error nothing is saved and the run
 * is recorded as failed. Used for sources the app cannot write to (the CSV test Sheet).
 */
export async function runReadOnlySync(input: ReadOnlySyncInput): Promise<ReadOnlySyncResult> {
  const { pool, source, tabs, clock, trigger } = input;
  const syncRunId = await startRun(pool, trigger, clock);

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
    await finish(pool, syncRunId, "succeeded", clock);
    return { syncRunId, status: "succeeded", tabs: summary };
  } catch (error) {
    await conn.rollback();
    const message = (await finish(pool, syncRunId, "failed", clock, error)) ?? "";
    return { syncRunId, status: "failed", tabs: [], error: message };
  } finally {
    conn.release();
  }
}
