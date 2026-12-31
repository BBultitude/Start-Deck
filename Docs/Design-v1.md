# Start-Deck — Design-v1.md

## 1. Document Metadata

| Field | Value |
|---|---|
| Project | Start-Deck |
| Repository | https://github.com/BBultitude/Start-Deck (default branch `master`) |
| Document path | `Docs/Design-v1.md` |
| Version | v1 |
| Status | **Approved, Locked** by the owner on 2026-12-31. Changes after this require Design-v2.md. |
| Date created | 2026-12-31 |
| Author | Claude (Architect role) |
| Reviewed by | Bryan Bultitude (approved 2026-12-31) |
| Licence | MIT |
| Related documents | `Docs/Improvements.md`, `Docs/Handoff.md`, `CLAUDE.md`, `README.md` |
| Origin | Plan `ok-features-to-add-keen-clover.md` (v2 work) and `i-want-to-create-fluffy-hejlsberg.md` (v1 baseline), both reviewed by read-only agents (usability, accessibility, engineering, feature/sync logic, security). Their findings are merged below. |

---

## 2. Executive Summary

Start-Deck is a self-hosted bookmark start page with a PowerShell look. It is one HTML file plus one small dependency-free Node server, shipped as one Docker container.

1. **Links in collections**: add, rename, delete (with Undo), reorder, filter as you type, import/export as JSON. Built and self-tested (the baseline, section 3.5).
2. **Google search row** (new): a second search box that sends the query to a configurable Google site (for example `google.com.au`) in the same tab.
3. **PIN sync** (new): type a 6-digit PIN on any computer and the same links, theme and options appear there. Edits on any computer write back.
4. **Homepage-style restyle** (new): the PowerShell look moves closer to the owner's Homepage (brydel.net) while keeping daily-use density.

The data held is **only URLs** to public sites or to locally hosted services that cannot be reached off that network. No private or personal data is stored. It is intended to sit behind a Cloudflare Tunnel with a WAF; the origin is never published directly. Sync is an optional layer: opened from `file://` (or a server without the API) the page works exactly as the baseline does.

---

## 3. System Overview

### 3.1 Purpose
A fast, keyboard-friendly personal start page whose links follow the owner from computer to computer, without accounts.

### 3.2 Target users
- Primary: the owner, on several computers.
- Secondary: anyone self-hosting a fork.

### 3.3 In scope (v1.0.0)
- Everything in the baseline (3.5).
- Homepage-language restyle in two themes (classic blue, core black).
- Google search row with a locale allowlist.
- Node server serving the page and a PIN-protected config API.
- Whole-document sync with conflict handling, status UI and first-run flow.
- Docker image, compose file, GitHub Actions CI and image workflow (the house standard, copied from SecBrief/DockerMate).

### 3.4 Out of scope (v1.0.0)
- Accounts, multiple users, multiple PINs or per-user configs (one PIN unlocks one config).
- Storing anything private: credentials, tokens, personal data (URLs must not contain secrets).
- Per-link merge, tombstones, "Merge both" conflict choice (deferred; see Improvements).
- Real-time push (no websockets, no polling); sync happens on load, focus, `online` and "Sync now".
- Search suggestions, a boot animation, drag-and-drop between devices, a second backend, third-party requests (fonts, analytics).
- TLS, a tunnel or a proxy shipped with the project (documented as a reference setup only).

### 3.5 As-built baseline (TASK-001, complete)
A single `index.html` (~870 lines, no dependencies, no build). `localStorage` keys: `launcher.v1` (document, plus `.prev` one-step safety copy and `.corrupt` kept copy), `launcher.settings`, `launcher.theme`, `launcher.lastExport`. Links in collections, live filter (Enter opens first match), add/rename/delete with Undo, keyboard and drag-and-drop reorder, collapse, JSON export/import with strict `validateState` and URL normalising, corrupt-storage banner that never overwrites, two themes, responsive from 320 px, a `?test` mode with 71 self-checks (title becomes `TESTS OK`/`TESTS FAILED`). CSP: `default-src 'none'`, inline script/style only, `connect-src 'none'`, `form-action 'none'`. Untested at baseline: `file://` storage behaviour, real touch, Firefox/Safari, screen readers.

---

## 4. Requirements Summary

### 4.1 Functional requirements

