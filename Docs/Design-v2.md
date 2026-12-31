# Start-Deck — Design-v2.md

## 1. Document Metadata

| Field | Value |
|---|---|
| Project | Start-Deck |
| Document path | `Docs/Design-v2.md` |
| Version | v2 |
| Status | **Approved, Locked** by the owner on 2026-12-31. Changes after this require Design-v3.md. It is now the active design and takes precedence over Design-v1 for the sections named in section 2. |
| Date created | 2026-12-31 |
| Author | Claude (Architect role), at the owner's request |
| Reviewed by | Bryan Bultitude (approved and locked 2026-12-31) |
| Supersedes | The sections of `Docs/Design-v1.md` named in section 2 below. **Everything not named there stands unchanged** (architecture, API, data model, security architecture, deployment, CI). |
| Origin | Owner request of 2026-12-31 (Edit mode, settings moved out of the way, modern restyle, missing features) plus five read-only reviews: a code audit, a design review, a feature/sync review, a feature-opportunity survey and a UX opportunity review. Their findings are merged below; the reviews were code-reading only and nothing was run. |

---

## 2. What changes from Design-v1

| Design-v1 section | Change in v2 |
|---|---|
| 3.3 In scope / 3.4 Out of scope | Adds sections 4 to 10 below. Still out of scope: accounts, private data, polling, real-time push, server-side URL fetching, service worker/PWA manifest. |
| 4.1 FR-07 (synced document) | `collapsed` leaves the synced document (FR-21). |
| 4.1 FR-11 (status button states) | Labels and placement change (section 6.3); states unchanged. |
| 4.1 FR-01 (restyle) | Replaced by FR-25 and section 8. |
| 6.1 Client chrome | Replaced by section 8. |
| 6.2 Google row | **Decided (owner, 2026-12-31): the filter box and the Google box stay separate.** Placement changes with section 8. |
| 6.3 Sync layer | Cadence by mode (section 5) and the `content` flag (section 5.3). |
| 7 Data flow, step 2 | Pull also happens on entering Edit mode (section 5.1). |
| 8.1 / 8.2 Data model and storage | `collapsed` becomes per-device view state; `launcher.sync` gains `content` (section 5.3). No new storage key. |
| 9 Security, Auth row | Sessions expire after 90 days (section 9). |
| 12.3 Sync UI contract | Status button placement and Edit-mode rules (sections 4 and 6). |
| 14 Testing | Extended by the per-task tests in `Docs/Improvements.md` (TASK-012 to TASK-020). |
| 16 Placeholders | New placeholders P-v2-02 to P-v2-09 (section 12); P-v2-01 is resolved. |
| 8.1 Document, link and collection fields | Optional `link.pinned` (boolean) and `collection.sort` (`custom`/`az`/`za`); `prefs` gains `matchSystem`, `focusOnLoad`, `greeting` and `theme` gains `light` (section 7b). One never-synced key `launcher.greetLast` and one flag `launcher.themeSys` are added. |

---

## 3. New and changed requirements

| ID | Requirement | Task |
|---|---|---|
| FR-17 | **View / Edit mode.** Every load starts in View mode. In View mode no control that changes links or collections is rendered and every mutating path (click, key, drag, paste) is refused. | TASK-013 |
| FR-18 | `e` toggles Edit mode (same guards as `/` and `g`); the toggle button always works; state changes are announced to screen readers and the toggle holds focus on exit. | TASK-013 |
| FR-19 | Entering Edit mode starts a background pull (never awaited). Leaving Edit mode, and hiding the tab with unsent content, pushes. | TASK-014 |
| FR-20 | In View mode, pull on load, on `online`, and on tab focus only if more than 5 minutes have passed since the last check; in Edit mode every tab focus pulls. No polling. | TASK-014 |
| FR-21 | Presentation-only changes never conflict: `collapsed` is per-device and never synced; a preference-only change never raises a conflict (server copy wins). | TASK-012 |
| FR-22 | **Duplicate-URL warning** across all collections on add, on edit and on import. Warn only, never block (Import skips duplicates and reports the count). | TASK-017 |
| FR-23 | **Import browser bookmarks (HTML).** Netscape bookmark files from Chrome, Firefox and Edge are parsed without running anything; folders become collections; every URL goes through `normaliseUrl`; result is previewed, added (not replacing), and undoable. | TASK-018 |
| FR-24 | **Favicons for links.** Each link's own `/favicon.ico` only (no third-party or server-side icon fetching), letter tile as fallback; plus an inline tab icon and per-theme `theme-color`. | TASK-019 |
| FR-25 | **Restyle** to the modern, PowerShell-inspired system in section 8, both themes, WCAG AA proven in `?test`. | TASK-016 |
| FR-26 | **Settings drawer** behind a gear holds Backup, Import, Theme, Options, Google site and Sync detail; the header holds only search, the Edit toggle, sync status and the gear. | TASK-015 |
| FR-27 | Audit fixes: one-line server error if the data directory is unusable, session expiry, filter re-render cost, abort log noise (section 9). | TASK-020 |
| FR-28 | **Sorting.** Each collection has a sort setting: Custom (the stored, draggable order; default), A–Z or Z–A. Sorting is a non-destructive view; switching back to Custom restores the hand-made order. Changed in Edit mode only. | TASK-021 |
| FR-29 | **Focus search on load** on devices with a mouse and keyboard, controlled by a setting (default on). | TASK-022 |
| FR-30 | **Greeting and date line** in the header with a random IT-humour greeting on every load (section 7b.2). | TASK-023 |
| FR-31 | **Quick launch row** of up to 9 pinned links at the top, opened with keys 1–9 (section 7b.3). | TASK-024 |
| FR-32 | **Light theme and "match system"** (section 7b.4), proven in `?test` like the dark themes. | TASK-025 |
| FR-33 | **Link opening.** Bookmarks open in a **new tab by default**; a Google search stays in the **same tab** and goes straight to the results page (section 7b.5). | TASK-026 |

