import { createHash } from "node:crypto";

export interface SnapshotRow {
  /** The Sheet row number (header is row 1): information, never identity (D-019). */
  position: number;
  /** The Row id (D-007). Always null until the id column's header is decided. */
  rowId: string | null;
  cells: Record<string, string>;
  cellHashes: Record<string, string>;
  rowHash: string;
}

export interface TabContent {
  headers: string[];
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
  const headers = headerOf(values[0] ?? []);
  const rows: SnapshotRow[] = [];
  let emptyRowsSkipped = 0;

  values.slice(1).forEach((row, index) => {
    const position = index + 2;
    if (row.every(isBlank)) {
      emptyRowsSkipped++;
      return;
    }
    const strayColumn = row.findIndex((value, column) => column >= headers.length && !isBlank(value));
    if (strayColumn !== -1) {
      throw new TabReadError(`Content to the right of the last header: row ${position}, column ${strayColumn + 1}.`);
    }

    const cells: Record<string, string> = {};
    const cellHashes: Record<string, string> = {};
    headers.forEach((header, column) => {
      const value = row[column] ?? "";
      cells[header] = value;
      cellHashes[header] = sha256(value);
    });
    // Sorted by header, so a moved column (D-011) keeps the same row hash.
    const pairs = Object.entries(cells).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    rows.push({ position, rowId: null, cells, cellHashes, rowHash: sha256(JSON.stringify(pairs)) });
  });

  return { headers, rows, emptyRowsSkipped };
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
