import { describe, expect, it } from "vitest";
import { CsvSheetSource } from "../../src/sync/csv-sheet-source.ts";
import { readTab, TabReadError } from "../../src/sync/read-tab.ts";

const source = new CsvSheetSource({
  Membri: "tests/fixtures/test-sheet.membri.csv",
  Evenimente: "tests/fixtures/test-sheet.evenimente.csv",
});

describe("readTab on the test Sheet", () => {
  it("Membri: 9 rows saved, 2 empty rows skipped, duplicates kept", async () => {
    const tab = readTab(await source.readTab("Membri"));
    expect(tab.headers).toEqual(["Nume", "Telefon", "Email", "Data înscrierii", "Cotizație plătită", "Status"]);
    expect(tab.rows).toHaveLength(9);
    expect(tab.emptyRowsSkipped).toBe(2);
    expect(tab.rows.filter((r) => r.cells.Nume === "Test Membru 2")).toHaveLength(2);
  });

  it("Evenimente: 6 rows saved, 1 empty row skipped", async () => {
    const tab = readTab(await source.readTab("Evenimente"));
    expect(tab.rows).toHaveLength(6);
    expect(tab.emptyRowsSkipped).toBe(1);
  });

  it("keeps the Sheet row number as position (header is row 1)", async () => {
    const tab = readTab(await source.readTab("Membri"));
    expect(tab.rows.find((r) => r.cells.Nume === "Test Membru 5")?.position).toBe(7);
  });

  it("stores values exactly as read, without Normalization (Q-015)", async () => {
    const tab = readTab(await source.readTab("Membri"));
    expect(tab.rows.map((r) => r.cells.Status)).toContain("✓");
    expect(tab.rows.map((r) => r.cells["Data înscrierii"])).toContain("10 dec");
  });

  it("refuses an unknown Tab", async () => {
    await expect(source.readTab("Inventar")).rejects.toThrow(/Inventar/);
  });
});

describe("readTab rules (D-019, D-023)", () => {
  it("pads rows shorter than the header", () => {
    const tab = readTab([["A", "B"], ["x"]]);
    expect(tab.rows[0]?.cells).toEqual({ A: "x", B: "" });
  });

  it("gives the same row hash when columns are moved", () => {
    const one = readTab([["A", "B"], ["1", "2"]]);
    const two = readTab([["B", "A"], ["2", "1"]]);
    expect(one.rows[0]?.rowHash).toBe(two.rows[0]?.rowHash);
  });

  it("changes the row hash and only that cell's hash when one cell changes", () => {
    const before = readTab([["A", "B"], ["1", "2"]]).rows[0];
    const after = readTab([["A", "B"], ["1", "3"]]).rows[0];
    expect(after?.rowHash).not.toBe(before?.rowHash);
    expect(after?.cellHashes.A).toBe(before?.cellHashes.A);
    expect(after?.cellHashes.B).not.toBe(before?.cellHashes.B);
  });

  it("distinguishes values that only differ in where a separator falls", () => {
    const one = readTab([["A", "B"], ["x,y", "z"]]).rows[0];
    const two = readTab([["A", "B"], ["x", "y,z"]]).rows[0];
    expect(one?.rowHash).not.toBe(two?.rowHash);
  });

  it("computes stable sha256 hashes", () => {
    const row = readTab([["A"], ["abc"]]).rows[0];
    expect(row?.cellHashes.A).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(row?.rowHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("stops on a duplicated header", () => {
    expect(() => readTab([["A", "B", "A"], ["1", "2", "3"]])).toThrow(TabReadError);
    expect(() => readTab([["A", "B", "A"], ["1", "2", "3"]])).toThrow(/duplicated header "A"/);
  });

  it("stops on an empty header between other headers", () => {
    expect(() => readTab([["A", " ", "C"], ["1", "2", "3"]])).toThrow(/empty header in column 2/);
  });

  it("ignores empty header cells after the last header when their cells are empty", () => {
    const tab = readTab([["A", "B", "", ""], ["1", "2", "", ""]]);
    expect(tab.headers).toEqual(["A", "B"]);
  });

  it("stops on content to the right of the last header", () => {
    expect(() => readTab([["A", "B"], ["1", "2"], ["3", "4", "stray"]])).toThrow(/row 3.*column 3/);
  });

  it("stops when the Tab has no header row", () => {
    expect(() => readTab([])).toThrow(/no header/);
    expect(() => readTab([["", ""]])).toThrow(/no header/);
  });

  it("leaves row_id empty: the id column's header is not decided yet", () => {
    const tab = readTab([["A"], ["1"]]);
    expect(tab.rows[0]?.rowId).toBeNull();
  });
});
