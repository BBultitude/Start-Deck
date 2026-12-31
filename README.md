# Start-Deck

Self-hosted bookmark start page with a PowerShell look. One HTML file, one small dependency-free Node server, one Docker container:

- **Links in collections**: add, rename, delete (with Undo), reorder by keyboard or drag, collapse, filter as you type (Enter opens the first match), JSON export and import.
- **Google search row**: a second box that searches your chosen Google site (for example `google.com.au`) in the same tab.
- **PIN sync**: enter a 6-digit PIN on any computer and the same links, theme and options appear there; edits write back. Local-first: every change is saved in the browser first, the page never waits on the network, and it works without sync.
- **Homepage-style look**: two themes (classic blue, core black), designed for keyboard use, contrast and small screens.

It stores **URLs only** (public sites or services reachable only on your own network). No accounts, no cookies, no analytics, no third-party requests. Open source (MIT).

> **Status: version 1.0.0 is built and tested locally but not released yet.** The GitHub Actions run, the image scan on the runner and the publish to GHCR have not run until the first push, and no arm64 image has been built. See the [Changelog](#changelog).

## Contents

[Using it](#using-it) · [Quick start](#quick-start) · [Who sees what](#who-sees-what) · [Never publish port 3000](#never-publish-port-3000) · [Configuration](#configuration) · [Putting it on the internet](#putting-it-on-the-internet) · [Backup and restore](#backup-and-restore) · [Moving from the file version](#moving-from-the-file-version) · [Operating](#operating) · [Troubleshooting](#troubleshooting) · [Pages and API](#pages-and-api) · [Development](#development) · [Changelog](#changelog) · [AI-assisted code](#ai-assisted-code) · [Licence](#licence)

## Using it

| Key | Action |
|---|---|
| `/` | Focus the link filter (Enter opens the first match, Esc clears) |
| `g` | Focus the Google row (Enter searches, Esc clears) |
| Arrow keys | Move between links |
| `F2` | Rename the focused collection |
| `Alt` + arrows | Reorder the focused link or collection (not while a filter is active) |
| `Ctrl`+`Z` | Undo the last delete |

The `/` and `g` shortcuts can be turned off in the options. The **Sync** button in the title bar shows the state: `Sync: off` (no server, or opened from a file), `Sync: sign in`, `✓ Synced HH:MM`, `↻ Syncing...`, `! Offline, saved here` (your edits are kept and sent later), `! Conflict: choose`, `! Paused until HH:MM` (too many wrong PINs) and `✕ Sync error`. Select it to sign in, sync now or sign out.

If two computers changed the same links while apart, you choose which copy to keep. The copy you did not keep is saved in the browser (with a download button), and the server keeps daily snapshots.

## Quick start

**File version:** open `index.html` in a browser. Links live in that browser's storage (tested in Chromium and Firefox: every `file://` page in the same browser profile shares it, so a copy of the file at another path shows the same links, and another browser or profile starts empty). **Export** a backup before moving computers or clearing browser data. Sync is not available from a file; the Sync button says so.

**Container:** you need a 64-bit Linux host with [Docker Engine and the Compose plugin](https://docs.docker.com/engine/install/).

```bash
git clone https://github.com/BBultitude/Start-Deck.git
cd Start-Deck
echo 'STARTDECK_PIN=<six digits you choose>' > .env && chmod 600 .env
docker compose up -d --build
```

Open <http://127.0.0.1:3000>, choose **Sync** in the title bar and enter the PIN. Check health with `docker compose ps` (STATUS `healthy`). Stop with `docker compose down`; your data stays in the `start-deck-data` volume. `.env` is git-ignored; never commit the PIN.

**Published image (no build):** `docker-compose.yml` already names `ghcr.io/bbultitude/start-deck:edge`, so `docker compose pull && docker compose up -d` uses it. `:edge` follows `master`; `:X.Y.Z` and `:latest` are releases. GitHub creates a package published by a workflow as **private** by default (GitHub's behaviour, not checked here), so either make the package public in its settings on GitHub, or run `docker login ghcr.io` on the host with a read-only token.

## Who sees what

- The page itself is public: anyone who can reach the URL gets the page with its three starter links.
- The synced links are returned only to someone with a valid session, which needs the PIN. Without one, `/api/config` answers `401`.
- Someone who does not sign in keeps their own links in their own browser. They have to use **Export** and **Import** for backups and for moving computers.
- There is **one shared PIN and one set of links**, not a login per person. Anyone with the PIN sees and can change all of it.
- Up to 10 computers stay signed in (the oldest is signed out when an 11th signs in). Sessions do not expire; sign out or change the PIN to end them.
- Do not put credentials, tokens or personal data in a link.

## Never publish port 3000

Start-Deck speaks plain HTTP and has no TLS. **Never publish port 3000 to the internet or an untrusted network.** Compose binds `127.0.0.1:3000:3000` on purpose; do not change it to `3000:3000` or `0.0.0.0`. Put a TLS-terminating edge in front instead. If the origin were reachable directly, the edge protections (WAF, country rule, rate limits) would be bypassed and the client-IP header could be spoofed.

The container runs as user `10001`, with a read-only root filesystem, all capabilities dropped and `no-new-privileges`.

## Configuration

Environment variables, set in `.env` next to `docker-compose.yml`, then `docker compose up -d`. Bad values stop the server with a clear message in `docker compose logs` (the PIN itself is never printed).

| Variable | Default | Purpose |
|---|---|---|
| `STARTDECK_PIN` | **required** | Exactly six digits. Refused: one repeated digit (`111111`, `000000`), a simple run (`123456`, `654321`) and a short repeating pattern (`121212`, `123123`). Never commit it. Changing it signs every computer out. |
| `STARTDECK_PORT` | `3000` | Listen port inside the container; the image sets it, leave it alone. |
| `STARTDECK_DATA_DIR` | `/data` | Where the data lives; the image sets it, leave it alone. |
| `STARTDECK_CLIENT_IP_HEADER` | *(empty)* | Header carrying the real client IP behind a proxy (`CF-Connecting-IP`, `X-Forwarded-For`). Empty uses the connection's address. |
| `STARTDECK_TRUSTED_PROXIES` | *(empty)* | Comma-separated IPs or CIDRs of your proxy. The client-IP header is honoured **only** from these; if the header is set but this is empty, the header is ignored and the server logs a warning. |

**PIN strength.** Six digits is a weak gate on its own. It is acceptable because the data is only URLs and three layers stand in front: the Cloudflare WAF, the tunnel (no open inbound port) and the server's lockout. The lockout works per client address: 5 wrong PINs lock that address for 1 minute, doubling each time up to 1 hour, and the count resets after 24 hours without failures. Separately, more than 10 failed logins in an hour from anywhere pauses all logins for everyone until the hour is up. Every wrong PIN also waits one second before it is answered. IPv6 clients are counted by their /64 network.

**Bind mounts.** The compose file uses a named volume, which just works. If you swap it for a host directory, make it writable by the container user first: `sudo chown 10001:10001 /path/to/data`.

## Putting it on the internet

Only behind a TLS-terminating edge. Start-Deck ships **no tunnel, proxy or TLS configuration**; these notes describe how to set up your own.

### Reference setup: Cloudflare Tunnel with a WAF

> The Cloudflare steps below are a reference setup. They were **not tested** while building Start-Deck (they depend on your account and plan), and Cloudflare's dashboard wording changes. Test each step yourself.

1. Run `cloudflared` yourself (host service, or a container on the same Docker network) and route your hostname to `http://start-deck:3000` or `http://127.0.0.1:3000`. It makes outbound connections only.
2. In Cloudflare: minimum TLS version 1.3, Always Use HTTPS, HSTS (the edge sends it, Start-Deck does not), WAF managed rules on.
3. Add WAF custom rules: **block or challenge when the country is not Australia** (adjust when travelling); a **rate-limiting rule on `/api/login`**; Bot Fight Mode on. After enabling, test that sync still works (the page's own requests must not be challenged). Check what your Cloudflare plan allows.
4. Tell Start-Deck to trust Cloudflare's header, only from your tunnel, in `.env`:
   ```bash
   STARTDECK_CLIENT_IP_HEADER=CF-Connecting-IP
   STARTDECK_TRUSTED_PROXIES=172.18.0.0/16   # the address or network cloudflared connects from
   ```
   Without this every visitor shares one lockout bucket (the tunnel's address). Find the network with `docker network inspect <network> --format '{{range .IPAM.Config}}{{.Subnet}} {{end}}'` (list networks with `docker network ls`), or use `127.0.0.1` for a host service.
5. The in-app lockout stays on as defence in depth.

### Any other reverse proxy (Caddy, Nginx, Traefik, ...)
Terminate TLS there, forward to `127.0.0.1:3000`, set `STARTDECK_CLIENT_IP_HEADER=X-Forwarded-For` and put the proxy's address in `STARTDECK_TRUSTED_PROXIES`. For `X-Forwarded-For`, the right-most entry that is not itself a trusted proxy is used; if any entry is not a valid address, the connection's own address is used instead. Other proxies were not tested.

### Search engines
Every response asks search engines to stay away (`noindex`, `X-Robots-Tag`, `robots.txt`).

## Backup and restore

Everything is in the data volume (`start-deck-data` in `docker-compose.yml`; Compose prefixes it with the project name, which is the folder name, so it is `start-deck_start-deck-data` when the folder is `Start-Deck`; check with `docker volume ls`). It holds `config.json` (your links), `sessions.json` (signed-in computers) and up to seven daily snapshots `snap-YYYY-MM-DD.json` (UTC dates; each is the copy of `config.json` from just before that day's first change). You can also use **Export** in the page at any time.

```bash
# backup
docker run --rm -v start-deck_start-deck-data:/data -v "$PWD":/backup alpine tar czf /backup/start-deck-data.tgz -C /data .
# restore (stop the container first)
docker compose down
docker run --rm -v start-deck_start-deck-data:/data -v "$PWD":/backup alpine sh -c 'cd /data && tar xzf /backup/start-deck-data.tgz && chown -R 10001:10001 /data'
docker compose up -d
```

Use your own volume name in both commands if it differs. The `chown` is a safeguard: an archive made by the backup command above already records the right owner, but one made another way (copied by hand as another user, for example) restores files the container user cannot read, and the container then exits with `EACCES` in `docker compose logs`. Start-Deck runs as user `10001` and its files are private (mode 600).

The backup file is owned by root and also holds the session list and a fingerprint of the PIN, so keep it private.

## Moving from the file version

Links from the old `index.html` live in that browser's storage. **Export** on the old page (it downloads `start-deck-DATE.json`), open the served page, **Import**, then connect with your PIN and choose to upload: the first computer uploads and the others adopt. Storage keys keep the `launcher.` prefix so existing data is not orphaned.

## Operating

- **Change the PIN:** edit `.env`, run `docker compose up -d`. This signs every computer out (each shows `Sync: sign in`); their links stay in their browsers, and they sign in with the new PIN.
- **Update:** `docker compose pull && docker compose up -d` (see the image tags and the GHCR note under [Quick start](#quick-start)).
- **Logs:** `docker compose logs -f start-deck`. Only lock events, start-up warnings and errors are logged; never the PIN, tokens or request bodies.
- **Health:** `docker compose ps`, or `curl http://127.0.0.1:3000/api/health` on the host.

## Troubleshooting

- **`! Offline, saved here`:** the server is unreachable (or a proxy answered with something that is not Start-Deck). Nothing is lost; it retries when you come back to the page or choose **Sync now**.
- **`✕ Sync error`:** the server answered but refused or failed; check `docker compose logs start-deck`.
- **`! Paused until HH:MM`:** too many wrong PINs from your address (or from anywhere, see PIN strength). Wait for the time shown.
- **`Sync: sign in` after it was working:** the PIN was changed or this computer was signed out. Enter the PIN again.
- **The server was reset (for example the data volume was deleted):** the page offers to upload this computer's links to the empty server; nothing is replaced without your choice.
- **Corrupt `config.json`:** the server moves it to `config.corrupt.json` and every `/api/config` call answers `500` (the page shows `✕ Sync error`) until you restore a copy and restart. To restore the newest snapshot (replace the date):
  ```bash
  docker compose exec start-deck ls /data
  docker compose exec start-deck cp /data/snap-YYYY-MM-DD.json /data/config.json
  docker compose restart start-deck
  ```
  Browsers keep their own copy of the links, so signing in again offers to upload them if you have no snapshot.
- **Container exits at start:** `docker compose logs start-deck` names the bad variable or refused PIN. `EACCES` means the data directory is not owned by user `10001` (see Backup and restore and the bind mount note).

## Pages and API

| Request | Answer |
|---|---|
| `GET /` | The page |
| `GET /robots.txt` | `Disallow: /` |
| `GET /api/health` | `200 {"ok":true}` |
| `POST /api/login` | `{"pin":"******"}` → `200 {"token"}`, `401` wrong PIN, `429` locked (with `Retry-After`), `503` busy |
| `POST /api/logout` | `204`; needs the session token |
| `GET /api/config` | `200 {rev, updatedAt, state}`, `404` nothing stored yet, `500` corrupt file |
| `PUT /api/config` | Body `{baseRev, state}`; `200 {rev, updatedAt}`, `409` if `baseRev` is not the current revision |

Everything under `/api/config` and `/api/logout` needs `Authorization: Bearer <token>` (otherwise `401`). Details: [`Docs/Design-v1.md`](Docs/Design-v1.md) section 12.

## Development

Documents come first: read [`CLAUDE.md`](CLAUDE.md), the active design in `Docs/` and `Docs/Improvements.md`. Requirements: Node 26 LTS or later (the project tracks the latest LTS), Docker, and Chrome for the headless check. No npm packages are used or needed.

```bash
node --test server/*.test.mjs                       # server tests
google-chrome --headless=new --no-sandbox --virtual-time-budget=10000 \
  --dump-dom "file://$PWD/index.html?test" | grep -q "<title>TESTS OK</title>" && echo ok
STARTDECK_PIN=<six digits> STARTDECK_DATA_DIR=./.data node server/index.mjs   # run locally on port 3000
```

Open `index.html?test` in a browser to see the self-check results. `.data/` is git-ignored.

## Changelog

### 1.0.0 (not yet released; the date is added when the tag is made)
First release: links in collections (add, rename, delete with Undo, keyboard and drag reordering, filter, JSON export and import); Google search row; PIN sync through a dependency-free Node server with lockout, daily snapshots and conflict choices that keep a copy of the losing side; two themes with keyboard, contrast, forced-colours and small-screen support; one hardened Docker image; CI, a vulnerability scan before publish, and Dependabot. Releases are tags `vX.Y.Z`, which publish `:X.Y.Z` and `:latest`; `master` publishes `:edge` (see [Quick start](#quick-start)).

## AI-assisted code

This project is built with AI assistance (Claude Code). If you use it or a derivative for PENSKE or other organisational work, disclose that to your AI governance contact (at PENSKE: the AI Governance Committee or GM - IT) and check that an internet-facing service is allowed before deploying it.

## Licence

MIT. See [`LICENSE`](LICENSE).
