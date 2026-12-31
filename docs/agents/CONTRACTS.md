# Contracts — sheets-sync

<!-- graffino-agentic:begin v1 -->
> Promises across a boundary. **Provided:** this repo owns the contract; the text
> lives here only. **Consumed:** a link to the provider's entry plus the fields this
> repo relies on. **External:** what we rely on from a third-party service.
> Changing a provided contract is a PROPOSAL (AGENTS.md → The gate) and the plan
> lists the consumers' files too. Status: `approved` · `proposed` · `superseded-by`.
<!-- graffino-agentic:end -->

## Index

---

## Provided

None yet.

## Consumed

None yet.

## External

### Google Sheets API · the organization's sheet
- **Interface:** Sheets API v4 through `@googleapis/sheets` (D-015), service account with the `spreadsheets` scope (D-005, D-016). Calls: `spreadsheets.get` (Tab titles, `sheetId`, column count), `values.get` (whole Tab with `FORMULA`, then `FORMATTED_VALUE`, then `FORMULA` again, a formula cell read as empty (D-030); one column with `FORMATTED_VALUE` and `majorDimension: COLUMNS`), `values.batchUpdate` (`RAW`, at most 200 cells per request), `spreadsheets.batchUpdate` (`appendDimension`, `addProtectedRange` with `warningOnly`) (D-027). Authentication: `auth.JWT` with the key file.
- **We rely on:** `values.get` returning rows of strings and trimming trailing empty rows and cells; `RAW` writes storing text unparsed; quoted Tab names in A1 notation (`'Tab'!C2`, apostrophes doubled). Columns: Q-011. Row identity: D-007, D-025.
- **Known quirks:** people edit the Sheet at any time (D-002); its columns can change (schema drift); writing outside a Tab's grid fails, so the grid is widened first; there is no conditional write, so the Row id column is re-read just before writing; quotas (per minute) answer 429, retried with backoff and `Retry-After` (D-027); `FORMULA` returns a formula as text starting with `=` and other cells as their values (numbers as numbers); the Sheet's own formulas can join columns the app never syncs (D-029, D-030).
- **Evidence:** `src/google/google-sheet.ts`, `src/google/client.ts`, `tests/unit/google/`; manual run against the test Sheet (2026-12-10 to 2026-12-31, stopped by the user): verified on the real API: authentication with `auth.JWT`, the Row id column created after the last header and protected with `warningOnly`, ids written with `RAW` (9 in Membri, 6 in Evenimente, none on empty rows), a run without changes and a run after sorting Membri changed nothing. Not run on the real API: deleted rows, a copied row, a cleared id, Undo of a deletion; they are covered by `tests/integration/run-sync.test.ts` on the in-memory Sheet and move to the manual run on the association's Sheet. Observed: `FORMATTED_VALUE` follows each cell's own display format, and values Google typed on import read as shown (Q-018); a protected range on the Tab whose `sheetId` is 0 comes back without `sheetId` (the app does not read it back).
