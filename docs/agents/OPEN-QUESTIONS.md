# Open questions — sheets-sync

<!-- graffino-agentic:begin v1 -->
> Unknowns. Work that depends on an open question is out of scope until it is
> answered. Only the user answers; an agent never answers by guessing. An agent may
> write a `Proposed answer` the evidence supports; the question stays
> `investigating` until the user confirms it.
> Answered entries stay, with the answer and date, and usually become a D- or PATTERN-.
<!-- graffino-agentic:end -->

## Index
- Q-001 · Where is the project brief (docs/brief.md) with the full sheet? · _answered_
- Q-002 · Which side wins when the sheet and the database change the same record, and what goes into the conflict queue? · _answered_
- Q-003 · Which web framework, package manager, test runner and MySQL access layer (ORM, migrations)? · _answered_
- Q-004 · How does the app authenticate to Google (service account or user OAuth), and where is the sheet ID configured? · _answered_
- Q-005 · What starts a sync run (schedule, manual button, sheet change trigger) and how often? · _answered_
- Q-006 · How is a sheet row matched to a database record (stable ID column, row number, key columns)? · _answered_
- Q-007 · How do we screenshot this app?
- Q-008 · Who uses the app, where does it run, and how is it released?
- Q-009 · Which roles exist and what may each role do?
- Q-010 · What is the visual style (colors, type, spacing), and is there a design board?
- Q-011 · Which organization, which sheet and which tabs? · _investigating_
- Q-012 · How do app users sign in (method, who creates accounts)? · _answered_
- Q-013 · Which forms does the app offer, and which validations does each field have?
- Q-014 · Which reports and charts does the app offer?
- Q-015 · Which normalizations does the organization accept (e.g. the variants of "paid", date formats, yes/TRUE)?
- Q-016 · What is the header of the Row id column in the Sheet, and where is it placed? · _answered_
- Q-017 · What happens when the Row id of a Pending deletion reappears in the Sheet? · _answered_
- Q-018 · What do we do with values the Sheet stores with a type (phones as numbers without the leading 0, dates shown in different formats, TRUE/FALSE)?
- Q-019 · Should a Sync run stop when many records disappear at once (e.g. an empty row left in the middle of the table, D-028)?
- Q-020 · Which of the association's columns may the app copy into MySQL (CNP, ID card, address, birth date)?
- Q-021 · Do the cell colors in the association's Sheet (green, yellow) mean something to the people who edit it?
- Q-022 · Are rows 77–93 of the association's Sheet (below the table) real members or leftovers?

---

## Q-001 · Where is the project brief (docs/brief.md) with the full sheet?
- **Status:** answered
- **Blocks:** Sheet columns, scope and acceptance criteria for every feature.
- **Who answers:** the user
- **Answer (2026-12-10, the user):** The brief is in the repo at `docs/brief.md`.

## Q-002 · Which side wins when the sheet and the database change the same record, and what goes into the conflict queue?
- **Status:** answered
- **Blocks:** The conflict queue and the sync algorithm.
- **Who answers:** the user / the brief
- **Answer (2026-12-10, the user):** D-004.

## Q-003 · Which web framework, package manager, test runner and MySQL access layer (ORM, migrations)?
- **Status:** answered
- **Blocks:** All commands in AGENTS.md section 2, the layout and the first code.
- **Who answers:** the user
- **Answer (2026-12-10, the user):** D-015. The exact commands go into AGENTS.md section 2 when the project is scaffolded.

## Q-004 · How does the app authenticate to Google (service account or user OAuth), and where is the sheet ID configured?
- **Status:** answered
- **Blocks:** Any call to the Google Sheets API.
- **Who answers:** the user
- **Answered in part (2026-12-10, the user):** service account, no OAuth (D-005). Still open: where the sheet ID is configured and the environment variable's name.
- **Answer (2026-12-10, the user):** D-016.

## Q-005 · What starts a sync run (schedule, manual button, sheet change trigger) and how often?
- **Status:** answered
- **Blocks:** The sync runner and its scheduling.
- **Who answers:** the user / the brief
- **Answer (2026-12-10, the user):** D-006.

