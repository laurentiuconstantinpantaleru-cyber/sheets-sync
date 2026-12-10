import { describe, expect, it } from "vitest";
import { planTabSync, type KnownRecord, type TabPlan } from "../../src/sync/plan-tab-sync.ts";
import { readTab, ROW_ID_HEADER } from "../../src/sync/read-tab.ts";

const H = ["Nume", "Status", ROW_ID_HEADER];
const before = [
  H,
  ["Ana", "plătit", "AAAAAAAAAA"],
  ["Bogdan", "neplătit", "BBBBBBBBBB"],
  ["Carmen", "plătit", "CCCCCCCCCC"],
  ["Dan", "plătit", "DDDDDDDDDD"],
];

/** The records as they are after a sync of `before`. */
function recordsOf(values: string[][]): KnownRecord[] {
  return readTab(values).rows.map((r) => ({ rowId: r.rowId as string, sheetRowHash: r.rowHash, status: "active" as const }));
}
const issued = new Set(["AAAAAAAAAA", "BBBBBBBBBB", "CCCCCCCCCC", "DDDDDDDDDD"]);

function plan(values: string[][], records = recordsOf(before)): Extract<TabPlan, { kind: "sync" }> {
  const result = planTabSync({ content: readTab(values), records, isIssuedHere: (id) => issued.has(id) });
  if (result.kind !== "sync") throw new Error(`expected a sync plan, got ${result.kind}`);
  return result;
}

