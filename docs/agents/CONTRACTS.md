# Contracts — sheets-sync

<!-- graffino-agentic:begin v1 -->
> Promises across a boundary. **Provided:** this repo owns the contract; the text
> lives here only. **Consumed:** a link to the provider's entry plus the fields this
> repo relies on. **External:** what we rely on from a third-party service.
> Changing a provided contract is a PROPOSAL (AGENTS.md → The gate) and the plan
> lists the consumers' files too. Status: `approved` · `proposed` · `superseded-by`.
<!-- graffino-agentic:end -->

## Index

---

## Provided

None yet.

## Consumed

None yet.

## External

### Google Sheets API · the organization's sheet (planned)
- **Interface:** Google Sheets API through the official `googleapis` package (D-015); version pinned when the project is scaffolded.
- **We rely on:** reading and writing the sheet's rows (D-001). Columns: Q-011. Row identity: D-007. Auth: D-005 (sheet ID: Q-004).
- **Known quirks:** people edit the sheet at any time (D-002); its columns can change (schema drift).
- **Evidence:** none yet (no code); user answer at setup, 2026-12-10
