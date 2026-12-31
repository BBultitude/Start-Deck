# Start-Deck — Handoff.md

*Checklist and history for handing work from design/planning to Claude Code. The operating rules, scope boundaries, conflict order and gap protocol live in [`CLAUDE.md`](../CLAUDE.md), the single source; this file does not repeat them.*

## 1. Handoff is ready when
- [ ] The active `Docs/Design-vX.md` is approved and locked
- [ ] `Docs/Improvements.md` is approved by the owner and every task has acceptance criteria
- [ ] `CLAUDE.md` and this file are current
- [ ] Supporting documents are present if they exist
- [ ] No "TBD", blank fields or open questions remain (Design placeholders in section 16 must each have an interim assumption)

Do not start a build task if any item is open.

## 2. Files that must be in the repository root before a build session
| File | Required |
|---|---|
| `CLAUDE.md` | Yes |
| `Docs/Design-vX.md` (all versions kept; highest is active) | Yes |
| `Docs/Improvements.md` | Yes |
| `Docs/Handoff.md` | Yes |
| Supporting documents (gap analyses, pending design changes) | If they exist |

The repository root is the folder Claude Code is launched from.

## 3. Session checklist
**Before the session:**
- [ ] Owner has the local Node on the project's current LTS line (needed from TASK-004)
- [ ] Working tree is clean or the owner has noted what is uncommitted

**At session start (plan mode):**
- [ ] Active design version named by Claude Code
- [ ] Architecture understanding confirmed
- [ ] Owner chose the task; approach and affected files stated; owner approved

**At session end:**
- [ ] Acceptance criteria ticked only for what was actually verified
- [ ] Implementation Notes written, including anything not verified
- [ ] Nothing committed or pushed unless the owner asked

## 4. Returning to design mid-implementation
1. Claude Code stops and documents the gap (`CLAUDE.md` section 5).
2. The owner takes the gap to design/planning.
3. If a design change is needed, a new `Design-vX.md` is produced and approved; if not, `Improvements.md` is updated.
4. Updated documents are placed in the repository root; Claude Code detects the new design at the next session start.

As-built deviations noticed during a build are recorded in `Docs/Pending-Design-Changes.md` (created when first needed) for the next design version.

## 5. Version history
| Version | Date | Change |
|---|---|---|
| v1 | 2026-12-31 | Initial document; operating rules held in `CLAUDE.md` |

*Update this table whenever this file is revised.*
