import { describe, expect, it } from "vitest";
import { CsvSheetSource } from "../../src/sync/csv-sheet-source.ts";
import { findGaps, readTab, TabReadError } from "../../src/sync/read-tab.ts";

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

describe("readTab with the Row id column (D-025)", () => {
  const ID = "ID sync (nu modificați)";

  it("finds the Row id column, keeps it out of the cells and reads each Row id", () => {
    const tab = readTab([["A", "B", ID], ["1", "2", "ABCDEFGHJK"], ["3", "4", ""]]);
    expect(tab.headers).toEqual(["A", "B"]);
    expect(tab.idColumn).toBe(2);
    expect(tab.rows[0]?.rowId).toBe("ABCDEFGHJK");
    expect(tab.rows[0]?.cells).toEqual({ A: "1", B: "2" });
    expect(tab.rows[1]?.rowId).toBeNull();
  });

  it("finds the Row id column after it was moved (D-011)", () => {
    const tab = readTab([[ID, "A"], ["ABCDEFGHJK", "1"]]);
    expect(tab.idColumn).toBe(0);
    expect(tab.rows[0]?.cells).toEqual({ A: "1" });
  });

  it("does not let the Row id change the row hash", () => {
    const withId = readTab([["A", ID], ["1", "ABCDEFGHJK"]]).rows[0];
    const without = readTab([["A"], ["1"]]).rows[0];
    expect(withId?.rowHash).toBe(without?.rowHash);
  });

  it("recognizes the header only by exact match", () => {
    const tab = readTab([["A", "ID sync (nu modificati)"], ["1", "x"]]);
    expect(tab.idColumn).toBeNull();
    expect(tab.headers).toEqual(["A", "ID sync (nu modificati)"]);
  });

  it("reports no Row id column and the first free column when there is none", () => {
    const tab = readTab([["A", "B", ""], ["1", "2"]]);
    expect(tab.idColumn).toBeNull();
    expect(tab.nextColumn).toBe(2);
  });
});

describe("readTab never keeps the identity-document columns (D-029)", () => {
  const HEADERS = ["Nume", "CNP", "Serie şi număr buletin", "Domiciliul din buletin", "Data naşterii", "Data eliberării buletinului", "(buletinul) Eliberat de: ", "Departamentul:"];
  const row = ["Ana", "x1", "x2", "x3", "x4", "x5", "x6", "HR"];

  it("drops them from the headers, the cells and the hashes", () => {
    const tab = readTab([HEADERS, row]);
    expect(tab.headers).toEqual(["Nume", "Departamentul:"]);
    expect(tab.rows[0]?.cells).toEqual({ Nume: "Ana", "Departamentul:": "HR" });
    expect(Object.keys(tab.rows[0]?.cellHashes ?? {})).toEqual(["Nume", "Departamentul:"]);
    expect(tab.rows[0]?.rowHash).toBe(readTab([["Nume", "Departamentul:"], ["Ana", "HR"]]).rows[0]?.rowHash);
  });

  it("drops them however they are spelled: spaces, case, ş or ș, ţ or ț", () => {
    const variants = ["cnp ", " SERIE ȘI NUMĂR BULETIN", "domiciliul din buletin", "Data nașterii", "data eliberării buletinului ", "(Buletinul) eliberat de:"];
    const tab = readTab([["Nume", ...variants], ["Ana", "1", "2", "3", "4", "5", "6"]]);
    expect(tab.headers).toEqual(["Nume"]);
  });

  it("still counts them as columns: the Row id column goes after the last header", () => {
    expect(readTab([HEADERS, row]).nextColumn).toBe(8);
  });

  it("drops them even when a Column mapping lists them", () => {
    const tab = readTab([HEADERS, row], { columns: new Set(["Nume", "CNP"]) });
    expect(tab.headers).toEqual(["Nume"]);
  });
});

describe("gaps of empty rows and the table's end (D-028)", () => {
  const tab = [["A"], ["1"], [""], ["2"], ["", ""], [""], ["3"], ["4"], [""], []];

  it("finds each gap, its rows and how many rows with content follow it", () => {
    expect(findGaps(tab)).toEqual([
      { from: 3, to: 3, rowsAfter: 1 },
      { from: 5, to: 6, rowsAfter: 2 },
    ]);
  });

  it("does not count empty rows at the end of the Tab as a gap", () => {
    expect(findGaps([["A"], ["1"], [""], [""]])).toEqual([]);
    expect(findGaps([["A"], ["1"]])).toEqual([]);
  });

  it("ends the table at the gap after the confirmed number of gaps inside it", () => {
    expect(readTab(tab, { gapsInside: 0 }).rows.map((r) => r.cells.A)).toEqual(["1"]);
    const one = readTab(tab, { gapsInside: 1 });
    expect(one.rows.map((r) => r.cells.A)).toEqual(["1", "2"]);
    expect(one.emptyRowsSkipped).toBe(1);
    expect(readTab(tab, { gapsInside: 2 }).rows.map((r) => r.cells.A)).toEqual(["1", "2", "3", "4"]);
  });

  it("does not check the rows below the table", () => {
    const below = [["A"], ["1"], [""], ["x", "beyond the header"]];
    expect(readTab(below, { gapsInside: 0 }).rows).toHaveLength(1);
    expect(() => readTab(below, { gapsInside: 1 })).toThrow(/right of the last header/);
  });
});

describe("readTab with a Column mapping (D-031)", () => {
  const values = [["Nume", "Status", "Notițe", "CNP"], ["Ana", "plătit", "x", "1"]];

  it("keeps only the mapped columns", () => {
    const tab = readTab(values, { columns: new Set(["Nume", "Status"]) });
    expect(tab.headers).toEqual(["Nume", "Status"]);
    expect(tab.rows[0]?.cells).toEqual({ Nume: "Ana", Status: "plătit" });
  });

  it("names mapped headers missing from the Tab and headers nobody mapped (not D-029's)", () => {
    const tab = readTab(values, { columns: new Set(["Nume", "Status", "Email"]) });
    expect(tab.missingColumns).toEqual(["Email"]);
    expect(tab.unmappedColumns).toEqual(["Notițe"]);
  });

  it("names nothing without a mapping", () => {
    const tab = readTab(values);
    expect(tab.missingColumns).toEqual([]);
    expect(tab.unmappedColumns).toEqual([]);
  });
});

describe("rows with content outside the table (D-028)", () => {
  const tab = [["A"], ["1"], [""], ["2"], ["3"], [""], [""], ["4"], [""]];

  it("names the rows with content below the table's end, as ranges, without their values", () => {
    expect(readTab(tab, { gapsInside: 0 }).rowsOutsideTable).toEqual([
      { from: 4, to: 5 },
      { from: 8, to: 8 },
    ]);
    expect(readTab(tab, { gapsInside: 1 }).rowsOutsideTable).toEqual([{ from: 8, to: 8 }]);
  });

  it("names none when the table is the whole Tab", () => {
    expect(readTab(tab).rowsOutsideTable).toEqual([]);
    expect(readTab(tab, { gapsInside: 2 }).rowsOutsideTable).toEqual([]);
  });
});

