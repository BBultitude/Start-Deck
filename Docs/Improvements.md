# Start-Deck — Improvements.md

## 1. Document Metadata

| Field | Value |
|---|---|
| Project | Start-Deck |
| Repository | https://github.com/BBultitude/Start-Deck (default branch `master`) |
| Document path | `Docs/Improvements.md` |
| Date updated | 2026-12-31 (TASK-001 to TASK-010 built; approved by the owner; TASK-011 in progress) |
| Author | Claude (Strategist role) |
| Reviewed by | Bryan Bultitude (approved 2026-12-31) |
| Approval status | **Approved by the owner, 2026-12-31**, together with `Docs/Design-v1.md` (Approved, Locked). Task approvals were given one at a time in plan mode; the owner then reviewed the whole set. |
| Active architecture | `Docs/Design-v2.md` (Approved, Locked 2026-12-31) for the sections it names; `Docs/Design-v1.md` (Approved, Locked) for everything else. Tasks TASK-012 to TASK-026 (section 3b) implement Design-v2 and are approved to start one at a time when the owner names the task; none has started. |

---

## 2. Summary of Current State

- **Codebase:** `index.html` (about 1,720 lines, no dependencies): the baseline plus the Homepage-style restyle (TASK-002), the Google search row (TASK-003), the sync core and UI (TASK-005, TASK-006) and the accessibility fixes (TASK-010). 243 in-page self-checks pass (`?test`) in Chromium and Firefox. `server/index.mjs` (TASK-004) is the PIN-protected config API with 31 passing tests. The Dockerfile, compose file and GitHub workflows (TASK-007, TASK-008) and the README (TASK-009) are built; the CI and image workflows have never run on GitHub. Nothing is committed yet (all files are untracked).
- **Repository:** `LICENSE` (MIT), `.gitignore`, `.dockerignore`, `CLAUDE.md`, `README.md`, `Dockerfile`, `docker-compose.yml`, `.github/`, `server/`, `index.html` and `Docs/` (Design-v1, this file, Handoff).
- **Design placeholders:** P-02, P-03 and P-04 resolved; P-01 (Cloudflare plan limits) and P-05 (GHCR visibility) stay open with interim assumptions, to be settled at deployment and at the first publish.
- **Release scope:** `v1.0.0` implements Design-v1 (TASK-002 to TASK-011).
- **Local tooling:** development uses Node 26 LTS to match the image. Server tests have been run in `node:26-alpine` throughout; the owner reports upgrading the host to Node 26.

---

## 3. Improvements List

Task status values: `Not started` · `In progress` · `Complete` · `Blocked`.
**Implementation Notes** are written by Claude Code during and after implementation.

---

### TASK-001 — Baseline single-file start page

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete |
| Priority | High |

**Description:** The existing `index.html`: collections of links, live filter, add/rename/delete with Undo, keyboard and drag-and-drop reorder, collapse, JSON export/import with strict validation, corrupt-storage protection, two themes, responsive layout, `?test` self-checks.

**Motivation:** The foundation every later task builds on.

**Impact:** Usability; data safety.

**Dependencies:** None.

**Risks:** `file://` storage behaviour, real touch, Firefox/Safari and screen readers were never tested (Design-v1 section 3.5).

**Acceptance Criteria:**
- [x] `?test` reports 71/71 checks passing and sets the title to `TESTS OK`.
- [x] Corrupt storage is kept as `launcher.v1.corrupt` and never overwritten.
- [x] Works from 320 px to wide screens.
- [ ] The file is committed to this repository (owner action).

**Implementation Notes:** Built in the earlier Launcher session; no work remaining except committing it.

---

### TASK-002 — Homepage-language restyle

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete |
| Priority | High |

**Description:** Apply Design-v1 section 6.1: new tokens for both themes, 30 px titlebar strip (title left; clock then sync button placeholder right), faint grid and glows, diamond divider, cyan prompt, flat compact cards with amber hover/focus cue, amber primary and outlined secondary buttons, `// TITLE` dialog headings, JetBrains Mono-first font stack with no web-font request, 3 px amber focus ring, rewritten `forced-colors` block. Replace visible "Launcher" text (banner prompt, hint text); keep the `launcher.*` storage keys.

**Motivation:** The new UI (Google row, sync) is built in this language; do it first.

**Impact:** Appearance, contrast, density.

**Dependencies:** TASK-001 committed.

**Risks:** Contrast regressions; losing density. Mitigation: every colour pair is a `?test` row; screenshots at three widths.

**Acceptance Criteria:**
- [x] `?test` has contrast rows for text, mid, dim, amber, cyan, error, ok on bg/card/card-hover/titlebar/field in **both** themes, `#012456` on amber, and control borders at 3:1; all pass.
- [x] Hover/focus uses a non-colour cue (left bar and underlined title).
- [ ] Edit/delete buttons are always visible under `(hover:none)`.
- [x] Body and link titles are 1 rem, hosts .85 rem, nothing under .75 rem.
- [x] No request leaves the page (no Google Fonts).
- [ ] Usable at 320 px and 200% zoom; titlebar wraps; clock hidden at ≤ 40 rem.
- [x] `forced-colors`: borders remain, overlays hidden, hover/focus cue visible.
- [ ] Screenshots of both themes at 320/800/1920 px reviewed by the owner.
- [x] No visible text says "Launcher"; existing data still loads.

**Implementation Notes:** (2026-12-31)
- All changes are in `index.html`. New token set (`--card`, `--card-hover`, `--titlebar`, `--border`, `--border-warm`, `--ctl`, `--amber`, `--cyan`, `--on-amber`, ...) per Design-v1 6.1; core theme has its own values. The tile hover inversion was removed. Collapse/rename/drag behaviour is unchanged.
- `?test` went from 71 to 150 rows (all pass): 70 contrast rows (7 text tokens on 5 surfaces, both themes), `on-amber` on amber, and `--ctl` borders at 3:1 against `bg` and `card` (classic worst case 3.32).
- Verified in Chromium via Playwright over a local web server: add/edit-dialog, filter, rename, delete and Undo, collapse, Alt+arrow reorder, drag-and-drop, export (filename `start-deck-DATE.json`) and import with Undo, corrupt-storage banner, both themes at 320/800/1920 px with no horizontal overflow, forced-colours emulation, and that the only external requests were the Google navigations.
- Decisions made while building (please confirm): the `PS BB:\` prefix on collection headings is hidden at 40 rem or narrower so the name stays readable; in forced-colours mode the hover/focus cue is a Highlight frame (system text colours are kept), because a Highlight background made the icon buttons unreadable; the Get-Help banner drops the "keep this file in one place" sentence when served over http(s).
- **Not verified:** the `(hover:none)` always-visible edit/delete rule (CSS only; no touch device), 200% zoom (320 px width was checked, not browser zoom), Firefox/Safari, screen readers (TASK-010). `:has()` is used for the card focus ring and needs a current browser. The owner's visual review of the screenshots is still outstanding (the screenshots are in the git-ignored `.playwright-mcp/` folder).

---

### TASK-003 — Google search row and locale

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete |
| Priority | High |

**Description:** Design-v1 section 6.2: second `role=search` row, `googleUrl()` with the suffix allowlist, `settings.gdomain` via a new string/allowlist branch in `loadSettings`, Options select, `g` shortcut, hint text and Get-Help banner updates, `newTab` and Ctrl/Shift+Enter behaviour.

**Motivation:** Search the web from the start page using the owner's Google site.

**Impact:** Daily use; privacy note shown in Options.

**Dependencies:** TASK-002.

**Risks:** Overflow at 320 px; `g` swallowed by screen-reader browse mode. Mitigation: dim host hidden at ≤ 40 rem; the box is also reachable by Tab.

**Acceptance Criteria:**
- [x] `googleUrl` rows in `?test`: `& # %`, unicode, spaces, empty, unknown suffix (falls back to `com.au`), every allowlisted host matches `^www\.google\.`.
- [x] Enter opens the search in the same tab by default; follows `newTab`; Ctrl/Shift+Enter inverts; empty input does nothing; IME composition Enter is ignored.
- [x] Two landmarks with distinct names; the Google name tracks the locale.
- [x] `g` focuses the box only when no field/dialog is focused and shortcuts are on; Esc clears then blurs.
- [x] No `<form>` and no CSP change needed for navigation.
- [x] No layout overflow at 320 px.

**Implementation Notes:** (2026-12-31)
- `googleUrl()`, the `GSUF` suffix allowlist and `GNAME` labels sit next to the `settings` object in `index.html`; `loadSettings` has a string-in-allowlist branch for `gdomain`. Options gains a "Google site" select (focus is kept when it changes, checked with real keyboard input).
- Enter in the box, the Search button, Ctrl/Shift inversion of the New-tab option, empty input, `g`, Esc (clear then blur), shortcuts-off and tampered-storage fallback were all driven in Chromium; Google requests were intercepted, so no real Google request was made. URLs checked: `https://www.google.com.au/search?q=a%26b%20c%23d%25` and `https://www.google.co.nz/search?q=kiwi`.
- Design call to confirm: Ctrl/Shift+Enter **inverts** the New-tab option for Google (per Design-v1 6.2), whereas the existing filter box **forces** a new tab with Ctrl/Shift. They are not identical today; say if you want the filter changed to match.
- **Not verified:** IME composition (guarded by `!e.isComposing`, no IME available here), screen-reader behaviour of `g` in browse mode (TASK-010).

---

### TASK-004 — Sync server and its tests

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete |
| Priority | High |

**Description:** `server/index.mjs` (Node 26, built-ins only) and `server/index.test.mjs` per Design-v1 sections 9 and 12: serves only `index.html` and the API; env config; trusted-proxy client-IP; login with session tokens; lockout, global ceiling and tarpit; config store with equality-only revision, daily snapshots, corrupt-file handling; hardening headers; `robots.txt`.

**Motivation:** The shared source of truth for sync, safe on the internet behind a tunnel.

**Impact:** Security; data safety.

**Dependencies:** TASK-001. Node 26 available for testing (done in a container; the host upgrade is still outstanding).

**Risks:** Lockout logic errors; IP spoofing; data loss on write. Mitigation: dedicated tests; atomic writes.

**Acceptance Criteria:**
- [x] `node --test server/*.test.mjs` passes on Node 26.
- [x] Refuses to start unless `STARTDECK_PIN` is exactly six digits and not a refused trivial value.
- [x] Wrong PIN `401`; locked key `429` + `Retry-After` even with the right PIN; lock doubles to a 1 hour cap and resets after 24 h quiet; more than 10 failures per hour returns `429` for every login but does not affect existing tokens; tarpit 1 s and `503` at 20 pending; counter map capped.
- [x] Client-IP header ignored unless the connection is from a trusted proxy; right-most untrusted `X-Forwarded-For` entry used; IPv6 keyed by /64.
- [x] Changing the PIN and restarting invalidates all sessions; logout revokes the caller's.
- [x] `GET` empty store is `404 {empty:true}`; `PUT` with `baseRev:null` creates; stale `baseRev` `409` with the server copy; empty store with non-null `baseRev` `409 {rev:null}`; identical state is a no-op.
- [x] `415`, `413` (with `Connection: close`), `400`, `405`, unknown route `404`; no CORS headers; `Cache-Control: no-store` on `/api`.
- [x] Daily snapshot taken before the day's first overwrite, 7 kept; corrupt `config.json` is moved to `config.corrupt.json`, API answers `500`, never "empty".
- [x] `robots.txt`, `X-Robots-Tag: noindex`, `nosniff`, `no-referrer`, `X-Frame-Options: DENY`, CSP with `frame-ancestors 'none'`.
- [x] Authorization headers and bodies never logged; lock transitions logged.

**Implementation Notes:** (2026-12-31)
- Files: `server/index.mjs` (about 550 lines, built-ins only) and `server/index.test.mjs` (31 tests). `createApp(options)` is async and returns `{handler, close, stats}`; clock, tarpit delay, lock limits, log sink and the proxy list are injectable. Pure helpers (`pinProblem`, `loadConfig`, `parseProxies`, `resolveClientIp`, `ipKey`, `canon`) are exported for the tests.
- Verified: `node --test server/*.test.mjs` passes 31/31 on host Node 20.19 **and** 31/31 on Node 26.15.1 (`docker run node:26-alpine`, repo mounted read-only). A mutation check (trust test removed, tarpit cap removed, no-op PUT removed, lock check removed, PIN check removed) made 2, 1, 1, 4 and 11 tests fail respectively, so the tests do exercise those rules. A smoke run of the real process with curl showed the page headers, `401`/token, `404` empty, create, stale `409`, update, logout then `401`, `600` file modes, and refusal to start (exit 1, PIN not echoed) for `123456`, a missing PIN and a 5-digit PIN.
- Decisions to confirm: (1) the weak-PIN rule is broader than the three examples in the design (one repeated digit, +1/-1 runs, 2- and 3-digit repeats); (2) a corrupt `config.json` is moved to `config.corrupt.json` and the API answers `500` until the owner restores a file and restarts (also after a restart when only the corrupt copy exists), so it can never read as "empty"; add one line to the README in TASK-009; (3) `sessions.json` keeps a salted HMAC of the PIN only to notice a PIN change; (4) a successful login clears that key's failure counter; (5) a malformed PIN (not six digits) counts as a wrong PIN.
- **Race fixed after an automated security review:** the login throttle was checked before the body was read, so attempts stalled mid-body could all pass it and be judged after a lock had formed. The check is now repeated after the body is read, with no `await` between it, the PIN comparison and the failure count. Regression test: six requests held mid-body, the key is then locked, and all six (carrying the right PIN) must get 429; it fails against the old code. A 40-request simultaneous burst test is also kept, but it passed against the old code too, so it is only a guard. Tests are now 31/31 on Node 20 and Node 26.
- `?test` is unaffected. The page's meta CSP is still `connect-src 'none'`, so the page cannot call the API until TASK-005 changes it; the server's page response adds `frame-ancestors 'none'` as a header.
- **Not verified:** behaviour behind Cloudflare (header, WAF, tunnel); real 1 s tarpit and 1-hour lock durations (tested with an injected clock and a 150-400 ms tarpit); durability after a power cut (the directory is not fsynced after rename, noted as a `shortcut:` in the code); memory use under load. The host still runs Node 20 (end-of-life); upgrade it before TASK-007 so local runs match the image.

---

### TASK-005 — Client sync core and safety rules

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete |
| Priority | High |

**Description:** Design-v1 section 6.3 as pure, testable helpers plus the fetch layer: `launcher.sync` state, `commit()`/`commitPrefs()`, `prefs` in `validateState` (with bidi stripping), `acceptRemote`, `planSync`, content-equality ignoring `collapsed`/`prefs`, single-flight debounced push with edit counter, `syncNow()` triggers, gated pull via `busy()`/`flushPending`, re-seed guard, error mapping, CSP `connect-src 'self'`, no-fetch conditions.

**Motivation:** Local-first sync that cannot lose or ping-pong data.

**Impact:** Data integrity; uniform experience across computers.

**Dependencies:** TASK-004 (a server to test against), TASK-002.

**Risks:** Ping-pong, lost edits, resurrecting a signed-out session. Mitigation: adoption never calls `commit()`; tests for each.

