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
- D-006 · A sync runs every 5 minutes, and on demand by a sync administrator or an admin
- D-007 · Row identity is an app-generated id column in the sheet, never the row number
- D-008 · Four roles: sheet editor, user, sync administrator, admin
- D-009 · A row id missing from the sheet becomes a pending deletion; the rest of the tab keeps syncing
- D-010 · Rollback restores only unchanged cells, runs as a new sync run, and is done by a sync administrator or an admin
- D-011 · Columns are mapped by header; schema drift pauses only the affected tab until a remap is confirmed
- D-012 · The app runs as its own Docker Compose project on the user's existing EC2 server, behind the existing Caddy
- D-013 · The interface is in Romanian and English; Romanian is the default
- D-014 · One organization, one Sheet, several synced tabs; the app writes only mapped columns
- D-015 · Stack: Fastify + Eta, npm, Vitest with a FakeClock, MySQL 8.4 via mysql2 with numbered SQL migrations, googleapis
- D-016 · Google configuration comes from environment variables checked at startup: GOOGLE_APPLICATION_CREDENTIALS and GOOGLE_SHEET_ID
- D-017 · App users sign in with email and password; only an admin creates accounts
- D-018 · What each role may do in the app's own functions; one role per account
- D-019 · The read-only sync slice stores a Snapshot per Tab per Sync run; records with identity come with the id write-back
- D-020 · Configuration variable names for MySQL and the server
- D-021 · Lint is ESLint with typescript-eslint plus `tsc --noEmit`; no Prettier
- D-022 · `GET /health` checks the Database and answers 503 without details when it is unreachable
- D-024 · MySQL connections use caching_sha2_password with allowPublicKeyRetrieval; MySQL is never reachable from outside
- D-025 · The Row id column is the last column of each synced Tab, headed "ID sync (nu modificați)", protected with a warning
- D-026 · A Pending deletion whose Row id reappears in the Sheet is cancelled automatically and logged
- D-027 · The Google adapter reads FORMATTED_VALUE, writes RAW in batches of 200 cells, and retries 429/5xx with backoff
- D-028 · A Tab's table ends where a person confirmed it, counted in gaps of empty rows
- D-029 · The association's identity-document columns are never mapped and never synced
- D-030 · A cell that holds a formula is never read
- D-031 · A Tab with a saved Column mapping keeps only its mapped columns; a Tab without one keeps every column except D-029's

---

## D-001 · Sync is bidirectional between the Google Sheet and the app's MySQL database
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Changes flow both ways: sheet → MySQL and MySQL → sheet. The app owns its MySQL database.
- **Why:** The project brief (catalog project P53) asks for a two-way sync, not a one-way import or export.
- **Rejected:** One-way import or export (not what the project asks for).
- **Evidence:** user answer at setup, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-002 · The Google Sheet stays editable by people; the app never takes it over
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** People keep editing the sheet directly. The app must cope with those edits (conflict queue, schema-drift detection), never lock or replace the sheet.
- **Why:** The organization keeps working in the sheet; the app adds to it.
- **Rejected:** none recorded.
- **Evidence:** user answer at setup, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-003 · The app is written in Node.js / TypeScript
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Application code is TypeScript on Node.js. Framework, package manager and test runner: D-015.
- **Why:** Chosen by the user at setup.
- **Rejected:** Python, PHP / Laravel (offered at setup, not chosen).
- **Evidence:** user answer at setup, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-004 · Conflict policy is configurable per tab; the default is "ask a person"
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Each tab has a conflict policy: sheet wins, app wins, or ask a person. The default is "ask a person": the conflict goes to the conflict queue in the UI. A conflict is never resolved by a silent overwrite.
- **Why:** The brief asks for explicit, configurable conflict resolution with a conflict queue (Q-002).
- **Rejected:** Silent overwrite (last write wins without a record).
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-005 · The app authenticates to Google with a service account, no OAuth
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** The app uses a service account. Its JSON key stays outside the repo and reaches the app through an environment variable (name: D-016). The sheet is shared with the service account's address.
- **Why:** Chosen by the user (Q-004); sheet editors need no app account.
- **Rejected:** User OAuth.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-006 · A sync runs every 5 minutes, and on demand by a sync administrator or an admin
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** A scheduled sync runs every 5 minutes. A sync administrator or an admin can also start a sync on demand (D-018).
- **Why:** The brief asks for scheduled and on-demand sync (Q-005); the admin was added with Q-009 (2026-12-10).
- **Rejected:** none recorded.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-007 · Row identity is an app-generated id column in the sheet, never the row number
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** The app generates a short UUID per row and writes it into an id column in the sheet. A row without an id is a new row. An id that disappears from the sheet goes to confirmation; it is never deleted automatically.
- **Why:** The brief requires identity that survives sorting and deleted rows (Q-006).
- **Rejected:** Row number as identity.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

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
- **Note:** A row whose Row id cell was cleared but whose row is still there is a Conflict, not a Pending deletion (D-025).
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
  - Memory (measured 2026-12-10: 716 MiB available, the other project uses ~670 MiB; no swap at that measurement):
    - The server has a 2 GB swap file, kept after restart, `vm.swappiness=10`. Active since 2026-12-10 (the user set it up).
    - P53's MySQL is tuned for low memory: `innodb_buffer_pool_size=64M`, `performance_schema=OFF`, `max_connections=20` and small caches; expected ~150–220 MiB.
    - `mem_limit` per container: MySQL 384m, web 256m, sync worker 256m (P53 total at most 896 MiB; expected ~350–450 MiB). Node processes set `--max-old-space-size` below their limit (192 MB).
