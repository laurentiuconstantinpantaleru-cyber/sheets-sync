# The association's Sheet

Structure of the association's "membri activi" (active members) Sheet, read from the
anonymized copy `tests/fixtures/asociatie/membri-activi.anon.xlsx` (invented data, same
structure and volume) (Q-011). Only what the file shows; nothing here comes from the
interviews, which are not done yet.

## Tab
- One Tab: `Răspunsuri la formular 1`. In the association's original it is linked to a
  Google Form, which adds rows by itself. The Google Sheets copy is not linked to the Form.
- Row 1 is the header, frozen.

## Columns
15 columns with a header (A–O), then 11 columns without a header (P–Z), empty. Values are
kept as text, exactly as shown in the Sheet; types, validation and Normalization: Q-013,
Q-015, Q-018. The meaning of `Trimis ` and `Primit scanat` comes from the interviews.

| Col | Header (exact text) | Field of a member (approved 2026-12-31) |
|---|---|---|
| A | `Marcaj de timp` | `submitted_at` |
| B | `Adresă de e-mail` | `email` (formula cells never read, D-030) |
| C | `Sunteţi de acord să ne oferiţi datele cu caracter personal în scopul schimbării actelor Solidus?` | `consent` |
| D | `Nume` | `last_name` |
| E | `Prenume` | `first_name` (formula cells never read, D-030) |
| F | `CNP` | never (D-029) |
| G | `Serie şi număr buletin` | never (D-029) |
| H | `Domiciliul din buletin` | never (D-029) |
| I | `Data naşterii` | never (D-029) |
| J | `Data eliberării buletinului` | never (D-029) |
| K | `(buletinul) Eliberat de: ` | never (D-029) |
| L | `Departamentul:` | `department` |
| M | `Numar de telefon` | `phone` |
| N | `Trimis ` | `sent` |
| O | `Primit scanat` | `scan_received` |

Some headers end in a space (`Trimis `, `(buletinul) Eliberat de: `). Several use
ş/ţ with a cedilla (`Sunteţi`, `şi`, `naşterii`), not the comma-below ș/ț.

## Rows
- 126 rows under the header (rows 2–127); 28 of them are fully empty, among the data:
  rows 32–43, 74–76 and 97–109.
- Only 22 rows have a `Marcaj de timp` (they came from the Form); the others were added
  by hand.
- In many rows, the `Adresă de e-mail` column holds a formula that joins name, first
  name, ID card, CNP and address (rows 44–73 and 110–127); rows 88–96 hold a formula in
  `Prenume`.
- As the app reads it, formula cells are empty (D-030): rows 32–76 form one gap, followed by
  rows 77–93; rows 94–127 are empty to the end of the Tab. The table (rows 2–31) is
  confirmed with 0 gaps inside it (D-028).
- In the consent column, some rows hold a first name instead of `Da` (data pasted into
  the wrong column, rows 77–93).

## Values
- `Departamentul:` has 4 values: `HR`, `EDU`, `PR`, `TINERET`.
- `Trimis ` and `Primit scanat` have one value each (`Trimis`, written with and without
  a trailing space; `Primit`).
- Phone numbers are text with spaces, in 2 formats (`0 700 000 001`, `0700 000 006`),
  one with a leading space; many are empty.
- `Marcaj de timp` is a date and time; `Data naşterii` and `Data eliberării buletinului` are dates.