describe("planTabSync (D-007, D-009, D-025)", () => {
  it("first sync of a Tab without a Row id column: adds the column after the last header, every row is new", () => {
    const result = plan([["Nume", "Status"], ["Ana", "plătit"], ["Bogdan", "neplătit"]], []);
    expect(result.createIdColumn).toBe(2);
    expect(result.idColumn).toBe(2);
    expect(result.newRows.map((r) => [r.position, r.reason])).toEqual([[2, "new"], [3, "new"]]);
    expect(result.keep).toEqual([]);
  });

  it("a fully sorted Tab: no new rows, no deletions, no conflicts", () => {
    const sorted = [H, before[4]!, before[2]!, before[1]!, before[3]!];
    const result = plan(sorted);
    expect(result.keep.map((k) => k.rowId).sort()).toEqual([...issued].sort());
    expect(result.newRows).toEqual([]);
    expect(result.pendingDeletions).toEqual([]);
    expect(result.conflicts).toEqual([]);
  });

  it("two deleted rows become Pending deletions; the rest keeps syncing", () => {
    const result = plan([H, before[1]!, before[4]!]);
    expect(result.pendingDeletions.sort()).toEqual(["BBBBBBBBBB", "CCCCCCCCCC"]);
    expect(result.keep.map((k) => k.rowId)).toEqual(["AAAAAAAAAA", "DDDDDDDDDD"]);
    expect(result.conflicts).toEqual([]);
  });

  it("a cleared Row id on an unchanged row is a Conflict, gets no new id and is not a Pending deletion", () => {
    const result = plan([H, before[1]!, ["Bogdan", "neplătit", ""], before[3]!, before[4]!]);
    expect(result.conflicts).toEqual([{ kind: "row_id_cleared", position: 3, rowId: "BBBBBBBBBB", foundRowId: null }]);
    expect(result.newRows).toEqual([]);
    expect(result.pendingDeletions).toEqual([]);
  });

  it("a changed Row id on an unchanged row is a Conflict (row_id_changed)", () => {
    const result = plan([H, before[1]!, ["Bogdan", "neplătit", "BBBBBBBBBX"], before[3]!, before[4]!]);
    expect(result.conflicts).toEqual([
      { kind: "row_id_changed", position: 3, rowId: "BBBBBBBBBB", foundRowId: "BBBBBBBBBX" },
    ]);
    expect(result.pendingDeletions).toEqual([]);
  });

  it("an id the app never issued, matching no missing row, is a Conflict (unknown_row_id); the row is not lost", () => {
    const result = plan([...before, ["Elena", "plătit", "ZZZZZZZZZZ"]]);
    expect(result.conflicts).toEqual([{ kind: "unknown_row_id", position: 6, rowId: null, foundRowId: "ZZZZZZZZZZ" }]);
    expect(result.newRows).toEqual([]);
  });

  it("a copied row: the row equal to the last content keeps the id, the copy gets a new one", () => {
    const result = plan([H, ["Ana (copie)", "plătit", "AAAAAAAAAA"], ...before.slice(1)]);
    expect(result.keep.find((k) => k.rowId === "AAAAAAAAAA")?.position).toBe(3);
    expect(result.newRows).toEqual([{ position: 2, reason: "duplicate", duplicateOf: "AAAAAAAAAA" }]);
  });

  it("a copied row where no copy matches the last content: the topmost keeps the id", () => {
    const edited = [H, ["Ana", "anulat", "AAAAAAAAAA"], ...before.slice(2), ["Ana", "restanță", "AAAAAAAAAA"]];
    const result = plan(edited);
    expect(result.keep.find((k) => k.rowId === "AAAAAAAAAA")?.position).toBe(2);
    expect(result.newRows).toEqual([{ position: 6, reason: "duplicate", duplicateOf: "AAAAAAAAAA" }]);
  });

  it("a new row without an id gets a new id", () => {
    const result = plan([...before, ["Elena", "plătit", ""]]);
    expect(result.newRows).toEqual([{ position: 6, reason: "new" }]);
  });

  it("an issued id with no record yet is adopted (the Sheet was written, the Database was not)", () => {
    const records = recordsOf(before).filter((r) => r.rowId !== "DDDDDDDDDD");
    const result = plan(before, records);
    expect(result.keep.find((k) => k.rowId === "DDDDDDDDDD")?.adopt).toBe(true);
    expect(result.keep.find((k) => k.rowId === "AAAAAAAAAA")?.adopt).toBe(false);
  });

  it("a Pending deletion still missing is not reported again; one that reappears stays as it is (Q-017)", () => {
    const records = recordsOf(before).map((r) =>
      r.rowId === "BBBBBBBBBB" || r.rowId === "CCCCCCCCCC" ? { ...r, status: "pending_deletion" as const } : r,
    );
    const result = plan([H, before[1]!, before[3]!, before[4]!], records);
    expect(result.pendingDeletions).toEqual([]);
    expect(result.keep.map((k) => k.rowId)).toContain("CCCCCCCCCC");
  });

  it("a Pending deletion whose Row id reappears is cancelled (D-026)", () => {
    const records = recordsOf(before).map((r) =>
      r.rowId === "CCCCCCCCCC" ? { ...r, status: "pending_deletion" as const } : r,
    );
    const result = plan(before, records);
    expect(result.reactivations).toEqual(["CCCCCCCCCC"]);
    expect(result.pendingDeletions).toEqual([]);
  });

  it("an active record has no reactivation", () => {
    expect(plan(before).reactivations).toEqual([]);
  });

  it("a Row id column that existed and disappeared pauses the Tab (D-011)", () => {
    const result = planTabSync({
      content: readTab([["Nume", "Status"], ["Ana", "plătit"]]),
      records: recordsOf(before),
      isIssuedHere: (id) => issued.has(id),
    });
    expect(result).toEqual({ kind: "paused", reason: "row_id_column_missing" });
  });

  it("an id issued for another Tab is not accepted here", () => {
    const result = planTabSync({
      content: readTab([...before, ["Elena", "plătit", "EEEEEEEEEE"]]),
      records: recordsOf(before),
      isIssuedHere: (id) => issued.has(id), // EEEEEEEEEE was issued elsewhere
    });
    expect(result.kind === "sync" && result.conflicts.map((c) => c.kind)).toEqual(["unknown_row_id"]);
  });
});
