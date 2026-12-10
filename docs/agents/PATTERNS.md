# Patterns — sheets-sync

<!-- graffino-agentic:begin v1 -->
> How we build things here. Copy only `approved` entries. `candidate` = seen once or
> not yet confirmed; agents add these freely. Promotion needs the user's OK.
<!-- graffino-agentic:end -->

## Index
- PATTERN-001 · Time and the Sheet come in through injected interfaces · approved
- PATTERN-002 · Integration tests use the MySQL test database and start empty · approved
- PATTERN-003 · Decide in a pure function, then apply · approved

---

## PATTERN-001 · Time and the Sheet come in through injected interfaces
- **Status:** approved
- **How:** Code that needs the time takes a `Clock`; code that reads the Sheet takes a `SheetSource` (a Tab as `string[][]`). Production passes `SystemClock` and the real source; tests pass `FakeClock` and fixtures or a hand-written fake.
- **Example:** `src/sync/run-read-only.ts` (`runReadOnlySync({ source, clock, ... })`), `tests/integration/run-read-only.test.ts`.
- **Evidence:** foundation build, 2026-12-10
- **Confirmed:** 2026-12-10

## PATTERN-002 · Integration tests use the MySQL test database and start empty
- **Status:** approved
- **How:** Integration tests connect through `tests/integration/test-db.ts` (database `sheets_sync_test`, never the development one), call `resetTestDatabase` and `migrate` in `beforeEach`, and fail with "run docker compose up -d" when MySQL is down. Test files run one at a time (`fileParallelism: false`).
- **Example:** `tests/integration/run-read-only.test.ts`
- **Evidence:** foundation build, 2026-12-10
- **Confirmed:** 2026-12-10

## PATTERN-003 · Decide in a pure function, then apply
- **Status:** approved
- **How:** Sync logic is split into a pure function that decides what to do from the data read (unit-tested for every case, no MySQL) and a runner that applies the decision to the Sheet and the Database (integration-tested against the in-memory Sheet).
- **Example:** `src/sync/plan-tab-sync.ts` (decide), `src/sync/run-sync.ts` (apply); `tests/unit/plan-tab-sync.test.ts`, `tests/integration/run-sync.test.ts`.
- **Evidence:** Row id slice, 2026-12-10
- **Confirmed:** 2026-12-10
