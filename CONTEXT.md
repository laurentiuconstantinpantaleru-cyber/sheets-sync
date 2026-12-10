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
