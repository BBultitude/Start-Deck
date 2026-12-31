/**
 * Start-Deck server: serves index.html and keeps one JSON config behind a 6-digit PIN.
 * Plain Node, no dependencies, so the container is one process and one volume.
 *
 *   STARTDECK_PIN (required, 6 digits)  STARTDECK_PORT (3000)  STARTDECK_DATA_DIR (./.data)
 *   STARTDECK_CLIENT_IP_HEADER (e.g. CF-Connecting-IP)  STARTDECK_TRUSTED_PROXIES (CIDR list)
 *
 * Design: Docs/Design-v1.md sections 9 and 12.
 */
import { createServer } from 'node:http'
import { mkdir, open, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import net from 'node:net'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MAX_CONFIG_BYTES = 1024 * 1024
const MAX_LOGIN_BYTES = 1024
const MAX_COLLECTIONS = 200
const MAX_SESSIONS = 10
const SNAPSHOTS_KEPT = 7
const SESSION_MAX_MS = 90 * 24 * 3600 * 1000 // absolute from issue, not sliding (Design-v2 section 9)

const sha256 = (s) => createHash('sha256').update(s).digest()
/** Constant-time string compare: both sides are hashed first, so lengths always match. */
const safeEq = (a, b) => timingSafeEqual(sha256(a), sha256(b))
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const exists = (p) => stat(p).then(() => true, () => false)

class HttpError extends Error {
  constructor(status, message, close = false) {
    super(message)
    this.status = status
    this.close = close
  }
}

// ---------------------------------------------------------------- config

/** Why a PIN is refused, or null if it is acceptable. Never includes the PIN itself. */
export function pinProblem(pin) {
  if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) return 'must be exactly 6 digits'
  const d = [...pin].map(Number)
  if (d.every((x) => x === d[0])) return 'must not be one repeated digit'
  const step = d[1] - d[0]
  if ((step === 1 || step === -1) && d.every((x, i) => i === 0 || x - d[i - 1] === step)) return 'must not be a simple run of digits'
  for (const p of [2, 3]) if (d.every((x, i) => x === d[i % p])) return 'must not be a short repeating pattern'
  return null
}

