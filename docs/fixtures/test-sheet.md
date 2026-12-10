# Test sheet (fictitious)

> **All data here is invented.** It describes no real organization, person or
> editor. It exists only for development and fixture tests until the organization
> is confirmed (Q-011). **Replace it** with the real sheet's structure (or an
> anonymized copy) once Q-011 is answered.

Data files, one per tab (UTF-8, comma-separated, first line is the header):
- `tests/fixtures/test-sheet.membri.csv` — tab **Membri**
- `tests/fixtures/test-sheet.evenimente.csv` — tab **Evenimente**

There is **no id column**: the brief's sheet has no ids. The app adds one (D-007);
fixtures for later states (after the first sync, sorted, rows deleted) derive from
these files.

Phone numbers use the `07000000NN` range and emails use `example.com` (reserved
for documentation), so none can belong to a real person.

## Tab "Membri"
| Column | Example values | Case it covers |
|---|---|---|
| Nume | Test Membru 1 … 8 | duplicate row: Test Membru 2 appears twice, identical |
| Telefon | 0700000001 … | stored as text; leading 0 must survive |
| Email | test.membru1@example.com | — |
| Data înscrierii | 10.12.2026 · 2026-12-10 · 10/12/26 · 10 dec | 4 date formats |
| Cotizație plătită | da · Da · NU · nu · TRUE · true · FALSE | yes/no mixed with TRUE/FALSE, mixed case |
| Status | plătit · Platit · achitat · ✓ · neplătit | 4 variants of "paid" + one non-paid value |

11 data lines: 8 members, 1 exact duplicate, 2 empty rows.

## Tab "Evenimente"
| Column | Example values | Case it covers |
|---|---|---|
| Eveniment | Test Eveniment 1 … 5 | duplicate row: Test Eveniment 2 appears twice |
| Data | 10.12.2026 · 2026-12-15 · 20/12/26 · 22 dec · 05.01.2027 | 4 date formats |
| Locație | Test Sala A/B/C | — |
| Organizator | Test Membru N | a value that refers to the Membri tab (as plain text) |
| Participanți | 20, 35, 12, 8, (empty) | number; one missing value |
| Confirmat | da · nu · TRUE · FALSE | yes/no mixed with TRUE/FALSE |

7 data lines: 5 events, 1 exact duplicate, 1 empty row.

## Open points (not decided here)
- How each value normalizes (which "paid" variant, the target date format, yes/no
  vs TRUE/FALSE): Q-015. The fixtures only contain the inputs.
- `10/12/26` is ambiguous (day/month or month/day) and `10 dec` has no year: the
  import report must flag them, not guess (Q-015).
- Whether "Organizator" becomes a link to a member or stays text: Q-011 / Q-013.
