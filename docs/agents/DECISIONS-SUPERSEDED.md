# Decisions superseded — sheets-sync

<!-- graffino-agentic:begin v1 -->
> Decisions that no longer apply. **Never obeyed**; read only to explain old code or a
> past choice. Each points to the entry that replaced it. `ledger-lint.py --fix`
> keeps this file in sync: superseded entries move here from `DECISIONS.md`, and
> their index lines move here from its index.
<!-- graffino-agentic:end -->

## Index
- D-023 · A duplicated or empty header, or content beyond the header, stops the Tab with an error · _superseded-by D-028_

---

## D-023 · A duplicated or empty header, or content beyond the header, stops the Tab with an error
- **Status:** superseded-by D-028
- **Date:** 2026-12-10
- **Rule:** When a Tab is read, a duplicated header, an empty header cell between two headers, or a non-empty cell to the right of the last header stops that Tab with an error naming the problem. Empty cells after the last header (a CSV export's trailing commas) are not part of the header and do not stop the Tab. Rows shorter than the header are padded with empty values; fully empty rows are skipped and counted.
- **Why:** Silently dropping or merging cells could lose data. The trailing empty cells were clarified by the user, 2026-12-10 (the Google API trims them anyway).
- **Rejected:** none recorded.
- **Evidence:** user answer (foundation plan), 2026-12-10 (no code yet)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10