- **Why:** The brief's sync must run at least 10 days continuously (D-006: every 5 minutes); the user already runs this setup for an earlier project (Q-008). A separate MySQL keeps the two projects independent; with tuning and swap it fits in the 716 MiB available.
- **Rejected:** Running on the user's own computer (the sync stops when it is off); a hosting platform; a separate database and user inside the other project's MySQL (saves ~150–200 MiB, but couples restarts, upgrades, backups, the MySQL version and load between the projects, and needs a shared Docker network).
- **Evidence:** user answer and server measurements, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-013 · The interface is in Romanian and English; Romanian is the default
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** The interface is available in Romanian and English. Romanian is the default. Each user picks a language from a menu; the choice is saved in their account. Validation notes in the Sheet use the default language. Server logs stay in English. Interface words follow CONTEXT.md → Interface terms.
- **Why:** Answered in the scope interview, 2026-12-10.
- **Rejected:** Romanian only; English only.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-014 · One organization, one Sheet, several synced tabs; the app writes only mapped columns
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** One installation serves one organization and one Sheet, with several synced tabs. The app writes only mapped columns; it never changes unmapped columns, formulas, formatting or comments. The exceptions are the validation notes and the Row id column: its header, its cells (D-007) and its warning-only protection (D-025).
- **Why:** Answered in the scope interview (out of scope 2, 6, 9), 2026-12-10; the brief asks for picking tabs and ranges.
- **Rejected:** Several organizations or Sheets per installation; syncing formulas, formatting or comments.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-015 · Stack: Fastify + Eta, npm, Vitest with a FakeClock, MySQL 8.4 via mysql2 with numbered SQL migrations, googleapis
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:**
  - Node.js LTS (exact version pinned when the project is scaffolded) and TypeScript in strict mode (D-003).
  - Web: Fastify; pages rendered on the server with Eta, with `autoEscape` on.
  - Package manager: npm; `package-lock.json` is committed.
  - Tests: Vitest. Everything that depends on time (the 5-minute schedule, retries, backoff) takes an injectable clock, so tests use a FakeClock instead of real time.
  - Database: MySQL 8.4 through `mysql2`, parameterized queries only (no SQL built by string concatenation). Schema changes are numbered SQL migration files (`0001_...`, `0002_...`).
  - Google Sheets: the official `@googleapis/sheets` package (the Sheets-only part of the `googleapis` family, 0.8 MB instead of 246 MB; changed with the Google adapter plan, 2026-12-10), with the service account (D-005).
  - Local development: MySQL runs in Docker Compose.
- **Why:** The user's answer to Q-003.
- **Rejected:** none recorded.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-016 · Google configuration comes from environment variables checked at startup: GOOGLE_APPLICATION_CREDENTIALS and GOOGLE_SHEET_ID
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:**
  - `GOOGLE_APPLICATION_CREDENTIALS`: path to the service account's JSON key file (D-005), the file mounted read-only on the server (D-012). `googleapis` reads it natively.
  - `GOOGLE_SHEET_ID`: the ID of the one Sheet (D-014). Changed through configuration and a restart, never from the interface. Tabs and the column mapping stay in the app.
  - Configuration is read and checked once at startup. A missing variable stops the app with a message that names the variable and never prints its value.
  - Local: values in a `.env` file that git ignores; `.env.example` is committed with the names only. The test sheet's ID lives only in the local `.env`.
  - Production: values come from the GitHub environment `production` secrets into the Compose environment file on the server (D-012).