**Acceptance Criteria:**
- [x] `?test` rows: `planSync` matrix (untouched, dirty, newer server, empty server, reset server, corrupt local never pushes, re-seed clears meta); `acceptRemote` rejects `v:2` and `skipped>0` and strips bidi; edit during an in-flight push stays dirty; adoption leaves `dirty=false` and schedules no push; `validateState` `prefs` (unknown theme/suffix dropped, booleans only, missing `prefs` leaves local settings); old v1 backups still import; presentation-only differences do not raise a conflict.
- [x] No fetch is attempted on `file:`, in `?test`, with `ui.saveError`, or when `/api/health` is not JSON.
- [x] Two browser contexts: A uploads, B adopts; edits propagate on refocus or "Sync now"; server rev is stable once both settle (no ping-pong).
- [x] Theme, locale, `newTab`, icons, shortcuts and collapsed state follow the PIN to a fresh profile; `launcher.sync`, `launcher.lastExport` and `launcher.firstRunDismissed` do not sync or export.
- [x] A pull never destroys an in-progress rename.
- [x] `401` clears only the token; `429` keeps it; HTML/proxy replies and network errors read as Offline, never Synced.
- [x] Wiped server volume produces a "server was reset" offer, never an empty adopt.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- Files: `index.html` only (about +400 lines including 65 new self-checks; server unchanged). New section "2b. sync core"; `commit()` now also calls `markEdit()` and `schedulePush()`; new `commitPrefs()` replaces the direct settings writes (theme, icons, new tab, shortcuts, hint, Google site); "Start fresh" no longer calls `commit()`; CSP is `connect-src 'self'`; Export now includes `prefs`, Import applies them (its Undo restores links only).
- Public hook for TASK-006 and tests: `window.StartDeck = {signIn, signOut, syncNow, status, useServer, keepLocal, uploadLocal, dismissLost}`. `status()` returns `{status, msg, until, kind, counts, signedIn, dirty, rev, last, lost}`; `data-sync` on `<html>` carries the status (`off signin ok syncing offline paused error conflict`). `kind` is one of `conflict first reset offer-upload unreadable`. There is deliberately no visible UI yet.
- Behaviour: all server data enters through `acceptRemote` then `adoptServer`, which never calls `commit()`. Pushes and pulls run one at a time (a pull can never plan from a copy a push has just replaced). A pending decision (`sy.conflict`) blocks pushing. The loser of a conflict is saved to `launcher.v1.lost` (`{side, at, doc}`) before it is replaced; if that save fails nothing changes. A pull is held (`ui.pullPending`) while a rename, drag or dialog is open and applied by `flushPending`.
- Verified: headless `?test` 215/215 (was 150). Mutation checks on scratch copies (adoption marking dirty, corrupt-local guard removed, in-flight-edit tracking removed, busy gate removed) each made 1 to 7 rows fail. Two-computer test with Playwright against the real server (`node server/index.mjs`, throwaway PIN, scratch data dir, spare port, stopped by PID): A uploads, B and a fresh profile C adopt silently with no PUT from them; theme follows the PIN; no ping-pong (server rev unchanged over 3 s of syncs); edit on B reaches A; delete and Undo both sync; both sides offline-edit then reconnect gives a conflict with local intact; "use synced" and "keep mine" both work and the loser is in `.lost`; a held pull applies after Escape; a rename with nothing else changed pushes; a bad token gives signin with rev and dirty kept; a proxy HTML reply reads as offline; a restarted server with an empty data directory gives signin and then the "reset" offer with local links kept; no request left the page's own origin. Server tests still 31/31.
- Decisions to confirm: (1) preference-only edits never clear "untouched", and an untouched seed is never pushed; (2) when only `collapsed` or preferences differ the server copy wins silently, even if this computer has unsent presentation changes; (3) corrupt local data is never pulled over or pushed automatically (Design-v1 section 11 says connect and pull are allowed; resolving it is left for TASK-006); (4) a concurrent rename on one computer and an added link on another is reported as a conflict, not merged; (5) other tabs re-sync when `launcher.sync` changes, which can send a pending edit from a second tab.
- **Not verified:** each preference other than theme and Google site travelling in a real browser (covered by `cleanPrefs`/`applyPrefs` rows only); Export then Import of `prefs` through the file dialog; Firefox and Safari; real flaky networks (offline was simulated); behind Cloudflare; multi-tab races beyond the single-tab flows above.

---

### TASK-006 — Sync UI

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete |
| Priority | High |

**Description:** Titlebar status button with the eight states, PIN dialog and connect outcomes, connected view with Sync now and Sign out, conflict banner with a saved copy of the loser (`launcher.v1.lost`, downloadable), first-run banner with the per-device `launcher.firstRunDismissed`, http warning, toasts, and the `renderSync()` path that never calls `render()`.

**Motivation:** Make sync understandable and safe to operate.

**Impact:** Usability; accessibility.

**Dependencies:** TASK-005.

**Risks:** Focus loss, noisy announcements. Mitigation: announce only transitions into connected/conflict/error; build banners once.

**Acceptance Criteria:**
- [x] PIN dialog: label "6-digit PIN", numeric keypad, paste allowed, Show PIN toggle, Connect `aria-disabled` until six digits, errors announced once with focus returned to the field, lockout shows a clock time, Esc aborts the request.
- [x] `dialogOpen()`/`busy()` include the PIN dialog (shortcuts, Ctrl+Z, paste and adoption do not fire behind it).
- [x] Connect outcomes exactly as Design-v1 section 12.3 (silent adopt with toast; choose with focus on Cancel; offer upload when the server is empty; never offer to upload an untouched seed).
- [x] Conflict banner: equal-weight buttons with counts, nothing pre-selected, focus not stolen, announced once; each choice works and the loser is downloadable.
- [x] Routine adoption has no Undo; Import's Undo still restores the right data after a later sync.
- [x] Sign out warns if dirty, leaves links in place.
- [x] Status text uses glyph plus words; on `file:` the button explains why sync is unavailable.
- [x] Keyboard-only run through connect, conflict and sync succeeds.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- Files: `index.html` only (about +300 lines plus 27 new self-checks; server unchanged). New section "2c. sync UI". Markup: `#syncBtn` in the titlebar, `#syncBanners` (separate from `#banners` so `render()` never rebuilds it) and `<dialog id="sdlg">` with PIN, connected and decision views. `setStatus()` now calls `renderSync()`, which never calls `render()` and rebuilds the banners only when their signature changes. `dialogOpen()` includes `#sdlg`.
- Small changes to the TASK-005 core: `signIn(pin, {noSync, ctl})` (the PIN dialog closes before the first pull, so adoption is not held back by its own dialog), `api()` accepts an `AbortController`, `sy.conflict.counts` gained collection counts, `readLost()`, and toasts now use proper plurals ("Loaded 41 links in 6 collections.").
- Behaviour: status button `Sync: off`, `Connecting...` (first probe pending), `Sync: sign in`, `Synced HH:MM`, `Syncing...`, `Offline, saved here`, `Conflict: choose`, `Paused until HH:MM`, `Sync error`; accessible name is `Sync status: <state>`; below 40 rem the glyph, words and time all stay (changed in TASK-010; the words used to be hidden). On `file:` or a server without the API the button is `aria-disabled` but focusable and a toast explains why. With a pending decision, activating the button moves focus to the banner choices. Cancel on the connect-time choice leaves the decision in the banner (nothing changes). The saved copy of the replaced links downloads as a valid backup (`start-deck-replaced-DATE.json`) and stays until dismissed.
- Verified: headless `?test` 242/242 (was 215); mutation checks (sync dialog dropped from `dialogOpen()`, banner always rebuilt) each failed the expected row. Playwright against the real server (two throwaway-PIN servers on spare ports, scratch data directories, stopped by PID): keyboard-only connect (Tab to the button, Enter, type, Enter) with `aria-disabled` until six digits, letters stripped, insertText paste, Show PIN, wrong PIN alert with `aria-invalid` and focus back in the field, error cleared on typing, "Connecting..." state, focus returned to the status button, `/` ignored behind the dialog; first-run banner and Not now (persists across reload); silent adopt with toast; both-have-data choice dialog with focus on Cancel, Cancel leaves a banner, banner reachable by keyboard, "use synced" and "keep this computer" both work, saved copy downloaded (valid backup) and dismissed; empty server offers upload (one choice) and uploading works; an untouched seed on an empty server is not offered an upload; sign out warns when changes are unsent and keeps links; Esc during a held login stores no token; five wrong PINs show a clock time; Sync now; no horizontal overflow at 320, 800 and 1920 px in both themes; PIN dialog fits at 320 px; no request left the page's own origin; add, delete with Undo, rename and filter still work. Server tests 31/31.
- Screenshots for owner review are in `.playwright-mcp/` (git-ignored): `sync-firstrun`, `sync-pin-error`, `sync-connected`, `sync-connected-view`, `sync-offline`, `sync-choose`, `sync-conflict-banner`, `sync-conflict-b`, `sync-offer-upload`, `sync-lockout`, `sync-classic-*`, `sync-core-*`, `sync-forced-colours`, `sync-pin-320`.
- Decisions to confirm: (1) extra label `Sync: sign in` and `Connecting...`; (2) Cancel on the connect-time choice keeps you signed in with the decision pending; (3) sign-out confirmation uses `window.confirm`; (4) the http warning appears only inside the PIN dialog; (5) after a manual sign out the "sign in again" banner shows (the device had synced before); (6) a sync decision banner sits after the header, so keyboard users reach it via the status button rather than ten Tab stops.
- **Not verified:** screen readers (announcement wording only checked in `#live`), Firefox and Safari, real touch, 200% zoom, the non-local `http:` warning in a real browser (pure-function rows only), forced-colours screenshot not yet reviewed by eye, behind Cloudflare. A paste from the clipboard was simulated with `insertText`, not a real paste event.

---

### TASK-007 — Container image and compose

| Field | Detail |
|---|---|
| Category | Infrastructure |
| Status | Complete (Trivy gate and GHCR push pending TASK-008) |
| Priority | High |

**Description:** `Dockerfile`, `.dockerignore` and `docker-compose.yml` per Design-v1 sections 13.1 and 13.2, following SecBrief's shape.

**Motivation:** One small, hardened container.

**Impact:** Deployment, security.

**Dependencies:** TASK-004.

**Risks:** Read-only root breaking writes. Mitigation: `/data` volume and tmpfs `/tmp`, tested.

