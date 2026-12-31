import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, request } from 'node:http'
import net from 'node:net'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { canon, createApp, ipKey, loadConfig, parseProxies, pinProblem, resolveClientIp } from './index.mjs'

const PIN = '482916'
const doc = (over = {}) => ({ v: 1, collections: [{ id: 'c1', name: 'One', collapsed: false, links: [] }], ...over })

/** Raw request: nothing is normalised on the way, and the connection is never kept alive. */
function call(port, method, path, { body, headers = {}, json = true } = {}) {
  return new Promise((done, fail) => {
    const h = { connection: 'close', ...headers }
    if (body !== undefined && json && !h['content-type']) h['content-type'] = 'application/json'
    const req = request({ host: '127.0.0.1', port, method, path, headers: h }, (res) => {
      const chunks = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8')
        done({ status: res.statusCode, headers: res.headers, text, json: () => JSON.parse(text) })
      })
    })
    req.on('error', fail)
    req.end(body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body))
  })
}

const live = []
/** Starts an app on a random port with a fake clock, no tarpit delay and captured logs. */
async function boot(over = {}) {
  const dir = over.dir ?? (await mkdtemp(join(tmpdir(), 'sd-')))
  const indexFile = join(dir, 'index.html')
  await writeFile(indexFile, '<!doctype html><title>Start-Deck</title>')
  const clock = over.clock ?? { t: Date.UTC(2026, 0, 1, 12) }
  const logs = []
  const app = await createApp({ pin: PIN, dataDir: join(dir, 'data'), indexFile, now: () => clock.t, tarpitMs: 0, log: (e) => logs.push(e), ...over })
  const server = createServer(app.handler)
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const port = server.address().port
  const ctx = {
    app, server, port, dir, clock, logs,
    data: join(dir, 'data'),
    call: (m, p, o) => call(port, m, p, o),
    login: async (pin = PIN, headers = {}) => call(port, 'POST', '/api/login', { body: { pin }, headers }),
    async token() {
      const r = await ctx.login()
      assert.equal(r.status, 200)
      return r.json().token
    },
    bearer: (t) => ({ authorization: `Bearer ${t}` }),
    async stop() {
      server.closeAllConnections?.()
      await new Promise((r) => server.close(r))
      await app.close()
    },
  }
  live.push(ctx)
  return ctx
}
test.afterEach(async () => {
  while (live.length) {
    const c = live.pop()
    await c.stop().catch(() => {})
    if (!c.keepDir) await rm(c.dir, { recursive: true, force: true })
  }
})

/** Behind a "proxy" on 127.0.0.1 that reports the visitor in x-test-ip. */
const viaProxy = { ipHeader: 'x-test-ip', trusted: parseProxies('127.0.0.1') }
const from = (ip) => ({ 'x-test-ip': ip })

// ------------------------------------------------------------ config

test('pinProblem accepts good PINs and refuses weak or malformed ones', () => {
  for (const ok of ['482916', '907314', '135792']) assert.equal(pinProblem(ok), null, ok)
  for (const bad of ['', '12345', '1234567', 'abcdef', '12345a', '000000', '111111', '123456', '654321', '012345', '121212', '123123', ' 482916']) {
    assert.notEqual(pinProblem(bad), null, bad)
  }
  assert.notEqual(pinProblem(undefined), null)
  assert.notEqual(pinProblem(482916), null)
})

