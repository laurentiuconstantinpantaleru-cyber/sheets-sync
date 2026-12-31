import type { SheetSource } from "../sync/sheet-source.ts";
import type { SheetWriter } from "../sync/sheet-writer.ts";
import { cellRange, columnRange, quoteTab } from "./a1.ts";
import { withRetry, type RetryOptions } from "./retry.ts";

/**
 * The few Sheets API v4 calls the app makes, with the API's own parameters, so tests can
 * check the exact requests. `src/google/client.ts` binds it to `@googleapis/sheets`.
 */
export interface SheetsApi {
  get(params: { spreadsheetId: string; fields: string }): Promise<{
    sheets?: { properties?: { title?: string | null; sheetId?: number | null; gridProperties?: { columnCount?: number | null } | null } | null }[] | null;
  }>;
  valuesGet(params: {
    spreadsheetId: string;
    range: string;
    valueRenderOption: "FORMATTED_VALUE" | "FORMULA";
    majorDimension?: "ROWS" | "COLUMNS";
  }): Promise<{ values?: unknown[][] | null }>;
  valuesBatchUpdate(params: {
    spreadsheetId: string;
    requestBody: { valueInputOption: "RAW"; data: { range: string; values: string[][] }[] };
  }): Promise<unknown>;
  batchUpdate(params: { spreadsheetId: string; requestBody: { requests: object[] } }): Promise<unknown>;
}

interface TabInfo {
  sheetId: number;
  columnCount: number;
}

const CELLS_PER_WRITE = 200;
const PROTECTION_DESCRIPTION = "ID sync: coloană gestionată de aplicație (D-025)";

/** The organization's Sheet through the Google Sheets API (D-001, D-027). */
export class GoogleSheet implements SheetSource, SheetWriter {
  readonly #api: SheetsApi;
  readonly #spreadsheetId: string;
  readonly #retry: RetryOptions;
  #tabs: Map<string, TabInfo> | undefined;

  constructor(api: SheetsApi, spreadsheetId: string, retry: RetryOptions) {
    this.#api = api;
    this.#spreadsheetId = spreadsheetId;
    this.#retry = retry;
  }

  /**
   * The Tab as people see it, with every formula cell empty (D-030). Formulas are read before
   * and after the values, so a formula added or removed meanwhile is still caught.
   */
  async readTab(tab: string): Promise<string[][]> {
    await this.#tab(tab);
    const read = (valueRenderOption: "FORMATTED_VALUE" | "FORMULA") =>
      this.#call(() => this.#api.valuesGet({ spreadsheetId: this.#spreadsheetId, range: quoteTab(tab), valueRenderOption }));
    const before = await read("FORMULA");
    const shown = await read("FORMATTED_VALUE");
    const after = await read("FORMULA");
    const isFormula = (data: typeof before, r: number, c: number) => {
      const cell = data.values?.[r]?.[c];
      return typeof cell === "string" && cell.startsWith("=");
    };
    return (shown.values ?? []).map((row, r) =>
      row.map((cell, c) => (isFormula(before, r, c) || isFormula(after, r, c) ? "" : String(cell ?? ""))),
    );
  }

  async readIdColumn(tab: string, column: number): Promise<string[]> {
    await this.#tab(tab);
    const data = await this.#call(() =>
      this.#api.valuesGet({
        spreadsheetId: this.#spreadsheetId,
        range: columnRange(tab, column),
        valueRenderOption: "FORMATTED_VALUE",
        majorDimension: "COLUMNS",
      }),
    );
    return (data.values?.[0] ?? []).map((cell) => String(cell ?? ""));
  }

  async writeHeader(tab: string, column: number, header: string): Promise<void> {
    await this.#ensureColumn(tab, column);
    await this.#writeCells([{ range: cellRange(tab, 1, column), values: [[header]] }]);
  }

  async writeRowIds(tab: string, column: number, cells: { position: number; rowId: string }[]): Promise<void> {
    await this.#ensureColumn(tab, column);
    const data = cells.map((c) => ({ range: cellRange(tab, c.position, column), values: [[c.rowId]] }));
    for (let i = 0; i < data.length; i += CELLS_PER_WRITE) {
      await this.#writeCells(data.slice(i, i + CELLS_PER_WRITE));
    }
  }

  async protectColumn(tab: string, column: number, options: { warningOnly: true }): Promise<void> {
    const { sheetId } = await this.#tab(tab);
    await this.#batchUpdate([
      {
        addProtectedRange: {
          protectedRange: {
            range: { sheetId, startColumnIndex: column, endColumnIndex: column + 1 },
            warningOnly: options.warningOnly,
            description: PROTECTION_DESCRIPTION,
          },
        },
      },
    ]);
  }

  async #writeCells(data: { range: string; values: string[][] }[]) {
    await this.#call(() =>
      this.#api.valuesBatchUpdate({ spreadsheetId: this.#spreadsheetId, requestBody: { valueInputOption: "RAW", data } }),
    );
  }

  async #batchUpdate(requests: object[]) {
    await this.#call(() => this.#api.batchUpdate({ spreadsheetId: this.#spreadsheetId, requestBody: { requests } }));
  }

  /** Widens the Tab's grid so the 0-based `column` exists. */
  async #ensureColumn(tab: string, column: number) {
    const info = await this.#tab(tab);
    if (column < info.columnCount) return;
    const length = column - info.columnCount + 1;
    await this.#batchUpdate([{ appendDimension: { sheetId: info.sheetId, dimension: "COLUMNS", length } }]);
    info.columnCount += length;
  }

  async #tab(tab: string): Promise<TabInfo> {
    if (this.#tabs === undefined) {
      const data = await this.#call(() =>
        this.#api.get({
          spreadsheetId: this.#spreadsheetId,
          fields: "sheets.properties(sheetId,title,gridProperties.columnCount)",
        }),
      );
      this.#tabs = new Map();
      for (const s of data.sheets ?? []) {
        const p = s.properties;
        if (p?.title == null || p.sheetId == null) continue;
        this.#tabs.set(p.title, { sheetId: p.sheetId, columnCount: p.gridProperties?.columnCount ?? 0 });
      }
    }
    const info = this.#tabs.get(tab);
    if (info === undefined) throw new Error(`The Sheet has no Tab "${tab}".`);
    return info;
  }

  #call<T>(fn: () => Promise<T>): Promise<T> {
    return withRetry(fn, this.#retry);
  }
}
