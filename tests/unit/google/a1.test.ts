import { describe, expect, it } from "vitest";
import { columnLetter, columnRange, cellRange } from "../../../src/google/a1.ts";

describe("A1 notation", () => {
  it.each([[0, "A"], [1, "B"], [25, "Z"], [26, "AA"], [27, "AB"], [51, "AZ"], [52, "BA"], [701, "ZZ"], [702, "AAA"]])(
    "column %i is %s",
    (index, letter) => expect(columnLetter(index)).toBe(letter),
  );

  it("quotes the Tab name and doubles its apostrophes", () => {
    expect(columnRange("Membri", 2)).toBe("'Membri'!C:C");
    expect(cellRange("Lista lui Ion's", 2, 27)).toBe("'Lista lui Ion''s'!AB2");
  });

  it("refuses a negative column", () => {
    expect(() => columnLetter(-1)).toThrow();
  });
});
