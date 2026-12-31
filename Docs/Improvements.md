# Start-Deck — Improvements.md

## 1. Document Metadata

| Field | Value |
|---|---|
| Project | Start-Deck |
| Repository | https://github.com/BBultitude/Start-Deck (default branch `master`) |
| Document path | `Docs/Improvements.md` |
| Date updated | 2026-12-31 (TASK-002 and TASK-003 built) |
| Author | Claude (Strategist role) |
| Reviewed by | Bryan Bultitude (pending) |
| Approval status | **Draft. Not approved.** TASK-001 records already-built work. TASK-002 to TASK-011 await owner approval, and no build task starts until `Docs/Design-v1.md` is also approved and locked. |
| Active architecture | `Docs/Design-v1.md` (Draft, pending approval) |

---

## 2. Summary of Current State

- **Codebase:** one file, `index.html` (~1700 lines, no dependencies): the baseline plus the Homepage-style restyle (TASK-002), the Google search row (TASK-003) and the sync core (TASK-005) and its UI (TASK-006). 242 in-page self-checks pass (`?test`). `server/index.mjs` (TASK-004) adds the PIN-protected config API with 31 passing tests; the page now syncs with it with a status button, PIN dialog and conflict banner (TASK-005, TASK-006) and its CSP is `connect-src 'self'`. Not yet committed (untracked in this repository).
- **Repository:** `LICENSE` (MIT), `.gitignore`, `Docs/Design-v1.md` (draft), this file. `CLAUDE.md`, `Docs/Handoff.md` and `README.md` are drafted alongside.
- **Design placeholders open:** P-01 to P-05 (Design-v1 section 16).
- **Release scope:** `v1.0.0` implements Design-v1 (TASK-002 to TASK-011).
- **Local tooling:** development uses Node 26 LTS to match the image. The machine currently has Node 20, which is end-of-life; upgrade it before TASK-007 (owner action); TASK-004 was tested on it and on Node 26 in a container.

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
| Status | Complete (pending owner review of screenshots) |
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
| Status | Complete (pending owner review) |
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
| Status | Complete (pending owner review of screenshots) |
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
- Behaviour: status button `Sync: off`, `Connecting...` (first probe pending), `Sync: sign in`, `Synced HH:MM`, `Syncing...`, `Offline, saved here`, `Conflict: choose`, `Paused until HH:MM`, `Sync error`; accessible name is `Sync status: <state>`; below 40 rem only glyph and time show. On `file:` or a server without the API the button is `aria-disabled` but focusable and a toast explains why. With a pending decision, activating the button moves focus to the banner choices. Cancel on the connect-time choice leaves the decision in the banner (nothing changes). The saved copy of the replaced links downloads as a valid backup (`start-deck-replaced-DATE.json`) and stays until dismissed.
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
| Status | Complete (pending owner review; Cloudflare and GHCR statements not verifiable here) |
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
| Status | Complete (pending owner review; screen readers, Safari, touch and real zoom untested) |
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
- [ ] All earlier tasks Complete or explicitly deferred by the owner.
- [ ] Owner confirms the Actions run is green, the Trivy gate passed and `:edge` pulls and runs.
- [ ] Owner tags `v1.0.0`; `:1.0.0` and `:latest` appear; `latest` does not move on pre-release tags.
- [ ] AI-code disclosure to the AI Governance Committee or GM - IT is confirmed by the owner before any work use.

**Implementation Notes:** _(Claude Code, 2026-12-31)_
- **Changed:** `README.md` only: the status line now reads "built and tested locally but not released yet" (and says no arm64 image has been built), and a **Changelog** section lists `1.0.0 (not yet released; the date is added when the tag is made)`. No version string was added to the page or server (not in the design). No commit, push or tag. **No acceptance criterion is ticked**: all four need the owner.
- **Release-candidate dry run** from a clean copy of exactly the 16 files that `git add` would take (`git ls-files --cached --others --exclude-standard`: `.dockerignore`, `.github/` (3 files), `.gitignore`, `CLAUDE.md`, `Dockerfile`, `Docs/` (3), `README.md`, `docker-compose.yml`, `index.html`, `server/` (2), `LICENSE`; `.playwright-mcp/` and `.remember/` are ignored): server tests 31/31 in `node:26-alpine`; Chrome `?test` `TESTS OK (243/243)`; `actionlint` on both workflows, no findings; no `uses:` without a full SHA except the local `./.github/workflows/ci.yml`, Trivy pinned by digest; `docker build` ok (user 10001, about 256 MB); the pinned Trivy digest on the image with the CI gate flags (fixable CRITICAL) exit 0, and HIGH+CRITICAL including unfixed: 0; `docker compose up` reaches `healthy`, read-only root, `cap_drop ALL`, `no-new-privileges`, port bound to 127.0.0.1 only, unauthenticated `/api/config` gives 401, `X-Robots-Tag`, `X-Frame-Options` and CSP headers present, no PIN or token in the logs. Test containers, network and volume were removed.
- **Hygiene scan** of those files: no throwaway PINs, no key or token patterns, no `STARTDECK_PIN=<digits>` assignments, no npm packages, no non-`node:` imports in the server, licence present, workflow permissions are `contents: read` with `packages: write` on the image job only. The page requests nothing from other hosts except, when you switch on **Site icons** (off by default), each link's own `/favicon.ico` with no referrer (CSP `img-src` allows `http:`/`https:` for that): note it if "no third-party requests" is read strictly.
- **Not verified, and cannot be locally:** the first GitHub Actions run (runner Chrome, QEMU, caching), Trivy on the runner, the GHCR push and package visibility, the arm64 image (never built), that `:latest` stays put on a pre-release tag (docker/metadata-action `latest=auto` behaviour, not run), Dependabot, branch protection.
- **Release blockers for you (documents are yours, so I did not edit them):** `Docs/Improvements.md` metadata still says "Draft. Not approved" and its Summary section is stale (about 1700 lines, 242 checks, "CLAUDE.md, Handoff.md and README drafted alongside"; now about 1,720 lines and 243 checks, server 31 tests); `Docs/Design-v1.md` is still "Draft, pending approval" with open placeholders P-01 to P-05 (P-02 is answered: `file://` storage is shared per browser profile, not per path); `Handoff.md` section 1 says no build starts until the design is approved and locked. Tasks pending your review: TASK-002, 005, 006, 009, 010 (screenshots in `.playwright-mcp/`), plus the design decisions flagged in the TASK-004 to TASK-010 notes.
- **Owner release checklist, in order:**
  1. Review the screenshots and flagged decisions; approve and lock Design-v1 (settle P-01 to P-05); refresh the Improvements metadata and Summary; mark each pending task Complete or deferred.
  2. Upgrade the host Node to 26 (it is still 20.19.2).
  3. Commit and push `master` (creates `:edge`). Watch the Actions run: both CI steps green, Trivy gate passed, image pushed. Make the package public (or `docker login ghcr.io`), then `docker pull ghcr.io/bbultitude/start-deck:edge` and run it as in the README.
  4. Optional settings: branch protection, Dependabot alerts; look at the first Dependabot pull requests.
  5. Tag `v1.0.0-rc.1` first: expect `:1.0.0-rc.1` and **no** movement of `:latest`. Then tag `v1.0.0`: expect `:1.0.0` and `:latest`. Put the date in the README changelog and change the status line.
  6. Disclose the AI-assisted code to the AI Governance Committee or GM - IT before any PENSKE use, and get IT approval before any internet-facing deployment for work.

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
