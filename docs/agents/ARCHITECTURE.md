# Architecture — sheets-sync

<!-- graffino-agentic:begin v1 -->
> How this repo is built, generated from the code at backfill and kept current by
> whoever changes the structure. The code wins: when this page is wrong, fix it.
<!-- graffino-agentic:end -->

## Overview
A Node.js / TypeScript app (D-003, D-015) with its own MySQL database, to be kept in sync
both ways with an organization's Google Sheet (D-001). People keep editing the Sheet (D-002).
Built so far (2026-12-10): the foundation; a read-only Sync slice that reads the fictitious
test Sheet from CSV files into Snapshots (D-019); and the Row id slice (D-025): a Sync run
that gives rows Row ids, writes them to the Sheet, and keeps records, Pending deletions,
Conflicts and a log. The Google adapter (`GoogleSheet`, D-027) reads and writes the real Sheet
through the Sheets API; `npm run sync:sheet` runs it. Cell values are not synced in either
direction yet; there is no schedule yet (D-006).

```text
tests/fixtures/*.csv ──CsvSheetSource──▶ readTab ──▶ runReadOnlySync ──▶ MySQL (sync_runs, snapshots, snapshot_rows)
                       (SheetSource)                      ▲ Clock
Sheet (SheetSource + SheetWriter) ──▶ readTab ──▶ planTabSync ──▶ runSync ──▶ MySQL (records, issued_row_ids,
                ▲                                                  │         conflicts, sync_run_events, snapshots)
                └──────── Row id column, Row ids, protection ◀─────┘
browser / Caddy ──▶ Fastify app (GET /health) ──▶ MySQL ping
```

## Parts
| Part | Path | Responsibility | Talks to |
|---|---|---|---|
| web app | `src/app.ts`, `src/server.ts` | Fastify; `GET /health` (D-022) | MySQL |
| configuration | `src/config.ts` | reads and checks the environment once at startup (D-016, D-020) | — |
| clock | `src/clock.ts` | `Clock`; `SystemClock`, `FakeClock` for tests (D-015) | — |
| migrations | `src/db/migrate.ts`, `migrations/` | applies numbered SQL files once, in order | MySQL |
| Sheet sources | `src/sync/sheet-source.ts`, `csv-sheet-source.ts` | a Tab as `string[][]` (the Google API's shape); CSV for the test Sheet | files |
| Tab reading | `src/sync/read-tab.ts`, `never-synced.ts` | gaps of empty rows and the table end (D-028), header checks inside the table, identity-document columns dropped (D-029), mapped columns only (D-031), Snapshot rows with row and cell hashes | — |
| table end | `src/sync/table-end.ts`, `src/cli/confirm-table.ts` | pure `decideTable`; confirmations kept as history, the latest counts (D-028) | MySQL |
| Column mapping | `src/sync/mapping.ts`, `src/cli/save-mapping.ts`, `mappings/` | validated (no D-029 header, no Row id column, snake_case fields), saved per Tab (D-031) | MySQL |
| read-only Sync run | `src/sync/run-read-only.ts`, `src/cli/sync-fixtures.ts` | one Sync run, all Snapshots in one transaction (D-019); for sources the app cannot write to | MySQL |
| Sheet writer | `src/sync/sheet-writer.ts` | the writes for Row ids: header, cells, warning-only protection (D-025) | the Sheet |
| Row ids | `src/sync/row-id.ts` | 10-character Crockford base32 ids, never issued twice | — |
| row classification | `src/sync/plan-tab-sync.ts` | pure: keep, new, duplicate, Conflict, Pending deletion, pause (D-009, D-011, D-025) | — |
| Google adapter | `src/google/google-sheet.ts`, `client.ts`, `retry.ts`, `a1.ts`; `src/cli/sync-sheet.ts` | `SheetSource` + `SheetWriter` on the Sheets API: `FORMATTED_VALUE` reads with formula cells emptied from two `FORMULA` reads (D-030), `RAW` writes in batches of 200, grid widening, warning-only protection, retries (D-027) | Google Sheets API |
| Sync run with Row ids | `src/sync/run-sync.ts`, `src/sync/sync-run-store.ts` | reserve ids → check the Row id column is unchanged → write to the Sheet → save in one transaction | the Sheet, MySQL |

## Data flow
**Sync run with Row ids** (`runSync`): reads every Tab and classifies its rows; reserves the
new Row ids in `issued_row_ids` and commits them (an id is spent even if the run fails);
re-reads each Row id column and writes to the Sheet only if it is unchanged; then saves
Snapshots, records, Pending deletions, Conflicts (not queued twice) and events in one
transaction. If that transaction fails after the Sheet write, the next run adopts the issued
ids it finds (`record_adopted`).

**Read-only Sync run**: A read-only Sync run inserts a `sync_runs` row (`running`), then in one transaction reads
each Tab and inserts its `snapshots` row and `snapshot_rows`; it commits and marks the run
`succeeded`, or rolls back and marks it `failed` with the error message.

## State and storage
| What | Where | Owner | Notes |
|---|---|---|---|
| Source Sheet | Google Sheets | the organization | edited by people (D-002); today the anonymized copy of the association's Sheet (`docs/SHEET.md`) and the CSV test Sheet |
| `schema_migrations` | MySQL | migration runner | applied migration files |
| `sync_runs` | MySQL | Sync | one row per Sync run |
| `table_confirmations` | MySQL | table end | each confirmed Table end; the latest per Tab counts (D-028) |
| `column_mappings` | MySQL | Column mapping | header → field per Tab (D-031) |
| `snapshots`, `snapshot_rows` | MySQL | Sync | a Tab per Sync run; cells as JSON by header; `position` is not identity (D-019) |
| `records` | MySQL | Sync | one per Row id; `sheet_row_hash` = content last seen in the Sheet; `active` / `pending_deletion` |
| `issued_row_ids` | MySQL | Sync | every Row id ever issued; never issued twice |
| `conflicts` | MySQL | Sync | the Conflict queue (no screen yet): `row_id_cleared`, `row_id_changed`, `unknown_row_id` |
| `sync_run_events` | MySQL | Sync | the Sync run's log |

## Configuration
| Name | Where set | Used by | Notes |
|---|---|---|---|
| `PORT` | `.env` / server environment | `src/server.ts` | D-020 |
| `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD` | `.env` / server environment | app, migrations, Docker Compose | D-020 |
| `MYSQL_ROOT_PASSWORD` | `.env` | Docker Compose only | the app never reads it |
| `GOOGLE_APPLICATION_CREDENTIALS`, `GOOGLE_SHEET_ID` | `.env` / server environment | `npm run sync:sheet`, `npm run table:confirm` (`loadGoogleConfig`); not the web server yet | D-016, D-020 |

## Build, deploy, runtime
Node 26; `npm run build` compiles `src/` to `dist/`. Local MySQL: `docker-compose.yml`
(D-012 memory settings). Production Compose and deploy: not built yet (D-012, Q-008).

## Boundaries
Google credentials and the organization's data will cross into this app (D-005, D-016).
Contracts: CONTRACTS.md → External.
