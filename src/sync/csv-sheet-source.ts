import { readFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";
import type { SheetSource } from "./sheet-source.ts";

/** Reads Tabs from CSV files (the fictitious test Sheet); one file per Tab. */
export class CsvSheetSource implements SheetSource {
  readonly #files: Record<string, string>;

  constructor(files: Record<string, string>) {
    this.#files = files;
  }

  async readTab(tab: string): Promise<string[][]> {
    const file = this.#files[tab];
    if (file === undefined) throw new Error(`No CSV file for Tab "${tab}".`);
    const text = await readFile(file, "utf8");
    return parse(text, { bom: true, relax_column_count: true, skip_empty_lines: false }) as string[][];
  }
}
