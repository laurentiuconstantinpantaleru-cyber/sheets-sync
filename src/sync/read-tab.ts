import { createHash } from "node:crypto";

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
}

export class TabReadError extends Error {
  override name = "TabReadError";
}

const sha256 = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");
const isBlank = (value: string | undefined) => value === undefined || value.trim() === "";

/** Turns a Tab's values into Snapshot rows. Values are kept exactly as read (D-019, D-023). */
export function readTab(values: string[][]): TabContent {
  const allHeaders = headerOf(values[0] ?? []);
  const found = allHeaders.indexOf(ROW_ID_HEADER);
  const idColumn = found === -1 ? null : found;
  const rows: SnapshotRow[] = [];
  let emptyRowsSkipped = 0;

  values.slice(1).forEach((row, index) => {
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
      if (column === idColumn) return;
      const value = row[column] ?? "";
      cells[header] = value;
      cellHashes[header] = sha256(value);
    });
    // Sorted by header, so a moved column (D-011) keeps the same row hash.
    const pairs = Object.entries(cells).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const rowId = idColumn === null || isBlank(row[idColumn]) ? null : (row[idColumn] ?? "").trim();
    rows.push({ position, rowId, cells, cellHashes, rowHash: sha256(JSON.stringify(pairs)) });
  });

  const headers = allHeaders.filter((_, column) => column !== idColumn);
  return { headers, idColumn, nextColumn: allHeaders.length, rows, emptyRowsSkipped };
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
