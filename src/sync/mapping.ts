import type mysql from "mysql2/promise";
import type { Clock } from "../clock.ts";
import { isNeverSynced } from "./never-synced.ts";
import { ROW_ID_HEADER } from "./read-tab.ts";

/** A Tab's Column mapping: each mapped header of the Sheet and its field in the app. */
export interface ColumnMapping {
  tab: string;
  columns: Record<string, string>;
}

const FIELD = /^[a-z][a-z0-9_]*$/;

/** What is wrong with a mapping (D-029, D-031); empty when it can be saved. Pure. */
export function validateMapping(mapping: ColumnMapping): string[] {
  const errors: string[] = [];
  if (mapping.tab.trim() === "") errors.push("The mapping names no Tab.");
  const entries = Object.entries(mapping.columns);
  if (entries.length === 0) errors.push("The mapping has no columns.");
  const seen = new Set<string>();
  for (const [header, field] of entries) {
    if (isNeverSynced(header)) errors.push(`Column "${header}" is never mapped (D-029).`);
    else if (header === ROW_ID_HEADER) errors.push(`Column "${header}" is the Row id column, never mapped.`);
    if (!FIELD.test(field)) errors.push(`Field "${field}" must be snake_case (a-z, 0-9, _).`);
    else if (seen.has(field)) errors.push(`Field "${field}" is mapped twice.`);
    seen.add(field);
  }
  return errors;
}

/** Saves a Tab's mapping in place of the previous one, after validating it. */
export async function saveMapping(pool: mysql.Pool, mapping: ColumnMapping, clock: Clock): Promise<void> {
  const errors = validateMapping(mapping);
  if (errors.length > 0) throw new Error(errors.join(" "));
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("DELETE FROM column_mappings WHERE tab_name = ?", [mapping.tab]);
    const now = clock.now();
    const rows = Object.entries(mapping.columns).map(([header, field]) => [mapping.tab, header, field, now]);
    await conn.query("INSERT INTO column_mappings (tab_name, header, field, saved_at) VALUES ?", [rows]);
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

/** The mapped headers of a Tab, or undefined when it has no mapping (D-031). */
export async function mappedHeaders(db: mysql.Pool | mysql.PoolConnection, tab: string): Promise<Set<string> | undefined> {
  const [rows] = await db.query<mysql.RowDataPacket[]>("SELECT header FROM column_mappings WHERE tab_name = ?", [tab]);
  return rows.length === 0 ? undefined : new Set(rows.map((r) => r.header as string));
}