**Acceptance Criteria:**
- [x] `docker build` succeeds from `node:26-alpine`; runs as uid 10001; only `index.html` and `server/index.mjs` are copied.
- [x] `docker compose up -d` reaches `healthy`; compose refuses to start without `STARTDECK_PIN`.
- [x] Runs on a read-only root with `cap_drop: ALL` and `no-new-privileges`; port published on `127.0.0.1:3000` only.
- [x] The two-context sync test passes against the container; data survives `docker compose down` and `up`.
- [x] No tests or secrets inside the image.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- Files: `Dockerfile`, `.dockerignore`, `docker-compose.yml` (repo root). `FROM node:26-alpine`; `apk upgrade`; user and group 10001 (`startdeck`); `/data` owned by it; `COPY index.html` and `COPY server/index.mjs` only; `USER 10001`; `VOLUME /data`; healthcheck is a Node `fetch` of `/api/health` (no curl added); `CMD node server/index.mjs`. Compose follows SecBrief: `127.0.0.1:3000:3000`, named volume `start-deck-data`, `read_only`, `tmpfs /tmp`, `cap_drop ALL`, `no-new-privileges`, `STARTDECK_PIN` required (`:?` message), client-IP header and trusted proxies passed through empty by default.
- **Addition beyond the design text:** the Dockerfile removes npm and npx (`/usr/local/lib/node_modules`). A local Trivy scan (HIGH and CRITICAL, unfixed ignored) found 22 HIGH findings, all in npm's bundled `tar`; the app has no dependencies and never runs npm. After removal the scan reports 0 (Alpine 3.25.1 layer clean). Same approach SecBrief uses for pip.
- Verified (Docker 29.10.2, amd64, throwaway PIN, compose project `startdeck-test`): build succeeds; image user 10001; `/app` holds only `index.html` and `server/index.mjs`; no `.env`, tests or docs in the image; size about 256 MB (the base image's Node binary is most of it). `docker compose config` without a PIN fails with the custom message; a weak PIN makes the container exit with the server's refusal and the PIN is not in the logs. `docker compose up -d --build` reaches `healthy`; inspect shows read-only root, `CapDrop [ALL]`, `no-new-privileges`, port bound to `127.0.0.1` only (`ss` shows `127.0.0.1:3000`); writes to `/` and `/app` fail, `/tmp` is writable. The two-context browser sync test passes against the container (PIN dialog connect, adopt, edit propagation, conflict banner and "use synced"; only same-origin requests). `docker compose down` then `up` keeps the links (a fresh profile signs in and receives them); data files are mode 600 owned by uid 10001; no PIN or Authorization header in the logs. Unauthenticated `GET /api/config` returns 401. My test containers, network and volume were removed; the images `start-deck:test` and `ghcr.io/bbultitude/start-deck:edge` (local build) remain on this machine. Server tests 31/31, `?test` 242/242.
- Decisions to confirm: base tag `node:26-alpine` is not pinned by digest (Dependabot's docker ecosystem in TASK-008 tracks it); uid/gid created with Alpine `addgroup`/`adduser`; removing npm from the image.
- **Not verified:** the CI Trivy gate (digest copied from SecBrief), GHCR push, arm64 build, GitHub Actions (TASK-008, after you push); bind-mounted data directories (would need `chown 10001` by the operator, to go in the README in TASK-009); behaviour on other Docker versions or architectures.

---

### TASK-008 — CI, image workflow and Dependabot

| Field | Detail |
|---|---|
| Category | Infrastructure |
| Status | Complete locally (GitHub run not verified until you push) |
| Priority | High |

**Description:** `.github/workflows/ci.yml`, `.github/workflows/image.yml` and `.github/dependabot.yml` per Design-v1 section 13.4, copied from SecBrief and DockerMate.

**Motivation:** The owner's house standard for every project.

**Impact:** Supply-chain safety; repeatable releases.

**Dependencies:** TASK-007.

**Risks:** Invented or outdated pins. Mitigation: copy action SHAs and the Trivy digest verbatim from SecBrief; do not invent any.

**Acceptance Criteria:**
- [x] Workflows are a line-by-line diff against SecBrief's, with only project names, `IMAGE: ghcr.io/bbultitude/start-deck` and the Node test steps changed; DockerMate's `latest=auto` tag logic is used.
- [x] `ci.yml` runs `node --test server/*.test.mjs` and the headless Chrome `?test` check; both pass locally with the exact commands.
- [x] Trivy gate runs before any push; `packages: write` only on the image job.
- [x] Dependabot covers `github-actions` and `docker`, weekly.
- [x] The Actions run, Trivy result on the runner and GHCR push are stated as **not verified** until the owner pushes.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- Files: `.github/workflows/ci.yml`, `.github/workflows/image.yml`, `.github/dependabot.yml`. `image.yml` is DockerMate's file with only `IMAGE: ghcr.io/bbultitude/start-deck` and the scan tag changed (`diff` shows exactly three changed lines); it keeps `flavor: latest=auto` and the tag trigger `v[0-9]+.[0-9]+.[0-9]+*`, calls `ci.yml` first, grants `packages: write` on the image job only, and runs the Trivy gate (fixable CRITICAL, `--exit-code 1`) before the GHCR login and any push. `dependabot.yml` is SecBrief's with the `uv` ecosystem removed (`github-actions` and `docker`, weekly). All seven pins (six actions by SHA, Trivy by digest) were compared by script with SecBrief's workflows: zero differences; the only `uses:` without a SHA is the local `./.github/workflows/ci.yml`.
- `ci.yml` is new (SecBrief's is Python-specific): pinned checkout, then the exact commands from CLAUDE.md. **No `actions/setup-node` step:** none of your repositories has a pinned one to copy (only unpinned `@v4` in other projects), so the server tests run as `docker run --rm -v "$PWD":/app:ro -w /app node:26-alpine node --test server/*.test.mjs`, the same container pattern as the Trivy scan. The Chrome step prints the heading and `FAIL` rows before failing.
- Verified locally: `actionlint` (container image) reports no findings on the workflows; both CI commands run exactly as written (31/31 server tests on Node 26, `TESTS OK` in headless Chrome 159); the failure path was exercised on a scratch copy with a deliberately failing row (prints `FAIL ...`, exit 1); the amd64 image built as the workflow builds it and the **pinned** Trivy digest with the gate's exact flags exits 0 (Alpine 3.25.1 layer clean). `dependabot.yml` was checked by eye only (no YAML parser on the host).
- Decisions to confirm: (1) Node tests run in `node:26-alpine` by tag, so Dependabot will not bump that line (it is in a workflow, not a Dockerfile); bump it by hand with the Dockerfile when Node moves to the next LTS, or give me a pinned `setup-node` SHA to use instead; (2) the Trivy gate stays at fixable CRITICAL (house standard), although a local scan was also clean at HIGH; (3) the tag trigger and `latest=auto` follow DockerMate, so pre-release tags build and publish but never move `:latest`.
- **Not verified (needs your push):** the Actions run itself, the runner's preinstalled Chrome, Trivy on the runner, the GHCR push and its package permissions, the arm64 build, Dependabot, and any branch protection or required checks. The pinned Trivy image was pulled locally for the dry run.

---

### TASK-009 — README and operations documentation

| Field | Detail |
|---|---|
| Category | Documentation |
| Status | Complete (Cloudflare and GHCR statements not verifiable here) |
| Priority | Medium |

**Description:** Bring `README.md` from "planned" to as-built: quick start, env table, "Never publish port 3000", Cloudflare Tunnel and WAF reference setup, other proxies, backup and restore of the `start-deck-data` volume, PIN rotation, migration from the file version, pulling the published image, development commands, AI-code disclosure.

**Motivation:** Operators can run it without reading the design.

**Impact:** Operability.

**Dependencies:** TASK-007, TASK-008.

**Risks:** README drifting from behaviour. Mitigation: every command is run before it is documented.

**Acceptance Criteria:**
- [x] Every command and variable in the README was run or checked against the code.
- [x] Cloudflare steps cover TLS 1.3, HSTS at the edge, WAF managed rules, the Australia-only rule, the `/api/login` rate limit, Bot Fight test, client-IP header and trusted proxies.
- [x] Backup, restore and PIN rotation (revokes all sessions) are documented.
- [x] Notes the GHCR visibility behaviour and `docker login ghcr.io` for private packages.
- [x] Contains the AI-code disclosure note.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- File changed: `README.md` only (plus these notes). No code, Dockerfile, compose or workflow changes. Rewritten from "design phase/planned" to as-built: key and Sync-button reference, a new **Who sees what** section (public page; synced links need the PIN; signed-out visitors keep their own links and back up by Export/Import; one shared PIN and one set of links; 10 sessions kept), quick start, GHCR note, configuration with the exact PIN and lockout rules, bind-mount note, Cloudflare reference setup, other proxies, backup and restore, migration, operating, a new **Troubleshooting** section, API table with status codes, development commands.
- **Run for real** (throwaway PIN, compose project from this folder, then removed): `docker compose up -d --build` reaches `healthy`; the documented backup, then restore (with `chown`) on the compose volume, then `up -d`: links intact and the old session still valid; PIN rotation (`up -d` with a new PIN): old token `401`, old PIN `401`, new PIN `200`; corrupt `config.json` (restart gives `config.corrupt.json` and `500`), then the documented `cp` of the snapshot and restart: links return; 5 wrong PINs then `429` with `Retry-After`, even for the right PIN; `docker network inspect <net> --format ...` prints the subnet; the server tests (31/31 on Node 26 in `node:26-alpine`), the Chrome `?test` check (`TESTS OK`) and the local `node server/index.mjs` run on a scratch dir (health, `401`, `404 empty`, `409` stale `baseRev`, `204` logout, `robots.txt`); weak PIN `123456` refused with a message that does not print the PIN; header set without trusted proxies logs the warning. All six environment variables and every API status code in the README were checked against `server/index.mjs`; shortcuts against the key handlers; in-page anchors by script; no "planned" or "design phase" text remains.
- **Two errors in the earlier README, fixed:** (1) the volume is `start-deck_start-deck-data` (Compose prefixes the project name); the old commands used `start-deck-data`, which would have backed up and restored a different, empty volume. (2) I had planned to claim that a root restore breaks file ownership. Tested: an archive made by the documented backup keeps owner `10001`, so it restores correctly. Files that are root-owned (a hand-made archive) do crash the container with `EACCES`, so the `chown` stays as a safeguard with that honest explanation and a Troubleshooting line. The `/` and `g` shortcuts are the only ones the options switch off (the README now says so).
- Design decision for you: I did **not** add `name: start-deck-data` to the compose volume (which would make the volume name independent of the folder name) because that changes infrastructure behaviour beyond a documentation task; say so if you want it.
- **Not verified:** any Cloudflare step (TLS 1.3, HSTS, managed rules, country rule, rate limit, Bot Fight, plan limits, the header and subnet in a real tunnel); that GitHub makes a workflow-published package private by default and the `docker login ghcr.io` steps (written from GitHub's documented behaviour, can only be checked after the first publish); other reverse proxies; Windows or macOS Docker hosts; the Chrome and Docker versions beyond this machine. The README states the Cloudflare section is untested.

---

### TASK-010 — Accessibility, responsive and contrast pass

| Field | Detail |
|---|---|
| Category | Quality |
| Status | Complete (screen readers, Safari, touch and real zoom untested) |
| Priority | Medium |

**Description:** End-to-end pass in both themes: focus order and visibility, live regions, 200% zoom, 320 px, forced colours, keyboard-only, reduced motion, plus the browsers never tested at baseline.

**Motivation:** Close the untested items from TASK-001.

**Impact:** Accessibility; confidence for release.

**Dependencies:** TASK-002, TASK-003, TASK-006.

**Risks:** Screen-reader behaviour cannot be fully verified by Claude. Mitigation: record what was and was not tested.

**Acceptance Criteria:**
- [x] All `?test` contrast rows still pass.
- [x] Keyboard-only operation of every feature, with no focus traps and focus returned from dialogs.
- [x] 320 px and 200% zoom show no clipped or overlapping controls (screenshots).
- [x] `forced-colors` and `prefers-reduced-motion` checked.
- [x] Opened from `file://` (storage behaviour documented, P-02), and tested in Chromium and Firefox at minimum; Safari and screen readers listed as untested if not done.
- [x] Findings and anything unverified are listed in this task's notes.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Defects found and fixed in `index.html` (2):** (1) the Sync button's `aria-label` contained the status glyph (`✓`, `↻`, `✕`, `○`, `!`), which screen readers read out by Unicode name; the label is now words only (`Sync status: Synced 17:16`). New `?test` row "syncLabel name: words only"; it fails if the glyph is put back (mutation checked). (2) At 40 rem (640 px) and narrower the Sync button's words were hidden and only a bare glyph showed, against the design's own rule that words always accompany the glyph (and 200% zoom of a 1280 px window is exactly 640 px). The words now stay; the titlebar wraps onto a second row (30 px becomes 50 px high) below about 330 px. This is a small layout change you may want to look at.
- **Documentation error found:** every `file://` page in a browser profile shares one `localStorage` (Chromium and Firefox both: a copy of the file at another path showed the links added at the first path). Design-v1 item P-02 and the old README said "per file path". README corrected; **`Docs/Design-v1.md` P-02 still says "per file path" and needs your update** (I do not edit the design).
- **Self-check:** 243/243 (242 plus the new row) in headless Chrome and in Firefox 153 (via Marionette, results read from the page); contrast rows pass in both themes; server tests 31/31 on Node 26.

| Check | Chromium (Playwright, real server) | Firefox 153 (Marionette) |
|---|---|---|
| `?test` self-check | pass 243/243 | pass 243/243 |
| Tab order, ring on every stop, no trap | done (27 stops, skip link to Add collection) | done (same 27 stops, rings everywhere) |
| Add dialog by keyboard, Esc returns focus, Enter saves, empty submit error (`role=alert`) | done | open, Esc, save done |
| Edit, delete + Undo (Ctrl+Z), F2 rename, collapse, Alt+arrow reorder, `/`, `g`, filter, options, theme | done | not repeated |
| Sync dialog by keyboard, focus returned | done in TASK-006; sync dialog Esc and open checked again at 320 | connect by keyboard, focus lands on the choice, Esc returns to the Sync button: done |
| Live regions | `#live` and toasts update (undo, move, filter count, sync state changes announced); text only, no screen reader | not repeated |
| 320 x 256 (400% zoom of 1280 x 1024), 320 x 640, 640 x 512 (200%), both themes: main, options open, add dialog, sync dialog | script: no horizontal scroll, nothing off-screen, no clipped text, no overlapping controls, dialogs fit; screenshots `.playwright-mcp/t10-*.png`, three viewed by eye | 320 css px iframe: no horizontal scroll, label visible (window cannot go below 500 px); 500 and 640 px windows: no scroll; screenshots `t10-firefox-*.png` |
| `prefers-reduced-motion` | page has no animation or transition at all; rule confirmed (0 running animations, 0 non-zero durations) | not run |
| `forced-colors` | emulated: borders, text, dialogs, focus frames visible (`t10-forced-*.png`) | not run |
| `file://` | links save and reload; Sync says "not available here", no network request; storage shared across paths | same |

- **Not tested (do not assume):** any screen reader (NVDA, JAWS, VoiceOver, Orca: only the accessibility tree, names and live-region text were checked); Safari and WebKit; touch devices and the `(hover:none)` rule; the browser's own zoom control (200% and 400% were emulated with viewport widths, so text-size-only zoom is untested); Windows High Contrast themes (Chromium's emulated forced-colors palette only); `prefers-contrast`; Firefox for forced-colors, reduced motion and the full action list; non-Chromium engines at 320 px window width; the touch-target size of the 32 px edit and delete buttons against WCAG 2.2 target size (24 px minimum, they pass; the 44 px level was not assessed).
- **Observations, no change made:** the Undo button lives in a toast at the end of the page (Tab reaches it last), but Ctrl+Z works anywhere, the toast pauses on hover and focus, and it lasts 15 seconds; the Tab key leaves a modal dialog into the browser's own controls in Chromium before returning (normal browser behaviour, not a trap); the `/` and `g` shortcuts are the only ones the Options switch turns off.
- Scratch servers (page server, Python test server, Firefox) were stopped by PID. Screenshots remain in the git-ignored `.playwright-mcp/` for your review; I cannot delete them.

---

### TASK-011 — Release gate `v1.0.0`

| Field | Detail |
|---|---|
| Category | Release |
| Status | In progress (everything I can do is done; the remaining criteria are owner actions) |
| Priority | Medium |

**Description:** Final checks, version and README status line, changelog in the README, tag `v1.0.0` (owner), first GHCR image.

**Motivation:** A known-good first release.

**Impact:** Release quality.

**Dependencies:** TASK-002 to TASK-010.

**Risks:** Releasing with unverified CI. Mitigation: the owner confirms the first Actions run is green before tagging.

**Acceptance Criteria:**
- [x] All earlier tasks Complete or explicitly deferred by the owner. _(Owner reviewed and accepted TASK-001 to TASK-010 on 2026-12-31. TASK-007 and TASK-008 are Complete locally; their GitHub, Trivy-on-runner and GHCR parts are covered by the next criterion.)_
- [ ] Owner confirms the Actions run is green, the Trivy gate passed and `:edge` pulls and runs.
- [ ] Owner tags `v1.0.0`; `:1.0.0` and `:latest` appear; `latest` does not move on pre-release tags.
- [ ] AI-code disclosure to the AI Governance Committee or GM - IT is confirmed by the owner before any work use.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Changed:** `README.md` only: the status line now reads "built and tested locally but not released yet" (and says no arm64 image has been built), and a **Changelog** section lists `1.0.0 (not yet released; the date is added when the tag is made)`. No version string was added to the page or server (not in the design). No commit, push or tag. **No acceptance criterion is ticked**: all four need the owner.
- **Release-candidate dry run** from a clean copy of exactly the 16 files that `git add` would take (`git ls-files --cached --others --exclude-standard`: `.dockerignore`, `.github/` (3 files), `.gitignore`, `CLAUDE.md`, `Dockerfile`, `Docs/` (3), `README.md`, `docker-compose.yml`, `index.html`, `server/` (2), `LICENSE`; `.playwright-mcp/` and `.remember/` are ignored): server tests 31/31 in `node:26-alpine`; Chrome `?test` `TESTS OK (243/243)`; `actionlint` on both workflows, no findings; no `uses:` without a full SHA except the local `./.github/workflows/ci.yml`, Trivy pinned by digest; `docker build` ok (user 10001, about 256 MB); the pinned Trivy digest on the image with the CI gate flags (fixable CRITICAL) exit 0, and HIGH+CRITICAL including unfixed: 0; `docker compose up` reaches `healthy`, read-only root, `cap_drop ALL`, `no-new-privileges`, port bound to 127.0.0.1 only, unauthenticated `/api/config` gives 401, `X-Robots-Tag`, `X-Frame-Options` and CSP headers present, no PIN or token in the logs. Test containers, network and volume were removed.
- **Hygiene scan** of those files: no throwaway PINs, no key or token patterns, no `STARTDECK_PIN=<digits>` assignments, no npm packages, no non-`node:` imports in the server, licence present, workflow permissions are `contents: read` with `packages: write` on the image job only. The page requests nothing from other hosts except, when you switch on **Site icons** (off by default), each link's own `/favicon.ico` with no referrer (CSP `img-src` allows `http:`/`https:` for that): note it if "no third-party requests" is read strictly.
- **Not verified, and cannot be locally:** the first GitHub Actions run (runner Chrome, QEMU, caching), Trivy on the runner, the GHCR push and package visibility, the arm64 image (never built), that `:latest` stays put on a pre-release tag (docker/metadata-action `latest=auto` behaviour, not run), Dependabot, branch protection.
- **Release blockers for you (resolved on 2026-12-31, see the update at the end of these notes; kept as written at the time):** `Docs/Improvements.md` metadata still says "Draft. Not approved" and its Summary section is stale (about 1700 lines, 242 checks, "CLAUDE.md, Handoff.md and README drafted alongside"; now about 1,720 lines and 243 checks, server 31 tests); `Docs/Design-v1.md` is still "Draft, pending approval" with open placeholders P-01 to P-05 (P-02 is answered: `file://` storage is shared per browser profile, not per path); `Handoff.md` section 1 says no build starts until the design is approved and locked. Tasks pending your review: TASK-002, 005, 006, 009, 010 (screenshots in `.playwright-mcp/`), plus the design decisions flagged in the TASK-004 to TASK-010 notes.
- **Owner release checklist, in order:**
  1. Review the screenshots and flagged decisions; approve and lock Design-v1 (settle P-01 to P-05); refresh the Improvements metadata and Summary; mark each pending task Complete or deferred.
  2. Upgrade the host Node to 26 (it is still 20.19.2).
  3. Commit and push `master` (creates `:edge`). Watch the Actions run: both CI steps green, Trivy gate passed, image pushed. Make the package public (or `docker login ghcr.io`), then `docker pull ghcr.io/bbultitude/start-deck:edge` and run it as in the README.
  4. Optional settings: branch protection, Dependabot alerts; look at the first Dependabot pull requests.
  5. Tag `v1.0.0-rc.1` first: expect `:1.0.0-rc.1` and **no** movement of `:latest`. Then tag `v1.0.0`: expect `:1.0.0` and `:latest`. Put the date in the README changelog and change the status line.
  6. Disclose the AI-assisted code to the AI Governance Committee or GM - IT before any PENSKE use, and get IT approval before any internet-facing deployment for work.
- **Update, 2026-12-31 (after the owner replied "everything you mentioned looks fine"):** I treated that, with the earlier "approve them", as approval. Done on the owner's instruction: `Design-v1.md` set to Approved, Locked (P-02 resolved with the `file://` finding, P-03 resolved, P-04 confirmed; P-01 and P-05 keep their interim assumptions); this file's metadata, Summary and the five "pending owner review" statuses updated; the TASK-006 note about the narrow-width label corrected; `Handoff.md` section 1 ticked with a v1.1 history row; criterion 1 above ticked. Please check those edits are what you meant to approve; revert any you did not. The owner said Node 26 was installed, but this session's shell still reports Node 20.19.2 (`/usr/bin/node`, no Node 26 under `~/.local/opt`, `~/.nvm` or `~/.bashrc`), so I could not confirm it. Criteria 2 to 4 remain open.

---

## 3b. Proposed tasks for Design-v2 (Draft: not approved, none started)

*Added 2026-12-31 by Claude in the Architect/Strategist role at the owner's request. These implement `Docs/Design-v2.md` (Draft). **Do not start any of them until the owner approves and locks Design-v2 and names the task** (CLAUDE.md section 4). All have status `Not started`. Tests named here are the minimum; each adds `?test` rows or `node:test` cases as noted.*

---

### TASK-012 — Presentation-only edits never conflict

| Field | Detail |
|---|---|
| Category | Sync correctness |
| Status | Complete |
| Priority | High |

**Description:** Make `collapsed` per-device and add a `content` flag so preference-only changes never raise a conflict (Design-v2 5.3, FR-21).
**Motivation:** Audit finding: collapse while offline, then another computer's real change, gives a false "Sync needs a decision".
**Impact:** `index.html` sync core only (`commit`, `commitPrefs`, `toggleCollapse` caller, `localDoc`, `sameAll`, `adoptServer`, `planSync`, `readMeta`). No server change.
**Dependencies:** None.
**Risks:** `sameAll` and the 409 path must ignore `collapsed` or a stripped local document never equals the server's. A preference change made offline can lose to a newer server copy (accepted).

**Acceptance Criteria:**
- [x] Toggling a collection's collapse changes neither `dirty` nor `edit` and schedules no push.
- [x] A pushed document contains no `collapsed` field; adopting server data keeps this computer's collapse state by collection id; new server collections start expanded.
- [x] `planSync` returns `adopt` (not `conflict`) when only preferences are dirty and the server is newer, and still returns `conflict` when `content` is true.
- [x] `content` is set by `commit()`, not by `commitPrefs()`, and clears only when `edit === sent` on a successful push.
- [x] Existing backups and `launcher.v1` data with `collapsed` still load; export still writes it.
- [x] `?test` rows: the planSync cases above, collapse leaves `dirty`/`edit` unchanged, `adoptServer` preserves collapse, `localDoc` has no `collapsed`, 409 path equal-state no-op still works.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Files:** `index.html` only for behaviour (no server change), plus `e2e/two-computers.mjs` (the first `todo` is now a live case) and one README sentence.
- **What changed:** the `toggle` action saves and renders without `commit()`, so it never sets `dirty`/`edit`/`content` and schedules no push. `localDoc()` strips `collapsed`; `sameAll` ignores it (needed because an accepted server document always has `collapsed:false`); `adoptServer` sets each collection's `collapsed` from this computer by id (the server's flag is ignored, a new collection starts expanded). `launcher.sync` gains `content`: set by `markEdit` for `commit()` only, cleared with `dirty` when `edit === sent` and on adoption, re-seed and "Start fresh", set by `resolveKeepLocal`. `planSync` returns `conflict` for a dirty local copy only when `content` is true; prefs-only dirty with a newer server adopts. `readMeta` migration: meta stored before the flag reads an unsent edit (`dirty:true`) as `content:true`, so it can never be dropped as preferences-only.
- **Verified:** headless Chrome `?test` `TESTS OK (265/265)` (was 247; 18 new or changed rows, including the audit case: collapse, then another computer changes links, adopted with no conflict). Mutation checks on scratch copies, each failing a named row: old `planSync` line, `markEdit` without `content`, `localDoc` with `collapsed`, no carry-over in `adoptServer`, `sameAll` including `collapsed`, `toggle` through `mutate()`, `content` never cleared, no migration. `e2e/two-computers.mjs` passes 18/18 against a scratch server; with `toggle` put back through `mutate()` it fails 2 cases ("collapsing while offline leaves B clean" and "B adopts the change with no conflict", status `conflict`), i.e. it reproduces the audit's false conflict. Server tests 35/35 on Node 20 and Node 26 (server untouched).
- **Behaviour changes to know about:** (1) collapsed state no longer follows the PIN to a fresh computer or between computers; this deliberately supersedes the TASK-005 criterion "collapsed state follows the PIN" (Design-v2 FR-21). (2) The collapse toggle no longer clears an untouched seed's `untouched` flag, so a fresh computer where you only collapsed things still adopts the server copy silently (keeping its collapse). (3) The first push from an upgraded computer removes the `collapsed` fields from the server copy (one new revision and snapshot; the old content is identical). (4) Accepted trade-off (Design-v2 5.3): a preference changed here can be replaced by the server's if another computer pushed newer links in the meantime.
- **Not verified:** Export was not run: it still writes `state.collections` (which keeps `collapsed`), checked by reading the code, not by a test row; Firefox (the `?test` check was run in Chromium only this time); a real browser profile holding old `launcher.sync` data (the migration is covered by a row, not by an old profile); touch and screen readers; the 409 "same content" path is covered by the `sameAll` row and an integration row, but that integration row cannot tell the silent 409 path from the equivalent quiet adoption, so only the `sameAll` row guards that function; an old (pre-TASK-012) client still pushing `collapsed` to the same server (it only causes an extra revision, and the new client adopts quietly).

---

### TASK-013 — View / Edit mode

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete (screen readers, Safari, touch and Firefox not tested) |
| Priority | High |

**Description:** Add Edit mode (Design-v2 section 4, FR-17, FR-18): View mode renders no mutating controls and refuses every mutating path; `e` and a toggle button switch modes.
**Motivation:** The owner wants using the page separated from changing it, with fewer accidental edits and a calmer page.
**Impact:** `index.html` render, events, tests, `README.md` keys table.
**Dependencies:** TASK-012.
**Risks:** Hidden entry points (keys, paste, drag) bypassing the DOM; `?test` rows that look for removed buttons.

**Acceptance Criteria:**
- [x] A fresh load is in View mode; the mode is in no storage key, not exported, not synced.
- [x] View-mode DOM has no tile edit/delete, collection delete, grip, add-link, add-collection, Import, rename or `draggable`.
- [x] Dispatching each mutating `data-act`, F2, Alt+arrows, `dragstart`/`drop` and paste in View mode changes no state (paste of a URL shows the Edit-mode toast).
- [x] Toggle is `aria-pressed`, first Tab stop after the skip link; `e` toggles it but is ignored in fields, dialogs and when shortcuts are off; announcements and focus return as specified.
- [x] Edit mode shows non-colour cues (top edge, "Editing" chip, dashed outlines).
- [x] Empty state and hint text mention Edit mode.
- [x] `?test` rows for every item above; keyboard-only run through add, rename, reorder, delete, undo.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Files:** `index.html` (markup, CSS, render, events, 17 new `?test` rows), `e2e/two-computers.mjs` (its `addLink` helper turns Edit mode on; 9 new keyboard cases), `README.md` (a View/Edit paragraph, the keys table and the shortcuts sentence). No server change.
- **Design:** `ui.editMode` is in memory only (no storage key; `html[data-edit="on"]` is the CSS hook). `needEdit()` is the one check. It guards the `data-act` switch (`EDIT_ACTS`: rename, add-link, edit-link, del-link, del-col, add-col, import, add-from-search), `openDialog` (so add, edit, add-from-search and paste are covered together), `doImport`, F2, Alt+arrows on tiles and names, `dragstart` and `drop`. View renders none of the mutating controls; the collection name is plain text; the header Import button is `hidden`. Stays live in View: filter, Google, `/` and `g`, opening links, collapse, Export, Ctrl+Z and toast Undo, sync, theme and options, and "Start fresh" on a corrupt-data banner (recovery).
- **Paste in View:** a single URL shows a toast with a "Turn on Edit mode" button (`noKey`, so Ctrl+Z never runs it); the button turns Edit on and opens the Add dialog. Pasting into the filter box only filters. `pushToast` gained optional `label` and `noKey`.
- **Deviation from Design-v2 section 4 (owner decision, 2026-12-31):** the toggle's visible text stays "Edit" at all times (the design said "Done" while on). `aria-pressed` carries the state, with the "Editing" chip, amber top edge and dashed tile outlines as non-colour cues; this avoids a changing visible label with a constant accessible name (WCAG 2.5.3).
- **Verified:** headless Chrome `?test` `TESTS OK (282/282)` (was 265). Mutation checks on scratch copies, each failing a named row: click guard, `openDialog`, F2, Alt+arrows, `drop`, `dragstart`, `doImport`, paste offer, paste-in-filter, Ctrl+Z `noKey`, `e` in a field, `e` with shortcuts off, `e` in a dialog, `draggable` rendered in View, tile delete button rendered in View, focus return on exit. `e2e/two-computers.mjs` 27/27 live cases against a scratch server, including a keyboard run in a real browser (reload starts in View, Tab Tab to the toggle, Enter, add a link by keyboard, F2 rename, Alt+arrow reorder, Enter on delete, Ctrl+Z, `e` to leave; the focus moves to the toggle); with the focus-on-exit line removed that case fails. Server tests 35/35 on Node 20 and Node 26. Screenshots of View and Edit, both themes, 320/800/1920 px: no horizontal overflow, viewed by eye for classic 800 View, classic 800 Edit and core 320 Edit (the other nine were not looked at; they are in the scratchpad, not the repo).
- **Decisions to confirm:** (1) with a View-mode Alt+arrow on a tile the page no longer calls `preventDefault`, so the browser's own Alt+Left (Back) and Alt+Right now work there; (2) toggling Edit off clears a rename in progress (the toggle taking focus has already saved it); (3) "Start fresh" and the toast Undo are deliberately usable in View; (4) the centred first-run card and the "Editing · N changes · Undo · Done" session bar (Design-v2 marks it a stretch) are not built here: the empty state is a message plus a "Turn on Edit mode" button; (5) the header Import button is hidden in View until TASK-015 moves it into the drawer.
- **Not verified:** screen readers (the wording is only checked in `#live`); Firefox and Safari; real touch; browser zoom; the keyboard run focuses some controls programmatically (`focus()`) instead of tabbing the whole page, so it proves the key handlers, not the full Tab order beyond the first two stops; the Edit-mode tiles are narrower (the pencil and delete buttons share the row), which the restyle (TASK-016) is meant to settle.

---

### TASK-014 — Sync cadence by mode

| Field | Detail |
|---|---|
| Category | Sync |
| Status | Complete (real 5-minute wait, mobile background tabs and Firefox not tested) |
| Priority | High |

**Description:** Implement Design-v2 section 5.1 (FR-19, FR-20): pull started on entering Edit mode, View-mode focus pull throttled to 5 minutes, push on leaving Edit and on tab hide.
**Motivation:** Removes the stale-tab conflict and the need to sync frequently while only using the page.
**Impact:** `index.html` sync layer (`syncNow` callers, `visibilitychange`, `sy.checked`).
**Dependencies:** TASK-012, TASK-013.
**Risks:** Never awaiting the network; races listed in Design-v2 5.2.

**Acceptance Criteria:**
- [x] Entering Edit mode sends exactly one GET and no PUT, and the UI is usable before it returns.
- [x] A View-mode focus within 5 minutes of the last check sends no request; after 5 minutes it pulls; Edit-mode focus always pulls.
- [x] Leaving Edit mode with unsent content pushes; hiding the tab with unsent content pushes.
- [x] Conflict, offline, two-tab and mid-push rules in Design-v2 5.2 each behave as written.
- [x] Counted-request `?test` rows on the existing fake server harness; a local Playwright run: offline collapse, another computer pushes, reconnect: adopt with no banner.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Files:** `index.html` only for behaviour (no server change); `e2e/two-computers.mjs` (two cadence `todo` lines are now live cases, per-page GET and PUT counters, older cases use an explicit Sync now); `README.md` ("When it syncs" paragraph, Offline retry wording).
- **What changed:** `sy.checked` (memory only) is set in `doSync()` after the server answered a pull (including a no-change plan and an empty server; not after a network failure). The `visibilitychange` handler pulls on becoming visible only when `ui.editMode` or `Date.now()-sy.checked>PULL_MS` (5 minutes, interim P-v2-04); on hiding it calls `flushUnsent()`. `setEdit(true)` starts `syncNow()` without awaiting it and, if a conflict is pending, focuses the banner choices; `setEdit(false)` calls `flushUnsent()` (clears the debounce timer and `pushNow()` only when `launcher.sync` is dirty). The "will sync when online" announcement also uses `navigator.onLine`. Load, `online` and the cross-tab `storage` wake-up are unchanged.
- **Verified:** headless Chrome `?test` `TESTS OK (300/300)` (was 282; 18 new rows covering each rule above and the 5.2 races: Edit toggled during a push, offline while editing, conflict pending). Mutation checks on scratch copies, each failing named rows: entry pull removed, throttle removed, Edit focus throttled, `sy.checked` never set, `sy.checked` set on a failed pull, leave-Edit push removed, hide push removed, conflict focus removed, offline announcement removed. `e2e/two-computers.mjs` 32/32 live cases (run 8 times in a row, all green); with the View-mode throttle mutated out it fails the "no request on focus" and "exactly one GET on entering Edit" cases. Server tests 35/35 on Node 20 and Node 26.
- **Test note (not a product change):** while adding the cadence cases one e2e run in three failed the keyboard rename and Alt+arrow cases. I could not reproduce it in six further runs of a copy. My working explanation is a race in my own test from the previous task: the Add dialog's close handler returns focus to the new link after the test had already focused the collection name. The test now waits for that focus return first (8 of 8 runs green afterwards). This is a hypothesis; I did not prove it.
- **Behaviour changes to know about:** in View mode, switching back to a tab within 5 minutes no longer refreshes it (use Sync now, or turn on Edit mode, which refreshes). The two older e2e cases that relied on a plain tab focus now use Sync now. A tab in the background sends nothing.
- **Not verified:** the real 5-minute wait in a browser (the clock is simulated through `sy.checked` in `?test`; the e2e does not cover the "after 5 minutes" case); mobile browsers' background-tab timing; whether a request started while the page is being hidden is allowed to finish (it is a normal fetch, not `keepalive`; if it is cut off the data stays unsent and goes out on the next load); the "Edit entry pull is not awaited" rule is checked by the pull arriving after `setEdit` returns, not by a mutation (it cannot be made synchronous); Firefox; behind Cloudflare. The two e2e timing cases (leave Edit, hide the tab) compare against the 1 s debounce with a 900 ms limit, so a very slow machine could make them pass or fail for the wrong reason.

---

### TASK-015 — Settings drawer and header

| Field | Detail |
|---|---|
| Category | UI |
| Status | Complete (screen readers, Safari, touch, Firefox and forced-colours not tested) |
| Priority | Medium |

**Description:** Move Backup, Import, Theme, Options, Google site and Sync detail into a gear drawer built on the `#sdlg` machinery (Design-v2 section 6, FR-26).
**Motivation:** A calm header: search, Edit toggle, sync status, gear.
**Impact:** `index.html` markup, `renderOpts`, `buildSync`, tests.
**Dependencies:** TASK-013.
**Risks:** Focus handling in the shared dialog; losing the Sync button's accessible name.

**Acceptance Criteria:**
- [x] The header holds no Backup, Theme or Options controls; the drawer holds them with real switches (`role="switch"`, `aria-checked`).
- [x] Import is only available in Edit mode; View mode shows the "Turn on Edit mode to import" note.
- [x] Esc closes the drawer; focus returns to the gear; Tab order checked by keyboard.
- [x] Footer line shows last-backup age, amber over 30 days or never, only when not signed in.
- [x] One `?test` row for the DOM and one for the Tab order.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Files:** `index.html` (header markup, CSS, drawer view, footer, handlers, tests), `e2e/two-computers.mjs` (a drawer keyboard run on a fresh, not-signed-in computer), `README.md` (a Settings paragraph). No server change.
- **What changed:** the `.tools` row, Theme button, Import button and Options disclosure are gone; a gear button (`#gearBtn`, accessible name "Settings") follows the Sync button. The drawer is a new `'settings'` view in `#sdlg` built by `buildSettings()` (class `drawer` gives the right-hand sheet), so the platform supplies the focus trap and Esc. Sections: Appearance (Theme select), Behaviour (four `role="switch"` buttons with `aria-checked` and an On/Off text plus knob), Search (Google site), Data (Export, Import in Edit mode or the note "Turn on Edit mode to import." in View, last-backup line, a `role="status"` line), Sync (status, then Sync now and Sign out when signed in, Sign in when not, or "Sync is not available here."), Close. Switches update in place via `paintSettings()` so focus stays on them. `renderOpts()` now only does the page-level effects (Google ghost text and label, shortcut hint). Footer: `Last backup: ...` plus a Settings button, amber over 30 days or never, only while `readMeta().token` is empty; `renderSync()` re-renders it when sign-in state changes. `openSync(view,opener)` takes the opener explicitly; the close handler is now the named `onSdlgClose`, falls back to a `data-fid` lookup when the opener was rebuilt (the footer), and ignores a repeated close with no opener.
- **Export inside the drawer** puts "Backup downloaded at HH:MM." in the drawer's status line and no toast (the page behind a modal is inert, so a toast would not be heard).
- **Verified:** headless Chrome `?test` `TESTS OK (322/322)` (was 300; 22 new rows, four older rows updated because their controls moved), stable over 10 consecutive runs. Mutation checks on scratch copies, each failing named rows: switch role removed, `aria-checked` not updated, Import shown in View, footer shown when signed in, amber threshold removed, opener not recorded, drawer status line removed, `renderSync` not refreshing the footer, `data-fid` fallback removed, dialog guard removed from the `e` key. `e2e/two-computers.mjs` 41/41 live cases (run 5 times in a row), including Enter on the gear, Space on a switch (survives a reload), Esc returning focus to the gear and to the footer button, and Sign in offered when not signed in. Server tests 35/35 on Node 20 and Node 26. Screenshots (classic and core, 320 and 800 px, View and Edit): no horizontal overflow; I looked at classic 800 View, core 320 Edit and the page at classic 800 View, not the other nine.
- **Incident, for the record:** midway through, one of my own edit scripts matched the wrong line and deleted a large block of `index.html` (uncommitted, so no git copy). I restored it from my TASK-014 scratch copy, confirmed that copy passed 300/300 and that it had one mutated line, put the original line back, and re-applied the work with unique anchors. The result passes every check above, but the restore is why the file's history is not in git yet: please commit soon.
- **Test notes (not product changes):** the `?test` page runs from `file:`, so sync reads as unavailable there; the "Sign in" button is therefore checked only in the e2e (real http). The drawer-close rows call `onSdlgClose()` directly after `close()`, because waiting for the async `close` event was flaky in headless virtual time (about 1 run in 3 failed the "returns focus to the footer link" row before this). I did not establish why the event timing varied; the direct call is deterministic and the real event path is covered by the e2e Esc cases.
- **Decisions to confirm:** (1) Import in View is text only (no button), so you close the drawer, turn Edit on, and reopen it; (2) "Hide the tip banner" is a drawer switch as well as the banner's Dismiss; (3) Theme is a select, not a switch; (4) the header Sync button and clock keep their current look (the dot-and-label restyle is TASK-016); (5) with a token present the Sync section shows Sync now and Sign out even if the server has since gone away.
- **Not verified:** screen readers (switch names, the status line), Firefox, Safari, real touch, browser zoom, forced-colours rendering (CSS only), the narrow drawer on a real phone.

---

### TASK-016 — Restyle: modern, PowerShell-inspired

| Field | Detail |
|---|---|
| Category | UI / design |
| Status | Built; awaiting the owner's visual review (two criteria stay open: owner review, and the greeting nod that TASK-023 delivers) |
| Priority | High |

**Description:** Replace the visual system per Design-v2 section 8 (FR-25); the owner-approved visual reference is `Docs/Restyle-mock.html`: tokens, typography, shape, tiles, headers, dialogs, motion, phone layout; both themes.
**Motivation:** The page reads as a 30-year-old app; the owner wants refinement while keeping the PowerShell identity.
**Impact:** `index.html` CSS and some markup; `?test` contrast rows; screenshots; README screenshots if any.
**Dependencies:** TASK-013 and TASK-015 (same render/header code).
**Risks:** Contrast failures; `forced-colors`; layout at 320 px and 200% zoom.

**Acceptance Criteria:**
- [x] No `PS BB:\` text, fake titlebar, grid/glow/diamond, `// ` headings or uppercase buttons remain.
- [x] Tokens implemented for both themes; the `?test` contrast rows (text, control borders, `--on-amber`, new `--on-cyan`, icon tiles against white) all pass at their thresholds.
- [x] Forced-colours view keeps visible borders and focus; `prefers-reduced-motion` disables motion.
- [x] Usable at 320 px and 200% zoom; links visible on the first phone screen; sync control focus ring not clipped; 44 px targets on coarse pointers.
- [x] Copy updated ("3 links", no `ERROR:`/`Get-Help:`, shorter placeholder, actionable empty state).
- [ ] Owner reviews both-theme screenshots at 320, 800 and 1920 px.
- [ ] The six "PowerShell-inspired" nods in Design-v2 section 8 are present and nothing else from the old costume; Edit-mode tiles do not truncate titles to a few characters (settle pin/edit/delete placement).

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Status of criteria:** ticked: costume gone, tokens and contrast rows, forced-colours and reduced motion, 320 px / 200% zoom / phone, copy. **Left unticked on purpose:** (a) "Owner reviews both-theme screenshots at 320, 800 and 1920 px" (that is yours; 26 screenshots are in the session scratchpad `shots16all`, listed below); (b) "the six nods are present": nods 1 to 4 and 6 are built, nod 5 (the greeting as a green-hash comment line) arrives with TASK-023, so I could not honestly tick it. The second half of that line (Edit-mode tiles do not truncate titles) is done.
- **Owner decision, 2026-12-31:** in Edit mode a tile shows one pencil button; **Delete link** moved into the Edit dialog. `deleteLink(id)` is the single removal path (toast Undo, Ctrl+Z and focus-to-next-tile as before); the dialog's Delete closes the dialog and hands `ui.opener` the next tile's focus id.
- **What changed (all in `index.html`):** new `:root` tokens for Classic and Core (design table, plus `--line`, `--on-cyan`, `--ring`, `--sans`, radii); legacy `--border`, `--border-warm`, `--amber-hi`, `--grid`, `--glow` removed. The titlebar, clock, grid/glow layers and diamond divider are gone; new header (`❯ start-deck` wordmark as the page `h1`, filter and Google boxes with `/` and `g` key chips and a text Search button, then Edit, the `EDITING` pill, a sync dot and the gear). The Sync button is a dot; words appear only for sign in, offline, conflict, paused and error; `aria-label` still begins "Sync status:" in every state, with the full status in the hover title. The footer is now the mono status line: `✓ synced HH:MM` (when signed in), `N links`, `Last backup: ...` (signed out only; amber when old or never) and a Settings link. Cyan is now the primary button and switch colour; amber stays for focus and Edit mode. Dialogs have a 14 px radius, sans titles and right-aligned actions, and become bottom sheets below 40 rem. Copy: "3 links", no `item(s)`, `day(s)` or `collection(s)`, no `ERROR:` or `Get-Help:` prefixes, shorter placeholders; the hint banner shows only on hover-capable screens and the sign-in offer becomes a dot on the Sync button below 40 rem. `onDlgClose()` is now a named, idempotent handler.
- **Tab order:** the DOM order is kept as skip link, Edit, Sync, Settings, then the filter (so Edit stays the first Tab stop, as TASK-013 required). On wide screens CSS shows the Edit/Sync/gear group at the right, after the search boxes, so visual and Tab order differ slightly there; on phones they match.
- **Verified:** headless Chrome `?test` `TESTS OK (356/356)` (was 330), 5 runs in a row. New rows: contrast for `--on-cyan`, `--ctl` against field, the focus ring, and the icon tile `hsl(h 45% 28%)` against white for all 36 hues (all pass at the design's token values, none adjusted); no costume strings anywhere including dialogs and the drawer; no uppercase or `//` titles; counts; one-pencil tiles; Delete link in the dialog (offered for Edit only, removes, Undo, focus lands on the next tile, refused in View); sync name and label for all eight states; forced-colours and reduced-motion rules present. Mutation checks, each failing named rows: a low-contrast `--dim`, `PS BB` restored, delete button back on tiles, sync name dropped, dialog Delete not moving focus, uppercase restored, `item(s)` copy restored. `e2e/two-computers.mjs` 56/56 live cases (3 further runs clean) including a 360 px touch phone (link on the first screen, no overflow, hint hidden, every target at least 44 px, sync focus ring not clipped), 320 px and 640 px (200% zoom of a 1280 px window) with no overflow, forced colours keeping borders, and the Delete flow by keyboard; with the coarse-pointer rule removed the e2e fails the 44 px case by name. Server tests 35/35 on Node 20 and Node 26. Screenshots of Classic and Core at 320, 800 and 1920 px in View, Edit, Edit dialog and drawer, plus 400 px (200% of 800): no horizontal overflow in any of the 26; I looked at 13 of them.
- **Weak spot:** the forced-colours `?test` row only checks that the media rule names the new controls, so removing a single line inside it would not fail; the e2e border check is the stronger test (and is emulation, not a real Windows high-contrast session).
- **Not done (stated in the plan):** the stretch keyboard flow (roving tabindex, spatial arrows, Home/End) and `content-visibility:auto`; Light theme, greeting, Quick launch and pin star (their own tasks); the drawer was restyled but not redesigned.
- **Not verified:** real forced-colours or zoom in a desktop OS, Safari, a real phone, screen readers, `caret-shape:block` support (progressive; ignored where unsupported). Firefox: the page renders correctly in a headless screenshot, but I did not get `?test` results out of Firefox, so no Firefox test claim.
- **Decisions to confirm:** (1) the ghost text `google.com.au` stays visible inside the Google box (not in the mock) so you can see which Google site is used; (2) the Add link row in Edit mode keeps a dashed outline as an Edit-mode cue; (3) tile titles are now plain text colour (cyan is for the host-less actions: Search, links in dialogs, Settings link, active switches); (4) the hint banner is still a banner on desktop and hidden on touch devices; say if you want it removed altogether.

---

### TASK-017 — Duplicate-URL warning

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete (JSON import deliberately stays an exact restore, by owner decision) |
| Priority | Low |

**Description:** Warn across all collections on add and on URL edit; skip and count duplicates on import (Design-v2 7.1, FR-22).
**Dependencies:** TASK-013.
**Risks:** Blocking legitimate duplicates (hence warn only).

**Acceptance Criteria:**
- [x] Add or edit to a URL already in any collection names that collection and allows "Save again to add it anyway".
- [x] JSON import (amended by the owner, 2027-01-01): stays an exact restore and reports how many repeated URLs the file holds; the bookmark import (TASK-018) skips and counts duplicates.
- [x] `?test` rows including trailing-slash and case differences.

**Implementation Notes:** _(Claude Code, 2027-01-01)_
- **Owner decision, 2027-01-01 (amends the second criterion):** a JSON import stays an **exact restore**. It does not skip links, because dropping a deliberate duplicate from your own backup would silently lose data. It now says how many repeated URLs the file holds ("N repeated URLs in the file, all kept") in its confirm text. Skipping and counting duplicates applies to the bookmark import (TASK-018) only.
- **Files:** `index.html`, `e2e/two-computers.mjs`, `README.md`. No server change.
- **What changed:** `dupCollections(st, url, exceptLinkId)` returns the names of every collection that already holds the URL (compared with `sameUrl` on the normalised URL, so the host's case and a trailing slash do not matter), and `dupNames` shows up to two names and then "and N more". `submitDialog` uses them on **add**, and on **edit only when the URL actually changed**, so renaming a link that already duplicates another never warns. First Save shows "Already in Work. Press Save again to add it anyway." (edit: "...to save it anyway") and the second Save goes through; it is a warning, never a block. The old check only looked at the target collection and only on add. `repeatedUrls(data)` feeds the JSON confirm text.
- **Verified:** `?test` rows (12 new): the helper (several collections, self-exclusion, case and slash variants, different path and query), the add and edit paths, the second Save, and the JSON restore keeping repeats and saying so. Five mutants each failed a named row: check limited to the target collection, exact compare instead of `sameUrl`, edit warning on an unchanged URL, the edited link counting as its own duplicate, JSON import dropping repeats. e2e (3 cases): a variant URL warns and names the collection, Enter again adds it, and editing only a title never warns.
- **Not verified:** how the message is announced by a screen reader (it uses the existing `#fErr` live region, unchanged).

---

### TASK-018 — Import browser bookmarks (HTML)

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete (tested with hand-written samples, not real browser exports) |
| Priority | Medium |

**Description:** Parse Netscape bookmark files and add them as collections (Design-v2 7.2, FR-23).
**Motivation:** Migration from browsers.
**Dependencies:** TASK-013, TASK-017.
**Risks:** Untrusted file input; size; flooding the document.

**Acceptance Criteria:**
- [x] Parsed with `DOMParser`; no script runs and no subresource loads (checked with a hostile sample file).
- [x] Folders become collections (nested as "Parent / Child"), loose links go to "Imported"; every URL passes `normaliseUrl`; bidi stripped; names via `textContent` only.
- [x] Adds without replacing; preview dialog shows counts including duplicates and unusable links skipped; `MAX_LINKS`/`MAX_COLS`/2 MB enforced.
- [x] Undo restores the previous state through `launcher.v1.prev`; the import syncs like any edit.
- [x] `?test` rows with sample Chrome, Firefox and Edge exports, a hostile file, an empty file and an over-limit file.

**Implementation Notes:** _(Claude Code, 2027-01-01)_
- **Files:** `index.html`, `e2e/two-computers.mjs`, `README.md`. No server change (`checkState` is field-agnostic, and imported links are ordinary links).
- **What changed:** `doImport` now reads the file and tells the two kinds apart by content: a first character of `{` or `[` (a leading byte-order mark is ignored) takes the old JSON restore path unchanged; otherwise a Netscape header or an `<a href` means bookmarks; anything else is refused with "That file is not a Start-Deck backup or a browser bookmarks export. Nothing was changed." The picker accepts `.json,.html,.htm` and the drawer button reads "Import backup or bookmarks" (Edit mode only, as before).
- **Parser:** `parseBookmarks(text)` builds an inert document with `DOMParser` (no script runs, nothing loads), walks it recursively, and reads only `<h3>` and `<a href>` text with `textContent`. Folders nest as "Parent / Child"; the browsers' own top-level folders (Bookmarks bar/toolbar/menu, Other and Mobile bookmarks, Favorites/Favourites bar, Other favorites) are unwrapped by name at the top level only; loose links go to "Imported"; empty folders are dropped. Every href must start with `http(s)://` (a relative or other-scheme link is counted as unusable, never guessed at) and then goes through `normaliseUrl`. Names and titles lose bidi controls, control characters and extra whitespace and are cut to the usual limits; a blank title becomes the host. `planBookmarks(raw, state)` skips links already saved anywhere (trailing slash ignored) and repeats inside the file, enforces `MAX_LINKS` and `MAX_COLS` against your current data, drops collections left empty and counts duplicates, unusable and over-limit links.
- **Preview and Add:** a new `bookmarks` view in the existing `#sdlg` dialog (focus trap, Esc and focus return come with it) says "Add N links in M collections. Your current links are kept.", lists the first six collection names as text, and shows "Skipped: ...". Focus starts on Cancel. With nothing to add it says so and offers only Close. **Add** rebuilds the plan against the links as they are at that moment (a sync may have changed them), keeps a copy in `launcher.v1.prev` first (and refuses with a message if that fails), appends new collections through `mutate()` so it syncs like any edit, and offers Undo, which restores `prev`. Nothing is pinned. `bm-add` is in `EDIT_ACTS`.
- **Verified:** `?test` rows (21 new): Chrome-, Firefox- and Edge-style samples written by hand to the documented format; a hostile file (script, event handlers, `<img onerror>`, `<iframe>`, `javascript:` and `data:` hrefs, a 2,100-character URL, credentials in a URL, a relative link, entities, bidi and control characters) runs nothing, yields only http(s) links and plain-text names; duplicates against existing links and inside the file; link and collection limits; View mode refusal; the preview text; Add, the stored copy and Undo; a stale preview; an empty bookmarks file; a non-bookmarks file; an empty file; a JSON file with a byte-order mark still restoring; text that starts like JSON still reporting invalid JSON. All 27 mutation checks of batch C failed a named row, including the bookmark ones: preview built with `innerHTML`, wrapper folders kept, `normaliseUrl` skipped, duplicates not skipped, limits removed, Add replacing everything, no copy kept, relative hrefs accepted, bidi kept, every file treated as bookmarks, imported links pinned, View-mode guard removed, repeats inside the file kept. e2e (6 cases) through the real file picker with a hostile file: the preview shows the right counts and the page runs nothing, no request is made to the file's hostile host, Add creates the collection, computer B receives it, Undo removes it on both.
- **Known limits, stated plainly:** (1) A folder name over 60 characters is cut, so a very long parent name and its child can end up with the same cut name and merge into one collection (no link is lost). (2) The over-limit criterion is covered by the planner rows (link and collection limits) and the 2 MB check is the existing one shared with JSON; I did not feed a real file over 2 MB or over 2,000 links through the picker. (3) Folders are read from the HTML structure only; the browsers' `PERSONAL_TOOLBAR_FOLDER`-style attributes are ignored, as the design says, so a user's own top-level folder that happens to be called "Other bookmarks" is unwrapped. (4) The "no subresource loads" criterion is shown by the inert-parser design, the hostile-file rows and the e2e request list; Playwright's request events may under-report image loads, so that last check is the weakest.
- **Not verified:** real export files from Chrome, Firefox, Edge or Safari (I only have samples I wrote to the documented format), a very large real bookmark file, Safari, screen readers, a real phone. Please try one real export from your own browser before relying on it.

---

### TASK-019 — Favicons and tab icon

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete (Firefox and Safari tab icon not checked) |
| Priority | Low |

**Description:** Keep the opt-in own-origin favicon loading, improve the fallback, add an inline SVG tab icon and per-theme `theme-color` (Design-v2 7.3, FR-24).
**Dependencies:** TASK-016.
**Risks:** Default-on would request internal hosts (P-v2-02, default stays off).

**Acceptance Criteria:**
- [x] No request goes to any host other than the linked site's own origin; no third-party icon service; CSP unchanged.
- [x] A failing icon leaves the coloured letter tile; icons are not recreated on every filter keystroke.
- [x] Tab icon is an inline `data:` SVG; `theme-color` follows the theme.
- [x] Default remains off unless the owner decides otherwise.

**Implementation Notes:** _(Claude Code, 2027-01-01)_
- **Files:** `index.html`, `e2e/two-computers.mjs`, `README.md`. No server change; the CSP is byte-for-byte unchanged.
- **What changed:** (1) `tileIcon(l, n, slot)` keeps one icon node per link and place (`t` tile, `q` Quick launch) in `iconCache`, reused while the title, URL and Site icons setting are unchanged, so a render or a filter keystroke no longer rebuilds every `<img>`; an icon that failed has already removed its image and stays a letter tile, and is not requested again. `pruneIcons(state)` drops entries for deleted links on each render. (2) `<link rel="icon">` is now an inline `data:image/svg+xml` (a cyan prompt chevron and cursor on the dark title-bar blue, no script, no external reference); the CSP already allowed `data:` images. (3) `theme-color` following the shown theme was already done under TASK-025 and is ticked by reference. (4) The setting stays off by default (P-v2-02). The favicon source is unchanged: the link's own origin plus `/favicon.ico`, `referrerpolicy="no-referrer"`, no third-party service.
- **Verified:** `?test` rows (13 new): default off, the request target and referrer policy, a plain re-render and a filter keystroke keep the same node and image, a failed icon is not retried, URL and title changes rebuild, switching off removes every image and back on restores them, deleted links leave the cache, Quick launch and tile nodes are separate, the tab icon is a parseable square SVG with no script, link or external reference, and the CSP string is exactly the shipped one. Nine icon mutants each failed a named row: cache removed, cache ignoring the URL, cache ignoring the setting, a script inside the tab icon, a widened CSP, cache never pruned, shared Quick launch node, referrer policy dropped, and a third-party favicon service. e2e (4 cases) against a small local "linked site" that counts requests: the tile asks it for `/favicon.ico` and shows the result, typing in the filter keeps the same image and makes no further request, the favicon requests carry no Referer and every request the page made went to this server or that site, and the page loads no external script or stylesheet. Screenshot of the tab icon at 16, 32 and 128 px on light and dark backgrounds viewed: legible at 16 px.
- **Not verified:** how real sites' favicons look or load (blocked here by the sandbox's lack of the internet; the e2e uses a local site), Firefox and Safari tab-icon rendering.

---

### TASK-020 — Audit fixes

| Field | Detail |
|---|---|
| Category | Reliability / security |
| Status | Complete except the owner action (last criterion) |
| Priority | Medium |

**Description:** Design-v2 section 9: one-line server error for an unusable data directory; 90-day session expiry; filter re-renders only the collections area; no stack for aborted uploads; commit a local two-computer Playwright script.
**Dependencies:** None for the server items; filter item touches the same render code as TASK-016 (do it inside TASK-016 if that is first).
**Risks:** Expiry signs devices out once after the change (tokens older than 90 days).

**Acceptance Criteria:**
- [x] With an unwritable `STARTDECK_DATA_DIR` the process prints one `start-deck:` line and exits 1 (a `node:test` case).
- [x] A session older than 90 days gets 401 and a fresh one works (injected clock `node:test`); the session file is pruned.
- [x] Typing in the filter does not rebuild banners, options or the footer. _(The footer is refreshed only when the filter starts or stops, because its "+ Add collection" button depends on it; see the notes.)_
- [x] An aborted request body logs no stack.
- [x] The Playwright script is in the repo, documented as local-only, and passes against a scratch server.
- [ ] Owner action: confirm `STARTDECK_CLIENT_IP_HEADER` and `STARTDECK_TRUSTED_PROXIES` are set on the live host (otherwise every visitor shares one lockout bucket); record the outcome here.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Files:** `server/index.mjs`, `server/index.test.mjs` (31 to 35 tests), `index.html` (one handler and 4 `?test` rows, 243 to 247), new `e2e/two-computers.mjs`, `README.md` (an "End-to-end check" section, the session-lifetime sentence and the troubleshooting line). Nothing else, no design document, no commit.
- **Server:** (1) the main block catches a failure from `createApp` and prints `start-deck: cannot use STARTDECK_DATA_DIR <dir> (<code>)`, then exits 1, so a bad volume no longer prints a stack. (2) `makeSessions`: a session counts only while `now() - at < 90 days` (absolute from sign-in, not sliding); expired entries are pruned at start-up, on `issue()` and on `revoke()`; a stored entry with no numeric `at` is treated as expired. (3) A client that hangs up mid-request (`ECONNRESET`, `ERR_STREAM_PREMATURE_CLOSE` or message `aborted`) is no longer logged. I deliberately did not test `req.destroyed`, because it can also be true after a fully read body and would hide real 500s.
- **Filter (`index.html`):** the `#q` input handler calls `renderCols()` instead of `render()`, and `renderFoot()` only when the filter flips between empty and non-empty. Focus stays in `#q`, which is outside the rebuilt areas, so `render()`'s focus restore is not needed.
- **e2e script:** drives the page through its own `window.StartDeck` hook for sign-in, upload and keep-local, and through the real UI to add links; it starts `server/index.mjs` on a spare port with a throwaway PIN (never printed) and a scratch data directory under the OS temp folder, which the script leaves for the OS to clear (I did not add deletion). `playwright-core` is installed outside the repo (`~/.cache/start-deck-e2e`); no `package.json`, lockfile, CI or image change. 14 live cases plus 3 `todo` cases for TASK-012, 013 and 014.
- **Verified:** server tests 35/35 on host Node 20.19.2 and on Node 26 (`node:26-alpine`, the CI command; as root there, which is why the data-directory test uses a path under a file, `ENOTDIR`, not a `chmod`). Headless Chrome `?test`: `TESTS OK (247/247)`. Mutation checks on scratch copies: abort guard removed fails the abort test on Node 20 and Node 26; expiry removed fails 2 tests; `process.exit(1)` replaced by a rethrow fails the data-directory test; `render()` put back in the filter fails 2 rows; the e2e script with the page's refocus pull disabled fails 3 cases and exits 1. A manual run of `node server/index.mjs` with an unusable directory printed one line and exited 1. `node e2e/two-computers.mjs` passed 14/14 against a scratch server (Chromium 159 via `playwright-core`).
- **Decisions for you:** (1) the icon-recreation part of Design-v2 section 9 item 3 stays with TASK-019, as you chose; (2) the e2e script covers today's behaviour; the cadence rules (Design-v2 section 5) cannot be tested until TASK-012 to TASK-014, so those are `todo` lines that TASK-014 should switch on; (3) tokens older than 90 days are signed out once after this is deployed (the client shows "Sync: sign in" and keeps the links).
- **Not verified:** GitHub Actions and Trivy (not pushed); a client abort behind Cloudflare or another proxy (simulated with a raw socket only); an `EACCES` directory (tested with `ENOTDIR`; the code path is the same `catch`); the e2e script in Firefox or on another machine; the footer re-render by keyboard or screen reader. **Owner action still open:** confirm `STARTDECK_CLIENT_IP_HEADER` and `STARTDECK_TRUSTED_PROXIES` on the live host; outcome not yet recorded.

---

### TASK-021 — Sorting (Custom, A–Z, Z–A)

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete (Firefox, Safari, screen readers and touch not tested) |
| Priority | Medium |

**Description:** Per-collection `sort` setting as a non-destructive view (Design-v2 7b.1, FR-28).
**Motivation:** Owner request: sorting bookmarks alphabetically or custom.
**Impact:** `index.html` (`validateState`, `viewless`/`sameContent`, `visibleModel`/render, collection header control, drag and keyboard reorder guards, dialog Position field).
**Dependencies:** TASK-013 (control is Edit-mode only), TASK-012.
**Risks:** Sync comparison must include `sort`; reorder paths must refuse while sorted; numeric/accent ordering.

**Acceptance Criteria:**
- [x] `sort` is `custom` (or absent), `az` or `za`; any other value is dropped by `validateState`; old backups and server data still load.
- [x] A sorted view never rewrites the stored `links` order; switching back to Custom restores it exactly.
- [x] Ordering is case-insensitive and numeric-aware ("Server 2" before "Server 10"); ties keep stored order.
- [x] While sorted: drag, Alt+arrows and the Position field are disabled for that collection with a visible explanation; a new link appears at its alphabetical place; filter results and arrow-key navigation follow the displayed order.
- [x] The control appears in Edit mode only; a change counts as a content edit and syncs.
- [x] `?test` rows for each of the above (including accents, mixed case, numbers, equal titles, and the sync comparison seeing a `sort` change).

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Files:** `index.html` only for behaviour (no server change: `checkState` checks only the top-level shape, so `sort` passes through and `canon` compares it), `e2e/two-computers.mjs` (8 cases), `README.md` (a Sorting paragraph and the Alt+arrow row).
- **What changed:** `validateState` keeps `sort` only as `'az'` or `'za'` (Custom is the absent field). The client rebuilt documents from named fields, so `viewless` (used by `sameContent`/`sameAll`) and `localDoc` now include `sort` when set; `localDoc` now calls `viewless` so there is one list of synced collection fields instead of two. `displayLinks(c, links)` returns a sorted copy (`localeCompare` with `sensitivity:'base'` and `numeric:true`, ties by stored index) and `visibleModel` uses it, so tiles, arrow-key order, the filter and Enter on the first match all follow the displayed order. Edit mode shows a `<select>` per collection and a note while sorted; the change goes through `mutate()` (a content edit that syncs). While sorted: tiles are not draggable, `dragstart` and `drop` are refused, Alt+arrows announce why and do nothing, and the dialog replaces the Position field with an explanation; saving an edit leaves the stored order alone. `nextFidAfterLink` follows displayed order. The collection header now wraps (`.dir` is `flex-wrap`), because at 320 px the new select squeezed the name down to one letter.
- **Verified:** headless Chrome `?test` `TESTS OK (467/467)` (was 413 before this batch; 23 new rows for this task), 3 runs in a row. Mutation checks on scratch copies, each failing a named row: `sort` dropped from `localDoc`, from `viewless`, accepted for any value; sorting in place; `numeric` removed; Alt+arrow not refused; `dragstart` not refused; drop into a sorted collection allowed; tiles draggable when sorted; delete focus using stored order; Position row shown when sorted; change allowed in View mode; an edit rewriting the stored order. `e2e/two-computers.mjs` 78/78 live cases (3 runs): A sets Z-A, the tiles are in reverse order, it is pushed, B shows the same order with its stored order untouched, and Custom restores the exact original on both. Server tests 35/35 on host Node 20.19.2 (server untouched). Screenshots of Classic, Core and Light at 320, 800 and 1920 px (View, Edit, dialog): no horizontal overflow in any; I looked at Classic 800 Edit, Light 320 Edit, Core 320 Edit, Light 800 dialog and Light 1920 View.
- **Not caught by any test (stated plainly):** the tie-break on equal titles (`a.i-b.i`) is redundant in current engines because `Array.prototype.sort` is stable; removing it changes nothing a test can see. It is kept so the rule does not depend on the engine.
- **Decisions to confirm:** (1) as the plan said, dragging a link *into* a sorted collection is refused too (move it with the dialog's Collection field, it lands at its alphabetical place); (2) `diffCount` (the "N links changed" toast) compares titles and URLs only, so a sort change from another computer adopts quietly without adding to that count; (3) sorting applies to links only, not to collections themselves (out of scope in Design-v2).
- **Not verified:** Firefox, Safari, screen readers (the select's name "Sort <collection>" and the announcements are checked as text only), real touch, `forced-colors` rendering of the select (CSS only, one border rule added), sorting with very large collections.

---

### TASK-022 — Focus search on load

| Field | Detail |
|---|---|
| Category | UX |
| Status | Complete, with one owner-directed change (focus goes to the Google search box, not the filter box); Firefox, Safari, screen readers and real touch not tested |
| Priority | Low |

**Description:** Focus the search box on load (changed from the filter box by the owner, 2026-12-31; see the notes) on mouse-and-keyboard devices, with a switch (Design-v2 7b.1, FR-29, P-v2-09).
**Dependencies:** TASK-015 (the switch lives in the drawer), TASK-013.
**Risks:** Disorients screen-reader users; stealing focus on phones.

**Acceptance Criteria:**
- [x] Focused on load only when `(hover:hover) and (pointer:fine)`, no dialog is open and the page is not `?test`; never on touch devices.
- [x] New synced pref `focusOnLoad` (default on) with a switch in the Behaviour section; `cleanPrefs`, `currentPrefs`, `applyPrefs` handle it.
- [x] `/` and `g` still work (press Esc first if a box has focus: keys are ignored inside fields, so they type into it); focus is not stolen again after the first load.
- [x] `?test` rows for the pref round trip and the guards.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Owner change during the build:** the box that takes focus is the **Google search box (`#gq`)**, not the filter box that Design-v2 7b.1 and FR-29 name. You asked for "default on search" mid-task. Design-v2 is locked, so the design text still says filter; it needs a one-line amendment (Design-v3 or a noted exception) if you want the documents to match.
- **Owner decision, 2026-12-31:** default stays **on**, and the clash with Quick launch is explained rather than engineered away. While either box has focus the digit keys type into it, so press `Esc` (empty box, releases focus) and then `1` to `9`. The switch's own label says so, and the README documents it.
- **Files:** `index.html`, `e2e/two-computers.mjs`, `README.md`. No server change.
- **What changed:** one `BOOL_PREFS` list now drives `cleanPrefs`, `loadSettings`, `applyPrefs` and `currentPrefs` (they each had their own hand-written list), and `focusOnLoad` and `greeting` were added to it once; both default on. `shouldFocusOnLoad(set, finePointer, dialogOpen, isTest, active)` is pure; `focusOnLoad()` runs once in the boot block after `render()` and needs the setting on, `(hover:hover) and (pointer:fine)`, no open dialog, not `?test`, and nothing else already focused. Drawer: a Behaviour switch "Focus the search box when the page opens (press Esc, then 1 to 9 for Quick launch)" (`opt-focus`); the shortcuts switch label now reads "(/, g, e and 1 to 9)". Because it runs before the first sync, a value changed on another computer applies from the next load.
- **Verified:** headless Chrome `?test` `TESTS OK (478/478)` (was 467; 11 new rows, 4 drawer rows updated for the extra switch), 3 runs in a row. Mutation checks, 9 of 9 failed a named row on scratch copies: touch devices allowed, dialog guard, `?test` guard, already-focused guard, setting ignored, `focusOnLoad` missing from the pref list, default off, switch handler missing, switch not saved. `e2e/two-computers.mjs` (84/84 at that point, 3 runs): a desktop context focuses `#gq` with no setting stored; Esc releases it; `/` goes to the filter and `g` back to search; with the switch off nothing takes focus and that survives a reload; a touch phone never focuses a box. Two e2e mutants fail by name (focus target back to `#q`; the pointer check removed). The shared e2e `computer()` helper now seeds `focusOnLoad:false` when no settings exist, so the older keyboard and Tab-order cases still start from a clean page.
- **Weak spots:** the guard cases (touch, dialog, `?test`, setting off, already focused) are one `?test` row, so a failure names that row but not which guard; each mutant above still failed it. "Not stolen again after the first load" is true because the function is called once from the boot block; no test calls the boot block, and the e2e only shows focus staying released after Esc.
- **Not verified:** Firefox, Safari; screen readers (the switch name is checked as text); a real touch device (Playwright mobile emulation only); an open dialog at load time (unit row only; nothing opens a dialog before the boot block runs).

---

### TASK-023 — Greeting and date line

| Field | Detail |
|---|---|
| Category | UX |
| Status | Complete (owner approved the greeting list 2027-01-01; Firefox, Safari, screen readers and real touch not tested) |
| Priority | Low |

**Description:** Random IT-humour greeting on each load plus an `en-AU` date line, replacing the fake titlebar clock (Design-v2 7b.2, FR-30, P-v2-08).
**Dependencies:** TASK-016 (header design).
**Risks:** Tone; repeating the same greeting; a screen reader reading a joke every load.

**Acceptance Criteria:**
- [x] A few hundred greetings in one constant array (start from the 243-line draft in `Docs/Greetings-draft.md`); each at most 70 characters, plain ASCII text, unique, no HTML, original wording (no verbatim lines from comics, films, songs or games); a `?test` row checks all of that; the **owner reviews and approves the final list** before this task is marked Complete.
- [x] Shown as a dim monospace comment line (green `#`, then the greeting), per Design-v2 section 8.
- [x] One is picked at random per load and never equals the previous one on this computer (`launcher.greetLast`, never synced, never exported).
- [x] A "Greeting" switch (synced pref `greeting`, default on) hides the greeting and keeps the date line.
- [x] Greeting is `aria-hidden="true"`, set with `textContent`, no animation; the date is normal text; all times shown elsewhere on the page are 24-hour.
- [x] No name is hard-coded.
- [x] `?test` rows: list validity, never-twice-in-a-row with a seeded random, pref round trip, switch hides it.

**Implementation Notes:** _(Claude Code, 2026-12-31/2027-01-01)_
- **List approved:** the owner reviewed the list and said "greetings list is fine" on 2027-01-01 (P-v2-08), so the first criterion is ticked and the list in the page is the 243-line draft unchanged. Until then it had been left open on purpose. Everything it checks mechanically (count, length, ASCII, no markup, unique, no name) is proved by `?test` rows against the 243-line draft, which is what the page holds now. To change it later, edit the `GREETINGS` array in `index.html` (one line per entry, after the "1b. greetings" comment); the same rows will check the new list.
- **Files:** `index.html`, `e2e/two-computers.mjs`, `README.md`. No server change; `Docs/Greetings-draft.md` untouched. The array was generated from the draft with `json.dumps` (several lines contain quotes), then asserted: 243 lines, none empty or over 70 characters, all ASCII, no duplicates.
- **What changed:** `GREETINGS`, `GREETLAST` (`launcher.greetLast`, the only new storage key) and pure `pickGreeting(n, last, rnd)`, which draws uniformly from the other `n-1` entries so it cannot repeat and treats a missing or out-of-range previous index as "any". `pickHello()` runs once in the boot block and keeps the line in `ui.greeting`; `renderHello()` (called from `render()` and when the tab becomes visible, so the date is right after midnight) sets `#greet` with `textContent`, hides `#greetLine` when the `greeting` pref is off or there is nothing to show, and always writes the date (`en-AU`, for example "Friday 1 January"). Markup is a plain `<div class="hello">` at the top of `<main>` (not a landmark, so no extra region for a screen reader): `<p id="greetLine" aria-hidden="true">` with a green `#`, then `<p id="dateLine">`. Styles follow `Docs/Restyle-mock.html` with existing tokens only (no new colours; `--dim` and `--ok` are already contrast-tested on every background), smaller below 40 rem, long lines wrap. Drawer switch "Show a greeting above your links (the date always shows)". `fmtClock` now uses `hourCycle:'h23'`.
- **Verified:** headless Chrome `?test` `TESTS OK (497/497)` (was 478; 19 new rows), 3 runs in a row. Mutation checks on scratch copies: 16 of 17 failed a named row (greeting missing from the pref list; pick allowed to repeat; the invalid-previous-index rule removed; `greetLast` leaked into prefs; `innerHTML` instead of `textContent`; the switch not hiding the line; the date hidden with the greeting; render re-rolling the greeting; `aria-hidden` removed; the weekday dropped; an over-long, a duplicate, a non-ASCII, a marked-up and a hard-coded-name greeting added to the list; the drawer handler missing). The 17th, the clock, is below. `e2e/two-computers.mjs` **92/92** live cases, 3 runs: six reloads never repeat a line and vary; `#` then the line, `aria-hidden`, plain-text date; `launcher.greetLast` is stored on that computer; the switch off hides the line and keeps the date, also after a reload; computer A's switch is pushed, the server copy holds `prefs.greeting:false` and no `greetLast` anywhere, and computer B adopts it with no conflict and hides its greeting. An e2e mutant leaking `greetLast` into the prefs fails the server-copy case by name. Server tests 35/35 on host Node 20.19.2 (untouched). Screenshots (Classic, Core, Light at 320, 800 and 1920 px, View and Edit) plus one with the greeting switched off at 800 px: no horizontal overflow in any; I looked at Classic 800 View, Light 320 View, Core 800 and the greeting-off shot.
- **Weak spot, stated plainly:** the "midnight reads 00:05, not 24:05" row cannot fail in the Chrome used here. Node's older ICU printed `24:05` for `hour12:false`, but this Chrome prints `00:05` either way, so the mutant that puts `hour12:false` back passes. I re-checked at 00:09 on 2027-01-01 with the real clock: Chrome 159 printed `00:09` for both settings and Node 20.19.2 printed `24:09` for `hour12:false`, so a live run just after midnight does not change this. The row now compares `fmtClock` with hours and minutes computed independently from the `Date` (for a fixed midnight, a fixed afternoon and the current time), which would catch an engine that prints 24:xx. The change is a one-word guard for engines that do print `24:05`; it is not proven by a failing test.
- **Mid-task note:** my first greeting-markup row used an `alert(1)` payload, which hung headless Chrome when I deliberately broke the code with `innerHTML`; I replaced it with a payload that cannot open a dialog and re-ran that mutant, which then failed by name.
- **Decisions to confirm:** (1) with the draft list the greeting is on by default on every computer, including your live one, as soon as it is deployed; (2) the greeting is not a landmark and is hidden from screen readers, so only the date is announced; (3) TASK-016's criterion "the six nods are present" can now be ticked for nod 5 (the greeting as a green-hash comment line); I left that box for you because it is TASK-016's.
- **Not verified:** the tone of the 243 lines (yours to judge), Firefox, Safari, screen readers, a real phone, the live site, the date across a real midnight (the refresh is on tab visibility, tested only as code reading), an engine whose `en-AU` date has a comma ("Friday, 1 January"; the row would fail there and I would want to know).

---

### TASK-024 — Quick launch row

| Field | Detail |
|---|---|
| Category | Feature |
| Status | Complete (Firefox, Safari, screen readers and touch not tested; deviations listed in the notes) |
| Priority | Medium |

**Description:** Pinned links shown in a row at the top, opened with keys 1–9 (Design-v2 7b.3, FR-31).
**Dependencies:** TASK-013, TASK-016.
**Risks:** Data model change (`link.pinned`); key conflicts; nine-pin cap.

**Acceptance Criteria:**
- [x] `pinned` is an optional boolean on links; `validateState` keeps only booleans; old data valid; export/JSON import round-trip it; bookmark import never sets it.
- [x] Row shows at most 9 pinned links in collection-then-link order, hidden when none are pinned and while filtering.
- [x] Keys `1` to `9` open the matching link with the same guards as `/` and `g`; Shift forces a new tab like Enter does; Alt+digit is not used; Ctrl+digit is left to the browser (see the notes: this deviates from the criterion as first written).
- [x] Pin checkbox in the Add/Edit dialog (owner decision, 2026-12-31: no star button on tiles, to keep one pencil per tile); a pinned tile shows a star with a text label (not colour alone); a tenth pin is refused with a message.
- [x] Pin changes count as content edits and sync.
- [x] `?test` rows including the cap, key guards, and a hostile `pinned` value from the server being ignored.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Files:** `index.html` (model, markup, CSS, row, dialog, keys, tests), `e2e/two-computers.mjs` (6 cases), `README.md` (a Quick launch paragraph and a keys-table row). No server change: `link.pinned` rides inside the link, which `localDoc` and `sameContent` already carry whole.
- **Owner decisions, 2026-12-31:** pinning is by a **dialog checkbox only**. Design-v2 7b.3 also asked for a star toggle on each Edit-mode tile; you chose to keep one pencil per tile (the TASK-016 decision), so a pinned tile instead shows a small star with the hidden text "Pinned", in every mode, and no extra Tab stop.
- **What changed:** `validateState` keeps `pinned` only when it is exactly `true`. `pinnedList(st)` gives collection order then *displayed* link order (so sorting is respected), at most 9 (`QL_MAX`); more than 9 can only arrive from another computer or a hand-edited backup, and then only the first 9 show and carry a star. `renderQuick()` draws `<nav id="quick" aria-label="Quick launch">` above the collections (called from `render()` and when the filter starts or stops; hidden when empty or while filtering). Tiles are `<a class="qtile">` with the own-origin icon through the new shared `tileIcon()` (extracted from `renderTile`), a mono number chip (hidden on `(hover:none)` devices) and `aria-keyshortcuts` when shortcuts are on. The Add/Edit dialog has **Pin to Quick launch**; a tenth pin is refused with "Quick launch holds 9 links. Unpin one first." (editing a link that is already pinned is always allowed). Keys `1` to `9` sit in the document key handler with the same guards as `/` and `g`. New `openLink(url, forceNew)` (with a `go` seam so `?test` never navigates) is now used by both the keys and Enter on the first filter match.
- **Deviations from Design-v2 7b.3 (please confirm):** (1) **Shift forces a new tab; it does not invert.** The design says "Ctrl/Shift inverts new-tab like Enter does", but Enter has always meant "new tab if the setting is on **or** Ctrl/Shift is held". I made the keys match Enter exactly (one shared rule). With the setting on (now the default) Shift therefore changes nothing; with it off, Shift opens a new tab. (2) **Ctrl+digit is not handled**: browsers use it to switch tabs and it cannot be reliably intercepted. Shift+digit is read from `e.code` because Shift changes `e.key` to `!`, `@` and so on. (3) No tile star button (your decision above).
- **Verified:** headless Chrome `?test` `TESTS OK (467/467)`, 3 runs in a row (31 new rows for this task). Mutation checks on scratch copies, 20 of 20 failed a named row: truthy `pinned` accepted; the 9 cap removed; row shown while filtering; row not refreshed on filter start/stop; Shift read from `e.key` only; Ctrl not excluded; digits working in fields, in dialogs, with shortcuts off; the key swallowed with no pin; `openLink` ignoring forceNew; Enter ignoring Ctrl/Shift; the tenth pin allowed; editing a pinned link refused at the cap; unpin leaving the field; new-link pin ignored; marker removed; row ignoring sort order; row ignoring the New tab setting; shortcut attribute with keys off. `e2e/two-computers.mjs` 78/78 live cases (3 runs): a link pinned in the dialog appears in the row with chip "1", is pushed, and arrives on computer B; with focus off any field, the real key `1` opens a new tab to the pinned URL (answered locally), and Shift held with `!` does too; typing `1` in the filter opens nothing and hides the row, clearing the filter restores it. My first version of the Shift case used Playwright's `Shift+1`, which sends `key:"1"` and so passed even with the `e.code` path mutated away; I replaced it with a held Shift and `!` and re-checked that the mutant now fails. Server tests 35/35 on Node 20.19.2 (untouched). Screenshots as for TASK-021 (the row at 320, 800 and 1920 px in all three themes, the dialog with the checkbox): no overflow.
- **Not verified:** the real Export download for `pinned` and `sort` (Export writes `state.collections` whole, checked by reading the code; the round trip is proved through `validateState`, the import path, not through a downloaded file); Firefox, Safari; screen readers (the row's name, `aria-keyshortcuts` and the "Pinned" text are checked as markup only); real touch (the chips are hidden by CSS on `(hover:none)`, not shown in a test); non-US keyboard layouts (AZERTY needs Shift for digits, so there `Shift`+digit reaches the plain-digit path and does not force a new tab); whether a browser extension grabs bare digit keys; the `location.assign` path is only checked through the `go` seam, not by real navigation in `?test`.
- **Behaviour changes to know about:** bare `1` to `9` are now shortcuts everywhere outside fields and dialogs when **Keyboard shortcuts** is on, and are swallowed only when a pinned link sits behind that number. The pin cap counts `true` flags anywhere in the document.

---

### TASK-025 — Light theme and match system

| Field | Detail |
|---|---|
| Category | UI |
| Status | Complete (owner reviewed 2026-12-31) |
| Priority | Medium |

**Description:** Add the `light` theme and a `matchSystem` preference (Design-v2 7b.4, FR-32).
**Dependencies:** TASK-016 (token system), TASK-015 (settings).
**Risks:** Contrast; flash of the wrong theme; amber/cyan roles differ on light.

**Acceptance Criteria:**
- [x] Three themes selectable; `cleanPrefs` accepts `light`; new synced `matchSystem` boolean.
- [x] With match-system on, an OS light preference shows Light and an OS dark preference shows the chosen dark theme (Classic if Light was chosen); it follows live changes of the OS setting.
- [x] No flash of the wrong theme on load (pre-paint script reads `launcher.theme` and `launcher.themeSys`).
- [x] The `?test` contrast loops cover `light` with every text colour on every background at 4.5:1 and control borders at 3:1, including `--on-cyan` and `--on-amber`; `color-scheme` and `theme-color` follow the resolved theme; forced-colours unaffected.
- [x] Screenshots of all three themes reviewed by the owner at 320, 800 and 1920 px.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Status:** the last criterion (owner reviews screenshots of all three themes at 320, 800 and 1920 px) is left unticked: it is yours. 36 screenshots (Classic, Core, Light x 320/800/1920 x View, Edit, Edit dialog, drawer) are in `/tmp/claude-1000/s/148103079757/scratchpad/shots25/`, none overflowing; I looked at four of the Light ones.
- **Built (all in `index.html`):** Light tokens exactly as Design-v2 7b.4; `color-scheme` per theme; `<meta name="theme-color">` set to the shown theme's `--titlebar`. The chosen theme is now a variable (`theme`, stored in `launcher.theme`, synced), separate from the shown theme in `data-theme`: `resolveTheme(chosen, matchSystem, osLight)` -> `applyTheme()`. New synced boolean `settings.matchSystem` (default **off**, my call since the design gives no default: existing computers see no change), mirrored by `saveSettings` into the one-character `launcher.themeSys` for the pre-paint script. `watchSystem()` follows `matchMedia('(prefers-color-scheme: light)')` live. The drawer has a Light option and a "Match system light/dark" switch under Theme, with a note that other computers choose for themselves. A chosen Light with match-system on and a dark OS shows Classic.
- **Deviation from the plan:** I planned to use `--amber-fill` for every amber fill or edge. On Light the fill `#f5c518` is only about 1.4:1 against the page, so edges, drop markers, dashed outlines and the sync dot (non-text cues that need 3:1) stay on `--amber` (dark brown on Light) and only solid fills with dark text (pressed Edit button, EDITING pill, skip link) use `--amber-fill`. On Classic and Core the two are the same colour, so nothing changed there.
- **Contrast:** all 43 new Light rows passed at the design's values, none adjusted (the `?test` contrast loop now runs for Classic, Core and Light and checks `on-amber` on `amber-fill`).
- **Tests:** `?test` `TESTS OK (413/413)` 4 runs in a row (was 356). New rows: `cleanPrefs`/`currentPrefs`; all 12 `resolveTheme` cases; `applyTheme` data-theme, computed `color-scheme` and `theme-color`; live OS change by a fake `MediaQueryList` (and ignored when off); the pre-paint script, taken from the page itself and run in all 12 cases, equals `resolveTheme` (it is a second copy of the rule); pre-paint `theme-color` values equal the tokens; no stray hex colours after the token blocks; the drawer options and switch, the mirror, the edit flag; adopting server prefs sets theme and switch and does not mark an edit. Existing drawer rows were updated for the extra switch (Tab order now Theme, Match system, four switches, ...). Mutation checks, each failing named rows: low-contrast Light `--dim`; amber-fill set to the dark text value; `matchSystem` dropped from `cleanPrefs`; Light-to-Classic fallback removed; pre-paint ignoring the mirror; mirror write removed. Removing the media listener fails in `?test` (after a small robustness fix) and in the e2e (as a timeout, not a named row).
- **e2e:** `e2e/two-computers.mjs` 64/64 (3 runs). New cases in real Chrome with emulated colour scheme: Light first, set while the document is still `loading` (no flash; a mutant that ignores the mirror fails this by name); OS flips dark and back while the page is open with no reload; the same saved choice on a dark-OS computer shows Core; Light chosen with a dark OS shows Classic; match-system off ignores the OS; `theme-color` and `color-scheme` follow; Light in forced colours keeps borders. Server tests 35/35 on Node 20 and Node 26 (no server change).
- **Notes and limits:** the pre-paint script reads only the mirror, while the page reads `settings`; they are written together, so they agree unless someone clears one by hand (the page's own value wins after load, and the theme could flash once). The two-computer "different OS, same synced prefs" case is covered by seeding the same stored values on two contexts, not through a live sync of the new field; the existing prefs sync rows cover the transport and `cleanPrefs` covers the new field.
- **Not verified:** a real OS theme switch (emulated), the browser address-bar colour from `theme-color` on a real phone, Safari, Firefox, screen readers, a real Windows high-contrast session.

---

### TASK-026 — Link opening: bookmarks in a new tab, Google in the same tab

| Field | Detail |
|---|---|
| Category | Behaviour |
| Status | Complete (the owner's live data still needs the setting switched on once by hand) |
| Priority | Medium |

**Description:** Bookmarks open in a new tab by default; the Google search always goes to the results page in the same tab (Design-v2 7b.5, FR-33).
**Motivation:** Owner request, 2026-12-31.
**Impact:** `index.html`: `settings.newTab` default, `renderTile`, `openGoogle`, the filter Enter handler, Quick launch keys, README.
**Dependencies:** None (small); do it with TASK-015 so the setting's wording matches the drawer.
**Risks:** Existing computers keep their stored `newTab` value (live data holds `false`); popup blocking if opening is not inside the gesture.

**Acceptance Criteria:**
- [x] A fresh computer (no stored setting) opens tiles, Enter on the first filter match and keys 1–9 in a new tab; the setting is labelled for links only.
- [x] Enter or the Search button in the Google box navigates the **same tab** straight to the results URL whatever the setting is; Ctrl or Shift opens a new tab.
- [x] A computer with a stored `newTab` value keeps it; nothing is migrated silently; README states how to switch it on once and have it sync.
- [x] `?test` rows: default value on a fresh store, `openGoogle` target selection for each setting and modifier, stored value respected.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Files:** `index.html`, `e2e/two-computers.mjs`, `README.md`. No server change.
- **What changed:** `defaultSettings()` (new) has `newTab:true`; `loadSettings()` and `applyPrefs()` already overwrite only keys that are stored, so a stored `false` (local settings or synced prefs) is kept and nothing is migrated. `googleNewTab(e)` (new, pure) is true only when Ctrl or Shift is held; `openGoogle` uses it, so the Google box ignores `newTab`. Tiles and Enter on the first filter match still follow `settings.newTab` (unchanged code). The drawer switch is now "Open bookmarks in a new tab" and the Google note says search opens in this tab (Ctrl or Shift for a new tab). README updated, including the one-off step for a computer that holds the old value.
- **Not covered here, by design:** Quick launch tiles and keys 1 to 9 do not exist yet (TASK-024). That task must open them through `settings.newTab` as well.
- **Verified:** headless Chrome `?test` `TESTS OK (330/330)` (was 322; 8 new rows), three runs in a row. Mutation checks, each failing a named row: default back to off, `openGoogle` following the setting again, Shift ignored, a stored `false` ignored, tile `target` removed, old drawer label. `e2e/two-computers.mjs` 47/47 live cases (4 runs in a row) in a real browser with outside sites answered locally: a fresh computer opens a bookmark in a new tab; Enter in the Google box stays in the same tab with the setting on and off; Ctrl+Enter opens a new tab; with the setting off a bookmark stays in the same tab; the existing switch case now starts from on. With the Google box made to follow the setting again, the e2e fails the same-tab and Ctrl+Enter cases by name. Server tests 35/35 on Node 20 and Node 26.
- **Not verified:** your live data (it holds `newTab:false` and keeps it until you switch it on once in the drawer); popup blockers or extensions; Firefox, Safari and touch; the `?test` page cannot navigate, so the plain same-tab Google navigation is proven only by the e2e, not by `?test`.
- **Behaviour change to know about:** a browser profile that has never stored this setting and has not synced a document carrying it will now open bookmarks in a new tab. Adopting any server document that has other prefs also stores the current default locally.

---

## 4. Sequencing

1. TASK-001: commit the baseline (owner).
2. TASK-002 → TASK-003 (client look, then Google row).
3. TASK-004 (server and tests; needs local Node 26).
4. TASK-005 → TASK-006 (sync core, then UI).
5. TASK-007 → TASK-008 (container, then workflows).
6. TASK-009, TASK-010 (documentation, accessibility pass).
7. TASK-011 (release gate).

TASK-002/003 and TASK-004 are independent and may swap order. Each task is verified before the next starts.

**Proposed order for Design-v2 (after the owner approves it; see section 3b):** TASK-020 (server items, independent) → TASK-012 → TASK-013 → TASK-014 → TASK-015 → TASK-026 (link opening, small) → TASK-016 → TASK-025 (light theme) → TASK-021 (sorting) → TASK-024 (Quick launch) → TASK-023 (greeting) → TASK-022 (focus on load) → TASK-017 → TASK-018 → TASK-019. TASK-013, 015 and 016 rewrite the same render and header code, so they stay in that order and are not run in parallel. The owner names the task to start.

**Audit items are required for the v2 release (owner, 2026-12-31).** The audit found no "Must fix"; its six "Should fix" items are all in scope: false conflict from presentation-only edits (TASK-012), stale-tab conflicts (TASK-013 and TASK-014), unwritable data directory message, session expiry and the committed two-computer test (TASK-020), and the live check that `STARTDECK_CLIENT_IP_HEADER` and `STARTDECK_TRUSTED_PROXIES` are set (owner action, recorded in TASK-020). Do not release Design-v2 work with any of them open.

**Deferred / proposed (not scheduled):** "Merge both" conflict option (union by URL); per-link merge with `updatedAt` and tombstones; hash-pinned `script-src`; inlined JetBrains Mono (woff2); retrofitting this workflow to Hack-Team-Builder, Stream-Finder, Homepage and Meal-Planner; a single reusable workflow in a shared `.github`-style repository; rolling Hack-Team-Builder from `node:22-alpine` to the current Node LTS.

---

## 5. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Build starts before design approval | Rework | `CLAUDE.md` and `Docs/Handoff.md` require approval, a named task and a stated approach first |
| 6-digit PIN is weak on its own | Config exposure | Cloudflare WAF, tunnel, lockout, tarpit; URLs only (Design-v1 section 9) |
| CI and GHCR cannot be verified locally | False confidence | Stated as unverified until the first push; owner checks the run |
| Local Node older than the image | Tests pass locally, fail in CI | Upgrade local Node to 26 before TASK-004 |
| Scope creep from the deferred list | Delay | Deferred items need owner approval and a TASK entry |
| Copied pins go stale | Supply-chain exposure | Dependabot weekly; Trivy gate |

---

## 6. Operating Notes

- Plan mode is the default start for every session: read the active design and this file, confirm understanding, ask which task, state approach and files, wait for approval.
- Claude Code does not edit `Docs/Design-v*.md`, `Docs/Improvements.md`, `Docs/Handoff.md` or `CLAUDE.md`, except the **Implementation Notes** and checkbox ticks in this file for the task in progress.
- Claude Code does not commit or push unless the owner asks; the owner creates releases and tags.
- No secrets in the repository. The PIN comes from `.env` (mode 600) at runtime only.
- AI-assisted code must be disclosed to the AI Governance Committee or GM - IT before any PENSKE use.
