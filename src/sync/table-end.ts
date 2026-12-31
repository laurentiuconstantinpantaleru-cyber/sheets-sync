import type mysql from "mysql2/promise";
import type { Clock } from "../clock.ts";
import { findGaps, type Gap } from "./read-tab.ts";

export interface TableConfirmation {
  gapsInside: number;
  gapsTotal: number;
}

export type TableDecision =
  | { kind: "read"; gapsInside?: number }
  | { kind: "paused"; reason: "table_end_unconfirmed" | "gaps_changed"; gaps: Gap[] };

/** Whether a Tab can be read, and up to which gap (D-028). Pure. */
export function decideTable(gaps: Gap[], confirmation: TableConfirmation | null): TableDecision {
  if (confirmation === null) {
    return gaps.length === 0 ? { kind: "read" } : { kind: "paused", reason: "table_end_unconfirmed", gaps };
  }
  if (gaps.length !== confirmation.gapsTotal) return { kind: "paused", reason: "gaps_changed", gaps };
  return { kind: "read", gapsInside: confirmation.gapsInside };
}

/** The latest confirmation of a Tab's end, or null. */
export async function latestConfirmation(db: mysql.Pool | mysql.PoolConnection, tab: string): Promise<TableConfirmation | null> {
  const [rows] = await db.query<mysql.RowDataPacket[]>(
    "SELECT gaps_inside, gaps_total FROM table_confirmations WHERE tab_name = ? ORDER BY id DESC LIMIT 1",
    [tab],
  );
  const row = rows[0];
  return row === undefined ? null : { gapsInside: Number(row.gaps_inside), gapsTotal: Number(row.gaps_total) };
}

/** Records that a person confirmed how many gaps lie inside the table of a Tab (D-028). */
export async function confirmTable(
  pool: mysql.Pool,
  input: { tab: string; values: string[][]; gapsInside: number; confirmedBy: string; clock: Clock },
): Promise<Gap[]> {
  const { tab, values, gapsInside, confirmedBy, clock } = input;
  const gaps = findGaps(values);
  if (!Number.isInteger(gapsInside) || gapsInside < 0 || gapsInside > gaps.length) {
    throw new Error(`Tab "${tab}" has ${gaps.length} gap(s) of empty rows; ${gapsInside} cannot lie inside its table.`);
  }
  await pool.query(
    `INSERT INTO table_confirmations (tab_name, gaps_inside, gaps_total, gaps, confirmed_by, confirmed_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [tab, gapsInside, gaps.length, JSON.stringify(gaps), confirmedBy, clock.now()],
  );
  return gaps;
}