test('loadConfig refuses to start on a missing, short or trivial PIN without echoing it', () => {
  assert.throws(() => loadConfig({}), /STARTDECK_PIN/)
  for (const pin of ['123456', '12345', '000000']) {
    assert.throws(() => loadConfig({ STARTDECK_PIN: pin }), (e) => /STARTDECK_PIN/.test(e.message) && !e.message.includes(pin))
  }
  assert.throws(() => loadConfig({ STARTDECK_PIN: PIN, STARTDECK_PORT: '99999' }), /STARTDECK_PORT/)
  assert.throws(() => loadConfig({ STARTDECK_PIN: PIN, STARTDECK_TRUSTED_PROXIES: '10.0.0.0/99' }), /TRUSTED_PROXIES/)
  assert.throws(() => loadConfig({ STARTDECK_PIN: PIN, STARTDECK_TRUSTED_PROXIES: 'nonsense' }), /TRUSTED_PROXIES/)
  assert.throws(() => loadConfig({ STARTDECK_PIN: PIN, STARTDECK_CLIENT_IP_HEADER: 'bad header' }), /CLIENT_IP_HEADER/)
  const c = loadConfig({ STARTDECK_PIN: PIN, STARTDECK_PORT: '8080', STARTDECK_DATA_DIR: '/x', STARTDECK_CLIENT_IP_HEADER: 'CF-Connecting-IP', STARTDECK_TRUSTED_PROXIES: '10.0.0.0/8, ::1' })
  assert.deepEqual([c.port, c.dataDir, c.ipHeader], [8080, '/x', 'cf-connecting-ip'])
  assert.equal(c.trusted.check('10.1.2.3'), true)
})

test('createApp itself also refuses a weak PIN', async () => {
  await assert.rejects(() => createApp({ pin: '123456', dataDir: join(tmpdir(), 'sd-never') }), /pin/)
})

// ------------------------------------------------------------ client IP

test('client-IP header is ignored unless the connection is from a trusted proxy (spoof test)', () => {
  const trusted = parseProxies('10.0.0.0/8')
  const h = { 'cf-connecting-ip': '203.0.113.9' }
  assert.equal(resolveClientIp('198.51.100.7', h, { header: 'cf-connecting-ip', trusted }), '198.51.100.7')
  assert.equal(resolveClientIp('10.2.3.4', h, { header: 'cf-connecting-ip', trusted }), '203.0.113.9')
  assert.equal(resolveClientIp('10.2.3.4', h, { header: '', trusted }), '10.2.3.4')
  assert.equal(resolveClientIp('10.2.3.4', {}, { header: 'cf-connecting-ip', trusted }), '10.2.3.4')
  assert.equal(resolveClientIp('10.2.3.4', { 'cf-connecting-ip': 'garbage' }, { header: 'cf-connecting-ip', trusted }), '10.2.3.4')
  assert.equal(resolveClientIp('::ffff:10.2.3.4', h, { header: 'cf-connecting-ip', trusted }), '203.0.113.9')
})

test('x-forwarded-for uses the right-most entry that is not a trusted proxy', () => {
  const trusted = parseProxies('10.0.0.0/8')
  const pick = (xff) => resolveClientIp('10.0.0.1', { 'x-forwarded-for': xff }, { header: 'x-forwarded-for', trusted })
  assert.equal(pick('1.1.1.1, 203.0.113.9'), '203.0.113.9')
  assert.equal(pick('6.6.6.6, 203.0.113.9, 10.0.0.5'), '203.0.113.9') // spoofed left entries never win
  assert.equal(pick('10.0.0.5, 10.0.0.6'), '10.0.0.1') // all trusted: fall back to the socket
  assert.equal(pick('203.0.113.9, junk'), '10.0.0.1')
})

