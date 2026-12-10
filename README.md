# sheets-sync

Bidirectional sync between an organization's Google Sheet and the app's own MySQL
database, with forms, validations, roles, reports, a conflict queue, schema-drift
detection and rollback. Catalog project P53; the brief is in `docs/brief.md`.

> **Status:** scope agreed on 2026-12-10. No code yet. The organization is not
> confirmed (Q-011): everything that depends on its data is an open question below.
> Development uses a fictitious test sheet (`docs/fixtures/test-sheet.md`).

## Scope

### In scope (general, does not depend on the organization)

**Connection and setup**
- One organization, one Sheet, several synced tabs (D-014). A sync administrator picks the
  tabs and ranges; the app detects the header and saves a column mapping per tab.
- The app connects with a service account (D-005).

**Import**
- First import with an import report: invalid values, duplicates, empty rows.
- Proposed normalizations, applied only after a person confirms them. Ambiguous
  values (for example `10/12/26`, `10 dec`) are flagged, never guessed. Which
  normalizations: Q-015.

**Sync**
- Bidirectional (D-001); people keep editing the Sheet (D-002).
- Every 5 minutes and on demand by a sync administrator (D-006).
- Change detection with snapshots and a hash per row and per cell. Nothing is written
  to the Sheet unless the app can show the snapshot version it started from.
- Idempotent and resilient to API rate limits (batches, backoff); a failure in the
  middle leaves no half-applied state.
- A change log per row and per cell for every sync run.
- The app writes only mapped columns. Validation rules are shown in the Sheet as
  notes, in the default language.

**Row identity** (D-007, D-009)
- An app-generated id column in the Sheet; never the row number. Sorting the tab
  changes row numbers, not identity.
- A row without an id is a new row. An id that disappears becomes a pending
  deletion; the rest of the tab keeps syncing. A sync administrator or an admin
  confirms (the record is deleted) or rejects (the row is written back with the
  same id).

**Conflicts** (D-004)
- A conflict: the same cell changed in the Sheet and in the app between two sync
  runs. Policy per tab: Sheet wins, app wins, or ask a person (default). Never a
  silent overwrite. Conflicts waiting for a person go to the conflict queue.

**Schema drift** (D-011)
- Columns are mapped by header. A moved column is followed; a renamed or deleted
  mapped column, or a changed id column, pauses that tab only and the app proposes
  a remap; a new column is a notice. A sync administrator or an admin confirms the
  remap. No data is lost.

**Rollback** (D-010)
- Any sync run can be rolled back. Only cells unchanged since that run are restored;
  the others become conflicts. The rollback is a new sync run with its own log. A
  sync administrator or an admin starts it.

**App**
- Roles: sheet editor (no app account), user, sync administrator, admin (D-008).
  What each role may see and edit beyond the rules above: Q-009.
- Sign-in for app users: Q-012.
- Forms with validations: Q-013. Reports and charts: Q-014. Search over synced
  records.
- Interface in Romanian and English (D-013); Romanian is the default; each user picks a
  language, saved in their account. Server logs stay in English.
- Visual design: `docs/design/DESIGN.md` (approved tokens).

**Hosting** (D-012)
- Its own Docker Compose project on the user's existing EC2 server, behind the
  existing Caddy, at `sync.up-time.dev`. Deploy through GitHub Actions. Deploy
  trigger and users: Q-008.

### Screens
Approved list (`docs/design/registry.yaml`, no mocks yet): login, sheet connection
and tab choice, column mapping, import report and normalizations, conflict queue,
sync log with rollback, schema-drift remap, record form, reports, search.

### Depends on the organization (open)
| What | Question |
|---|---|
| The organization, its Sheet, tabs and columns | Q-011 |
| Forms and the validation of each field | Q-013 |
| Reports and charts | Q-014 |
| Accepted normalizations | Q-015 |
| Who uses the app | Q-008 |

### Out of scope
1. Real-time sync (Apps Script triggers, webhooks). Only the schedule and on demand (D-006).
2. More than one organization or more than one Sheet. One Sheet, several tabs.
3. A native mobile app.
4. Notifications by email or chat.
5. Export to Excel, CSV or PDF.
6. Syncing formulas, formatting or comments. Only mapped cell values; the exception is
   the validation notes the brief asks for.
7. Creating or deleting tabs in the Sheet from the app.
8. Import from sources other than Google Sheets.
9. Changing unmapped columns in the Sheet: the app writes only mapped fields.
10. App accounts for sheet editors: they stay in the Sheet only.

## Deliverables from the brief
- `SHEET.md`: the log of at least 10 days of sync on the real Sheet (or its copy).
- `INTERVIEW.md`: the interviews with two sheet editors and their feedback.
- At least 8 fixture tests: sorting, deleted rows, conflict, renamed column; a test for
  a failure in the middle of a sync run; a test for rollback.

## Working in this repo
Rules for people and agents: `AGENTS.md`. Decisions, patterns and open questions:
`docs/agents/`.
