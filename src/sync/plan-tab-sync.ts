import type { Gap, SnapshotRow, TabContent } from "./read-tab.ts";

/** A record of this Tab, as the Database knows it. */
export interface KnownRecord {
  rowId: string;
  /** The row's content as last seen in the Sheet. */
  sheetRowHash: string;
  status: "active" | "pending_deletion";
}

export interface PlanInput {
  content: TabContent;
  records: KnownRecord[];
  /** Whether the app issued this Row id for this Tab. */
  isIssuedHere: (rowId: string) => boolean;
}

export type ConflictKind = "row_id_cleared" | "row_id_changed" | "unknown_row_id";

export interface PlannedConflict {
  kind: ConflictKind;
  position: number;
  /** The Row id the row should have had, when it is known. */
  rowId: string | null;
  /** What the Row id cell holds, when it is not empty. */
  foundRowId: string | null;
}

export interface KeptRow {
  position: number;
  rowId: string;
  row: SnapshotRow;
  /** An issued id without a record yet: the record is created now. */
  adopt: boolean;
}

export interface NewRow {
  position: number;
  reason: "new" | "duplicate";
  duplicateOf?: string;
}

export type TabPlan =
  | { kind: "paused"; reason: "row_id_column_missing" }
  /** Set before planning, from the Tab's gaps of empty rows (D-028): no Snapshot is saved. */
  | { kind: "paused"; reason: "table_end_unconfirmed" | "gaps_changed"; gaps: Gap[] }
  /** Set before planning: a mapped column is missing from the Tab (D-011, D-031). */
  | { kind: "paused"; reason: "mapped_column_missing"; columns: string[] }
  | {
      kind: "sync";
      /** Where to add the Row id column, or null when it exists. */
      createIdColumn: number | null;
      idColumn: number;
      keep: KeptRow[];
      newRows: NewRow[];
      conflicts: PlannedConflict[];
      /** Row ids of active records whose row is gone (D-009). */
      pendingDeletions: string[];
      /** Row ids of Pending deletions that are back in the Sheet (D-026). */
      reactivations: string[];
    };

/** Decides, for one Tab, what happens to each row by its Row id (D-007, D-009, D-011, D-025, D-026). */
export function planTabSync({ content, records, isIssuedHere }: PlanInput): TabPlan {
  if (content.idColumn === null && records.length > 0) {
    return { kind: "paused", reason: "row_id_column_missing" };
  }

  const byId = new Map(records.map((r) => [r.rowId, r]));
  const keep: KeptRow[] = [];
  const newRows: NewRow[] = [];
  const conflicts: PlannedConflict[] = [];
  const withoutId: SnapshotRow[] = [];
  const unknownId: SnapshotRow[] = [];
  const groups = new Map<string, SnapshotRow[]>();

  for (const row of content.rows) {
    if (row.rowId === null) withoutId.push(row);
    else if (!isIssuedHere(row.rowId)) unknownId.push(row);
    else groups.set(row.rowId, [...(groups.get(row.rowId) ?? []), row]);
  }

  for (const [rowId, rows] of groups) {
    const record = byId.get(rowId);
    const matching = rows.filter((r) => r.rowHash === record?.sheetRowHash);
    const keeper = matching.length === 1 ? matching[0]! : rows[0]!; // rows are in Sheet order
    keep.push({ position: keeper.position, rowId, row: keeper, adopt: record === undefined });
    for (const copy of rows) {
      if (copy !== keeper) newRows.push({ position: copy.position, reason: "duplicate", duplicateOf: rowId });
    }
  }

  // Active records whose Row id is no longer in the Sheet.
  const missing = records.filter((r) => r.status === "active" && !groups.has(r.rowId));
  const takeMissing = (row: SnapshotRow): string | null => {
    const at = missing.findIndex((r) => r.sheetRowHash === row.rowHash);
    if (at === -1) return null;
    return missing.splice(at, 1)[0]!.rowId;
  };

  for (const row of withoutId) {
    const cleared = takeMissing(row);
    if (cleared === null) newRows.push({ position: row.position, reason: "new" });
    else conflicts.push({ kind: "row_id_cleared", position: row.position, rowId: cleared, foundRowId: null });
  }
  for (const row of unknownId) {
    const changed = takeMissing(row);
    conflicts.push({
      kind: changed === null ? "unknown_row_id" : "row_id_changed",
      position: row.position,
      rowId: changed,
      foundRowId: row.rowId,
    });
  }

  newRows.sort((a, b) => a.position - b.position);
  keep.sort((a, b) => a.position - b.position);
  conflicts.sort((a, b) => a.position - b.position);

  return {
    kind: "sync",
    createIdColumn: content.idColumn === null ? content.nextColumn : null,
    idColumn: content.idColumn ?? content.nextColumn,
    keep,
    newRows,
    conflicts,
    pendingDeletions: missing.map((r) => r.rowId),
    reactivations: [...groups.keys()].filter((id) => byId.get(id)?.status === "pending_deletion"),
  };
}
