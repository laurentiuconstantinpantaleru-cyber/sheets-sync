import type { SheetSource } from "../../src/sync/sheet-source.ts";
import type { SheetWriter } from "../../src/sync/sheet-writer.ts";

type Hook = (sheet: MemorySheet) => void | Promise<void>;

/** A Sheet in memory, for tests: reads, writes, and hooks to simulate people and failures. */
export class MemorySheet implements SheetSource, SheetWriter {
  readonly tabs: Record<string, string[][]>;
  readonly protections: { tab: string; column: number; warningOnly: boolean }[] = [];
  /** Runs just before the Row id column is read again (a person editing meanwhile). */
  beforeIdColumnRead: Hook | undefined;
  /** Throws instead of writing the Row ids. */
  failRowIdWrite = false;
  /** Runs after the Row ids were written. */
  afterRowIdWrite: Hook | undefined;

  constructor(tabs: Record<string, string[][]>) {
    this.tabs = structuredClone(tabs);
  }

  #tab(tab: string): string[][] {
    const values = this.tabs[tab];
    if (values === undefined) throw new Error(`No Tab "${tab}".`);
    return values;
  }

  async readTab(tab: string): Promise<string[][]> {
    return structuredClone(this.#tab(tab));
  }

  async readIdColumn(tab: string, column: number): Promise<string[]> {
    await this.beforeIdColumnRead?.(this);
    return this.#tab(tab).map((row) => row[column] ?? "");
  }

  async writeHeader(tab: string, column: number, header: string): Promise<void> {
    this.#set(tab, 1, column, header);
  }

  async writeRowIds(tab: string, column: number, cells: { position: number; rowId: string }[]): Promise<void> {
    if (this.failRowIdWrite) throw new Error("Sheet write failed (simulated)");
    for (const { position, rowId } of cells) this.#set(tab, position, column, rowId);
    await this.afterRowIdWrite?.(this);
  }

  async protectColumn(tab: string, column: number, options: { warningOnly: true }): Promise<void> {
    this.protections.push({ tab, column, warningOnly: options.warningOnly });
  }

  /** The value at a 1-based Sheet row and 0-based column. */
  cell(tab: string, position: number, column: number): string {
    return this.#tab(tab)[position - 1]?.[column] ?? "";
  }

  #set(tab: string, position: number, column: number, value: string) {
    const row = this.#tab(tab)[position - 1];
    if (row === undefined) throw new Error(`No row ${position} in "${tab}".`);
    while (row.length < column) row.push("");
    row[column] = value;
  }
}
