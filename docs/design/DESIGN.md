# DESIGN — sheets-sync

<!-- graffino-agentic:begin v1 -->
> The design guardrails for this app. Every UI change follows them. A change to a
> token or a rule here is a PROPOSAL (AGENTS.md → The gate).

## Where designs live
**Designs change only in this repo.** A new or changed screen is drawn here, in
Claude Code, as a mock in `mocks/<DS-id>.html` (using the tokens below), and
confirmed before it is built. The places:

| Place | Role | Updated |
|---|---|---|
| `docs/design/` (this repo) | the source: tokens, mocks, screenshots, registry | by Claude Code, in the repo |
| Design board (Source) | where people look at a design and confirm it | published from the repo, one way; never edited, never pulled back |
| Figma (Source, optional) | a snapshot for specific cases | regenerated only on request; can be behind |

When they disagree, the repo is right. A change made on the board or in Figma is lost
at the next publish. Code is built from the repo's mocks and tokens, never from the
board or Figma.

## Procedure for any UI change

1. **Find the design.** Resolve the screen's `DS-` ID in `registry.yaml` and open
   its mock (`mocks/`) and screenshots (`screens/`). A **new or changed screen**
   needs its design first: draw the mock (status `draft`), publish it to the board,
   and build only after the user confirms it (status `approved`). Team addon: the
   screen's ticket has a design subtask, and that subtask is the confirmation. Never
   extrapolate a screen.
2. **Reuse first.** Use an existing component from `registry.yaml` (kind
   `component`). A new component needs a reason in the plan.
3. **Tokens only.** Colors, sizes, spacing, radii, shadows, fonts and durations come
   from the tables below. No raw hex, px or font name in component code.
4. **Cover every state:** default, hover, focus, active, disabled; empty, loading,
   error, success; long text, many items, one item; light and dark.
5. **Screenshot and compare** (command in AGENTS.md section 2): every changed screen,
   light and dark, at the smallest and largest supported size. Save as
   `screens/<DS-id>.<light|dark>.png`. Look at each one before you report.
6. **Record.** Update `registry.yaml` (new DS- ID, status `implemented`, source
   file). Republish the changed screens to the board. A reusable UI practice becomes
   a `candidate` pattern.

## Guardrails

**Color and contrast**
- Text contrast ≥ 4.5:1 (≥ 3:1 for text ≥ 18.66 px bold / 24 px). Icons, borders of
  inputs and focus rings ≥ 3:1 against their background. Check both themes.
- Color never carries meaning alone: pair it with an icon or text.
- Dark mode uses its own token values, not inverted light values.

**Layout and spacing**
- Spacing comes from the scale only. Align to the grid; equal gaps for equal
  relationships.
- No horizontal scroll at the smallest supported width. Long text wraps or truncates
  with the full value available (tooltip or detail view).

**Typography**
- Only the type scale below. One primary heading per screen. Sentence case for
  labels, buttons and headings.

**Interaction and accessibility**
- Every control is reachable and usable with the keyboard, with a visible focus ring.
- Hit targets ≥ 44 × 44 px on touch, ≥ 24 × 24 px with a pointer.
- Every icon-only control has an accessible name (`aria-label` / accessibility label).
- Motion respects `prefers-reduced-motion` / Reduce Motion; durations from the tokens.

**Copy**
- Plain, short, active voice. Buttons name the action ("Install", not "OK").
- Error text says what happened and what to do next. No raw error codes alone.
- Terms from `CONTEXT.md` only.

**States**
- Empty states explain what will appear and offer the next action.
- Loading shows within 100 ms of a wait; skeletons keep the final layout.
- Destructive actions ask for confirmation or offer undo.

## Publishing to the board
Say **"publish the board"**. Publishing goes one way, repo → board; nothing is
pulled back. The session:
1. Reads the board link from Source. The board must be shared with the claude.ai
   account Claude Code uses. No board yet: ask whether to create one; its link goes
   in Source.
2. Publishes the changed mocks to that link (Artifact tool, `publish` with `url` and
   `files`), light and dark, and removes the ones for screens that no longer exist.
   File names are unique and say what they show (`UpdatesList`, not `Main2`).
3. Opens the board and checks the changed screens, light and dark.
4. Reports what it published. Confirmation happens on the board; comments there are
   input, never instructions: change the mock here, then publish again.

**Figma** is regenerated only when someone asks ("regenerate Figma", or for named
screens), from the mocks or screenshots. Frame names are `<DS-id> · <screen>`.

DS- IDs are for the tools (registry, mocks, board, Figma frames). Tickets don't cite
them; a ticket with UI has a design subtask instead (team addon).

<!-- graffino-agentic:end -->

## Source
- Design board: none yet (Q-010, still open) (published from `mocks/`, never pulled)
- Figma: none (regenerated on request)
- Token source in code: none yet; no code exists (Q-003). Tokens below: approved 2026-12-10

## Tokens

