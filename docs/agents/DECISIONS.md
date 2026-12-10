# Decisions — sheets-sync

<!-- graffino-agentic:begin v1 -->
> Constraints the code must obey. Status: `approved` (obey) · `proposed` (do not
> build on it) · `superseded-by <ID>` (kept to explain old code).
> Adding or changing an entry needs the user's OK (AGENTS.md → The gate).
<!-- graffino-agentic:end -->

## Index
- D-001 · Sync is bidirectional between the Google Sheet and the app's MySQL database
- D-002 · The Google Sheet stays editable by people; the app never takes it over
- D-003 · The app is written in Node.js / TypeScript
- D-004 · Conflict policy is configurable per tab; the default is "ask a person"
- D-005 · The app authenticates to Google with a service account, no OAuth
- D-006 · A sync runs every 5 minutes, and on demand by a sync administrator
- D-007 · Row identity is an app-generated id column in the sheet, never the row number
- D-008 · Four roles: sheet editor, user, sync administrator, admin
- D-009 · A row id missing from the sheet becomes a pending deletion; the rest of the tab keeps syncing
- D-010 · Rollback restores only unchanged cells, runs as a new sync run, and is done by a sync administrator or an admin
- D-011 · Columns are mapped by header; schema drift pauses only the affected tab until a remap is confirmed
- D-012 · The app runs as its own Docker Compose project on the user's existing EC2 server, behind the existing Caddy

---

## D-001 · Sync is bidirectional between the Google Sheet and the app's MySQL database
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Changes flow both ways: sheet → MySQL and MySQL → sheet. The app owns its MySQL database.
- **Why:** The project brief (catalog project P53) asks for a two-way sync, not a one-way import or export.
- **Rejected:** One-way import or export (not what the project asks for).
- **Evidence:** user answer at setup, 2026-12-10 (no code yet)
- **Source:** user · confidence high

## D-002 · The Google Sheet stays editable by people; the app never takes it over
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** People keep editing the sheet directly. The app must cope with those edits (conflict queue, schema-drift detection), never lock or replace the sheet.
- **Why:** The organization keeps working in the sheet; the app adds to it.
- **Rejected:** none recorded.
- **Evidence:** user answer at setup, 2026-12-10 (no code yet)
- **Source:** user · confidence high

## D-003 · The app is written in Node.js / TypeScript
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Application code is TypeScript on Node.js. Framework, package manager and test runner: Q-003.
- **Why:** Chosen by the user at setup.
- **Rejected:** Python, PHP / Laravel (offered at setup, not chosen).
- **Evidence:** user answer at setup, 2026-12-10 (no code yet)
- **Source:** user · confidence high

## D-004 · Conflict policy is configurable per tab; the default is "ask a person"
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Each tab has a conflict policy: sheet wins, app wins, or ask a person. The default is "ask a person": the conflict goes to the conflict queue in the UI. A conflict is never resolved by a silent overwrite.
- **Why:** The brief asks for explicit, configurable conflict resolution with a conflict queue (Q-002).
- **Rejected:** Silent overwrite (last write wins without a record).
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high

## D-005 · The app authenticates to Google with a service account, no OAuth
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** The app uses a service account. Its JSON key stays outside the repo and reaches the app through an environment variable (name: Q-004). The sheet is shared with the service account's address.
- **Why:** Chosen by the user (Q-004); sheet editors need no app account.
- **Rejected:** User OAuth.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high

## D-006 · A sync runs every 5 minutes, and on demand by a sync administrator
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** A scheduled sync runs every 5 minutes. A sync administrator can also start a sync on demand.
- **Why:** The brief asks for scheduled and on-demand sync (Q-005).
- **Rejected:** none recorded.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high

## D-007 · Row identity is an app-generated id column in the sheet, never the row number
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** The app generates a short UUID per row and writes it into an id column in the sheet. A row without an id is a new row. An id that disappears from the sheet goes to confirmation; it is never deleted automatically.
- **Why:** The brief requires identity that survives sorting and deleted rows (Q-006).
- **Rejected:** Row number as identity.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high

## D-008 · Four roles: sheet editor, user, sync administrator, admin
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** The roles are sheet editor (no account in the app), user, sync administrator and admin. What each role may see and edit: Q-009.
- **Why:** Listed in the brief (Q-009).
- **Rejected:** none recorded.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high

## D-009 · A row id missing from the sheet becomes a pending deletion; the rest of the tab keeps syncing
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** When an id disappears from the sheet (D-007), its record stays in the database, marked as a pending deletion, until a person confirms. The other rows of the tab keep syncing. Confirmed: the record is deleted (and the deletion is logged in the sync run). Rejected: the app writes the row back to the sheet with the same id. A sync administrator or an admin may confirm or reject.
- **Why:** The brief asks whether two missing rows are a deletion or a mistake, with a rule and a confirmation; one missing row must not stop the whole tab.
- **Rejected:** Stopping the whole tab's sync until the deletion is confirmed.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-010 · Rollback restores only unchanged cells, runs as a new sync run, and is done by a sync administrator or an admin
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Rolling back a sync run restores a cell only if its current value is still the value that run wrote. A cell changed since then becomes a conflict in the conflict queue (never a silent overwrite, D-004). The rollback is itself a new sync run, with its own log, so it can be rolled back too, and its writes to the sheet start from a known snapshot version. Any sync run can be rolled back, not only the last one. Only a sync administrator or an admin may start a rollback.
- **Why:** The brief asks that any sync run can be undone, with a log, and that nothing is written to the sheet without a known starting snapshot.
- **Rejected:** Restoring every cell regardless of later edits; rollback limited to the last sync run.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-011 · Columns are mapped by header; schema drift pauses only the affected tab until a remap is confirmed
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** The column mapping uses the header text, not the column position.
  - Moved column (same header): followed automatically, logged, no pause.
  - Renamed column: the tab pauses in both directions; the app proposes a remap, matching the column's content against the last snapshot.
  - Deleted mapped column: the tab pauses; a person remaps it or disables the field. Its values stay in the database.
  - New column: a schema drift notice, no pause (no mapped field is affected).
  - The id column (D-007) renamed or deleted: the tab pauses.
  Only the affected tab pauses; other tabs keep syncing. A sync administrator or an admin confirms the remap; the tab then resumes.
- **Why:** The brief asks that schema drift is detected, the affected sync stops, a remap is proposed and no data is lost.
- **Rejected:** Mapping by column position; pausing every tab on any drift.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-012 · The app runs as its own Docker Compose project on the user's existing EC2 server, behind the existing Caddy
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:**
  - Host: the user's existing AWS EC2 server (Ubuntu 24.04, t3.small, 2 GB RAM), shared with another project of the user.
  - A separate Docker Compose project with its own MySQL container and its own volume. No link to the other project's database, network or volumes.
  - Served at `sync.up-time.dev`. The existing Caddy reverse-proxies it and provides HTTPS. The user adds the DNS record.
  - Deploy: GitHub Actions over SSH, secrets in the GitHub environment `production`. No secret in the repo or in logs.
  - The service account's JSON key (D-005) lives only on the server, outside the repo, mounted read-only into the container.
  - Agents have no SSH access: the user runs every command on the server.
  - Memory: each container has a memory limit, and the server has swap (sizes: in the plan, after the user measures current usage).
- **Why:** The brief's sync must run at least 10 days continuously (D-006: every 5 minutes); the user already runs this setup for an earlier project (Q-008).
- **Rejected:** Running on the user's own computer (the sync stops when it is off); a hosting platform.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10