test('ipKey: IPv4 as is, IPv6 reduced to its /64', () => {
  assert.equal(ipKey('203.0.113.9'), '203.0.113.9')
  assert.equal(ipKey('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), ipKey('2001:db8:1:2::1'))
  assert.notEqual(ipKey('2001:db8:1:2::1'), ipKey('2001:db8:1:3::1'))
  assert.equal(ipKey('2001:db8::1'), '2001:db8:0:0::/64')
  assert.equal(ipKey('::1'), '0:0:0:0::/64')
  assert.equal(ipKey('fe80::1%eth0'), 'fe80:0:0:0::/64')
  assert.equal(ipKey('64:ff9b::1.2.3.4'), '64:ff9b:0:0::/64')
})

test('canon ignores key order', () => {
  assert.equal(canon({ b: 1, a: [{ d: 1, c: 2 }] }), canon({ a: [{ c: 2, d: 1 }], b: 1 }))
  assert.notEqual(canon({ a: 1 }), canon({ a: 2 }))
})

// ------------------------------------------------------------ login and sessions

test('right PIN returns a token that works; wrong PIN is 401', async () => {
  const t = await boot()
  const bad = await t.login('999111')
  assert.equal(bad.status, 401)
  assert.equal(bad.json().token, undefined)
  const token = await t.token()
  assert.match(token, /^[A-Za-z0-9_-]{40,}$/)
  assert.equal((await t.call('GET', '/api/config', { headers: t.bearer(token) })).status, 404)
  assert.equal((await t.call('GET', '/api/config')).status, 401)
  assert.equal((await t.call('GET', '/api/config', { headers: t.bearer('x'.repeat(43)) })).status, 401)
  assert.equal((await t.login('12')).status, 401)
  assert.equal((await t.call('POST', '/api/login', { body: { nope: 1 } })).status, 401)
})

test('five failures lock a key: 429 with Retry-After, even for the right PIN; the lock doubles to a 1 hour cap', async () => {
  const t = await boot({ ...viaProxy, globalMax: 1000 })
  const wrong = (ip) => t.login('999111', from(ip))
  for (let i = 0; i < 5; i++) assert.equal((await wrong('203.0.113.1')).status, 401)
  const locked = await t.login(PIN, from('203.0.113.1'))
  assert.equal(locked.status, 429)
  assert.equal(locked.headers['retry-after'], '60')
  assert.equal((await t.login(PIN, from('203.0.113.2'))).status, 200) // another visitor is unaffected
  assert.ok(t.logs.some((l) => l.event === 'lock' && l.level === 1))

  t.clock.t += 61_000
  const seconds = []
  for (let level = 2; level <= 9; level++) {
    for (let i = 0; i < 5; i++) assert.equal((await wrong('203.0.113.1')).status, 401)
    const r = await t.login(PIN, from('203.0.113.1'))
    assert.equal(r.status, 429)
    seconds.push(Number(r.headers['retry-after']))
    t.clock.t += Number(r.headers['retry-after']) * 1000 + 1000
  }
  assert.deepEqual(seconds, [120, 240, 480, 960, 1920, 3600, 3600, 3600])
  assert.equal((await t.login(PIN, from('203.0.113.1'))).status, 200)
})

test('attempts waiting for their body cannot slip past a lock that forms meanwhile (no check-then-await race)', async () => {
  const t = await boot({ ...viaProxy, globalMax: 1000 })
  // Six requests from one visitor get past the first check and then stall mid-body.
  const stalled = Array.from({ length: 6 }, () => {
    const req = request({ host: '127.0.0.1', port: t.port, method: 'POST', path: '/api/login', headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked', connection: 'close', 'x-test-ip': '203.0.113.5' } })
    const result = new Promise((done, fail) => {
      req.on('response', (res) => { res.resume(); res.on('end', () => done(res.statusCode)) })
      req.on('error', fail)
    })
    req.write('{"pin":')
    return { req, result }
  })
  await new Promise((r) => setTimeout(r, 100)) // let all six reach readJson
  for (let i = 0; i < 5; i++) assert.equal((await t.login('999111', from('203.0.113.5'))).status, 401) // key is now locked
  for (const s of stalled) s.req.end(`"${PIN}"}`) // each now carries the RIGHT pin
  const codes = await Promise.all(stalled.map((s) => s.result))
  assert.deepEqual(codes, Array(6).fill(429), 'a locked key must stay locked, even for requests already in flight')
})

test('a burst of simultaneous wrong PINs is judged one at a time, so no more than the limit are evaluated', async () => {
  const t = await boot({ ...viaProxy, globalMax: 1000 })
  const codes = (await Promise.all(Array.from({ length: 40 }, () => t.login('999111', from('203.0.113.6'))))).map((r) => r.status)
  assert.ok(codes.filter((c) => c === 401).length <= 5, codes.join())
  assert.ok(codes.filter((c) => c === 429).length >= 35, codes.join())
})

test('failure counts reset after 24 hours of quiet', async () => {
  const t = await boot({ ...viaProxy, globalMax: 1000 })
  for (let i = 0; i < 4; i++) await t.login('999111', from('203.0.113.1'))
  t.clock.t += 25 * 3_600_000
  for (let i = 0; i < 4; i++) assert.equal((await t.login('999111', from('203.0.113.1'))).status, 401)
  assert.equal((await t.login(PIN, from('203.0.113.1'))).status, 200) // 4 + 4 failures never locked it
})

test('global ceiling: more than 10 failures in an hour blocks every login, but signed-in computers keep working', async () => {
  const t = await boot({ ...viaProxy })
  const token = await t.token()
  for (let i = 0; i < 11; i++) assert.equal((await t.login('999111', from(`203.0.113.${i + 10}`))).status, 401)
  const blocked = await t.login(PIN, from('198.51.100.1'))
  assert.equal(blocked.status, 429)
  assert.ok(Number(blocked.headers['retry-after']) > 3000)
  assert.equal((await t.call('GET', '/api/config', { headers: t.bearer(token) })).status, 404) // token still fine
  assert.ok(t.logs.some((l) => l.event === 'global-lock'))
  t.clock.t += 3_601_000
  assert.equal((await t.login(PIN, from('198.51.100.1'))).status, 200)
})

test('a failed login waits for the tarpit delay', async () => {
  const t = await boot({ tarpitMs: 150 })
  const start = Date.now()
  assert.equal((await t.login('999111')).status, 401)
  assert.ok(Date.now() - start >= 140)
})

test('more than 20 pending failures get 503', async () => {
  const t = await boot({ ...viaProxy, tarpitMs: 400, globalMax: 1000 })
  const rs = await Promise.all(Array.from({ length: 30 }, (_, i) => t.login('999111', from(`203.0.113.${i + 1}`))))
  const codes = rs.map((r) => r.status)
  assert.ok(codes.every((c) => c === 401 || c === 503), codes.join())
  assert.ok(codes.filter((c) => c === 503).length >= 1, 'some rejected')
  assert.ok(codes.filter((c) => c === 401).length >= 20, 'twenty held')
})

test('the counter map is capped; a full map falls back to the global limiter and old entries are swept', async () => {
  const t = await boot({ ...viaProxy, maxKeys: 3, globalMax: 1000 })
  for (let i = 1; i <= 6; i++) assert.equal((await t.login('999111', from(`203.0.113.${i}`))).status, 401)
  assert.equal(t.app.stats().keys, 3)
  t.clock.t += 25 * 3_600_000
  assert.equal((await t.login('999111', from('203.0.113.99'))).status, 401)
  assert.equal(t.app.stats().keys, 1) // the three stale keys were swept to make room
})

test('IPv6 visitors share a lock across their /64', async () => {
  const t = await boot({ ...viaProxy, globalMax: 1000 })
  for (let i = 0; i < 5; i++) await t.login('999111', from(`2001:db8:1:2::${i + 1}`))
  assert.equal((await t.login(PIN, from('2001:db8:1:2:ffff::9'))).status, 429)
  assert.equal((await t.login(PIN, from('2001:db8:1:3::1'))).status, 200)
})

test('the client-IP header from an untrusted connection cannot dodge a lock', async () => {
  const t = await boot({ ipHeader: 'x-test-ip', trusted: parseProxies('10.9.9.9'), globalMax: 1000 }) // 127.0.0.1 is NOT trusted
  for (let i = 0; i < 5; i++) await t.login('999111', from(`203.0.113.${i + 1}`)) // a different claimed IP each time
  assert.equal((await t.login(PIN, from('203.0.113.77'))).status, 429)
})

test('changing the PIN signs everyone out, an unchanged PIN keeps sessions across a restart', async () => {
  const t = await boot()
  const token = await t.token()
  t.keepDir = true
  const dir = t.dir
  await t.stop()
  live.length = 0
  const same = await boot({ dir })
  assert.equal((await same.call('GET', '/api/config', { headers: same.bearer(token) })).status, 404)
  await same.stop()
  live.length = 0
  const changed = await boot({ dir, pin: '735190' })
  assert.equal((await changed.call('GET', '/api/config', { headers: changed.bearer(token) })).status, 401)
  assert.equal((await changed.login(PIN)).status, 401)
  assert.equal((await changed.login('735190')).status, 200)
  changed.keepDir = false
})

test('logout revokes the caller only; at most 10 sessions are kept (oldest evicted)', async () => {
  const t = await boot()
  const a = await t.token()
  const b = await t.token()
  assert.equal((await t.call('POST', '/api/logout', { headers: t.bearer(a) })).status, 204)
  assert.equal((await t.call('GET', '/api/config', { headers: t.bearer(a) })).status, 401)
  assert.equal((await t.call('GET', '/api/config', { headers: t.bearer(b) })).status, 404)
  assert.equal((await t.call('POST', '/api/logout')).status, 401)
  const more = []
  for (let i = 0; i < 10; i++) more.push(await t.token())
  assert.equal((await t.call('GET', '/api/config', { headers: t.bearer(b) })).status, 401) // evicted
  assert.equal((await t.call('GET', '/api/config', { headers: t.bearer(more[9]) })).status, 404)
  const saved = JSON.parse(await readFile(join(t.data, 'sessions.json'), 'utf8'))
  assert.equal(saved.tokens.length, 10)
  assert.ok(!JSON.stringify(saved).includes(more[9]), 'only digests are stored')
  assert.ok(!JSON.stringify(saved).includes(PIN), 'the PIN is not stored')
})

// ------------------------------------------------------------ config

test('config: empty store, create, read, stale, identical no-op, new revision', async () => {
  const t = await boot()
  const h = t.bearer(await t.token())
  const empty = await t.call('GET', '/api/config', { headers: h })
  assert.equal(empty.status, 404)
  assert.deepEqual(empty.json(), { error: 'empty', empty: true })

  const created = await t.call('PUT', '/api/config', { headers: h, body: { baseRev: null, state: doc() } })
  assert.equal(created.status, 200)
  const { rev } = created.json()
  assert.ok(rev)
  const got = await t.call('GET', '/api/config', { headers: h })
  assert.deepEqual(got.json().state, doc())
  assert.equal(got.json().rev, rev)

  const again = await t.call('PUT', '/api/config', { headers: h, body: { baseRev: null, state: doc({ collections: [] }) } })
  assert.equal(again.status, 409)
  assert.equal(again.json().rev, rev)
  assert.deepEqual(again.json().state, doc())

  const same = await t.call('PUT', '/api/config', { headers: h, body: { baseRev: rev, state: { collections: doc().collections, v: 1 } } })
  assert.equal(same.status, 200)
  assert.equal(same.json().rev, rev, 'identical state keeps the revision')

  const next = await t.call('PUT', '/api/config', { headers: h, body: { baseRev: rev, state: doc({ prefs: { theme: 'core' } }) } })
  assert.equal(next.status, 200)
  assert.notEqual(next.json().rev, rev)
  const stale = await t.call('PUT', '/api/config', { headers: h, body: { baseRev: rev, state: doc() } })
  assert.equal(stale.status, 409)
  assert.deepEqual(stale.json().state.prefs, { theme: 'core' })
})

test('a wiped store with a remembered revision answers 409 {rev:null}', async () => {
  const t = await boot()
  const h = t.bearer(await t.token())
  const { rev } = (await t.call('PUT', '/api/config', { headers: h, body: { baseRev: null, state: doc() } })).json()
  t.keepDir = true
  const dir = t.dir
  await t.stop()
  live.length = 0
  await rm(join(dir, 'data', 'config.json'))
  const t2 = await boot({ dir })
  const token = (await t2.login()).json().token
  const r = await t2.call('PUT', '/api/config', { headers: t2.bearer(token), body: { baseRev: rev, state: doc() } })
  assert.equal(r.status, 409)
  assert.deepEqual(r.json(), { rev: null })
  t2.keepDir = false
})

test('config shape and revision checks', async () => {
  const t = await boot()
  const h = t.bearer(await t.token())
  const put = (body) => t.call('PUT', '/api/config', { headers: h, body })
  for (const bad of [
    { baseRev: null, state: { v: 2, collections: [] } },
    { baseRev: null, state: { v: 1, collections: {} } },
    { baseRev: null, state: { v: 1, collections: Array(201).fill({}) } },
    { baseRev: null, state: { v: 1, collections: [], prefs: [] } },
    { baseRev: null, state: [] },
    { baseRev: null },
    { baseRev: 5, state: doc() },
    { baseRev: 'x'.repeat(65), state: doc() },
    { state: doc() },
    [],
    'string',
  ]) assert.equal((await put(bad)).status, 400, JSON.stringify(bad).slice(0, 60))
  assert.equal((await put({ baseRev: null, state: doc({ collections: Array(200).fill({}) }) })).status, 200)
})

// ------------------------------------------------------------ HTTP behaviour

test('wrong content type 415, bad JSON 400, oversize 413 with Connection: close', async () => {
  const t = await boot()
  const h = t.bearer(await t.token())
  assert.equal((await t.call('PUT', '/api/config', { headers: { ...h, 'content-type': 'text/plain' }, body: 'x' })).status, 415)
  assert.equal((await t.call('PUT', '/api/config', { headers: h, body: '{nope', json: true })).status, 400)
  assert.equal((await t.call('POST', '/api/login', { body: 'x'.repeat(2000), headers: { 'content-type': 'application/json' } })).status, 413)
  const big = await t.call('PUT', '/api/config', { headers: h, body: JSON.stringify({ baseRev: null, state: doc({ pad: 'x'.repeat(1024 * 1024) }) }) })
  assert.equal(big.status, 413)
  assert.equal(big.headers.connection, 'close')
  // no Content-Length: a chunked stream that grows past the limit is cut off too
  const status = await new Promise((done, fail) => {
    const req = request({ host: '127.0.0.1', port: t.port, method: 'POST', path: '/api/login', headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked', connection: 'close' } }, (res) => {
      res.resume()
      res.on('end', () => done(res.statusCode))
    })
    req.on('error', (e) => (e.code === 'ECONNRESET' || e.code === 'EPIPE' ? done(413) : fail(e)))
    req.write('{"pin":"')
    req.write('x'.repeat(2000))
    req.end('"}')
  })
  assert.equal(status, 413)
})

test('wrong methods 405 (including OPTIONS), unknown routes 404, no CORS headers anywhere', async () => {
  const t = await boot()
  const h = t.bearer(await t.token())
  const checks = [
    ['PUT', '/api/login', 405], ['GET', '/api/login', 405], ['DELETE', '/api/config', 405], ['POST', '/api/config', 405],
    ['OPTIONS', '/api/config', 405], ['OPTIONS', '/', 405], ['POST', '/', 405], ['GET', '/api/logout', 405], ['POST', '/api/health', 405],
    ['GET', '/api/nope', 404], ['GET', '/api', 404], ['GET', '/index.html', 404], ['GET', '/server/index.mjs', 404], ['GET', '/../etc/passwd', 404],
    ['GET', '//evil.example/x', 404], ['GET', '/%2e%2e/secret', 404], ['GET', '/favicon.ico', 404],
  ]
  for (const [m, p, want] of checks) {
    const r = await t.call(m, p, { headers: h })
    assert.equal(r.status, want, `${m} ${p}`)
    assert.ok(!Object.keys(r.headers).some((k) => k.startsWith('access-control-')), `${m} ${p} has CORS headers`)
  }
  assert.equal((await t.call('OPTIONS', '/api/config')).headers.allow, 'GET, PUT')
})

test('corrupt config is moved aside, answers 500, and never reads as empty, even after a restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sd-'))
  await boot({ dir }).then((c) => c.stop()) // creates the data dir layout
  live.length = 0
  await writeFile(join(dir, 'data', 'config.json'), '{this is not json')
  const t = await boot({ dir })
  const h = t.bearer(await t.token())
  const files = await readdir(join(dir, 'data'))
  assert.ok(files.includes('config.corrupt.json') && !files.includes('config.json'))
  assert.equal(await readFile(join(dir, 'data', 'config.corrupt.json'), 'utf8'), '{this is not json')
  assert.equal((await t.call('GET', '/api/config', { headers: h })).status, 500)
  assert.equal((await t.call('PUT', '/api/config', { headers: h, body: { baseRev: null, state: doc() } })).status, 500)
  t.keepDir = true
  await t.stop()
  live.length = 0
  const again = await boot({ dir })
  const token = (await again.login()).json().token
  assert.equal((await again.call('GET', '/api/config', { headers: again.bearer(token) })).status, 500)
  assert.ok(!(await readdir(join(dir, 'data'))).includes('config.json'), 'nothing was written over it')
  again.keepDir = false
})

test('a structurally wrong config.json is treated as corrupt too', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sd-'))
  await boot({ dir }).then((c) => c.stop())
  live.length = 0
  await writeFile(join(dir, 'data', 'config.json'), JSON.stringify({ rev: 1, state: 'x' }))
  const t = await boot({ dir })
  assert.equal((await t.call('GET', '/api/config', { headers: t.bearer(await t.token()) })).status, 500)
})