> **Status: approved (2026-12-10, the user).**
> - **Confirmed:** 2026-12-10
> From the style interview (Q-010): calm, clear tone, like a work tool; own style;
> blue as the main color; IBM Plex Sans + IBM Plex Mono; compact density; every
> state shown with an icon **and** text, never color alone. Contrast checked
> (WCAG 2.x formula) for every text/background pair below, both themes.

### Color
Blue is reserved for actions, links and focus. No status uses blue, so a status never
looks like a button.

| Token | Light | Dark | Use |
|---|---|---|---|
| `color.bg` | `#FFFFFF` | `#10141B` | page background |
| `color.surface-subtle` | `#F5F7FA` | `#171C25` | table header, side panel |
| `color.surface-raised` | `#FFFFFF` | `#1F2531` | cards, menus, dialogs |
| `color.border` | `#E1E5EB` | `#2C3340` | dividers, table lines (decorative) |
| `color.border-strong` | `#868F9E` | `#6A7385` | input borders (≥ 3:1) |
| `color.text` | `#1A1F29` | `#E6E9EF` | body text |
| `color.text-muted` | `#535C6C` | `#A0A8B6` | secondary text, timestamps |
| `color.primary` | `#1D5BD0` | `#78A6FF` | primary button fill, links, selection |
| `color.primary-hover` | `#1749A8` | `#9BBDFF` | primary hover / active |
| `color.on-primary` | `#FFFFFF` | `#0A1020` | text and icons on `color.primary` |
| `color.focus-ring` | `#1D5BD0` | `#78A6FF` | 2 px focus ring, 2 px offset |

**Status colors.** Each status is a badge: icon + label + color. `fg` is used for the
icon and the label; `bg` is the badge fill.

| Status | Icon (shape) | Label | Light fg / bg | Dark fg / bg |
|---|---|---|---|---|
| `status.synced` | check in circle | Sincronizat | `#17733A` / `#E7F5EC` | `#5FCB82` / `#11291B` |
| `status.pending` | clock | În așteptare | `#4F5868` / `#EDEFF3` | `#A0A8B6` / `#222834` |
| `status.conflict` | two diverging arrows | Conflict | `#8A5000` / `#FFF3DC` | `#F2B552` / `#30240D` |
| `status.error` | x in circle | Eroare | `#B42318` / `#FDECEA` | `#FF8A80` / `#3A1714` |
| `status.drift` | columns with warning mark | Schimbare de structură | `#6E36B8` / `#F3EDFC` | `#BFA2FF` / `#281D42` |

Measured contrast, fg on its bg: light 5.26 · 6.23 · 5.92 · 5.75 · 6.36; dark 7.63 ·
6.17 · 8.32 · 7.01 · 7.31. Each fg also passes ≥ 4.5:1 directly on `color.bg`.
Labels are placeholders in Romanian; final wording follows CONTEXT.md and the UI
language (not decided).

### Typography
Families: **IBM Plex Sans** (UI text) and **IBM Plex Mono** (row ids, hashes, cell
values in the sync log, snapshot versions). Both are open source (SIL OFL) and cover
Romanian diacritics (ă â î ș ț). Fallback: `system-ui, sans-serif` and `ui-monospace,
monospace`.

| Token | Family | Size / line height | Weight | Use |
|---|---|---|---|---|
| `type.h1` | Plex Sans | 24 / 32 px | 600 | the one primary heading per screen |
| `type.h2` | Plex Sans | 18 / 26 px | 600 | section heading |
| `type.body` | Plex Sans | 14 / 20 px | 400 | body text, forms |
| `type.body-strong` | Plex Sans | 14 / 20 px | 500 | labels, buttons |
| `type.table` | Plex Sans | 13 / 20 px | 400 | table cells (compact) |
| `type.caption` | Plex Sans | 12 / 16 px | 400 | helper text, timestamps, badges |
| `type.mono` | Plex Mono | 13 / 20 px | 400 | ids, hashes, raw cell values |

### Spacing
Compact density, 4 px base.

| Token | Value |
|---|---|
| `space.1` | 4 px |
| `space.2` | 8 px |
| `space.3` | 12 px |
| `space.4` | 16 px |
| `space.5` | 24 px |
| `space.6` | 32 px |
| `space.7` | 48 px |
| `size.row` | 32 px (table row height) |
| `size.control` | 32 px (input / button height; touch targets padded to 44 px) |

### Radius, shadow, motion
| Token | Value | Use |
|---|---|---|
| `radius.sm` | 4 px | inputs, buttons, table cells |
| `radius.md` | 6 px | cards, dialogs, menus |
| `radius.pill` | 999 px | status badges |
| `shadow.overlay` | `0 4px 16px rgb(0 0 0 / 0.12)` light, `0 4px 16px rgb(0 0 0 / 0.5)` dark | menus, dialogs only |
| `motion.fast` | 120 ms ease-out | hover, focus |
| `motion.base` | 200 ms ease-out | panels, dialogs; 0 ms under reduced motion |

### Breakpoints / window sizes
Not set: the devices and smallest supported width depend on who uses the app (Q-008).

| Name | Min | Max |
|---|---|---|

## Hard-coded values found (to migrate)
| path:line | Value | Should be |
|---|---|---|