---

## 4. Edit mode (FR-17, FR-18)

- **State:** `ui.editMode`, in memory only, per tab. Never stored, synced or exported. (Do not reuse the name `edit`: `launcher.sync.edit` is the existing edit counter.)
- **View mode renders none of:** tile edit and delete buttons, collection delete, drag grip, "+ Add link", "+ Add collection", Import, collection rename (the name is plain text), `draggable` attributes. This also removes about two thirds of the Tab stops.
- **Guards:** one `needEdit()` check at every entry point that mutates, because keys and paste bypass the DOM: the `data-act` switch (an `EDIT_ACTS` set), F2, Alt+arrow reordering, `dragstart`/`drop`, and paste-to-add. A pasted URL in View mode shows a toast offering to turn Edit mode on and then open the Add dialog; pasting into the filter box only filters.
- **Stays live in View mode:** filter, Google search, `/` and `g`, arrow navigation, opening links, collapse (a local view preference, section 5.3), Export, Ctrl+Z and the toast Undo (recovery), the sync status button, the settings gear.
- **Toggle:** a button with `aria-pressed`, constant label "Edit" (visible text "Done" while on), first Tab stop after the skip link; `e` toggles it (ignored in fields, dialogs, and when "Keyboard shortcuts" is off, but the button always works). Announcement via the existing `#live` region: "Edit mode on. You can add, rename, reorder and delete links." / "Edit mode off. Changes are saved." (adds "and will sync when online" if offline and unsent). Focus returns to the toggle on exit.
- **Non-colour cues while editing:** a 3 px top edge, an "Editing" chip with text, dashed tile outlines. Amber is the Edit colour. No idle auto-exit (it adds `busy()` edge cases for little gain).
- **Edit session bar** (nice to have, TASK-013 stretch): "Editing · N changes · Undo · Done", multi-step undo for the session.
- **First run and empty state:** one centred card ("Add your first link", paste hint, "Load from PIN"); the first-run banner folds into it. Hint text mentions Edit mode.

---

## 5. Sync cadence and presentation-only edits (FR-19 to FR-21)

### 5.1 Cadence by mode
| Event | View mode | Edit mode |
|---|---|---|
| Page load, `online` | pull | pull |
| Tab becomes visible | pull only if more than 5 min since `sy.checked` | always pull |
| Entering Edit mode | — | pull started, **not awaited** (local-first rule: the UI never waits on the network) |
| An edit | n/a | debounced push about 1 s (unchanged) |
| Leaving Edit mode | — | `pushNow()` if there is unsent content |
| Tab hidden with unsent content | — | `pushNow()` (flush on hide) |
| Polling | none | none |

`sy.checked` is an in-memory timestamp set after any successful pull (including a "no change" plan); `launcher.sync.last` is not reused because it only changes on push or adopt. A pull that arrives while a dialog, rename or drag is open is held by `busy()` and applied by `flushPending()` (unchanged).