## Q-006 · How is a sheet row matched to a database record (stable ID column, row number, key columns)?
- **Status:** answered
- **Blocks:** Bidirectional sync, conflict detection and rollback.
- **Who answers:** the user / the brief
- **Answer (2026-12-10, the user):** D-007.

## Q-007 · How do we screenshot this app?
- **Status:** open
- **Blocks:** Design step 5 (screenshots) and the definition of done; depends on Q-003.
- **Who answers:** the user

## Q-008 · Who uses the app, where does it run, and how is it released?
- **Status:** open
- **Blocks:** AGENTS.md sections 1 and 5, deploy.
- **Who answers:** the user
- **Answered in part (2026-12-10, the user):** where it runs and how it is deployed: D-012. Still open: who uses it (depends on Q-011); what triggers a deploy (e.g. push to main, a tag, manual); the server's current memory use. Working assumption from the user, not a requirement: 2–5 sheet editors and 1–2 people resolving conflicts in the app.

## Q-009 · Which roles exist and what may each role do?
- **Status:** open
- **Blocks:** Roles, forms and reports.
- **Who answers:** the user / the brief
- **Answered in part (2026-12-10, the user):** the four roles (D-008); a sync administrator or an admin confirms or rejects a pending deletion (D-009) starts a rollback (D-010) and confirms a remap (D-011). Still open: everything else each role may see and edit.
- **Answered in part (2026-12-10, the user):** the app's own functions per role: D-018. Still open: which fields of the organization's tabs each role may see and edit (depends on Q-011).

## Q-010 · What is the visual style (colors, type, spacing), and is there a design board?
- **Status:** open
- **Blocks:** DESIGN.md tokens and any UI work.
- **Who answers:** the user
- **Answered in part (2026-12-10, the user):** tone calm and clear, like a work tool; an own style, inspired by similar sync tools (not copied); main color blue; IBM Plex Sans + IBM Plex Mono; compact density; every status shows an icon and text, never color alone.
- **Answered in part (2026-12-10, the user):** the token set in `docs/design/DESIGN.md` → Tokens is approved. Still open: the design board.

## Q-011 · Which organization, which sheet and which tabs?
- **Status:** investigating
- **Blocks:** Sheet columns, the column mapping and the real-sheet sync run (brief: SHEET.md, INTERVIEW.md).
- **Who answers:** the user
- **Note:** The brief leaves the organization to the student. The organization is not confirmed yet.
- **Answered in part (2026-12-10, the user):** candidate: the faculty's student association; access requested, no reply yet. Until then development uses the user's own test sheet with clearly fictitious data. Nothing about the association's data or editors is assumed.
- **Answered in part (2026-12-31, the user):** the organization is the students' association; its Sheet is a "membri activi" (active members) Sheet, one Tab "Răspunsuri la formular 1" (structure: `docs/SHEET.md`). Work uses an anonymized copy (invented data, same structure and volume): `tests/fixtures/asociatie/membri-activi.anon.xlsx` and a Google Sheets copy not linked to the Form. The association's written agreement and the editor interviews are in progress. Nothing about the association or its editors is assumed beyond this.

## Q-012 · How do app users sign in (method, who creates accounts)?
- **Status:** answered
- **Blocks:** DS-ss-login and access to every app screen.
- **Who answers:** the user
- **Note:** Sheet editors have no app account (D-008). Raised by the approved screen list (2026-12-10).
- **Answer (2026-12-10, the user):** D-017.

