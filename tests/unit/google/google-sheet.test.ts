import { describe, expect, it } from "vitest";
import { GoogleSheet, type SheetsApi } from "../../../src/google/google-sheet.ts";

type Call = { method: string; params: unknown };

/** A fake Sheets API: records every request; `fail` decides which call throws. */
function fakeApi(options: { values?: string[][]; columnCount?: number; fail?: (call: Call, index: number) => unknown } = {}) {
  const calls: Call[] = [];
  const record = (method: string, params: unknown) => {
    const call = { method, params };
    const error = options.fail?.(call, calls.length);
    calls.push(call);
    if (error !== undefined) throw error;
  };
  const api: SheetsApi = {
    get: async (params) => {
      record("get", params);
      return { sheets: [{ properties: { title: "Membri", sheetId: 42, gridProperties: { columnCount: options.columnCount ?? 26 } } }] };
    },
    valuesGet: async (params) => {
      record("valuesGet", params);
      return { values: options.values ?? [] };
    },
    valuesBatchUpdate: async (params) => record("valuesBatchUpdate", params),
    batchUpdate: async (params) => record("batchUpdate", params),
  };
  return { api, calls };
}

const noWait = { sleep: async () => {}, random: () => 1 };
const sheetOf = (api: SheetsApi) => new GoogleSheet(api, "SHEET-ID", noWait);

describe("GoogleSheet (D-027)", () => {
  it("reads a Tab as the formatted text a person sees", async () => {
    const { api, calls } = fakeApi({ values: [["Nume"], ["Ana"]] });
    expect(await sheetOf(api).readTab("Membri")).toEqual([["Nume"], ["Ana"]]);
    expect(calls.at(-1)).toEqual({
      method: "valuesGet",
      params: { spreadsheetId: "SHEET-ID", range: "'Membri'", valueRenderOption: "FORMATTED_VALUE" },
    });
  });

  it("returns an empty Tab as no rows", async () => {
    const { api } = fakeApi();
    expect(await sheetOf(api).readTab("Membri")).toEqual([]);
  });

  it("names a Tab that does not exist", async () => {
    const { api } = fakeApi();
    await expect(sheetOf(api).readTab("Inventar")).rejects.toThrow(/Inventar/);
  });

  it("reads the Row id column as one column", async () => {
    const { api, calls } = fakeApi({ values: [["ID sync (nu modificați)", "", "ABCDEFGHJK"]] });
    expect(await sheetOf(api).readIdColumn("Membri", 2)).toEqual(["ID sync (nu modificați)", "", "ABCDEFGHJK"]);
    expect(calls.at(-1)?.params).toMatchObject({ range: "'Membri'!C:C", majorDimension: "COLUMNS" });
  });

  it("writes Row ids RAW, in batches of at most 200 cells", async () => {
    const { api, calls } = fakeApi();
    const cells = Array.from({ length: 450 }, (_, i) => ({ position: i + 2, rowId: `ID${i}` }));
    await sheetOf(api).writeRowIds("Membri", 2, cells);

    const writes = calls.filter((c) => c.method === "valuesBatchUpdate");
    expect(writes).toHaveLength(3);
    const data = writes.map((w) => (w.params as { requestBody: { data: unknown[] } }).requestBody.data);
    expect(data.map((d) => d.length)).toEqual([200, 200, 50]);
    expect(writes[0]?.params).toMatchObject({ spreadsheetId: "SHEET-ID", requestBody: { valueInputOption: "RAW" } });
    expect(data[0]?.[0]).toEqual({ range: "'Membri'!C2", values: [["ID0"]] });
  });

  it("retries only the batch that got a 429", async () => {
    const quota = Object.assign(new Error("quota"), { status: 429 });
    let writes = 0;
    const { api, calls } = fakeApi({
      fail: (call) => (call.method === "valuesBatchUpdate" && ++writes === 2 ? quota : undefined),
    });
    const cells = Array.from({ length: 450 }, (_, i) => ({ position: i + 2, rowId: `ID${i}` }));
    await sheetOf(api).writeRowIds("Membri", 2, cells);

    const firstCells = calls
      .filter((c) => c.method === "valuesBatchUpdate")
      .map((c) => (c.params as { requestBody: { data: { range: string }[] } }).requestBody.data[0]?.range);
    expect(firstCells).toEqual(["'Membri'!C2", "'Membri'!C202", "'Membri'!C202", "'Membri'!C402"]);
  });

  it("adds a column first when the Row id column is outside the grid", async () => {
    const { api, calls } = fakeApi({ columnCount: 2 });
    await sheetOf(api).writeHeader("Membri", 2, "ID sync (nu modificați)");

    const order = calls.filter((c) => c.method !== "get").map((c) => c.method);
    expect(order).toEqual(["batchUpdate", "valuesBatchUpdate"]);
    expect(calls.find((c) => c.method === "batchUpdate")?.params).toEqual({
      spreadsheetId: "SHEET-ID",
      requestBody: { requests: [{ appendDimension: { sheetId: 42, dimension: "COLUMNS", length: 1 } }] },
    });
    expect(calls.find((c) => c.method === "valuesBatchUpdate")?.params).toMatchObject({
      requestBody: { valueInputOption: "RAW", data: [{ range: "'Membri'!C1", values: [["ID sync (nu modificați)"]] }] },
    });
  });

  it("does not add a column when the grid is wide enough", async () => {
    const { api, calls } = fakeApi({ columnCount: 3 });
    await sheetOf(api).writeHeader("Membri", 2, "ID sync (nu modificați)");
    expect(calls.some((c) => c.method === "batchUpdate")).toBe(false);
  });

  it("protects the column with a warning only, on the Tab's sheetId", async () => {
    const { api, calls } = fakeApi();
    await sheetOf(api).protectColumn("Membri", 2, { warningOnly: true });
    const request = (calls.find((c) => c.method === "batchUpdate")?.params as { requestBody: { requests: unknown[] } })
      .requestBody.requests[0];
    expect(request).toMatchObject({
      addProtectedRange: {
        protectedRange: { range: { sheetId: 42, startColumnIndex: 2, endColumnIndex: 3 }, warningOnly: true },
      },
    });
  });
});