test('writes are atomic (no temp files left) and a snapshot is taken once a day, newest 7 kept', async () => {
  const t = await boot()
  const h = t.bearer(await t.token())
  const put = async (rev, n) => (await t.call('PUT', '/api/config', { headers: h, body: { baseRev: rev, state: doc({ prefs: { n } }) } })).json().rev
  let rev = await put(null, 1)
  assert.deepEqual((await readdir(t.data)).filter((f) => f.startsWith('snap-')), [], 'first write has nothing to snapshot')
  rev = await put(rev, 2)
  const day1 = join(t.data, 'snap-2026-01-01.json')
  assert.equal(JSON.parse(await readFile(day1, 'utf8')).state.prefs.n, 1)
  rev = await put(rev, 3)
  assert.equal(JSON.parse(await readFile(day1, 'utf8')).state.prefs.n, 1, 'one snapshot per day: later edits do not replace it')
  for (let d = 2; d <= 10; d++) {
    t.clock.t = Date.UTC(2026, 0, d, 12)
    rev = await put(rev, 10 + d)
  }
  const snaps = (await readdir(t.data)).filter((f) => f.startsWith('snap-')).sort()
  assert.equal(snaps.length, 7)
  assert.equal(snaps[0], 'snap-2026-01-04.json')
  assert.equal(snaps[6], 'snap-2026-01-10.json')
  assert.deepEqual((await readdir(t.data)).filter((f) => f.endsWith('.tmp')), [])
})

