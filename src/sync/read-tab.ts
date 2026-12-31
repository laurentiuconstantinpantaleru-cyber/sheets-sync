import { createHash } from "node:crypto";
import { isNeverSynced } from "./never-synced.ts";

/** The header of the Row id column, matched exactly (D-025). */
export const ROW_ID_HEADER = "ID sync (nu modificați)";

export interface SnapshotRow {
  /** The Sheet row number (header is row 1): information, never identity (D-019). */
  position: number;
  /** The Row id as written in the Sheet (D-007), or null when the cell is empty. */
  rowId: string | null;
  cells: Record<string, string>;
  cellHashes: Record<string, string>;
  rowHash: string;
}

export interface TabContent {
  /** The headers of the data columns, without the Row id column. */
  headers: string[];
  /** The Row id column's index (0-based), or null when the Tab has none. */
  idColumn: number | null;
  /** The first column after the last header (0-based): where a Row id column is added. */
  nextColumn: number;
  rows: SnapshotRow[];
  emptyRowsSkipped: number;
  /** Mapped headers the Tab does not have (D-011, D-031); empty without a mapping. */
  missingColumns: string[];
  /** Headers neither mapped nor never-synced (D-029, D-031); empty without a mapping. */
  unmappedColumns: string[];
  /** Rows with content below the table's end, as 1-based ranges, never their values (D-028). */
  rowsOutsideTable: { from: number; to: number }[];
}

export class TabReadError extends Error {
  override name = "TabReadError";
}

const sha256 = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");
const isBlank = (value: string | undefined) => value === undefined || value.trim() === "";

export interface ReadOptions {
  /** The Tab's mapped headers (D-031). When given, only these columns are kept. */
  columns?: ReadonlySet<string>;
  /** How many gaps lie inside the table (D-028); the table ends at the next one. Default: all. */
  gapsInside?: number;
}

/** One or more consecutive fully empty rows followed by a row with content (D-028). Rows are 1-based. */
export interface Gap {
  from: number;
  to: number;
  /** Rows with content between this gap and the next one (or the end of the Tab). */
  rowsAfter: number;
}

/** The gaps of empty rows under the header. Empty rows at the end of the Tab are not a gap. */
export function findGaps(values: string[][]): Gap[] {
  const gaps: Gap[] = [];
  let from: number | null = null;
  values.forEach((row, index) => {
    if (index === 0) return;
    const position = index + 1;
    if (row.every(isBlank)) {
      from ??= position;
    } else if (from !== null) {
      gaps.push({ from, to: position - 1, rowsAfter: 1 });
      from = null;
    } else if (gaps.length > 0) {
      gaps[gaps.length - 1]!.rowsAfter++;
    }
  });
  return gaps;
}

/**
 * Turns a Tab's values into Snapshot rows. Values are kept exactly as read (D-019). The
 * identity-document columns are always dropped (D-029); with a Column mapping, so is every
 * unmapped column (D-031).
 */
export function readTab(values: string[][], options: ReadOptions = {}): TabContent {
  const allHeaders = headerOf(values[0] ?? []);
  const found = allHeaders.indexOf(ROW_ID_HEADER);
  const idColumn = found === -1 ? null : found;
  const kept = (column: number) =>
    column !== idColumn &&
    !isNeverSynced(allHeaders[column]!) &&
    (options.columns === undefined || options.columns.has(allHeaders[column]!));
  const rows: SnapshotRow[] = [];
  let emptyRowsSkipped = 0;

  const end = options.gapsInside === undefined ? undefined : findGaps(values)[options.gapsInside];
  const lastRow = end === undefined ? values.length : end.from - 1;

  values.slice(1, lastRow).forEach((row, index) => {
    const position = index + 2;
    if (row.every(isBlank)) {
      emptyRowsSkipped++;
      return;
    }
    const strayColumn = row.findIndex((value, column) => column >= allHeaders.length && !isBlank(value));
    if (strayColumn !== -1) {
      throw new TabReadError(`Content to the right of the last header: row ${position}, column ${strayColumn + 1}.`);
    }

    const cells: Record<string, string> = {};
    const cellHashes: Record<string, string> = {};
    allHeaders.forEach((header, column) => {
      if (!kept(column)) return;
      const value = row[column] ?? "";
      cells[header] = value;
      cellHashes[header] = sha256(value);
    });
    // Sorted by header, so a moved column (D-011) keeps the same row hash.
    const pairs = Object.entries(cells).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const rowId = idColumn === null || isBlank(row[idColumn]) ? null : (row[idColumn] ?? "").trim();
    rows.push({ position, rowId, cells, cellHashes, rowHash: sha256(JSON.stringify(pairs)) });
  });

  const headers = allHeaders.filter((_, column) => kept(column));
  const mapped = options.columns;
  const missingColumns = mapped === undefined ? [] : [...mapped].filter((header) => !allHeaders.includes(header));
  const unmappedColumns =
    mapped === undefined
      ? []
      : allHeaders.filter((header, column) => column !== idColumn && !isNeverSynced(header) && !mapped.has(header));
  const rowsOutsideTable: { from: number; to: number }[] = [];
  values.forEach((row, index) => {
    const position = index + 1;
    if (position <= lastRow || row.every(isBlank)) return;
    const last = rowsOutsideTable.at(-1);
    if (last !== undefined && last.to === position - 1) last.to = position;
    else rowsOutsideTable.push({ from: position, to: position });
  });
  return { headers, idColumn, nextColumn: allHeaders.length, rows, emptyRowsSkipped, missingColumns, unmappedColumns, rowsOutsideTable };
}

function headerOf(row: string[]): string[] {
  let end = row.length;
  while (end > 0 && isBlank(row[end - 1])) end--;
  if (end === 0) throw new TabReadError("The Tab has no header row.");

  const headers = row.slice(0, end);
  const seen = new Set<string>();
  headers.forEach((header, column) => {
    if (isBlank(header)) throw new TabReadError(`An empty header in column ${column + 1}.`);
    if (seen.has(header)) throw new TabReadError(`A duplicated header "${header}".`);
    seen.add(header);
  });
  return headers;
}