| ID | Requirement | Inputs → Outputs |
|---|---|---|
| FR-01 | Restyle to the Homepage language (tokens, titlebar strip, flat cards, buttons, prompts, focus ring) in classic and core themes | — → page matches section 6.1 |
| FR-02 | Google row: Enter opens `https://www.google.<suffix>/search?q=<encoded>` in the same tab (new tab when `newTab` is set; Ctrl/Shift+Enter inverts) | Query → navigation |
| FR-03 | Google locale chosen in Options from a fixed suffix allowlist; unknown values fall back to `com.au` | Suffix → `settings.gdomain` |
| FR-04 | Shortcut `g` focuses the Google box (same guards as `/`) | Key → focus |
| FR-05 | `POST /api/login {pin}` returns a session token; wrong PIN is throttled | PIN → token / 401 / 429 |
| FR-06 | `GET/PUT /api/config` with optimistic revision check; `409` returns the server copy | Bearer token → config |
| FR-07 | The synced document carries `collections` and `prefs` (theme, gdomain, newTab, icons, keys, hintOff) so every computer looks and behaves the same | Document → same experience |
| FR-08 | Local-first: every change saves to `localStorage` first; the UI never waits on the network | Edit → saved, push scheduled |
| FR-09 | Connect flow: PIN dialog; adopt silently when this computer is untouched; choose/upload when both have data; offer upload when the server is empty | PIN → adopted state |
| FR-10 | Conflict banner: pick one side; the losing copy is saved to `launcher.v1.lost` and downloadable | 409 → resolution |
| FR-11 | Status button with distinct states (off, connecting, synced, syncing, offline, conflict, paused, error) | State → text + glyph |
| FR-12 | Sign out of this computer (calls `/api/logout`); links stay | Click → token cleared |
| FR-13 | Changing `STARTDECK_PIN` and restarting revokes every session | Env change → sessions invalid |
| FR-14 | Export/Import include `prefs`; old v1 backups still import | JSON round trip |
| FR-15 | Server stores daily snapshots (7 kept); corrupt config is moved aside, never overwritten | Disk safety |
| FR-16 | Page and server work without sync from `file://` or a plain static host | Probe fails → "Sync: off" |

### 4.2 Non-functional requirements

| Area | Requirement |
|---|---|
| Platform | linux/amd64 and linux/arm64 image; any modern browser |
| Footprint | Single Node process, no dependencies, idle memory well under 100 MB |
| Performance | Page interactive without network; push debounced ~1 s; config ≤ 1 MB |
| Availability | Best effort, single node. Server down means "Offline, saved on this computer"; nothing is lost |
| Accessibility | WCAG 2.2 AA targets: contrast verified in `?test`, focus ring, keyboard-only operation, forced-colours support, usable at 320 px and 200% zoom |
| Security | Section 9 |
| Privacy | No third-party requests (no Google Fonts), no cookies, no analytics |
| Observability | Server logs lock transitions and errors only; `/api/health` |
| Maintainability | One HTML file and one server file; PIN digit rule is one constant |

---

## 5. Architecture Diagram (Textual)

```
 Browser ──TLS──▶ Cloudflare (TLS 1.3, WAF: AU-only, /api/login rate limit, bot fight)
                        │  Cloudflare Tunnel (outbound-only from the host)
                  cloudflared (operator-run; not part of this repo)
                        │  HTTP :3000 (private Docker network / 127.0.0.1)
 ┌──────────────────────▼──────────────────────────────────────────────┐
 │ Start-Deck container (non-root uid 10001, read-only root FS)        │
 │  server/index.mjs                                                   │
 │   GET /            → index.html (only static file served)           │
 │   GET /api/health  → {ok:true}                                      │
 │   POST /api/login, /api/logout   (login throttled: lockout+tarpit)  │
 │   GET/PUT /api/config  (Bearer session token)                       │
 │  Volume /data: config.json, sessions.json, snap-YYYY-MM-DD.json×7   │
 └─────────────────────────────────────────────────────────────────────┘

 Each browser:  index.html ─ launcher.v1 (document) ─ launcher.sync (token, rev, dirty)
                local-first; background syncNow() pull-then-push
```

---

## 6. Components