test('the page, robots.txt and health come with the security headers', async () => {
  const t = await boot()
  const page = await t.call('GET', '/')
  assert.equal(page.status, 200)
  assert.match(page.headers['content-type'], /^text\/html/)
  assert.match(page.text, /<title>Start-Deck<\/title>/)
  assert.equal(page.headers['content-security-policy'], "frame-ancestors 'none'")
  assert.equal(page.headers['x-frame-options'], 'DENY')
  assert.equal(page.headers['x-content-type-options'], 'nosniff')
  assert.equal(page.headers['referrer-policy'], 'no-referrer')
  assert.equal(page.headers['x-robots-tag'], 'noindex')
  const head = await t.call('HEAD', '/')
  assert.equal(head.status, 200)
  assert.equal(head.text, '')
  const robots = await t.call('GET', '/robots.txt')
  assert.match(robots.text, /Disallow: \//)
  assert.equal(robots.headers['x-robots-tag'], 'noindex')
  const health = await t.call('GET', '/api/health')
  assert.deepEqual(health.json(), { ok: true })
  for (const r of [health, await t.call('GET', '/api/nope')]) {
    assert.equal(r.headers['cache-control'], 'no-store')
    assert.equal(r.headers['x-frame-options'], 'DENY')
    assert.equal(r.headers['x-robots-tag'], 'noindex')
  }
})

test('the page is re-read when index.html changes', async () => {
  const t = await boot()
  assert.match((await t.call('GET', '/')).text, /Start-Deck/)
  await writeFile(join(t.dir, 'index.html'), '<title>Changed</title>')
  const future = new Date(Date.now() + 5000)
  const { utimes } = await import('node:fs/promises')
  await utimes(join(t.dir, 'index.html'), future, future)
  assert.match((await t.call('GET', '/')).text, /Changed/)
})

test('logs never contain the PIN, tokens or the Authorization header', async () => {
  const t = await boot({ ...viaProxy, globalMax: 1000 })
  for (let i = 0; i < 5; i++) await t.login('999111', from('203.0.113.1'))
  const token = await t.token()
  await t.call('GET', '/api/config', { headers: t.bearer(token) })
  assert.ok(t.logs.length > 0)
  const all = JSON.stringify(t.logs)
  for (const secret of [PIN, '999111', token, 'Bearer', 'authorization']) assert.ok(!all.includes(secret), `log leaked ${secret}`)
})

// ------------------------------------------------------------ audit fixes (TASK-020)

test('an unusable data directory prints one start-deck: line and exits 1, with no stack and no PIN', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sd-'))
  try {
    const blocker = join(dir, 'afile')
    await writeFile(blocker, 'x')
    // A path below a regular file fails for root as well (ENOTDIR), unlike a chmod, which root ignores.
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('./index.mjs', import.meta.url))], {
      env: { PATH: process.env.PATH, STARTDECK_PIN: PIN, STARTDECK_DATA_DIR: join(blocker, 'sub') },
      encoding: 'utf8',
    })
    assert.equal(r.status, 1)
    const lines = r.stderr.trim().split('\n')
    assert.equal(lines.length, 1, r.stderr)
    assert.match(lines[0], /^start-deck: cannot use STARTDECK_DATA_DIR .*\(ENOTDIR\)$/)
    assert.ok(!(r.stdout + r.stderr).includes(PIN))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('a session expires 90 days after it was issued, is pruned from the file, and a new sign-in works', async () => {
  const t = await boot()
  const day = 86_400_000
  const old = await t.token()
  const digest = createHash('sha256').update(old).digest('hex')
  t.clock.t += 89 * day
  assert.equal((await t.call('GET', '/api/config', { headers: t.bearer(old) })).status, 404, 'still valid on day 89')
  t.clock.t += 2 * day
  assert.equal((await t.call('GET', '/api/config', { headers: t.bearer(old) })).status, 401, 'expired after day 90')
  const fresh = await t.token()
  assert.equal((await t.call('GET', '/api/config', { headers: t.bearer(fresh) })).status, 404)
  const saved = JSON.parse(await readFile(join(t.data, 'sessions.json'), 'utf8'))
  assert.ok(!saved.tokens.some((x) => x.h === digest), 'the expired digest was pruned')
  assert.equal(saved.tokens.length, 1)
})