### 5.2 Race rules
- Two tabs on one computer: mode is per tab; either tab may push; a concurrent PUT gets 409 and takes the existing equal-state no-op path.
- Edit toggled during a push: the entry pull queues behind it through `exclusive()` and plans from a fresh snapshot.
- Offline while editing: edits save locally and stay dirty; status "Offline, saved here"; leaving Edit mode is allowed; `online` and load push later.
- Conflict while editing: the banner appears, `sy.conflict` blocks pushes, edits stay allowed. Entering Edit with a conflict pending moves focus to the banner.
- Remote adoption while editing: held by `busy()`, applied afterwards.
- Undo after leaving Edit mode: `mutate()` calls `commit()`, so a push is scheduled as usual.

### 5.3 Presentation-only changes (FR-21)
- **`collapsed` is per-device.** It stays as a field in `launcher.v1` (no migration, existing backups import unchanged) but: the toggle saves and renders without `markEdit`; `localDoc()` strips it so it is never pushed; `adoptServer` carries the local `collapsed` over by collection id (a pull no longer overwrites it); `sameAll` ignores it (otherwise a stripped local document never equals the accepted server document, which defaults `collapsed:false`). Collections that are new from the server start expanded. Export still writes it as a backup of the view.
- **`content` flag** in `launcher.sync`: `commit()` sets `dirty` and `content`; `commitPrefs()` sets only `dirty`. `planSync` returns `conflict` only when `L.content` is true; when only prefs are dirty and the server is newer, it plans `adopt` (server copy wins). `content` clears only when `edit === sent` on a successful push. Trade-off, accepted: a preference change made offline can be silently lost if another computer pushes meanwhile.
- This removes the audit's false-conflict case (offline collapse, then another computer's real change).

---

## 6. Settings drawer and header (FR-26)

### 6.1 Header
Wordmark "Start-Deck", filter box, Google search box beside it (stacked below 48 rem), Edit toggle, sync status, gear. The sync status is a small dot with a text label that appears only when it needs attention (conflict, sign in, error, paused, offline); its accessible name stays "Sync status: ..." in all states.

### 6.2 Drawer
A `<dialog>` opened with `showModal()` from the gear, built as a new view in the existing `#sdlg` machinery (`buildSync` already switches views) so focus trapping, Esc and focus return come from the platform and existing code. Sections:
- **Appearance:** theme.
- **Behaviour:** site icons, open links in a new tab, keyboard shortcuts, hide hint, as real switches (`role="switch"`, `aria-checked`).
- **Search:** Google site.
- **Data:** Export, Import (browser bookmarks and JSON), last-backup line. Import is only available in Edit mode; in View mode it shows "Turn on Edit mode to import".
- **Sync:** status, Sync now, Sign out (opens the existing connected view).
- **Footer line on the page** (dim): "Last backup N days ago · Settings"; amber when over 30 days or never. The nudge only shows when not signed in, because the server keeps 7 daily snapshots.

---

## 7. Duplicate warning, bookmark import and favicons (FR-22 to FR-24)

### 7.1 Duplicate warning
Today the Add dialog warns only for the same collection and only on add. v2 compares the normalised URL (`sameUrl` after `normaliseUrl`) against every collection, on add and on a URL edit, naming the collection ("Already in Dev tools. Press Save again to add it anyway"). Never blocks. Import (JSON or bookmarks) skips an incoming link whose normalised URL already exists anywhere or earlier in the same file, and reports "N duplicates skipped" with the preview.

### 7.2 Bookmark import (HTML)
- Accepts `.html`/`.htm` Netscape bookmark exports; same 2 MB cap as JSON (`MAX_IMPORT`); the file picker accepts both types and the format is detected by content, not by extension.
- Parsed with `DOMParser` as `text/html` (the resulting document is inert: scripts do not run and subresources do not load). Only `<a href>` text and `<h3>` folder names are read; icons, `ADD_DATE` and every other attribute are ignored.
- Each folder becomes a collection; nested folders flatten as "Parent / Child" truncated to `MAX_NAME`; links outside any folder go to "Imported". Empty folders are dropped. Browser "toolbar/other bookmarks" wrappers are unwrapped.
- Every URL goes through `normaliseUrl` (http/https only, no credentials, 2048 chars); bidi controls are stripped from titles and names; `MAX_LINKS` and `MAX_COLS` are enforced over the combined result.
- **Adds, never replaces.** A confirm dialog (a real `<dialog>`, not `window.confirm`) shows "Add N links in M collections (X duplicates and Y unusable skipped)". The previous state is saved to `launcher.v1.prev` first and the result is undoable through the existing toast Undo. Goes through `mutate()`, so it syncs like any edit.
- Folder names and titles are data: rendered only with `textContent`.

