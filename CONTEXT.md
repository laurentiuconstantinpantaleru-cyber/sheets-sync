# CONTEXT — sheets-sync vocabulary

<!-- graffino-agentic:begin v1 -->
> The approved terms for this project. Use each term exactly as defined, in the part
> of speech given. Never swap in a synonym; never use a word on an _Avoid_ line.
<!-- graffino-agentic:end -->

**Sheet** (noun) — the organization's Google Sheet that people keep editing.
_Avoid_: spreadsheet, workbook, Excel

**Database** (noun) — the app's own MySQL database.
_Avoid_: DB store, backend data

**Sync** (verb / noun) — copy changes in both directions between the Sheet and the Database.
_Avoid_: import, export, mirror

**Sync run** (noun) — one execution of the Sync, the unit that can be rolled back.
_Avoid_: job, batch, pass

**Conflict** (noun) — a change on the Sheet and a change in the Database that cannot both apply.
_Avoid_: collision, clash

**Conflict queue** (noun) — the list of Conflicts waiting for a person to resolve them.
_Avoid_: inbox, review list

**Schema drift** (noun) — a change to the Sheet's columns that no longer matches what the app expects.
_Avoid_: column mismatch, layout change

**Rollback** (noun) — undoing the changes of one Sync run.
_Avoid_: revert, undo

**Form** (noun) — an app screen for entering or editing data, with validation.
_Avoid_: editor, input page

**Role** (noun) — a set of permissions a user has in the app (which roles: Q-009).
_Avoid_: group, profile

**Report** (noun) — a read-only view of the data, produced by the app.
_Avoid_: dashboard, export

**Tab** (noun) — one sheet tab that the app syncs. One Sheet has several Tabs.
_Avoid_: worksheet, page

**Column mapping** (noun) — the saved link between a Tab's header and the app's fields.
_Avoid_: schema, binding

**Gap** (noun) — one or more fully empty rows in a Tab, followed by a row with content (D-028).
_Avoid_: blank line, hole

**Table end** (noun) — where a Tab's table stops, confirmed by a person as a number of Gaps inside the table (D-028).
_Avoid_: last row, range end

**Row id** (noun) — the app-generated id in the Sheet's id column that identifies a row (D-007).
_Avoid_: row number, key

**Snapshot** (noun) — the state of a Tab recorded at a Sync run, with a hash per row and per cell.
_Avoid_: backup, copy

**Pending deletion** (noun) — a record whose Row id disappeared from the Sheet, waiting for a person to confirm (D-009).
_Avoid_: soft delete, missing row

**Remap** (verb / noun) — change the Column mapping after Schema drift (D-011).
_Avoid_: re-link, fix columns

**Import report** (noun) — the quality report of the first import: invalid values, duplicates, empty rows, rows with content outside the table (D-028).
_Avoid_: audit, data check

**Normalization** (noun) — turning the variants of one value into a single value, after a person confirms it.
_Avoid_: cleanup, fix

**Validation note** (noun) — a note the app writes on a Sheet cell to show the app's validation rule.
_Avoid_: comment, hint

**Sheet editor** (noun) — a person who edits the Sheet and has no app account (D-008).
_Avoid_: contributor, guest

## Interface terms (Romanian)
The interface uses these words for the terms above; never a synonym.

| Term | Romanian (UI) |
|---|---|
| Sheet | Sheet |
| Tab | Tab |
| Sync | Sincronizare / a sincroniza |
| Sync run | Rulare de sincronizare |
| Conflict | Conflict |
| Conflict queue | Coada de conflicte |
| Schema drift | Schimbare de structură |
| Rollback | Anulare a rulării |
| Form | Formular |
| Role | Rol |
| Report | Raport |
| Column mapping | Maparea coloanelor |
| Row id | Id rând |
| Snapshot | Instantaneu |
| Pending deletion | Ștergere în așteptare |
| Remap | Remapare |
| Import report | Raport de import |
| Normalization | Normalizare |
| Validation note | Notă de validare |
| Sheet editor | Editor de sheet |