### 6.1 Client: `index.html` (restyle, Part C of the source plan)
- **Tokens (classic):** bg `#012456`, card `#01306E`, card-hover `#013F8A`, titlebar `#013A78`, border `#0D47A1`, border-warm `#1565C0`, text `#EEEDF0`, mid `#B0C8E8`, dim `#A0B8DD`, amber `#F5C518` (bright `#FFE033`), cyan `#00D8D8`, error `#FF9AA3`, control borders `#4A84CE`. Core theme (black) keeps its own card/hover/border/titlebar tokens (`#161616`/`#222`/`#2a2a2a`/`#1a1a1a` suggested); every pair is computed and tested.
- **Chrome:** 30 px titlebar strip ("Windows PowerShell" left; clock then sync button right; clock hidden at ≤ 40 rem); faint 44 px grid and soft glows, hidden under `forced-colors`; line-diamond-line divider; no boot screen, no fake window buttons.
- **Prompt:** `PS BB:\>` in cyan; amber for labels, primary buttons, leading rule and focus ring.
- **Collection heading:** dim `PS BB:\` prefix, name in sentence case (editable), short amber leading rule, count at right.
- **Tiles:** flat cards, 1 px border, compact padding (16 rem auto-fill columns), title plus dim host line, letter icon, edit/delete dim until hover/focus (always visible under `(hover:none)`). Hover/focus-within = card-hover + amber border + 3 px amber left bar + underlined title (non-colour cue).
- **Buttons:** primary = amber fill, `#012456` text, uppercase; secondary = outlined, sentence case, min-height 2 rem. Dialog headings: amber `// TITLE` on the titlebar colour.
- **Type:** body and link titles 1 rem, hosts .85 rem, nothing below .75 rem. Font stack `"JetBrains Mono"` (if installed), Cascadia Mono, Consolas, DejaVu Sans Mono. No web-font request.
- **Focus ring:** 3 px amber, 2 px offset, drawn on the whole card via `:focus-within`.

### 6.2 Client: Google row (Part A)
- Two `role=search` landmarks below the titlebar: "Filter links" (primary, local, unchanged live filtering) and "Search Google (google.com.au)" (name tracks locale). The Google box uses the Homepage console-input look, an amber SEARCH button and the prompt `PS BB:\> Start-Process` plus dim host. At ≤ 40 rem the dim host is hidden and the prompt takes its own line.
- No `<form>` (CSP `form-action 'none'` stays). Enter guarded by `!e.isComposing`; empty input does nothing.
- `googleUrl(q, suffix)` builds `https://www.google.${suffix}/search?q=${encodeURIComponent(q.trim())}` and falls back to `com.au` unless `suffix` is in the allowlist: `com.au`, `com`, `co.nz`, `co.uk`, `ca`, `ie`, `co.za`, `com.sg`, `co.in`, `de`, `fr`, `co.jp` (entries are suffixes, not domains).
- Locale is `settings.gdomain` and travels in `prefs.gdomain`. The select carries `data-fid` and a description: "Your search goes to Google. No suggestions are shown."
- Shortcut `g` (toggle renamed "Keyboard shortcuts (/ and g)", hint `/ filter · g Google`). Esc clears first, then blurs.

### 6.3 Client: sync layer (Part B, client)
- **Gating:** no fetch is ever attempted on `file:`, in `?test` mode, while `ui.saveError`, or if the first `/api/health` probe returns non-JSON (button reads "Sync: off").
- **State:** `launcher.sync` = `{token, rev, dirty, edit, last, untouched}`; never exported. The `storage` listener also watches it so sign-out propagates across tabs.
- **`commit()`** = `save(); render(); schedulePush()` and is the only writer of `dirty`/`edit`. Preference changes use `commitPrefs()`. Collapse toggles sync.
- **Adoption never calls `commit()`**: it saves, writes `rev = server.rev`, `dirty = false`, then `reloadFromStorage()` (prevents A↔B ping-pong). The conflict check compares content ignoring `collapsed` and `prefs`; if only those differ the server copy is taken silently.
- **`acceptRemote(doc)`** is the single entry for server data: `validateState(doc.state,false)`, store only the validated copy, strip bidi control characters from titles/names. If anything is skipped, `v>1`, or validation fails: "Server copy unreadable"; do not adopt, never push over it; only "Keep this computer's" is offered.
- **Push:** debounced ~1 s, single-flight, reads storage fresh at send time, records the `edit` counter sent, sets `dirty = (edit !== sent)`, re-runs if needed. On 409, equal canonical state silently takes the rev; otherwise conflict.
- **`syncNow()`** (pull, then push if dirty) on load, `visibilitychange`→visible, `online`, and "Sync now". Pull is deferred when `busy()` or any dialog (including the PIN dialog) is open, and flushed at the existing `flushPending` points. Status updates use `renderSync()`, never `render()`.
- **Connect flow, first-run banner, re-seed guard, conflict banner, Undo rules, error mapping and the status-button states** are as specified in section 12.3 and Improvements TASK-005/006.