### 7.3 Favicons and tab icon
- Keep today's mechanism: the opt-in "Site icons" setting loads each link's own `<origin>/favicon.ico` with `referrerpolicy="no-referrer"`; failure removes the image and the coloured letter tile remains. **No third-party icon service and no server-side fetching** (SSRF and LAN-probing risk; and the page makes no third-party requests).
- Default stays **off** until the owner decides (P-v2-02): switching it on makes every computer request each bookmarked host, including internal LAN hosts.
- Add an inline SVG `data:` URI tab icon (replaces `data:,`) and `<meta name="theme-color">` set from the active theme's titlebar colour by the theme code. No manifest and no service worker (CSP `default-src 'none'` and the single-file rule).

---

## 7b. Home-page features (FR-28 to FR-32)

Principle from the owner: feature-rich but not overdone. Each item is small, local, makes no third-party request and stores no private text.

### 7b.1 Sorting (FR-28) and focus on load (FR-29)
- **Sorting.** New optional collection field `sort`: `'custom'` (absent means custom), `'az'` or `'za'`. The stored `links` array order is never rewritten by sorting; the view sorts a copy with `localeCompare(undefined, {sensitivity:'base', numeric:true})` (case-insensitive, "Server 2" before "Server 10"), ties keep stored order. While a collection is sorted: drag, Alt+arrows and the Position field are disabled for it (with a visible explanation), a new link appears at its alphabetical place, filter results and arrow-key navigation follow the displayed order. The control is a selector in the collection header, rendered in Edit mode only. `sort` is part of the synced document (it is how the owner organises); `validateState` accepts only the three values; `viewless`/`sameContent` include it so a change is a real edit. Sorting collections themselves is out of scope. Open: synced or per-computer (P-v2-06).
- **Focus on load.** On load, focus the filter box when the device has a fine pointer and hover (`(hover:hover) and (pointer:fine)`), no dialog is open, and the URL is not `?test`. New synced preference `focusOnLoad` (default on, P-v2-09) in the drawer's Behaviour section. Typing `g` or `/` keeps working (those keys are ignored inside fields). Not applied on phones, so the keyboard never pops up unasked. Caveat: it skips past the skip link and greeting for a screen-reader user, which is why it has a switch.

### 7b.2 Greeting and date line (FR-30)
- **What:** a line in the header such as the greeting on top and the date below it in `en-AU` ("Thursday 31 December"). It replaces the fake titlebar clock. The clock time is dropped; the sync label already shows a time, and the page uses 24-hour time everywhere (live review found a 12/24-hour mismatch).
- **Random, not time-of-day.** On every load one greeting is picked at random from a built-in list of IT-humour one-liners; it is not "good morning/afternoon/evening". The index of the last greeting shown on this computer is kept in a never-synced key `launcher.greetLast` so the same line never appears twice in a row. A switch "Greeting" (synced pref `greeting`, default on) turns it off, leaving the date line.
- **Tone and content rules (the owner approves the final list; section 12, P-v2-08):** funny, gentle, IT, developer, homelab and office-life humour drawn from long-running IT culture (recurring memes, error codes, shell and keyboard jokes, well-known laws and adages, and the spirit of workplace comics); nothing about people, politics, religion, appearance or health; no swearing; no jokes that blame users; no time-sensitive references; **no verbatim lines from comics, films, songs or games and no brand slogans: every line is original wording**; each at most 70 characters, plain ASCII text, no HTML, no duplicates. The page does not insert the owner's name (the product is self-hosted and forked).
- **The list:** a few hundred one-liners. A first draft of **243 lines** (after a review for anything offensive that removed or replaced 15) (longest 69 characters, no duplicates, about 10 KB in the page) is in `Docs/Greetings-draft.md`, grouped by theme for the owner to prune and extend. The page holds them in one constant array; the owner's approved list replaces the draft before TASK-023 is complete.
- **Look:** shown as a dim monospace **comment line** with a green `#`, for example `# It's always DNS.`, which is the PowerShell comment syntax and the main place the joke and the theme meet (see the mock in section 8).
- **Accessibility:** the greeting is decorative and marked `aria-hidden="true"` so a screen reader does not read a joke on every load; the date is normal text; no animation; rendered with `textContent`.

