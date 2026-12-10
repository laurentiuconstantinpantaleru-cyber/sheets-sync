import { describe, expect, it } from "vitest";
import { generateRowId, newRowIds, ROW_ID_PATTERN } from "../../src/sync/row-id.ts";

/** A byte source that returns the given bytes, then zeros. */
const bytes = (...values: number[]) => {
  const queue = [...values];
  return (n: number) => {
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = queue.shift() ?? 0;
    return out;
  };
};

describe("Row ids (D-025)", () => {
  it("are 10 characters of Crockford base32", () => {
    const id = generateRowId();
    expect(id).toMatch(ROW_ID_PATTERN);
    expect(id).toHaveLength(10);
    expect(ROW_ID_PATTERN.test("ABCDEFGHJK")).toBe(true);
    for (const bad of ["ABCDEFGHJI", "abcdefghjk", "ABCDEFGHJ", "ABCDEFGHJKL", "ABCDEFGHJU"]) {
      expect(ROW_ID_PATTERN.test(bad)).toBe(false);
    }
  });

  it("use 5 bits of each random byte", () => {
    expect(generateRowId(bytes(0, 1, 31, 32, 33, 0, 0, 0, 0, 255))).toBe("01Z01000" + "0Z");
  });

  it("are distinct over 100,000 draws", () => {
    const ids = new Set(Array.from({ length: 100_000 }, () => generateRowId()));
    expect(ids.size).toBe(100_000);
  });

  it("skip an id that was already issued, and never give the same id twice in one batch", () => {
    // The source would give "0000000000" three times, then "1111111111".
    const random = bytes(...new Array(30).fill(0), ...new Array(10).fill(1), ...new Array(10).fill(2));
    const issued = new Set(["0000000000"]);
    expect(newRowIds(2, (id) => issued.has(id), random)).toEqual(["1111111111", "2222222222"]);
  });
});
