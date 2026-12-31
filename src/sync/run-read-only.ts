import type mysql from "mysql2/promise";
import type { Clock } from "../clock.ts";
import { findGaps, readTab } from "./read-tab.ts";
import type { SheetSource } from "./sheet-source.ts";
import { mappedHeaders } from "./mapping.ts";
import { finish, saveSnapshot, startRun } from "./sync-run-store.ts";
import { decideTable, latestConfirmation } from "./table-end.ts";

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
  /** `paused` is set only for a Tab stopped by its gaps (D-028) or a missing mapped column (D-031). */
  tabs: { tab: string; rowsSaved: number; emptyRowsSkipped: number; paused?: "table_end_unconfirmed" | "gaps_changed" | "mapped_column_missing" }[];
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
      const values = await source.readTab(tab);
      const table = decideTable(findGaps(values), await latestConfirmation(conn, tab));
      if (table.kind === "paused") {
        summary.push({ tab, rowsSaved: 0, emptyRowsSkipped: 0, paused: table.reason });
        continue;
      }
      const columns = await mappedHeaders(conn, tab);
      const content = readTab(values, {
        ...(table.gapsInside === undefined ? {} : { gapsInside: table.gapsInside }),
        ...(columns === undefined ? {} : { columns }),
      });
      if (content.missingColumns.length > 0) {
        // Paused like runSync: the Snapshot is kept, only a Tab stopped by its gaps has none (D-031).
        await saveSnapshot(conn, syncRunId, tab, content);
        summary.push({ tab, rowsSaved: content.rows.length, emptyRowsSkipped: content.emptyRowsSkipped, paused: "mapped_column_missing" });
        continue;
      }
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