### 7b.3 Quick launch (FR-31)
- **Data:** optional boolean `pinned` on a link (absent means false). It is part of the synced document, so `validateState` accepts it as a boolean only, `sameContent` already includes it (links are compared whole), and old backups stay valid. Export and JSON import carry it; bookmark import never sets it.
- **Row:** above the collections, up to **9** pinned links as compact tiles in a row, in collection order then link order (no extra ordering field). Hidden entirely when nothing is pinned and while the filter is in use. Each tile shows its number key as a mono chip when shortcuts are on and the device has hover.
- **Keys:** plain `1` to `9` open the matching pinned link, with the same guards as `/` and `g` (not in a field or dialog, `settings.keys` on); Ctrl/Shift inverts "new tab" like Enter does. Alt+digit is avoided because browsers use it to switch tabs.
- **Pinning:** a star toggle on each tile in Edit mode and a "Pin to Quick launch" checkbox in the Add/Edit dialog (`aria-pressed`, filled star plus text label so state is not colour alone). A tenth pin is refused with a message. Pinned links also remain in their collection, marked with the filled star.
- **Deferred:** a "recently used" row (per-computer usage counts) stays on the deferred list.

### 7b.4 Light theme and match system (FR-32)
- **Themes:** `classic` (blue), `core` (black) and new `light`. New synced boolean pref `matchSystem`. When on: the OS asking for light shows `light`; otherwise the chosen `theme` is used, except that a chosen `light` falls back to `classic` while the OS is dark. The choice resolves live on each computer through `matchMedia('(prefers-color-scheme: light)')`, so computers with different OS settings differ on purpose. The pre-paint inline script reads `launcher.theme` plus a one-character `launcher.themeSys` flag so there is no flash of the wrong theme.
- **Light tokens (computed contrast, to be re-proved by `?test`):** `--bg #f4f7fc`, `--card #ffffff`, `--card-hover #e8effa`, `--titlebar #e9eff9`, `--field #ffffff`, `--fg #0b1b3a`, `--mid #33466b`, `--dim #4a5d82`, `--cyan` (links, primary fill) `#0b5cad` with `--on-cyan #ffffff`, `--amber` as text `#7a5600` and as fill `#f5c518` with `--on-amber #1a1200`, `--ok #1a6b1f`, `--err #a3162a`, `--ctl #6b7fa6`, focus ring `#0b5cad`. Computed: lowest text contrast 5.71 (dim on card-hover), `--on-cyan` on cyan 6.67, `--on-amber` on amber fill 11.40, control border 3.75 to 4.03, focus ring 5.77 to 6.67. Because cyan and amber used as text on light need darker values than on the dark themes, the amber fill and the amber text colour are separate tokens in this theme.
- **Also:** `color-scheme` is set per theme so form controls and scrollbars match; forced-colours is unaffected; `theme-color` follows the resolved theme.

### 7b.5 Link opening (FR-33, owner request 2026-12-31)
- **Bookmarks** (tiles, Quick launch tiles, keys 1–9, and Enter on the first filter match) open in a **new tab by default**. The existing setting "Open links in a new tab" (`prefs.newTab`) stays, but its **default becomes on** and it governs bookmarks only. New tabs use `rel="noopener noreferrer"` as today.
- **Google search** (Enter or the Search button) always opens in the **same tab**, straight to `https://www.google.<suffix>/search?q=...`, regardless of that setting. Ctrl or Shift with Enter/click opens a new tab instead (an "invert" for this one action), as today. The Google box therefore no longer follows `newTab`.
- **Existing computers keep what they have:** `prefs.newTab` is already stored and synced (the live document holds `false`), and a changed default only applies where no value exists, so the owner switches it on once in the settings drawer and it syncs everywhere. This is not migrated silently.
- **Popup blocking:** opening happens inside the user's click or keypress, so browsers allow it; the existing `window.open(url, '_blank', 'noopener,noreferrer')` calls are kept.

---

## 8. Restyle (FR-25)

**Principle:** PowerShell-*inspired*, not a PowerShell mimic. Keep the identity (the two palettes, a monospace voice for data, a single cyan `❯` prompt on the filter, `/` and `g`, amber caret and focus ring). Retire the costume.

