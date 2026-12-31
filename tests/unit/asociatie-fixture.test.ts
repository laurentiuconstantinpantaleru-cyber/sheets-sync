import { describe, expect, it } from "vitest";
import { readTab } from "../../src/sync/read-tab.ts";
import { readXlsx } from "../fakes/xlsx-sheet.ts";

// The anonymized copy of the association's Sheet (docs/SHEET.md). No assertion uses a value
// of the identity-document columns (D-029).
const FILE = "tests/fixtures/asociatie/membri-activi.anon.xlsx";
const TAB = "Răspunsuri la formular 1";

const HEADERS = [
  "Marcaj de timp",
  "Adresă de e-mail",
  "Sunteţi de acord să ne oferiţi datele cu caracter personal în scopul schimbării actelor Solidus?",
  "Nume",
  "Prenume",
  "CNP",
  "Serie şi număr buletin",
  "Domiciliul din buletin",
  "Data naşterii",
  "Data eliberării buletinului",
  "(buletinul) Eliberat de: ",
  "Departamentul:",
  "Numar de telefon",
  "Trimis ",
  "Primit scanat",
];

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const isEmpty = (row: string[] | undefined) => (row ?? []).every((value) => value.trim() === "");

describe("the association's anonymized Sheet (docs/SHEET.md)", () => {
  it("has one Tab, 'Răspunsuri la formular 1'", async () => {
    const book = await readXlsx(FILE);
    expect(Object.keys(book)).toEqual([TAB]);
  });

  it("has 15 headers, exactly as written, and 11 empty columns without a header", async () => {
    const { values } = (await readXlsx(FILE))[TAB]!;
    expect(values[0]?.slice(0, 15)).toEqual(HEADERS);
    expect(values[0]).toHaveLength(26);
    expect(values.every((row) => row.slice(15).every((value) => value === ""))).toBe(true);
    // As read: without the identity-document columns (D-029); the Row id column would go in P.
    const read = readTab(values);
    expect(read.headers).toEqual([...HEADERS.slice(0, 5), ...HEADERS.slice(11)]);
    expect(read.nextColumn).toBe(15);
  });

  it("has 126 rows under the header, 28 of them fully empty", async () => {
    const { values, formulas } = (await readXlsx(FILE))[TAB]!;
    expect(values).toHaveLength(127);
    const empty = range(2, 127).filter((row) => isEmpty(values[row - 1]) && isEmpty(formulas[row - 1]));
    expect(empty).toEqual([...range(32, 43), ...range(74, 76), ...range(97, 109)]);
  });

  it("has 22 rows with a 'Marcaj de timp' (the Form's answers)", async () => {
    const { values } = (await readXlsx(FILE))[TAB]!;
    expect(values.slice(1).filter((row) => row[0] !== "")).toHaveLength(22);
  });

  it("has 57 formula cells, only in 'Adresă de e-mail' and 'Prenume', with no stored result", async () => {
    const { values, formulas } = (await readXlsx(FILE))[TAB]!;
    const cells: string[] = [];
    formulas.forEach((row, r) =>
      row.forEach((formula, c) => {
        if (formula !== "") cells.push(`${HEADERS[c]}:${r + 1}`);
      }),
    );
    expect(cells).toHaveLength(57);
    expect(cells.filter((cell) => cell.startsWith("Adresă de e-mail:")).map((cell) => Number(cell.split(":")[1]))).toEqual([
      ...range(44, 73),
      ...range(110, 127),
    ]);
    expect(cells.filter((cell) => cell.startsWith("Prenume:")).map((cell) => Number(cell.split(":")[1]))).toEqual(range(88, 96));
    // Saved without computed results: a formula cell's value is empty in the file.
    formulas.forEach((row, r) => row.forEach((formula, c) => formula !== "" && expect(values[r]?.[c]).toBe("")));
  });

  it("has a first name instead of 'Da' in the consent column of rows 77-93", async () => {
    const { values } = (await readXlsx(FILE))[TAB]!;
    const consent = values.map((row) => row[2] ?? "");
    expect(range(77, 93).every((row) => consent[row - 1]?.startsWith("Prenume"))).toBe(true);
    expect(new Set(consent.slice(1, 31).filter((value) => value !== ""))).toEqual(new Set(["Da"]));
  });

  it("has 4 departments", async () => {
    const { values } = (await readXlsx(FILE))[TAB]!;
    expect(new Set(values.slice(1).map((row) => row[11]).filter((value) => value !== ""))).toEqual(
      new Set(["HR", "EDU", "PR", "TINERET"]),
    );
  });
});