## Q-013 · Which forms does the app offer, and which validations does each field have?
- **Status:** open
- **Blocks:** DS-ss-record-form; validations shown as notes in the sheet.
- **Who answers:** the user, after Q-011 (the organization's tabs and columns)

## Q-014 · Which reports and charts does the app offer?
- **Status:** open
- **Blocks:** DS-ss-reports.
- **Who answers:** the user, after Q-011

## Q-015 · Which normalizations does the organization accept (e.g. the variants of "paid", date formats, yes/TRUE)?
- **Status:** open
- **Blocks:** DS-ss-import-report (proposed normalizations) and the import.
- **Who answers:** the user, after Q-011 and the interviews with two sheet editors (brief: INTERVIEW.md)

## Q-016 · What is the header of the Row id column in the Sheet, and where is it placed?
- **Status:** answered
- **Blocks:** reading the Row id into Snapshots (D-019: `row_id` stays `NULL` until then) and writing ids into the Sheet (D-007).
- **Who answers:** the user
- **Note:** Raised while building the read-only Sync slice, 2026-12-10.
- **Answer (2026-12-10, the user):** D-025.

## Q-017 · What happens when the Row id of a Pending deletion reappears in the Sheet?
- **Status:** answered
- **Blocks:** reactivating a record whose Row id comes back (someone undoes a deletion in the Sheet).
- **Who answers:** the user
- **Note:** Raised while building the Row id slice, 2026-12-10. Until answered, the record stays a Pending deletion and nothing else happens.
- **Answer (2026-12-10, the user):** D-026.

## Q-018 · What do we do with values the Sheet stores with a type (phones as numbers without the leading 0, dates shown in different formats, TRUE/FALSE)?
- **Status:** open
- **Blocks:** validating or normalizing phones, dates and yes/no values read from the Sheet (forms Q-013, normalizations Q-015).
- **Who answers:** the user, after Q-011
- **Note:** Raised in the manual run against the test Sheet, 2026-12-10. On import, Google turned `0700000001` into the number 700000001 (the 0 is lost in the Sheet itself, the app cannot know it was there), turned dates into dates while keeping each cell's display format (`10.12.2026`, `10/12/26`, `10 dec.` are the same day), and turned only `TRUE`/`FALSE` into booleans (`da`/`nu` stay text). The app stores what people see (D-027), so the same day can be three different texts. Until answered, nothing is converted.

## Q-019 · Should a Sync run stop when many records disappear at once (e.g. an empty row left in the middle of the table, D-028)?
- **Status:** open
- **Blocks:** a safeguard against mass Pending deletions.
- **Who answers:** the user
- **Note:** Raised with D-028, 2026-12-31. One empty row left by mistake ends the table there, and every record below becomes a Pending deletion (D-009). Nothing is lost (D-026 cancels them when the row is removed), but one run can raise dozens. Until answered, there is no safeguard.
- **Answered in part (2026-12-31, the user):** D-028: a change in a Tab's gaps of empty rows stops that Tab until a person confirms again. A safeguard for other mass disappearances is still open.

## Q-020 · Which of the association's columns may the app copy into MySQL (CNP, ID card, address, birth date)?
- **Status:** open
- **Blocks:** any Sync run against the association's real Sheet; the anonymized copy (invented data) may be synced.
- **Who answers:** the user, with the association (GDPR)
- **Note:** Raised reading the anonymized copy, 2026-12-31. The Tab has CNP, ID card series and number, address, birth date, ID card issue date and issuer. A Sync run saves every cell of the table in `records.cells`; the log and the Conflict queue hold only Row ids.
- **Answered in part (2026-12-31, the user):** D-029: the six identity-document columns are never mapped or synced. Which of the other columns are mapped is the column mapping, still to approve.

## Q-021 · Do the cell colors in the association's Sheet (green, yellow) mean something to the people who edit it?
- **Status:** open
- **Blocks:** reading cell formatting; until answered, the app ignores colors.
- **Who answers:** the user, after asking the sheet editors
- **Note:** Raised reading the anonymized copy, 2026-12-31: headers D–I are green, most cells in the Nume column are yellow.

## Q-022 · Are rows 77–93 of the association's Sheet (below the table) real members or leftovers?
- **Status:** open
- **Blocks:** whether those rows belong in the table (a new table-end confirmation, D-028) or stay outside it.
- **Who answers:** the user, at the interview with the sheet editors
- **Note:** Raised after the first Sync run on the anonymized copy, 2026-12-31. Rows 77–93 have content in `Adresă de e-mail`, the consent column and `Prenume`, below the gap of rows 32–76; they are not read, and every run logs them as `rows_outside_table` (D-028). Nothing is assumed about them.

