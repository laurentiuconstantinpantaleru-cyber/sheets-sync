/** Writes the app makes to the Sheet for Row ids (D-007, D-014, D-025). Columns are 0-based. */
export interface SheetWriter {
  /** The Row id column's current values, header included (row 1 first). */
  readIdColumn(tab: string, column: number): Promise<string[]>;
  writeHeader(tab: string, column: number, header: string): Promise<void>;
  writeRowIds(tab: string, column: number, cells: { position: number; rowId: string }[]): Promise<void>;
  /** Protects the column with a warning on edit, not a lock (D-025). */
  protectColumn(tab: string, column: number, options: { warningOnly: true }): Promise<void>;
}
