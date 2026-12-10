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