- **Why:** The user's answer to Q-004.
- **Rejected:** none recorded.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-017 · App users sign in with email and password; only an admin creates accounts
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:**
  - Email and password. Passwords are stored only as argon2id hashes (`argon2` package).
  - Only an admin creates accounts, in the app; no self-registration. Sheet editors have no account (D-008).
  - The first admin is created by a command the user runs on the server.
  - Forgotten password: an admin sets a temporary password; the user must change it at the next sign-in. The app sends no email.
  - Sessions are stored server-side in MySQL; the browser gets an `HttpOnly`, `Secure`, `SameSite=Lax` cookie. A session expires after 7 days of inactivity; signing out deletes it on the server.
  - After 5 wrong passwords in a row, the account is locked for 15 minutes.
- **Why:** The user's answer to Q-012.
- **Rejected:** Sign-in with Google (needs OAuth and a Google account per user).
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-018 · What each role may do in the app's own functions; one role per account
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Each account has exactly one role (D-008). Sheet editors have no account.

  | Action | user | sync administrator | admin |
  |---|---|---|---|
  | See sync status and the history of sync runs | yes | yes | yes |
  | See and edit records through forms (which fields: Q-009 / Q-011) | yes | yes | yes |
  | Start a sync on demand (D-006) | no | yes | yes |
  | See and resolve the conflict queue | no | yes | yes |
  | Confirm or reject pending deletions and remaps, roll back a sync run (D-009, D-010, D-011) | no | yes | yes |
  | Choose tabs, the column mapping and each tab's conflict policy (D-004) | no | yes | yes |
  | Create accounts, assign roles, reset passwords (D-017) | no | no | yes |

  The sync run's log records which account took each sync-administration action.
- **Why:** The user's answer to the part of Q-009 that does not depend on the organization.
- **Rejected:** none recorded.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-019 · The read-only sync slice stores a Snapshot per Tab per Sync run; records with identity come with the id write-back
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:**
  - Until the app can write Row ids into the Sheet (D-007), a sync only reads: each Tab is stored as a Snapshot of the Sync run, with its cells keyed by header, the row's position, a hash per row and per cell, and the Row id if the Sheet already has one (otherwise `NULL`).
  - The position is information, never identity. No records are created from a Snapshot yet.
  - Values are stored exactly as read; no Normalization (Q-015).
  - The row hash is computed over header–value pairs sorted by header, so a moved column (D-011) does not change it.
  - A whole Sync run is written in one transaction; on error nothing is saved and the run is marked failed.
- **Why:** Saving records without being able to write their ids back would duplicate them on the next run; the brief requires idempotent sync and Snapshots with hashes.
- **Rejected:** Fixture copies with a pre-filled id column (simulates a write-back that does not exist yet).
- **Evidence:** user answer (foundation plan), 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-020 · Configuration variable names for MySQL and the server
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:**
  - `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` (the same names the MySQL image reads, so one `.env` serves the app and Docker Compose), and `PORT`.
  - The app checks at startup, like D-016, only the variables it reads: `PORT` and the `MYSQL_*` connection variables. `MYSQL_ROOT_PASSWORD` is read only by Docker Compose and never given to the app. The Google variables (D-016) become required when the app first reads them (the Google client); until then they appear only in `.env.example`.
- **Why:** Approved with the foundation plan.
- **Rejected:** none recorded.
- **Evidence:** user answer (foundation plan), 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-021 · Lint is ESLint with typescript-eslint plus `tsc --noEmit`; no Prettier
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** `npm run lint` runs ESLint (flat config, `typescript-eslint`) and `tsc --noEmit`. No formatter is added.
- **Why:** Approved with the foundation plan.
- **Rejected:** Prettier (not asked for).
- **Evidence:** user answer (foundation plan), 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-022 · `GET /health` checks the Database and answers 503 without details when it is unreachable
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** `GET /health` answers 200 `{"status":"ok"}` when the Database answers a ping, and 503 `{"status":"error"}` otherwise. The response never contains the error's message.
- **Why:** Approved with the foundation plan.
- **Rejected:** none recorded.
- **Evidence:** user answer (foundation plan), 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-024 · MySQL connections use caching_sha2_password with allowPublicKeyRetrieval; MySQL is never reachable from outside
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:**
  - The app's pool and the migration connection set `allowPublicKeyRetrieval: true`, so `mysql2` can authenticate with MySQL 8.4's default `caching_sha2_password` without TLS.
  - Condition, local: the MySQL port is published only on `127.0.0.1` (`127.0.0.1:3308:3306` in `docker-compose.yml`), never on all interfaces.
  - Condition, production: the MySQL port is not published at all; the app talks to MySQL only over the internal Docker network (D-012).
  - If either condition must ever change, switch to TLS first.
