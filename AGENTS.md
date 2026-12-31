# AGENTS.md — sheets-sync

<!-- graffino-agentic:begin v1 -->
## How we work here

**Before any work:** `git fetch --all --prune`, then `git pull --ff-only`. Stop on a
non-fast-forward or on uncommitted changes you did not make.

**Always load** (indexes; open the entry, or its topic file, before you rely on it):
`docs/agents/DECISIONS.md`, `docs/agents/PATTERNS.md`,
`docs/agents/CONTRACTS.md`, `docs/agents/OPEN-QUESTIONS.md`, `CONTEXT.md`.

**Load on demand:**

| When | Load |
|---|---|
| You rely on an entry | the entry, or its topic file under `docs/agents/<kind>/` |
| Structural work | `docs/agents/ARCHITECTURE.md` |
| Old code or a past decision needs explaining | `docs/agents/DECISIONS-SUPERSEDED.md`, `PATTERNS-SUPERSEDED.md` (never obeyed) |
| UI work | `docs/design/DESIGN.md`, `docs/design/registry.yaml` |
| Requirements, scope (catalog project P53) | `docs/brief.md` |
| Sheet columns, organization, tabs | `docs/SHEET.md` (the association's Sheet, anonymized copy; Q-011) |

**Flow:** a change to more than a few lines, or one with a design choice, starts with
`/plan`. The approved plan runs with `/build`. Small fixes go straight to build, with
tests first where tests exist.

### The gate
Ask yourself: **does this change something already approved?**
- **Do, then report:** add a `candidate` pattern; add or answer an open question
  (only with an answer the user gave); write a `Proposed answer` the evidence
  supports (the question stays `investigating` until the user confirms it); fix a
  typo, link or moved path; code that follows the approved entries.
- **Propose and wait:** change, supersede or delete an `approved` pattern or
  decision; promote `candidate → approved`; add a decision; code that contradicts an
  entry. Use this shape, then stop:

```text
PROPOSAL: <add-decision | change | supersede | promote | delete>
- Existing: <ID and what it says, or "none">
- Proposed: <the new rule>
- Why now: <what changed>
- Impact: <files that follow the old rule>
- If approved: <old ID> → superseded-by <new ID> (kept, not deleted)
```
Before you propose, check `docs/agents/REJECTED.md`: never re-propose a rejected item
without new evidence. A rejected proposal is added there with the reason.

### Hard rules
- Build only from `approved` entries. Unanswered means out of scope: record a Q-,
  never invent a value, a requirement or a behaviour.
- Add nothing nobody asked for. Note it as a suggestion instead.
- Build the smallest change that meets the approved criteria, reusing existing code.
  A new abstraction, dependency, configuration option, extension point or broad
  refactor needs a concrete reason today. Never at the cost of tests or error handling.
- Tests first where the repo has tests. Never change what an existing test asserts
  to make code pass; an assertion you think is wrong goes to the user.
- Never write a secret, token, password or personal data into a file, commit or log.
- Never push, tag, release, or deploy without the user's go for that action.
- When you cite past work, label the intent: **replicate** (only for an `approved`
  pattern) or **for awareness only**. History is not a template.
- The code wins over any document. When they disagree, say so and fix the document.
- Report honestly: a failed check is reported with its output; a skipped step is
  named with its reason.

### Ledger rules
- IDs are one sequence per kind in this repo: `D-`, `PATTERN-`, `C-`, `Q-`. Never renumber.
- A provided contract (C-) lives here only; consumers link to it. Changing one is a
  PROPOSAL, and the plan names the consumer files too.
- Superseded entries stay (`status: superseded-by <ID>`) so old code stays explainable.
  Their index lines live in `DECISIONS-SUPERSEDED.md` / `PATTERNS-SUPERSEDED.md`, not
  in the always-loaded indexes; the lint (`--fix`) moves them.
- After any ledger change: `python3 docs/agents/tools/ledger-lint.py --fix` (next free
  ID: `--next D`). It must pass.
- **Confirmed:** when the user confirms an entry in a plan, set `- **Confirmed:** <date>`
  on it. Any edit to an entry removes its Confirmed line.
- A new reusable practice becomes a `candidate` pattern in the same session.
- A settled constraint becomes a decision PROPOSAL in the same session.
<!-- graffino-agentic:end -->

## 1. What this repo is
Bidirectional sync between a real organization's Google Sheet and the app's own MySQL
database (catalog project P53; the brief is in `docs/brief.md`).
People keep editing the sheet. The app adds forms with validation, roles, reports,
a conflict queue, schema-drift detection and rollback of a sync run.
Where it runs and how it is deployed: D-012. Who uses it: not decided yet (Q-008, depends on Q-011).

## 2. Stack and commands
Node.js LTS / TypeScript (strict), Fastify + Eta, npm, Vitest, MySQL 8.4 via mysql2,
googleapis, Docker Compose for local MySQL (D-015). Node 26 runs the `.ts` files directly
(type stripping), so no `enum` or constructor parameter properties (`erasableSyntaxOnly`).

```bash
cp .env.example .env            # once; fill in the values (never commit .env)
npm install                     # install
docker compose up -d            # local MySQL (also creates the test database)
npm run migrate                 # apply the numbered SQL migrations
npm run build                   # build to dist/
npm run dev                     # run (watch mode); GET /health
npm test                        # test (integration tests need docker compose up -d)
npm run lint                    # lint/types: ESLint + tsc --noEmit (D-021)
npm run sync:fixtures           # read-only Sync run of the CSV test Sheet (D-019); confirm its gaps first (D-028)
npm run sync:sheet -- Membri    # Sync run with Row ids on GOOGLE_SHEET_ID (D-025, D-027)
npm run table:confirm -- "<Tab>" 0   # confirm the gaps of empty rows inside a Tab's table (D-028); --csv "<Tab>=file.csv" for fixtures
npm run mapping:save -- mappings/asociatie.json   # save a Tab's Column mapping (D-031)
# screenshot: not set yet (Q-007)
python3 docs/agents/tools/ledger-lint.py --fix   # ledger check (runs today)
```

## 3. Layout
- `docs/agents/` — knowledge ledger, architecture, guide for people.
- `docs/design/` — design guardrails, DS- registry, mocks, screenshots.
- `.claude/` — `/plan` and `/build` skills, planner and builder agents.
- `src/` — app code: `app.ts` (Fastify, routes), `server.ts` (entry), `config.ts`,
  `clock.ts`, `db/` (pool, migration runner), `sync/` (Sheet sources, Tab reading,
  table end, Column mapping, Sync runs), `google/` (the Sheets API adapter), `cli/` (commands).
- `mappings/` — reviewed Column mapping files, loaded with `npm run mapping:save` (D-031).
- `migrations/` — numbered SQL migrations `NNNN_name.sql`.
- `tests/unit/` (no MySQL), `tests/integration/` (MySQL test database
  `sheets_sync_test`), `tests/fixtures/` (the fictitious test Sheet), `tests/fakes/`
  (the in-memory Sheet).
- `docker-compose.yml`, `docker/mysql/` — local MySQL only.

## 4. Rules for this repo
None yet. Add day-to-day mechanics here once the code exists.

## 5. Release
No release flow yet: remote `origin` on GitHub (public, created 2026-12-10), no tags, branch `main` only. Nothing is pushed,
tagged or deployed without the user's go (Q-008).

## 6. Definition of done
- `npm test` passes (with `docker compose up -d`).
- `npm run build` and `npm run lint` pass.
- Screenshots of every changed screen, light and dark, compared with DESIGN.md.
- `python3 docs/agents/tools/ledger-lint.py` passes.
- New practices recorded as candidate patterns; open points recorded as Q- entries.
