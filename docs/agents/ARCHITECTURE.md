# Architecture — sheets-sync

<!-- graffino-agentic:begin v1 -->
> How this repo is built, generated from the code at backfill and kept current by
> whoever changes the structure. The code wins: when this page is wrong, fix it.
<!-- graffino-agentic:end -->

## Overview
A Node.js / TypeScript app (D-003, D-015) with its own MySQL database, to be kept in sync
both ways with an organization's Google Sheet (D-001). People keep editing the Sheet (D-002).
Built so far (2026-12-10): the foundation and a read-only Sync slice that reads the
fictitious test Sheet from CSV files into Snapshots (D-019). No Google client, no writes to
the Sheet, no records with identity yet.

```text
tests/fixtures/*.csv ──CsvSheetSource──▶ readTab ──▶ runReadOnlySync ──▶ MySQL (sync_runs, snapshots, snapshot_rows)
                       (SheetSource)                      ▲ Clock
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
| Tab reading | `src/sync/read-tab.ts` | header checks (D-023), Snapshot rows with row and cell hashes | — |
| read-only Sync run | `src/sync/run-read-only.ts`, `src/cli/sync-fixtures.ts` | one Sync run, all Snapshots in one transaction (D-019) | MySQL |

## Data flow
A read-only Sync run inserts a `sync_runs` row (`running`), then in one transaction reads
each Tab and inserts its `snapshots` row and `snapshot_rows`; it commits and marks the run
`succeeded`, or rolls back and marks it `failed` with the error message.

## State and storage
| What | Where | Owner | Notes |
|---|---|---|---|
| Source Sheet | Google Sheets | the organization | edited by people (D-002); today the CSV test Sheet |
| `schema_migrations` | MySQL | migration runner | applied migration files |
| `sync_runs` | MySQL | Sync | one row per Sync run |
| `snapshots`, `snapshot_rows` | MySQL | Sync | a Tab per Sync run; cells as JSON by header; `position` is not identity (D-019) |

## Configuration
| Name | Where set | Used by | Notes |
|---|---|---|---|
| `PORT` | `.env` / server environment | `src/server.ts` | D-020 |
| `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD` | `.env` / server environment | app, migrations, Docker Compose | D-020 |
| `MYSQL_ROOT_PASSWORD` | `.env` | Docker Compose only | the app never reads it |
| `GOOGLE_APPLICATION_CREDENTIALS`, `GOOGLE_SHEET_ID` | `.env.example` only for now | (Google client, not built) | D-016 |

## Build, deploy, runtime
Node 26; `npm run build` compiles `src/` to `dist/`. Local MySQL: `docker-compose.yml`
(D-012 memory settings). Production Compose and deploy: not built yet (D-012, Q-008).

## Boundaries
Google credentials and the organization's data will cross into this app (D-005, D-016).
Contracts: CONTRACTS.md → External.