/** Comma-separated IPs/CIDRs into a BlockList. Throws on any bad entry (the server then refuses to start). */
export function parseProxies(text) {
  const list = new net.BlockList()
  for (const raw of String(text ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const [addr, bits] = raw.split('/')
    const family = net.isIPv4(addr) ? 'ipv4' : net.isIPv6(addr) ? 'ipv6' : null
    if (!family) throw new Error(`STARTDECK_TRUSTED_PROXIES has an invalid entry: ${raw}`)
    if (bits === undefined) list.addAddress(addr, family)
    else {
      const max = family === 'ipv4' ? 32 : 128
      if (!/^\d{1,3}$/.test(bits) || Number(bits) > max) throw new Error(`STARTDECK_TRUSTED_PROXIES has an invalid prefix length: ${raw}`)
      list.addSubnet(addr, Number(bits), family)
    }
  }
  return list
}

export function loadConfig(env = process.env) {
  const problem = pinProblem(env.STARTDECK_PIN ?? '')
  if (problem) throw new Error(`STARTDECK_PIN ${problem}`)
  const port = env.STARTDECK_PORT ? Number(env.STARTDECK_PORT) : 3000
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('STARTDECK_PORT must be a port number from 1 to 65535')
  const ipHeader = (env.STARTDECK_CLIENT_IP_HEADER ?? '').trim().toLowerCase()
  if (ipHeader && !/^[a-z0-9-]+$/.test(ipHeader)) throw new Error('STARTDECK_CLIENT_IP_HEADER must be a header name')
  return {
    pin: env.STARTDECK_PIN,
    port,
    dataDir: env.STARTDECK_DATA_DIR || './.data',
    ipHeader,
    trusted: parseProxies(env.STARTDECK_TRUSTED_PROXIES ?? ''),
  }
}

// ---------------------------------------------------------------- client IP

function normIp(addr) {
  let a = String(addr ?? '').split('%')[0]
  const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(a)
  if (m) a = m[1]
  return a
}
const isTrusted = (list, ip) => !!ip && net.isIP(ip) !== 0 && list.check(ip, net.isIPv4(ip) ? 'ipv4' : 'ipv6')

/**
 * The client-IP header is read only when the connection itself comes from a trusted proxy;
 * otherwise the socket address wins, so nobody can spoof an address by reaching the origin directly.
 */
export function resolveClientIp(socketAddr, headers, { header = '', trusted = null } = {}) {
  const sock = normIp(socketAddr)
  if (!header || !trusted || !isTrusted(trusted, sock)) return sock
  const raw = headers?.[header]
  if (typeof raw !== 'string') return sock
  if (header === 'x-forwarded-for') {
    const parts = raw.split(',').map((s) => normIp(s.trim()))
    for (let i = parts.length - 1; i >= 0; i--) {
      if (!net.isIP(parts[i])) return sock
      if (!isTrusted(trusted, parts[i])) return parts[i]
    }
    return sock
  }
  const v = normIp(raw.trim())
  return net.isIP(v) ? v : sock
}

function v4Hextets(s) {
  const [a, b, c, d] = s.split('.').map(Number)
  return [((a << 8) | b).toString(16), ((c << 8) | d).toString(16)]
}
function expandV6(ip) {
  const conv = (s) => (s ? s.split(':').flatMap((p) => (p.includes('.') ? v4Hextets(p) : [p])) : [])
  const halves = ip.split('%')[0].split('::')
  const head = conv(halves[0])
  const tail = halves.length > 1 ? conv(halves[1]) : []
  const fill = halves.length > 1 ? Array(8 - head.length - tail.length).fill('0') : []
  return [...head, ...fill, ...tail].map((x) => parseInt(x, 16).toString(16))
}
/** Lock key: an IPv4 address, or the /64 an IPv6 address belongs to (one household owns the whole /64). */
export function ipKey(ip) {
  if (net.isIPv4(ip)) return ip
  if (!net.isIPv6(ip)) return ip || 'unknown'
  return `${expandV6(ip).slice(0, 4).join(':')}::/64`
}

// ---------------------------------------------------------------- login throttle

function makeThrottle({ now, log, lockAfter, baseLockMs, maxLockMs, quietMs, globalMax, globalWindowMs, maxKeys }) {
  /** key -> { fails, level, lockedUntil, last } */
  const keys = new Map()
  /** Times of the most recent failures (at most globalMax + 1 kept). */
  let recent = []

  function sweep(t) {
    for (const [k, e] of keys) if (e.lockedUntil <= t && t - e.last > quietMs) keys.delete(k)
  }

  return {
    get size() {
      return keys.size
    },
    /** Seconds to wait, or 0 if this key may try. Runs before the PIN is looked at. */
    check(key) {
      const t = now()
      recent = recent.filter((x) => t - x < globalWindowMs)
      if (recent.length > globalMax) return Math.ceil((recent[0] + globalWindowMs - t) / 1000)
      const e = keys.get(key)
      return e && e.lockedUntil > t ? Math.ceil((e.lockedUntil - t) / 1000) : 0
    },
    fail(key) {
      const t = now()
      recent.push(t)
      if (recent.length > globalMax + 1) recent.shift()
      if (recent.length === globalMax + 1) log({ event: 'global-lock', failures: recent.length, windowSeconds: globalWindowMs / 1000 })
      let e = keys.get(key)
      if (e && e.lockedUntil <= t && t - e.last > quietMs) {
        keys.delete(key)
        e = undefined
      }
      if (!e) {
        sweep(t)
        // Full: no new key; the global limiter still counts this failure.
        if (keys.size >= maxKeys) return
        e = { fails: 0, level: 0, lockedUntil: 0, last: t }
        keys.set(key, e)
      }
      e.fails++
      e.last = t
      if (e.fails >= lockAfter) {
        e.fails = 0
        e.level++
        const ms = Math.min(maxLockMs, baseLockMs * 2 ** (e.level - 1))
        e.lockedUntil = t + ms
        log({ event: 'lock', key, level: e.level, seconds: ms / 1000 })
      }
    },
    ok(key) {
      keys.delete(key)
    },
  }
}

// ---------------------------------------------------------------- files

/** Temp file + fsync + rename, so a crash never leaves a half-written file. */
async function atomicWrite(file, text) {
  const tmp = `${file}.${randomBytes(4).toString('hex')}.tmp`
  try {
    const fh = await open(tmp, 'w', 0o600)
    try {
      await fh.writeFile(text)
      await fh.sync()
    } finally {
      await fh.close()
    }
    await rename(tmp, file)
  } catch (e) {
    await unlink(tmp).catch(() => {})
    throw e
  }
}
// shortcut: the directory itself is not fsynced after the rename; add it if a power cut during a save ever matters.

function chain() {
  let tail = Promise.resolve()
  return {
    run(fn) {
      const r = tail.then(fn)
      tail = r.catch(() => {})
      return r
    },
    idle: () => tail,
  }
}

// ---------------------------------------------------------------- sessions

async function makeSessions({ dir, pin, now }) {
  const file = join(dir, 'sessions.json')
  const q = chain()
  let st = null
  try {
    st = JSON.parse(await readFile(file, 'utf8'))
  } catch {
    st = null // missing or unreadable: everyone signs in again, nothing is lost
  }
  const salt = typeof st?.salt === 'string' ? st.salt : randomBytes(16).toString('base64url')
  // Only a fingerprint to notice that the PIN changed; it is not a secret store.
  const fp = createHmac('sha256', salt).update(pin).digest('base64url')
  const keep = st && typeof st.fp === 'string' && safeEq(st.fp, fp) && Array.isArray(st.tokens)
  st = { salt, fp, tokens: keep ? st.tokens.filter((t) => typeof t?.h === 'string' && /^[0-9a-f]{64}$/.test(t.h)).slice(-MAX_SESSIONS) : [] }
  // A missing or non-numeric issue time counts as expired (fail closed).
  const fresh = (t) => typeof t.at === 'number' && now() - t.at < SESSION_MAX_MS
  const prune = () => {
    st.tokens = st.tokens.filter(fresh)
  }
  const persist = () => q.run(() => atomicWrite(file, JSON.stringify(st)))
  prune()
  await persist()

  const digest = (token) => sha256(token)
  return {
    async issue() {
      prune()
      const token = randomBytes(32).toString('base64url')
      st.tokens.push({ h: digest(token).toString('hex'), at: now() })
      while (st.tokens.length > MAX_SESSIONS) st.tokens.shift()
      await persist()
      return token
    },
    has(token) {
      const h = digest(token)
      let found = false
      for (const t of st.tokens) if (fresh(t) && timingSafeEqual(Buffer.from(t.h, 'hex'), h)) found = true
      return found
    },
    async revoke(token) {
      const h = digest(token).toString('hex')
      st.tokens = st.tokens.filter((t) => t.h !== h)
      prune()
      await persist()
    },
    idle: q.idle,
  }
}

// ---------------------------------------------------------------- config store

/** Key-sorted JSON, so two documents with the same content compare equal. */
export function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`
  if (isObj(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`
  return JSON.stringify(v)
}