### 6.4 Server: `server/index.mjs`
Plain Node, no dependencies. Serves only `index.html` and the API (no static handler, so no traversal surface). Components: config (env), client-IP resolver (trusted-proxy gate), login throttle, session store, config store, request handler, hardening.

---

## 7. Data Flow

1. **Edit:** user edits → `commit()` → `localStorage` → render → debounced push (`PUT /api/config {baseRev, state}`) → `200 {rev}` → `dirty` cleared if no newer edit.
2. **Load / focus:** `syncNow()` → `GET /api/config` → if server rev differs and local not dirty → `acceptRemote` → adopt (toast "Updated from another computer: N links changed."); if dirty → conflict check.
3. **First connect:** PIN → `POST /api/login` → token stored → pull → adopt silently (untouched local), choose (both have data) or offer upload (server empty).
4. **Conflict:** 409 with differing state → banner; user picks side; loser saved to `launcher.v1.lost`.
5. **Offline:** fetch fails or proxy HTML returned → "Offline, saved here"; `dirty` stays; retry on `online`/load/next commit.

---

## 8. Data Model

### 8.1 Document (client and server)
```
{ v: 1,
  collections: [ { id, name, collapsed?, links: [ { id, title, url } ] } ],
  prefs?: { theme: 'classic'|'core', gdomain: <allowlisted suffix>,
            newTab, icons, keys, hintOff: boolean } }
```
`prefs` is additive and optional, so `v` stays 1 and every existing backup is valid. `validateState` rebuilds `prefs` from known fields only; a document without `prefs` leaves this computer's settings alone.

### 8.2 Client storage
| Key | Content | Synced / exported |
|---|---|---|
| `launcher.v1` | Document | Yes |
| `launcher.v1.prev` / `.corrupt` / `.lost` | Safety copies | No |
| `launcher.settings`, `launcher.theme` | Current preferences (mirror of `prefs`) | Via `prefs` |
| `launcher.sync` | `{token, rev, dirty, edit, last, untouched}` | **Never** |
| `launcher.lastExport` | Backup nudge | No |
| `launcher.firstRunDismissed` | Per-device flag: the first-run "Have a PIN?" banner was declined with "Not now" (separate from `hintOff`, so declining on one computer never hides the banner elsewhere) | No |

**Naming:** the product is Start-Deck, but the `launcher.*` storage keys are kept so existing data (including data in the `file://` origin) is not orphaned. Only visible text changes (for example the `PS C:\Launcher>` banner prompt and the "keep this file in one place" hint, reworded when the page is served).

### 8.3 Server storage (`DATA_DIR`)
`config.json` (`{rev, updatedAt, state}`), `sessions.json` (max 10 entries of `sha256(token)` plus a PIN hash), `snap-YYYY-MM-DD.json` (one per day, 7 kept), `config.corrupt.json` (only if corruption is found).

---

## 9. Security Architecture

**Threat model.** Data is public or LAN-only URLs. A leak reveals bookmarks and internal hostnames, nothing more. A 6-digit PIN is therefore accepted, with compensating controls; it stops being acceptable if anything private is ever stored.