- **Why:** Without it the first connection fails (`PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`); the user chose this over TLS, 2026-12-10.
- **Rejected:** TLS with MySQL's generated certificate (more setup in Compose, locally and on the server); `mysql_native_password` (disabled by default and deprecated in 8.4).
- **Evidence:** user answer, 2026-12-10; `src/db/pool.ts`, `src/db/migrate.ts`
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-025 · The Row id column is the last column of each synced Tab, headed "ID sync (nu modificați)", protected with a warning
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:**
  - Each synced Tab has a Row id column (D-007) as its last column, with the header `ID sync (nu modificați)`.
  - The app creates the column itself if it is missing, after the last column with a header.
  - The Row id is generated by the app: short, random, unique. An id is never reused.
  - The column is protected with "warning on edit" (a protected range with `warningOnly`), not a full lock.
  - If someone deletes or changes a Row id, the row is not lost: it goes to the Conflict queue for a person.
  - Rows copied with the same Row id (duplicates): the first keeps the id, the others get new ids, and this is written to the Sync run's log.
  - Clarified with the Row id slice plan (2026-12-10, the user):
    - "Creates it if missing" applies only to a Tab that never had a Row id column (no records yet). A Row id column that existed and disappeared pauses the Tab (D-011).
    - "First" among duplicates: the row whose content equals the last content seen in the Sheet for that id; if none or several match, the topmost row.
    - A deleted Row id is told apart from a deleted row by content: a row without an id whose content equals the last content of a missing id is a Conflict (`row_id_cleared`) and gets no new id; a whole row gone is a Pending deletion (D-009). An id the app never issued for this Tab is a Conflict (`row_id_changed` when its content matches a missing id, otherwise `unknown_row_id`).
    - Format: 10 characters of Crockford base32 (no I, L, O, U), 50 random bits. Issued ids are recorded and never issued again.
    - The header is recognized only by exact match, diacritics included.
- **Why:** The user's answer to Q-016.
- **Rejected:** none recorded.
- **Evidence:** user answer, 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-026 · A Pending deletion whose Row id reappears in the Sheet is cancelled automatically and logged
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** When the Row id of a Pending deletion (D-009) is in the Sheet again (for example someone used Undo), the Pending deletion is cancelled: the record goes back to `active` and the Sync run's log records it. No person needs to confirm.
- **Why:** The user's answer to Q-017.
- **Rejected:** Keeping the Pending deletion until a person decides.
- **Evidence:** user answer, 2026-12-10
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-027 · The Google adapter reads FORMATTED_VALUE, writes RAW in batches of 200 cells, and retries 429/5xx with backoff
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:**
  - Reads use `values.get` with `FORMATTED_VALUE` (the text a person sees). Writes use `valueInputOption: RAW`, so a Row id is never parsed (e.g. into a number).
  - Row id cells are written with `values.batchUpdate`, at most 200 cells per request.
  - A new Row id column outside the Tab's grid is added first (`appendDimension`); its protection is an `addProtectedRange` with `warningOnly: true` (D-025).
  - Requests are retried on 429, 500, 502, 503, 504 and network errors: exponential backoff with jitter from 1 s, capped at 32 s, at most 6 attempts; `Retry-After` is honoured. 400, 403 and 404 are not retried.
  - Until the app chooses Tabs itself, `npm run sync:sheet -- <Tab> ...` names them.
  - The test against the real test Sheet is manual and not part of `npm test`.
