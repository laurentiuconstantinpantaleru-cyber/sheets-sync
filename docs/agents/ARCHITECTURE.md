# Architecture — sheets-sync

<!-- graffino-agentic:begin v1 -->
> How this repo is built, generated from the code at backfill and kept current by
> whoever changes the structure. The code wins: when this page is wrong, fix it.
<!-- graffino-agentic:end -->

## Overview
No code yet. The intended system, from the user's description at setup (2026-12-10):
a Node.js / TypeScript web app with its own MySQL database, kept in sync both ways
with an organization's Google Sheet (D-001). People keep editing the sheet (D-002).
Replace this page with the real structure once code exists.

```text
people ──edit──▶ Google Sheet ◀──sync both ways──▶ sheets-sync app ◀──▶ MySQL
                                                        ▲
                                      users (roles) ── web UI: forms, reports, conflict queue
```

## Parts
| Part | Path | Responsibility | Talks to |
|---|---|---|---|
| (planned) sync runner | — | sync runs, schema-drift detection, rollback of a run | Google Sheets API, MySQL |
| (planned) web UI | — | forms with validation, roles, reports, conflict queue | MySQL |

## Data flow
Not designed yet. Open points: Q-002 (conflicts), Q-005 (trigger), Q-006 (row identity).

## State and storage
| What | Where | Owner | Notes |
|---|---|---|---|
| Source sheet | Google Sheets | the organization | edited by people (D-002) |
| App data | MySQL | this app | schema not designed yet |

## Configuration
| Name | Where set | Used by | Notes |
|---|---|---|---|
<!-- names only, never values; none defined yet (Q-004) -->

## Build, deploy, runtime
Not set yet (Q-003, Q-008). See AGENTS.md sections 2 and 5.

## Boundaries
Google credentials and the organization's data cross into this app (Q-004).
Contracts: CONTRACTS.md → External.