function checkState(s) {
  if (!isObj(s) || s.v !== 1 || !Array.isArray(s.collections) || s.collections.length > MAX_COLLECTIONS || (s.prefs !== undefined && !isObj(s.prefs))) {
    throw new HttpError(400, 'state is not a Start-Deck document')
  }
}

async function makeStore({ dir, now }) {
  const file = join(dir, 'config.json')
  const corruptFile = join(dir, 'config.corrupt.json')
  const q = chain()
  let doc = null
  let corrupt = false

  let text = null
  try {
    text = await readFile(file, 'utf8')
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  if (text === null) {
    // A moved-aside corrupt file with no replacement must never read as "nothing stored".
    corrupt = await exists(corruptFile)
  } else {
    try {
      const d = JSON.parse(text)
      if (!isObj(d) || typeof d.rev !== 'string' || typeof d.updatedAt !== 'number') throw new Error('shape')
      checkState(d.state)
      doc = { rev: d.rev, updatedAt: d.updatedAt, state: d.state }
    } catch {
      const target = (await exists(corruptFile)) ? join(dir, `config.corrupt-${Date.now()}.json`) : corruptFile
      await rename(file, target)
      corrupt = true
    }
  }

  async function snapshot() {
    const day = new Date(now()).toISOString().slice(0, 10)
    const snap = join(dir, `snap-${day}.json`)
    if (!(await exists(snap))) await atomicWrite(snap, JSON.stringify(doc))
    const snaps = (await readdir(dir)).filter((f) => /^snap-\d{4}-\d\d-\d\d\.json$/.test(f)).sort()
    for (const old of snaps.slice(0, Math.max(0, snaps.length - SNAPSHOTS_KEPT))) await unlink(join(dir, old)).catch(() => {})
  }
  async function write(state) {
    if (doc) await snapshot()
    const next = { rev: randomBytes(12).toString('base64url'), updatedAt: now(), state }
    await atomicWrite(file, JSON.stringify(next))
    doc = next
    return { status: 200, body: { rev: next.rev, updatedAt: next.updatedAt } }
  }

  return {
    get corrupt() {
      return corrupt
    },
    get doc() {
      return doc
    },
    put: (baseRev, state) =>
      q.run(async () => {
        if (corrupt) return { status: 500, body: { error: 'corrupt' } }
        if (!doc) return baseRev === null ? write(state) : { status: 409, body: { rev: null } }
        if (baseRev !== doc.rev) return { status: 409, body: { rev: doc.rev, updatedAt: doc.updatedAt, state: doc.state } }
        if (canon(state) === canon(doc.state)) return { status: 200, body: { rev: doc.rev, updatedAt: doc.updatedAt } }
        return write(state)
      }),
    idle: q.idle,
  }
}

// ---------------------------------------------------------------- app

function sendJson(res, status, body, extra = {}) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex',
    'X-Frame-Options': 'DENY',
    ...extra,
  })
  res.end(text)
}

