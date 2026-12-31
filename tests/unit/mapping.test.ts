import { describe, expect, it } from "vitest";
import { validateMapping } from "../../src/sync/mapping.ts";

describe("validateMapping (D-029, D-031)", () => {
  it("accepts headers mapped to distinct snake_case fields", () => {
    expect(validateMapping({ tab: "Membri", columns: { Nume: "last_name", "Departamentul:": "department" } })).toEqual([]);
  });

  it("refuses the identity-document columns, however they are spelled", () => {
    const errors = validateMapping({ tab: "Membri", columns: { Nume: "last_name", CNP: "cnp", "Data nașterii": "birth_date" } });
    expect(errors).toEqual([
      'Column "CNP" is never mapped (D-029).',
      'Column "Data nașterii" is never mapped (D-029).',
    ]);
  });

  it("refuses two headers mapped to the same field, a field name that is not snake_case, and no columns", () => {
    expect(validateMapping({ tab: "Membri", columns: { Nume: "name", Prenume: "name" } })).toEqual([
      'Field "name" is mapped twice.',
    ]);
    expect(validateMapping({ tab: "Membri", columns: { Nume: "Last Name" } })).toEqual([
      'Field "Last Name" must be snake_case (a-z, 0-9, _).',
    ]);
    expect(validateMapping({ tab: "Membri", columns: {} })).toEqual(["The mapping has no columns."]);
    expect(validateMapping({ tab: "", columns: { Nume: "last_name" } })).toEqual(["The mapping names no Tab."]);
  });

  it("refuses the Row id column", () => {
    expect(validateMapping({ tab: "Membri", columns: { "ID sync (nu modificați)": "row_id" } })).toEqual([
      'Column "ID sync (nu modificați)" is the Row id column, never mapped.',
    ]);
  });
});
