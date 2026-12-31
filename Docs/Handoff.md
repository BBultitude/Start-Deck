# Start-Deck — Handoff.md

*Checklist and history for handing work from design/planning to Claude Code. The operating rules, scope boundaries, conflict order and gap protocol live in [`CLAUDE.md`](../CLAUDE.md), the single source; this file does not repeat them.*

## 1. Handoff is ready when
- [x] The active `Docs/Design-vX.md` is approved and locked
- [x] `Docs/Improvements.md` is approved by the owner and every task has acceptance criteria
- [x] `CLAUDE.md` and this file are current
- [x] Supporting documents are present if they exist
- [x] No "TBD", blank fields or open questions remain (Design placeholders in section 16 must each have an interim assumption)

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
| v1.1 | 2026-12-31 | Section 1 ticked after the owner approved and locked Design-v1 and Improvements |
| v1.2 | 2026-12-31 | Added section 6 (current status): Design-v2 and tasks TASK-012 to TASK-026 drafted |
| v1.3 | 2026-12-31 | Owner said "approved and locked": Design-v2 locked and active; section 6 updated |

## 6. Current status (2026-12-31)
- **Active design:** `Docs/Design-v2.md` (**Approved, Locked** by the owner on 2026-12-31) for the sections it names; `Docs/Design-v1.md` (Approved, Locked) for everything else. The owner has not yet named a task: ask which one (`CLAUDE.md` section 4). TASK-012 to TASK-026 are approved to start one at a time on the owner's say-so; none has started.
- **Supporting documents for v2:** `Docs/Greetings-draft.md` (243 greeting lines, reviewed for offence; the owner prunes and approves the final list before TASK-023 completes) and `Docs/Restyle-mock.html` (owner-approved visual reference for TASK-016).
- **Proposed order:** TASK-020, 012, 013, 014, 015, 026, 016, 025, 021, 024, 023, 022, 017, 018, 019 (`Docs/Improvements.md` section 4). Suggested first task: TASK-020's server fixes (independent).
- **Owner decisions this session:** Edit mode always starts in View; collapse is per computer; settings drawer behind a gear; two separate search boxes (final); bookmarks open in a new tab and Google search in the same tab; sorting synced and changed in Edit mode (assumed, P-v2-06); favicons stay browser-side (server-side fetching deferred); duplicate warning, bookmark import, Quick launch, light theme, greeting, focus-on-load in scope; accent colour waits for the finished UI.
- **Audit:** no "Must fix"; its six "Should fix" items are required for the v2 release. One is an owner action: confirm `STARTDECK_CLIENT_IP_HEADER` and `STARTDECK_TRUSTED_PROXIES` on the live host.
- **Owner actions outstanding:** edit and approve the final greeting list (before TASK-023 completes); name the first task; decide Cloudflare Web Analytics for the hostname; delete the four `live-*.png` screenshots in the repo root (they show real link names; git-ignored); commit when ready (nothing from this session is committed).
- **Not verified in this session:** no tests, container or CI were run; the host Node is still 20.19.2.

*Update this table whenever this file is revised.*