function sendText(res, status, type, text, head, extra = {}) {
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Length': Buffer.byteLength(text),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex',
    ...extra,
  })
  res.end(head ? undefined : text)
}

async function readJson(req, max) {
  if (!/^application\/json\s*(;|$)/i.test(String(req.headers['content-type'] ?? ''))) throw new HttpError(415, 'Send application/json')
  if (Number(req.headers['content-length']) > max) throw new HttpError(413, 'Too large', true)
  const chunks = []
  let size = 0
  for await (const c of req) {
    size += c.length
    if (size > max) throw new HttpError(413, 'Too large', true)
    chunks.push(c)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'Body is not JSON')
  }
}

/**
 * Builds the app. Async because the data directory is read first.
 * Returns { handler, close, stats }; give `handler` to http.createServer.
 */
export async function createApp(options = {}) {
  const o = {
    indexFile: join(ROOT, 'index.html'),
    dataDir: join(ROOT, '.data'),
    ipHeader: '',
    trusted: null,
    now: Date.now,
    tarpitMs: 1000,
    maxPending: 20,
    lockAfter: 5,
    baseLockMs: 60_000,
    maxLockMs: 3_600_000,
    quietMs: 86_400_000,
    globalMax: 10,
    globalWindowMs: 3_600_000,
    maxKeys: 5000,
    log: (e) => console.log(JSON.stringify(e)),
    ...options,
  }
  if (pinProblem(o.pin)) throw new Error('A valid 6-digit pin is required')

  await mkdir(o.dataDir, { recursive: true, mode: 0o700 })
  const sessions = await makeSessions({ dir: o.dataDir, pin: o.pin, now: o.now })
  const store = await makeStore({ dir: o.dataDir, now: o.now })
  const throttle = makeThrottle(o)
  let pending = 0
  let page = null // { body, mtime }

  async function loadPage() {
    const info = await stat(o.indexFile)
    if (!page || page.mtime !== info.mtimeMs) page = { body: await readFile(o.indexFile, 'utf8'), mtime: info.mtimeMs }
    return page.body
  }

  function methodOk(req, res, allowed) {
    if (allowed.includes(req.method)) return true
    sendJson(res, 405, { error: 'Method not allowed' }, { Allow: allowed.join(', ') })
    return false
  }

  /** Returns the session token, or null after sending 401. */
  function auth(req, res) {
    const m = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(String(req.headers.authorization ?? ''))
    if (m && sessions.has(m[1])) return m[1]
    sendJson(res, 401, { error: 'Sign in required' })
    return null
  }

  async function login(req, res) {
    const key = ipKey(resolveClientIp(req.socket.remoteAddress, req.headers, { header: o.ipHeader, trusted: o.trusted }))
    const reject = (w) => sendJson(res, 429, { error: 'Too many attempts', retryAfter: w }, { 'Retry-After': String(w) })
    let wait = throttle.check(key)
    if (wait) return reject(wait) // cheap early exit, before the body is read
    const body = await readJson(req, MAX_LOGIN_BYTES)
    // Re-check: many attempts can sit waiting for their body at once, so the first check says nothing about
    // failures counted meanwhile. From here to throttle.fail/ok there is no await, so attempts are judged one at a time.
    wait = throttle.check(key)
    if (wait) return reject(wait)
    const pin = isObj(body) && typeof body.pin === 'string' ? body.pin.slice(0, 64) : ''
    if (/^\d{6}$/.test(pin) && safeEq(pin, o.pin)) {
      throttle.ok(key)
      return sendJson(res, 200, { token: await sessions.issue() })
    }
    throttle.fail(key)
    if (pending >= o.maxPending) return sendJson(res, 503, { error: 'Busy, try again shortly' })
    pending++
    try {
      await sleep(o.tarpitMs)
    } finally {
      pending--
    }
    return sendJson(res, 401, { error: 'Wrong PIN' })
  }

  async function api(req, res, path) {
    if (path === '/api/health') return methodOk(req, res, ['GET']) && sendJson(res, 200, { ok: true })
    if (path === '/api/login') return methodOk(req, res, ['POST']) && (await login(req, res))
    if (path === '/api/logout') {
      if (!methodOk(req, res, ['POST'])) return
      const token = auth(req, res)
      if (!token) return
      await sessions.revoke(token)
      res.writeHead(204, { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
      return res.end()
    }
    if (path === '/api/config') {
      if (!methodOk(req, res, ['GET', 'PUT'])) return
      if (!auth(req, res)) return
      if (req.method === 'GET') {
        if (store.corrupt) return sendJson(res, 500, { error: 'corrupt' })
        const d = store.doc
        return d ? sendJson(res, 200, { rev: d.rev, updatedAt: d.updatedAt, state: d.state }) : sendJson(res, 404, { error: 'empty', empty: true })
      }
      const body = await readJson(req, MAX_CONFIG_BYTES)
      if (!isObj(body) || !(body.baseRev === null || (typeof body.baseRev === 'string' && body.baseRev.length <= 64))) throw new HttpError(400, 'baseRev must be null or a revision id')
      checkState(body.state)
      const r = await store.put(body.baseRev, body.state)
      return sendJson(res, r.status, r.body)
    }
    return sendJson(res, 404, { error: 'Not found' })
  }

  async function handler(req, res) {
    // Routed on the raw path (no decoding, no normalising): only these exact paths exist.
    const path = String(req.url ?? '/').split('?')[0]
    try {
      if (path === '/') {
        if (!methodOk(req, res, ['GET', 'HEAD'])) return
        return sendText(res, 200, 'text/html; charset=utf-8', await loadPage(), req.method === 'HEAD', {
          'Cache-Control': 'no-cache',
          'X-Frame-Options': 'DENY',
          'Content-Security-Policy': "frame-ancestors 'none'",
        })
      }
      if (path === '/robots.txt') {
        if (!methodOk(req, res, ['GET', 'HEAD'])) return
        return sendText(res, 200, 'text/plain; charset=utf-8', 'User-agent: *\nDisallow: /\n', req.method === 'HEAD', { 'Cache-Control': 'no-cache' })
      }
      if (path.startsWith('/api/')) return await api(req, res, path)
      return sendJson(res, 404, { error: 'Not found' })
    } catch (e) {
      if (e instanceof HttpError) sendJson(res, e.status, { error: e.message }, e.close ? { Connection: 'close' } : {})
      else if (e?.code === 'ECONNRESET' || e?.code === 'ERR_STREAM_PREMATURE_CLOSE' || e?.message === 'aborted') {
        // The client hung up mid-request: nobody to answer and nothing to fix, so no log line.
      } else {
        console.error(e) // message and stack only: request headers and bodies are never logged
        if (!res.headersSent) sendJson(res, 500, { error: 'Server error' })
      }
    }
  }

  return {
    handler,
    stats: () => ({ keys: throttle.size, pending }),
    close: () => Promise.all([sessions.idle(), store.idle()]),
  }
}

// ---------------------------------------------------------------- main

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let cfg
  try {
    cfg = loadConfig()
  } catch (e) {
    console.error(`start-deck: ${e.message}`)
    process.exit(1)
  }
  let app
  try {
    app = await createApp({ pin: cfg.pin, dataDir: cfg.dataDir, ipHeader: cfg.ipHeader, trusted: cfg.trusted })
  } catch (e) {
    // One line instead of a stack trace, so a container with a bad volume does not restart in a noisy loop.
    console.error(`start-deck: cannot use STARTDECK_DATA_DIR ${cfg.dataDir} (${e.code ?? e.message})`)
    process.exit(1)
  }
  const server = createServer(app.handler)
  server.requestTimeout = 10_000
  server.headersTimeout = 10_000
  server.maxConnections = 200
  server.listen(cfg.port, () => {
    console.log(JSON.stringify({ event: 'start', port: cfg.port, clientIpHeader: cfg.ipHeader || null, trustedProxies: cfg.trusted.rules.length }))
    if (cfg.ipHeader && !cfg.trusted.rules.length) console.log(JSON.stringify({ event: 'warning', message: 'STARTDECK_CLIENT_IP_HEADER is set but STARTDECK_TRUSTED_PROXIES is empty, so the header is ignored' }))
  })
  const stop = () => server.close(() => app.close().then(() => process.exit(0)))
  process.on('SIGTERM', stop)
  process.on('SIGINT', stop)
}