**What "inspired" means in practice (owner question, 2026-12-31):** the page keeps six deliberate nods and nothing else.
1. **Palette:** the deep console blue (Classic) and near-black (Core) backgrounds, with light text; the new Light theme is the same system inverted.
2. **The prompt glyph:** a single cyan `❯` before the wordmark and inside the filter box, instead of `PS BB:\>` repeated everywhere.
3. **Monospace for data:** hosts, counts, key chips (`/`, `g`, `1`-`9`), the date, the status line and section labels are monospace; titles, buttons and settings are a clean system sans. (PowerShell consoles are all monospace; this page uses it as the accent, not the voice.)
4. **Syntax-colour accents:** cyan for links and primary actions, amber for focus and Edit mode, green for success, echoing the console's syntax colours.
5. **The greeting as a comment line:** `# It's always DNS.` in dim mono with a green `#`.
6. **A terminal status line** in the footer: `✓ synced 21:23   7 links   last backup: 3 days ago   settings`, in mono, like a prompt's trailing info.
Small touches that cost nothing: a block caret in the text boxes where the browser supports `caret-shape: block`, and the Edit chip reading `EDITING`.
A **throwaway visual mock** of this (Classic, Core, Light and Edit mode, placeholder links, not the app) was built for the owner on 2026-12-31 and approved by them as the look to aim for. It is saved as `Docs/Restyle-mock.html` (reference only: open it in a browser; it is not shipped in the image and contains placeholder links only). Findings from it: Edit mode puts three buttons (pin, edit, delete) on every tile, which truncates titles badly on a two-column grid. The build should show only an edit button (and a pin star) at rest in Edit mode and put delete in the edit dialog or an overflow control, or give Edit-mode tiles a second line for the controls; to be settled in TASK-016.

**Retire:** the fake "Windows PowerShell" titlebar strip and clock; every `PS BB:\` string (including the hard-coded initials); grid, glow and diamond divider; `// TITLE` dialog headings; uppercase letter-spaced buttons; 0-radius outlined controls; the always-on dashed add tile; `Get-Help:` and `ERROR:` voice, "item(s)".