test('a stored session with no issue time is treated as expired', async () => {
  const t = await boot()
  const token = await t.token()
  t.keepDir = true
  const dir = t.dir
  const file = join(t.data, 'sessions.json')
  const saved = JSON.parse(await readFile(file, 'utf8'))
  delete saved.tokens[0].at
  await t.stop()
  live.length = 0
  await writeFile(file, JSON.stringify(saved))
  const again = await boot({ dir })
  assert.equal((await again.call('GET', '/api/config', { headers: again.bearer(token) })).status, 401)
  again.keepDir = false
})

test('a client that hangs up mid-upload is not logged as an error and the server carries on', async () => {
  const t = await boot()
  const token = await t.token()
  const errors = []
  const orig = console.error
  console.error = (...a) => errors.push(a)
  try {
    const sock = net.connect(t.port, '127.0.0.1')
    await new Promise((r) => sock.once('connect', r))
    sock.write(`PUT /api/config HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${token}\r\nContent-Type: application/json\r\nContent-Length: 500000\r\n\r\n{"baseRev":null,"state":`)
    await new Promise((r) => setTimeout(r, 50))
    sock.destroy()
    await new Promise((r) => setTimeout(r, 150))
  } finally {
    console.error = orig
  }
  assert.deepEqual(errors, [])
  assert.equal((await t.call('GET', '/api/health')).status, 200)
})