- **Why:** Approved with the Google adapter plan, 2026-12-10.
- **Rejected:** `USER_ENTERED` writes (would parse ids).
- **Evidence:** user answer (plan), 2026-12-10
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-028 · A Tab's table ends where a person confirmed it, counted in gaps of empty rows
- **Status:** approved
- **Date:** 2026-12-31
- **Rule:**
  - A gap is one or more consecutive fully empty rows followed by a row with content. Empty rows at the end of a Tab are not a gap.
  - A Tab without gaps: the table is the whole Tab, nothing to confirm.
  - A Tab with gaps and no confirmation: the Tab stops (like D-011). Nothing is written; the log lists each gap (its rows) and how many rows with content follow it, without their values. The other Tabs keep syncing.
  - A sync administrator or an admin confirms how many gaps lie inside the table (0, 1, 2, …). The table runs from the header to the next gap; nothing below it is read, gets a Row id or is saved. Until the screen exists, the confirmation is a command, recorded in the log.
  - Empty rows inside the table are skipped and counted (the Import report, brief line 15).
  - Every run that reads the Tab logs the rows with content below the table's end (`rows_outside_table`: how many, and their row ranges, never their values), so no row with data is left out without anyone knowing; the Import report will show them too. The user's request, 2026-12-31.
  - Every run counts the gaps of the whole Tab again. When the number differs from the one at confirmation (an empty row left by mistake, or new Form answers that filled the gap above the formulas), the Tab stops again until a new confirmation.
  - Within the table: a duplicated header, an empty header cell between two headers, or a non-empty cell to the right of the last header stops that Tab with an error naming the problem; empty cells after the last header (a CSV export's trailing commas) are not part of the header and do not stop the Tab; rows shorter than the header are padded with empty values.
- **Why:** The association's Sheet keeps blocks of formulas under its table (`docs/SHEET.md`); read as rows, they would become false records with Row ids. A row number cannot mark the end: people insert and delete rows and the Form adds answers right under the table (D-007). Replaces D-023, which read every row with content.
- **Rejected:** the table ends at the first fully empty row (loses the rows under a mistaken empty row without telling anyone, and the empty rows the brief's Import report asks for); keep D-023 and have the association move the formulas to another Tab; a confirmed end row number.
- **Evidence:** user answer, 2026-12-31 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-31

## D-029 · The association's identity-document columns are never mapped and never synced
- **Status:** approved
- **Date:** 2026-12-31
- **Rule:** These columns of the association's Sheet are never mapped and never synced, in the real Sheet and in the anonymized copy alike: `CNP`, `Serie şi număr buletin`, `Domiciliul din buletin`, `Data naşterii`, `Data eliberării buletinului`, `(buletinul) Eliberat de: ` (header text as in the Sheet, `docs/SHEET.md`). Their values never reach the Database, a Snapshot, a hash, the log or a test assertion: the app drops them when it reads the Tab. The app never writes to them (D-014).
- **Why:** The user's rule, 2026-12-31: identity-document data stays only in the association's Sheet (GDPR; Q-020).
- **Rejected:** none recorded.
- **Evidence:** user answer, 2026-12-31 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-31

## D-030 · A cell that holds a formula is never read
- **Status:** approved
- **Date:** 2026-12-31
- **Rule:** When a Tab is read, a cell that holds a formula is read as empty: its result never reaches the Database, a Snapshot, a hash or the log. The app also reads each Tab's formulas (`values.get` with `FORMULA`) to know which cells they are. The app never writes over a formula (D-014).
- **Why:** In the association's Sheet, formulas in `Adresă de e-mail` join CNP, ID card and address (`docs/SHEET.md`); their results would carry D-029 data into the Database. Approved with the column mapping, 2026-12-31.
- **Rejected:** rely on D-028 alone (a formula put inside the table would still be read); leave the e-mail column unmapped.
- **Evidence:** user answer, 2026-12-31 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-31

## D-031 · A Tab with a saved Column mapping keeps only its mapped columns; a Tab without one keeps every column except D-029's
- **Status:** approved
- **Date:** 2026-12-31
- **Rule:** The Column mapping is saved in the Database, per Tab (D-016), loaded from a reviewed file (`mappings/`). When a Tab has a saved mapping, only its mapped columns enter Snapshots, hashes and records; a mapped header missing from the Tab pauses that Tab (`mapped_column_missing`, D-011); a header that is neither mapped nor a D-029 column is logged as `unmapped_column` (header only) on every run. A Tab without a saved mapping keeps every column, minus the D-029 columns and formula cells (D-030). The mapping refuses the D-029 headers. Table-end confirmations (D-028) are kept as history, the latest one counts; `confirmed_by` is `cli` until app accounts exist (Q-012). A Tab paused for its gaps saves no Snapshot.
- **Why:** Approved with the plan for the association's Sheet, 2026-12-31: a renamed or new column cannot carry data in unseen; the test Sheet and its tests keep working without a mapping.
- **Rejected:** dropping the D-029 columns only through the mapping; a single `spreadsheets.get` with grid data instead of `values.get` (would change D-027 and D-030).
- **Evidence:** user answer, 2026-12-31 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-31