**Tokens** (existing variable names are kept so the `?test` contrast loops still apply; values are the design reviewer's proposal and are **only final once the `?test` rows pass**):

| Token | Classic | Core |
|---|---|---|
| `--bg` / `--card` / `--card-hover` / `--titlebar` / `--field` | `#0a2150` / `#0f2c63` / `#173a7a` / `#0c2759` / `#07173a` | `#0d0d0f` / `#171719` / `#222226` / `#131315` / `#060607` |
| `--fg` / `--mid` / `--dim` | `#eef2fb` / `#b9c9e6` / `#9bb0d6` | `#ededf1` / `#c2c2ca` / `#9c9ca8` |
| `--cyan` / `--amber` / `--ok` / `--err` | `#5ad4ff` / `#f5c518` / `#6fdc72` / `#ff9ea8` | `#58d6e6` / `#f5c518` / `#3fdc86` / `#ff8c96` |
| `--ctl` (control border) | `#5f86c4` | `#7a7a86` |
| `--on-amber` / `--on-cyan` | `#05173a` | `#04141a` |

- **Type:** system sans for UI (`system-ui`, Segoe UI, Roboto), monospace only for the prompt, hosts, counts and key chips; body 1 rem (200% zoom must work); nothing below .8125 rem. No web fonts.
- **Shape and depth:** 6/10/14 px radii, hairline `--line` borders, no shadow at rest, popover shadow only on dialogs and the drawer. `--line` is decorative (about 1.6:1); every interactive control keeps a `--ctl` border (at least 3:1) or a visible fill.
- **Colour roles:** cyan is the primary button fill, links and active switches; amber is the focus ring and Edit mode.
- **Tiles at rest:** card, 32 px rounded icon, sans title, mono host, no buttons; hover or focus shows `--card-hover`, a 1 px cyan inset ring and an underlined title (the non-colour cue). Titles gain the width the two buttons used to take.
- **Collection header:** name in sans 600, dim mono count ("3 links"), ghost chevron; no grip or delete outside Edit mode.
- **Dialogs:** 14 px radius, plain sans title, right-aligned actions, bottom sheet below 40 rem.
- **Motion:** 100 to 150 ms on background, transform and shadow only; `prefers-reduced-motion` already disables it.
- **Phone:** links on the first screen (hint only on `(hover:hover)` devices; first-run banner becomes a badge on the sync button); 44 px targets on coarse pointers; the sync control keeps a visible, unclipped focus ring at 320 px.
- **Accessibility (unchanged requirement):** keyboard operation, visible focus, `forced-colors` (explicit `CanvasText`/`ButtonText` borders on filled buttons), contrast rows for both themes in `?test` including `--on-cyan` on `--cyan`, and the icon tile `hsl(var(--h) 45% 28%)` against white text.
- **Keyboard flow (TASK-016 stretch):** roving tabindex per collection, spatial Up/Down, Home/End; `content-visibility:auto` on collections for large lists.

---

## 9. Audit fixes (FR-27)

*Owner instruction, 2026-12-31: the code audit's findings must be actioned. The audit found **no "Must fix"** item (no security hole or data-loss bug); it listed six "Should fix" items. All six are treated here as **required for the v2 release**. They map as: audit 1 to TASK-012, audit 2 to TASK-013 and TASK-014, audit 3 to item 1 below, audit 4 to item 2, audit 5 to item 6, audit 6 to item 5. Items 3 and 4 below are the audit's "nice to have" and are kept because they are small.*

1. **Server start-up:** if the data directory cannot be created or written, print one line (`start-deck: cannot use STARTDECK_DATA_DIR ... (EACCES)`) and exit 1, instead of a stack trace and an endless restart.
2. **Session expiry:** `sessions.has()` ignores a token older than 90 days (P-v2-03; the issue time `at` is already stored). Expired tokens are pruned on write. The 401 path already tells the client to sign in again without losing links.
3. **Filter cost:** typing in the filter re-renders only the collections area, not banners, options or footer; with site icons on, icon images are not recreated per keystroke.
4. **Log noise:** an aborted upload (client closed the connection) is not logged with a stack.
5. **Two-computer end-to-end test:** a committed Playwright script (local, not CI) for the sync cadence rules, so the page and server contract is checked outside the in-page fake server.
6. **Operator check (not code):** confirm `STARTDECK_CLIENT_IP_HEADER` and `STARTDECK_TRUSTED_PROXIES` are set on the live host; otherwise every visitor shares one lockout bucket.

---

## 10. Out of scope for v2 (decided or deferred)

- **Decided by the owner, 2026-12-31: the filter and the Google search stay as two separate boxes.** A merged "smart" box (type to filter, Enter opens the best match, "Search Google for ..." fallback, `g ` prefix) is not planned.
- **Deferred (owner did not select):** ranked multi-word filter with a visible "Enter opens: X" line; conflict banner that lists the titles that differ and the server's change time; per-computer recent/most-used boost (a "recently used" row); fixed `!yt`/`!w` search shortcuts; per-collection accent colours; `?` shortcuts sheet; add-from-anywhere bookmarklet (`?add=<url>` prefill); a "LAN only" chip for private-address links; a device list with revoke; an alert when PINs are being guessed; a restore-from-snapshot button (until then, a README recovery procedure); a service worker so the page loads when the server is down. **Waiting on the finished UI:** a global accent-colour choice (P-v2-07). (The favourites row with hotkeys is now in scope as Quick launch, section 7b.3.)
- **Deferred by the owner (2026-12-31): server-side favicon fetching.** Idea: `GET /api/icon/<linkId>`; the server looks the URL up in its own stored config, fetches `<origin>/favicon.ico`, caches it in `/data/icons`, and the page shows it via a `blob:` URL (needs `blob:` in `img-src`). It would give plain-http LAN links their icons (the browser blocks them on the HTTPS page) and work off the home network. Limits it would need: sign-in required; only URLs already stored; image magic bytes only (PNG, ICO, JPEG, GIF; no SVG), about 64 KB, 3 s timeout; no cross-host redirects; loopback and link-local (including 169.254.x) blocked while private LAN ranges stay allowed; off unless an environment variable enables it; container must be able to route to the LAN. Revisit if letter tiles for LAN links prove unsatisfactory. For now, TASK-019 stays browser-side only.
- **Rejected:** link status checks (cross-origin blocked, a server checker is an SSRF/LAN-probe risk), tags and notes, search suggestions, PWA manifest and service worker, "open all in collection", server-side URL or icon fetching, accounts, third-party fonts/icons/analytics, polling, idle auto-exit, persisted Edit mode, server-side read-only sessions or PIN roles, Merge-both and per-link merge, a snapshot-restore UI.

---

## 11. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Restyle and Edit mode both rewrite the header and render code | Merge pain, regressions | Sequence the tasks (Improvements section 4); each verified before the next starts |
| Users cannot find how to add links in View mode | Confusion | Toggle is the first Tab stop; hint text, empty-state card and paste toast all point to it |
| Controls removed from the DOM break `?test` rows that look for them | False failures | Update the rows in TASK-013 and prove View/Edit DOM both |
| A preference change made offline is lost to a newer server copy | Minor surprise | Accepted and documented (section 5.3) |
| Bookmark files are untrusted input | XSS, junk data, size | Inert parse, `textContent` only, `normaliseUrl` on every URL, size and count caps, preview before commit, undo |
| Favicons default on would request internal hostnames from every computer | Privacy/LAN exposure | Default off pending owner decision (P-v2-02); no third-party service |
| Contrast values are the reviewer's computation, not yet run in `?test` | Failing AA | Values are not final until the `?test` rows pass |
| Edit mode is per tab | A user in two tabs sees one in View and one in Edit | Intentional; edits still propagate via the `storage` event |
| Governance | Breach | AI-assisted code must be disclosed to the AI Governance Committee or GM - IT before any PENSKE use; an internet-facing service for work needs IT approval |

---

## 12. Placeholders

| ID | What | Why | Interim assumption |
|---|---|---|---|
| P-v2-01 | Single smart search box vs two boxes | **Resolved 2026-12-31:** two separate boxes | Closed |
| P-v2-02 | Site icons on by default? | Privacy/LAN exposure vs polish | Off by default; owner decides |
| P-v2-03 | Session lifetime | Security vs convenience | 90 days |
| P-v2-04 | View-mode pull threshold | Freshness vs requests | 5 minutes |
| P-v2-05 | Import available only in Edit mode | Prevents accidental replace; may annoy | Edit mode only |
| P-v2-06 | Is a collection's sort setting synced or per computer? | Same order everywhere vs per-device view | Synced, changed in Edit mode only |
| P-v2-07 | Global accent-colour choice | Depends on how the finished UI uses cyan and amber | Not built; revisit after TASK-016 |
| P-v2-08 | Final greeting list | Tone is the owner's call | Starter list in 7b.2; owner edits and approves before TASK-023 is marked complete |
| P-v2-09 | Focus search on load default | Fast typing vs screen-reader disorientation | On by default for mouse-and-keyboard devices, with a switch |

---

## 12b. Live review notes (2026-12-31, read-only)

Reviewed `start.brydel.net` in a Playwright browser: signed out, then signed in by the owner (the owner typed the PIN; the PIN and session token were never read). Link names and hosts are deliberately not recorded here.
- **Works:** `/api/health`, `/api/login` and `/api/config` all answered 200; the owner's links loaded; status read "Synced HH:MM"; the page makes no request to any other host (see Cloudflare note).
- **Cloudflare injects two scripts**, a Web Analytics beacon and a bot-detection script (`/cdn-cgi/challenge-platform/.../main.js`). The page's CSP blocks both, so the console shows two errors on every load. This is correct behaviour for the "no analytics" rule, but it means Web Analytics is enabled for the hostname and the bot-detection script cannot run. Owner action: switch Web Analytics off for this hostname if unwanted, and re-check the Bot Fight Mode assumption in Design-v1 13.3.
- **First screen:** on a 390 px phone, signed out, two banners sit above the links; signed in, about 270 px of header, two search rows and the Backup row still come before the first link. On desktop, "Windows PowerShell", `PS BB:\>` and the Backup row dominate. This supports TASK-015 and TASK-016.
- **Mixed clock formats:** the titlebar clock shows 12-hour time ("9:23 pm") while the sync label shows 24-hour ("21:23"). The restyle must use one format (24-hour, to match the sync label, is the interim assumption).
- **Last backup says "never"** although the links are safely on the server with daily snapshots. This supports showing the nudge only when not signed in (section 6.2).
- **Favicons (TASK-019) and plain-http links:** several links are plain-`http` LAN addresses and the page is served over HTTPS. Browsers block or upgrade such image requests (mixed content), and they only resolve from the home network, so those links would always show the letter tile. Letter tiles must therefore be a first-class design, not only a fallback. Own-origin favicons will work for the HTTPS links.
- **Collections side by side** (two columns on desktop) and the two-column tile grid work well and are kept.
- **Tab stops:** by estimate from the markup (3 per tile plus per-collection and toolbar controls), about 45 on this data set; not measured with a keyboard. View mode removes roughly two thirds.
- **Not reviewed live:** the Options panel, dialogs, conflict flow and Edit actions (no changes were made to the live data), Core theme, screen readers, a real phone.

---

## 13. Version history
| Version | Date | Change |
|---|---|---|
| v2 draft | 2026-12-31 | First draft, awaiting owner review. Not locked. |
| v2 | 2026-12-31 | Approved and locked by the owner. Open placeholders P-v2-02 to P-v2-09 keep their interim assumptions. P-v2-01 resolved (two search boxes). The greeting list still needs the owner's final approval before TASK-023 completes. |
