import { describe, expect, it } from "vitest";
import { decideTable } from "../../src/sync/table-end.ts";

const gap = (from: number, to: number, rowsAfter: number) => ({ from, to, rowsAfter });

describe("decideTable (D-028)", () => {
  it("reads the whole Tab when it has no gaps and nothing was confirmed", () => {
    expect(decideTable([], null)).toEqual({ kind: "read" });
  });

  it("stops a Tab with gaps until a person confirms its end", () => {
    expect(decideTable([gap(32, 43, 30)], null)).toEqual({ kind: "paused", reason: "table_end_unconfirmed", gaps: [gap(32, 43, 30)] });
  });

  it("reads to the confirmed end while the number of gaps is the one confirmed", () => {
    expect(decideTable([gap(33, 43, 30)], { gapsInside: 0, gapsTotal: 1 })).toEqual({ kind: "read", gapsInside: 0 });
  });

  it("stops the Tab again when the number of gaps changed since the confirmation", () => {
    const now = [gap(10, 10, 21), gap(32, 43, 30)];
    expect(decideTable(now, { gapsInside: 0, gapsTotal: 1 })).toEqual({ kind: "paused", reason: "gaps_changed", gaps: now });
    expect(decideTable([], { gapsInside: 0, gapsTotal: 1 })).toEqual({ kind: "paused", reason: "gaps_changed", gaps: [] });
  });
});