| Layer | Control |
|---|---|
| Edge | Cloudflare Tunnel (no inbound port), TLS 1.3, HSTS at the edge, WAF managed rules, **country rule (block/challenge non-AU)**, **rate limit on `/api/login`**, bot protection (tested against the page's own `fetch` calls) |
| Origin exposure | Compose publishes `127.0.0.1:3000` only |
| PIN | `STARTDECK_PIN` env, must match `^\d{6}$`, trivially guessable values (`000000`, `123456`, `111111`…) refused; server will not start otherwise. Never in the repo or image |
| Auth | Session token (`randomBytes(32)`, base64url) from `POST /api/login`; server stores only `sha256(token)`; constant-time compares; changing the PIN and restarting revokes all sessions; `/api/logout` revokes the caller's |
| Lockout (login only) | Key = IPv4 or IPv6 /64. Locked key gets `429` + `Retry-After` before the PIN is compared. 5 failures lock 1 minute, doubling to a 1-hour cap, reset after 24 h quiet. **Global:** more than 10 failures in a rolling hour → every login `429` (signed-in devices unaffected). **Tarpit:** failed login waits 1 s; max 20 pending then `503`. Counter map capped (~5,000), swept on insert. Only a wrong PIN counts. At most 240 guesses a day, so exhausting 1,000,000 PINs takes over 11 years before Cloudflare limits apply. Trade-off: a sustained attacker can block *new* sign-ins; the owner recovers by changing the PIN |
| Client IP | `STARTDECK_CLIENT_IP_HEADER` is honoured **only** for connections from `STARTDECK_TRUSTED_PROXIES` (Node `net.BlockList`); otherwise the socket address. For `X-Forwarded-For`, the right-most entry that is not a trusted proxy |
| API hardening | Same-origin only (no CORS), `Cache-Control: no-store`, JSON content type enforced (`415`), body ≤ 1 MB (`413`), request/headers timeouts ~10 s, `maxConnections`, bad JSON `400`. Authorization header and bodies never logged |
| Page headers | `nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, CSP header with `frame-ancestors 'none'`; page CSP `connect-src 'self'`, no `form-action`; `noindex` meta, `X-Robots-Tag`, `robots.txt` `Disallow: /` |
| Client validation | `validateState` is the real gate: URL normalising, scheme allowlist, bidi stripping, size limits. Server validates shape and size only |
| Container | Non-root uid 10001, read-only root FS, `cap_drop: ALL`, `no-new-privileges`, tmpfs `/tmp`, Trivy gate (fixable CRITICAL fails the build) |
| Deferred | Hash-pinned `script-src` instead of `'unsafe-inline'` |

**Rule for users:** never put credentials or tokens in a URL.

---

## 10. Non-Functional Architecture
- **Local-first consistency:** the browser copy is always usable; the server is a replica with optimistic concurrency (equality-only opaque `rev`, because a counter breaks after a restore or wiped volume).
- **Failure modes:** corrupt local data → connect and pull allowed, push never; corrupt server file → `500`, moved to `config.corrupt.json`, never reported as "empty"; wiped volume → `409 {rev:null}` → "server was reset" offer, never an empty adopt.
- **Atomicity:** server writes are temp file + `fsync` + rename, serialised in one promise chain with the document cached in memory.
- **Data loss rule:** every path that replaces data saves the loser (`.prev`, `.lost`, server snapshots) first.

---

## 11. Technology Stack

| Layer | Choice |
|---|---|
| Client | Vanilla HTML/CSS/JS, single file, no build, no dependencies |
| Server | Node 26 LTS ("Lithium", security support to 2029-04-30), ES modules, `node:http`, `node:crypto`, `node:net`, `node:test`; **no npm dependencies**. **Version policy:** track the latest LTS line, including upgrading the local development Node to match the image (Node 20 is already end-of-life); Dependabot's `docker` entry proposes bumps |
| Container | `node:26-alpine`, `apk upgrade --no-cache`, non-root, healthcheck |
| CI/CD | GitHub Actions: `ci.yml` (reusable) and `image.yml` (Trivy-gated multi-arch GHCR build), copied from SecBrief/DockerMate with the same pinned action SHAs and Trivy digest (DockerMate's `latest=auto` tag logic) |
| Tests | `node --test server/*.test.mjs` (a glob, because newer Node treats arguments as globs); headless Chrome `?test` check; Playwright two-context sync tests (local, not in CI) |

---

## 12. API Design

All JSON, same-origin, `Cache-Control: no-store`. `Authorization: Bearer <token>` except health and login.

| Route | Request | Responses |
|---|---|---|
| `GET /` | — | `index.html` |
| `GET /robots.txt` | — | `Disallow: /` |
| `GET /api/health` | — | `200 {ok:true}` |
| `POST /api/login` | `{pin}` | `200 {token}`; `401` wrong PIN; `429` + `Retry-After` locked; `503` tarpit full |
| `POST /api/logout` | — | `204`; revokes caller's session |
| `GET /api/config` | — | `200 {rev, updatedAt, state}`; empty store `404 {error:'empty', empty:true}`; corrupt `500` |
| `PUT /api/config` | `{baseRev, state}` | `200 {rev, updatedAt}`; stale `409 {rev, updatedAt, state}`; empty store with non-null `baseRev` `409 {rev:null}`; identical state is a no-op (no new rev); `413`/`415`/`400` |
| other | — | `404`; non-allowed methods/OPTIONS `405` |

Validation (server): object, `v === 1`, `collections` array ≤ 200, optional `prefs` object.

### 12.1 Environment variables
| Variable | Default | Purpose |
|---|---|---|
| `STARTDECK_PIN` | required | Exactly 6 digits |
| `STARTDECK_PORT` | `3000` | Listen port (fixed by the image) |
| `STARTDECK_DATA_DIR` | `/data` | Storage directory (fixed by the image) |
| `STARTDECK_CLIENT_IP_HEADER` | empty | Header carrying the real client IP |
| `STARTDECK_TRUSTED_PROXIES` | empty | CIDR list allowed to set that header |

### 12.2 Client error mapping (never shown as "Offline" or "Synced" incorrectly)
Non-JSON or network failure → `Offline, saved on this computer`; `400`/`413`/`5xx` → `Sync error` with message; `401` → clear **only the token**, keep `rev`/`dirty`, banner "Sign in again" (no auto-modal); `429` → `Paused until HH:MM`, token kept.

### 12.3 Sync UI contract
- **Status button** (titlebar, stable accessible name "Sync status", state as visible text, updated in place): `Sync: off` · `↻ Connecting...` · `✓ Synced 15:32` · `↻ Syncing...` · `! Offline, saved here` · `! Conflict: choose` · `! Paused until 15:47` · `✕ Sync error`. Glyph plus words, never colour alone; only transitions into connected/conflict/error are announced. Below 40 rem it may shrink to `[ ✓ 15:32 ]` with full `aria-label`. On `file:` it stays focusable (`aria-disabled`) and explains why.
- **PIN dialog:** `<dialog>`, label "6-digit PIN", `type=password`, `inputmode=numeric`, `pattern=[0-9]{6}`, `maxlength=6`, `autocomplete=current-password`, Show PIN toggle (`aria-pressed`), Connect `aria-disabled` until six digits; errors via `aria-invalid`, `aria-describedby`, one `role=alert`; lockout shows a clock time, no ticking countdown; Esc aborts the in-flight fetch. `dialogOpen()`/`busy()` include it.
- **Connect outcomes:** untouched local → silent adopt, toast `Loaded 41 links in 6 collections.`; both have data → "This computer has 3 links in 1 collection. The synced copy has 41 links in 6 collections." with `Use the 41 synced links` / `Upload this computer's 3 links` / `Cancel` (focus on Cancel), loser saved to `launcher.v1.lost`; server empty → "Nothing is synced yet. Upload this computer's 44 links?" (never offer to upload an untouched seed).
- **First-run banner** (served page, untouched, server reachable): `PS BB:\> Get-Help: Have a PIN? Load your links onto this computer.` `[Enter PIN]` `[Not now]`.
- **Re-seed guard:** `load()` returning `'new'` clears `rev`/`dirty` and sets `untouched`.
- **Conflict banner:** built once, not `role=alert`, announced once, focus not stolen; equal-weight buttons `Use the synced copy (41)` / `Keep this computer (44)` with consequence lines.
- **Undo:** Import's Undo captures its own snapshot; routine adoption has no Undo (toast only); toasts keyed by id and appended.
- **http warning:** on a non-local `http:` origin, a persistent note and the button reads `Connect anyway`.

---

## 13. Deployment Architecture

### 13.1 Image
`# syntax=docker/dockerfile:1`, `node:26-alpine`, `apk upgrade --no-cache`, system user uid 10001, `/data` owned by it, copy only `index.html` and `server/index.mjs`, `ENV STARTDECK_DATA_DIR=/data STARTDECK_PORT=3000`, `VOLUME /data`, `EXPOSE 3000`, `HEALTHCHECK` on `/api/health` (node one-liner), `CMD ["node","server/index.mjs"]`. No tests inside the image.

### 13.2 Compose
`build: .` plus `image: ghcr.io/bbultitude/start-deck:edge`, `restart: unless-stopped`, `ports: ["127.0.0.1:3000:3000"]`, named volume `start-deck-data:/data`, `read_only: true`, `tmpfs: /tmp`, `cap_drop: [ALL]`, `security_opt: [no-new-privileges:true]`, environment from `.env` (mode 600) with `STARTDECK_PIN: ${STARTDECK_PIN:?set a 6-digit STARTDECK_PIN in .env}`.

### 13.3 Cloudflare reference setup (documented in the README; nothing shipped)
1. `cloudflared` as a host service or sibling container; route the hostname to `http://start-deck:3000` or `http://127.0.0.1:3000`.
2. Minimum TLS 1.3, Always Use HTTPS, HSTS at the edge, WAF managed rules on.
3. Custom rules: block/challenge when country ≠ Australia; rate-limit `/api/login`; Bot Fight Mode on (verify the page's `fetch` calls are not challenged). Check what the plan allows.
4. Set `STARTDECK_CLIENT_IP_HEADER=CF-Connecting-IP` and `STARTDECK_TRUSTED_PROXIES` to the address cloudflared connects from. Skipping this makes every visitor share one lockout bucket.
5. The in-app lockout stays on as defence in depth.

### 13.4 CI/CD (GitHub Actions)
- `ci.yml` (`pull_request` + `workflow_call`, `contents: read`): `node --test server/*.test.mjs` (runner Node, with `actions/setup-node` only if the runner's Node is older than 26); headless Chrome `?test` check (`google-chrome --headless=new --no-sandbox --virtual-time-budget=10000 --dump-dom "file://$PWD/index.html?test" | grep -q "<title>TESTS OK</title>"`).
- `image.yml`: push to `master` and tags `v[0-9]+.[0-9]+.[0-9]+*`; `checks` (calls ci) then `image` (`packages: write` only here): build amd64 and load, Trivy gate, GHCR login with `GITHUB_TOKEN`, metadata (`edge` on master, semver tags, `latest=auto`), multi-arch push `linux/amd64,linux/arm64` with GHA cache. All action SHAs and the Trivy digest are copied from SecBrief; none invented.
- `dependabot.yml`: `github-actions` and `docker`, weekly.
- **Release flow:** merge to `master` → `:edge`; tag `vX.Y.Z` → `:X.Y.Z` and `:latest`.

### 13.5 Repository ownership
README, `.gitignore`, Dockerfile, compose, workflows are created by Claude Code under an approved task. `CLAUDE.md`, `Docs/Handoff.md`, `Docs/Design-v*.md` and `Docs/Improvements.md` are owned by the owner and Claude (Architect/Strategist roles); Claude Code does not modify them during implementation.

### 13.6 Migration from the file version
Existing links live in the `file://` origin's storage and the served page starts empty. Path: **Export on the old file, Import on the served page, then connect** (first computer uploads, the rest adopt).

---

## 14. Testing Strategy

| Level | Approach |
|---|---|
| Server unit | `node --test server/*.test.mjs`: login flow (`401`/`429`), locked key `429` even with the right PIN, doubling lock and 24 h reset, global ceiling does not affect existing tokens, tarpit delay and 20-pending `503`, client-IP header ignored unless from a trusted proxy (spoof test), `XFF` right-most untrusted entry, IPv6 /64 keying, map cap, 6-digit PIN and guessable-PIN refusal, `robots.txt`/`X-Robots-Tag`, session revoke on PIN change, `GET` empty `404`, `PUT` create/stale/reset `409`, identical-state no-op, `415`/`413`/`400`, corrupt file → `500` and moved aside, daily snapshot kept and pruned to 7, no CORS headers, unknown routes `404` |
| Client self-check (`?test`) | `googleUrl` (`& # %`, unicode, spaces, empty, unknown suffix, every allowlist host matches `^www\.google\.`); `planSync` matrix (untouched, dirty, newer server, empty server, reset server, corrupt local never pushes, re-seed clears meta); `acceptRemote` rejects `v:2`/`skipped>0`, strips bidi; single-flight/edit-counter; adoption leaves `dirty=false` and schedules no push; `validateState` `prefs`; content-equality ignores `collapsed`/`prefs`; contrast pairs for both themes (text, mid, dim, amber, cyan, error, ok on bg/card/card-hover/titlebar/field; `#012456` on amber; control borders 3:1) |
| End-to-end (Playwright, local) | Two browser contexts as two computers: A uploads, B adopts; add on A appears on B after refocus/Sync now; no ping-pong (server rev stable); edit on B; delete on A and Undo; both offline-edit → conflict, each choice works, loser downloadable; rename in progress survives a pull; wrong PIN ×5 → lockout time; proxy-style HTML reply → Offline; server restart and wiped `/data` → reset offer; Sign out keeps links; uniform experience (theme, locale, new-tab, collapsed state follow the PIN to a fresh profile); Export/Import round-trips `prefs`; Google search URL and tab behaviour; keyboard-only run through connect/conflict/sync; screenshots at 320/800/1920 px in both themes |
| Container | `docker build`; `docker compose up -d` reaches `healthy`; runs as uid 10001 on a read-only root; the two-context test against the container; the exact CI commands run locally |
| Not verifiable until pushed | The Actions run itself, the Trivy result on the runner, the GHCR push (no `actionlint` here; workflows are diffed against SecBrief's) |

---

## 15. Risks & Mitigations

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| 6-digit PIN is a weak gate | Config readable/overwritable by a guesser | Low–Medium | Cloudflare WAF (country, rate limit, bot), tunnel (no inbound port), lockout and tarpit, guessable PINs refused; data is URLs only; keep it that way |
| Sustained attacker blocks new sign-ins | Cannot connect a new computer | Low | Existing tokens unaffected; change PIN or wait |
| Client-IP header not configured | All visitors share one lockout bucket | Medium | README and compose comments; `TRUSTED_PROXIES` gate |
| Whole-document sync loses one side's concurrent edit | Lost edits | Medium | Conflict banner, loser saved to `launcher.v1.lost` and daily server snapshots; "Merge both" and per-link merge on the deferred list |
| Pull wipes an in-progress rename | Lost typing | Medium | Pull gated by `busy()`/dialogs, flushed at safe points |
| Ping-pong between computers | Endless writes | Medium | Adoption never calls `commit()`; content-equality ignores presentation-only fields; tested |
| Server wiped or restored | Stale rev | Low | Opaque random rev compared for equality; `409 {rev:null}` → "server was reset" offer |
| Cloudflare Bot Fight blocks the page's `fetch` | Sync broken | Medium | Test once after setup; documented |
| Hostile server content (if the server is compromised) | XSS via titles/URLs | Low | Client `validateState` is the gate; `acceptRemote` single entry; CSP |
| `'unsafe-inline'` script CSP | Weaker XSS defence | Low | Deferred hash-pinning task |
| Browser behaviour untested (Firefox, Safari, touch, screen readers) | Defects | Medium | TASK-010 pass; stated honestly in the README |
| GHCR package private by default | Host cannot pull | Low | README notes `docker login ghcr.io` or making the package public |
| PENSKE use | Governance breach | Low | AI-assisted code must be disclosed to the AI Governance Committee or GM - IT before any work use; an internet-facing service for work needs IT approval |

---

## 16. Placeholders

| ID | What | Why | When | Interim assumption |
|---|---|---|---|---|
| P-01 | Cloudflare plan limits for rate-limit and country rules | Free-plan limits vary | At deployment (TASK-009 docs) | Rules written for the free plan's smallest feature set; README says "check your plan" |
| P-02 | Behaviour of `file://` `localStorage` across browsers | Untested at baseline | TASK-010 | **Resolved 2026-12-31:** tested in Chromium and Firefox; every `file://` page in one browser profile shares one `localStorage` (not per file path), documented in the README |
| P-03 | Exact Trivy digest and action SHAs | Must be copied from SecBrief at build time | TASK-008 | **Resolved:** copied verbatim from SecBrief and DockerMate, never invented |
| P-04 | Whether `prefs.hintOff` should sync | Uniform experience vs. per-device nag | Owner confirmed at approval (2026-12-31) | Synced, per the uniform-experience requirement; the first-run banner's "Not now" is the separate per-device `launcher.firstRunDismissed` |
| P-05 | GHCR package visibility (public/private) | Owner's choice | First release | Private until the owner changes it (interim assumption stands; the owner decides at the first publish) |
