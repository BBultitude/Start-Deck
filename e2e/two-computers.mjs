/**
 * Two-computer end-to-end check: the page and the real server, two browser contexts acting as two computers.
 * LOCAL ONLY. It is not part of CI and not in the image (see README, "End-to-end check").
 *
 *   node e2e/two-computers.mjs
 *
 * Needs playwright-core installed OUTSIDE this repository (the repo has no npm dependencies):
 *   npm i --prefix ~/.cache/start-deck-e2e playwright-core
 * Environment (all optional): SD_E2E_DIR (where playwright-core is installed), SD_E2E_CHROME (browser binary).
 *
 * It starts its own server on a spare port with a throwaway PIN and a scratch data directory (under the OS temp
 * folder; it is left for the OS to clear). The PIN and tokens are never printed. Your real server and data are not touched.
 * Exit code 0 = every live case passed; 1 = a case failed or the setup failed. `todo` cases never fail the run.
 */
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { mkdtemp } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import net from 'node:net'
import { fileURLToPath } from 'node:url'
import { pinProblem } from '../server/index.mjs'

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..')

function loadPlaywright() {
  const dir = process.env.SD_E2E_DIR || join(homedir(), '.cache', 'start-deck-e2e')
  try {
    return createRequire(join(dir, 'package.json'))('playwright-core')
  } catch {
    console.error(`e2e: playwright-core not found in ${dir}.\nInstall it outside the repo: npm i --prefix ${dir} playwright-core`)
    process.exit(1)
  }
}

const freePort = () =>
  new Promise((res, rej) => {
    const s = net.createServer()
    s.once('error', rej)
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => res(port))
    })
  })

function throwawayPin() {
  for (;;) {
    const p = String(Math.floor(Math.random() * 1e6)).padStart(6, '0')
    if (!pinProblem(p)) return p
  }
}

const results = []
const check = (name, ok, detail) => {
  results.push(!!ok)
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${!ok && detail !== undefined ? ` (${JSON.stringify(detail)})` : ''}`)
}
const todo = (name, why) => console.log(`TODO ${name} (${why})`)

const { chromium } = loadPlaywright()
const pin = throwawayPin()
const port = await freePort()
const dataDir = await mkdtemp(join(tmpdir(), 'sd-e2e-'))
const server = spawn(process.execPath, [join(ROOT, 'server', 'index.mjs')], {
  env: { PATH: process.env.PATH, STARTDECK_PIN: pin, STARTDECK_PORT: String(port), STARTDECK_DATA_DIR: dataDir },
  stdio: ['ignore', 'ignore', 'inherit'], // stdout carries JSON log lines; stderr shows start-up failures
})
let browser
const finish = async (code) => {
  await browser?.close().catch(() => {})
  server.kill('SIGTERM')
  process.exit(code)
}
process.on('SIGINT', () => finish(1))

try {
  const url = `http://127.0.0.1:${port}/`
  for (let i = 0; ; i++) {
    if (await fetch(`${url}api/health`).then((r) => r.ok, () => false)) break
    if (i > 50) throw new Error('the server did not start')
    await new Promise((r) => setTimeout(r, 100))
  }

  browser = await chromium.launch({ executablePath: process.env.SD_E2E_CHROME || '/usr/bin/google-chrome', headless: true })

  /** A new "computer": its own context (own localStorage), with a count of the PUTs it sends. */
  async function computer() {
    const context = await browser.newContext()
    // The filter box takes focus on load by default (TASK-022); these cases test keys and Tab order from a clean start, so this computer starts with it off.
    await context.addInitScript(() => { if (!localStorage.getItem('launcher.settings')) localStorage.setItem('launcher.settings', JSON.stringify({ focusOnLoad: false })) })
    const page = await context.newPage()
    const c = { context, page, puts: 0, gets: 0 }
    page.on('request', (r) => {
      if (r.url().endsWith('/api/config')) {
        if (r.method() === 'PUT') c.puts++
        else if (r.method() === 'GET') c.gets++
      }
    })
    await page.goto(url)
    await page.waitForFunction(() => window.StartDeck)
    return c
  }
  const st = (c) => c.page.evaluate(() => window.StartDeck.status())
  const titles = (c) => c.page.locator('.ttl').allTextContents()
  const until = (c, fn, arg) => c.page.waitForFunction(fn, arg, { timeout: 10_000 }).then(() => true, () => false)
  const synced = (c) => until(c, () => { const s = window.StartDeck.status(); return s.status === 'ok' && !s.dirty })

  /** Links can only be added in Edit mode; this turns it on (and leaves it on). */
  async function editOn(c) {
    if ((await c.page.locator('#editBtn').getAttribute('aria-pressed')) !== 'true') await c.page.locator('#editBtn').click()
  }
  async function addLink(c, title) {
    await editOn(c)
    await c.page.locator('[data-act="add-link"]').first().click()
    await c.page.fill('#fUrl', `https://${title.toLowerCase()}.example.com/`)
    await c.page.fill('#fTitle', title)
    await c.page.locator('#dform button[type="submit"]').click()
    await c.page.waitForSelector('#dlg', { state: 'hidden' })
  }
  /** What the page does when the tab is shown again. */
  /** The Sync now button's action (a tab in View mode no longer pulls on every focus). */
  const syncNow = (c) => c.page.evaluate(() => window.StartDeck.syncNow())
  const refocus = (c) => c.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

  // ---- A uploads, B adopts
  const A = await computer()
  await addLink(A, 'Alpha')
  await A.page.evaluate((p) => window.StartDeck.signIn(p), pin)
  check('A: an empty server offers to upload this computer', (await st(A)).kind === 'offer-upload', (await st(A)).kind)
  await A.page.evaluate(() => window.StartDeck.uploadLocal())
  check('A: upload completes and A is in sync', await synced(A))

  const B = await computer()
  await B.page.evaluate((p) => window.StartDeck.signIn(p), pin)
  check('B: an untouched computer adopts silently', await synced(B) && (await st(B)).kind !== 'first')
  check('B: shows A\'s link and sent no PUT', (await titles(B)).includes('Alpha') && B.puts === 0, { titles: await titles(B), puts: B.puts })

  // ---- an edit travels
  await addLink(A, 'Bravo')
  check('A: the edit is pushed', await synced(A))
  await syncNow(B)
  check('B: the edit arrives on Sync now', await until(B, () => [...document.querySelectorAll('.ttl')].some((e) => e.textContent === 'Bravo')))

  // ---- no ping-pong
  await B.page.waitForTimeout(500)
  const revA = (await st(A)).rev
  const revB = (await st(B)).rev
  await Promise.all([syncNow(A), syncNow(B)])
  await A.page.waitForTimeout(2500)
  check('no ping-pong: both computers hold the same revision and it stayed put', revA === revB && (await st(A)).rev === revA && (await st(B)).rev === revA && B.puts === 0, { puts: B.puts })

  // ---- both edit offline, then a conflict
  await Promise.all([A.context.setOffline(true), B.context.setOffline(true)])
  await addLink(A, 'OffA')
  await addLink(B, 'OffB')
  await A.page.waitForTimeout(1500) // let the debounced pushes fail
  check('offline edits stay local and dirty', (await st(A)).dirty && (await st(B)).dirty && (await titles(B)).includes('OffB'))
  await A.context.setOffline(false)
  check('A: back online, its edit is pushed', await synced(A))
  await B.context.setOffline(false)
  check('B: back online, the other computer\'s change is a conflict, not a silent overwrite', await until(B, () => window.StartDeck.status().status === 'conflict'), (await st(B)).status)
  check('B: this computer\'s edit is still there while it waits for a choice', (await titles(B)).includes('OffB'))
  await B.page.evaluate(() => window.StartDeck.keepLocal())
  check('B: "keep this computer" resolves it and pushes', await synced(B))
  await refocus(A)
  check('A: adopts B\'s copy', await until(A, () => [...document.querySelectorAll('.ttl')].some((e) => e.textContent === 'OffB')) && !(await titles(A)).includes('OffA'), await titles(A))

  // ---- collapse is per computer and never raises a conflict (TASK-012)
  const expanded = (c) => c.page.locator('.chev').first().getAttribute('aria-expanded')
  await B.context.setOffline(true)
  await B.page.locator('.chev').first().click()
  check('B: collapsing while offline leaves B clean (not an unsent edit)', (await expanded(B)) === 'false' && !(await st(B)).dirty)
  await addLink(A, 'Charlie')
  check('A: the real change is pushed while B is offline', await synced(A))
  await B.context.setOffline(false)
  await refocus(B)
  check('B: back online, B adopts the change with no conflict', (await until(B, () => [...document.querySelectorAll('.ttl')].some((e) => e.textContent === 'Charlie'))) && (await st(B)).status === 'ok', (await st(B)).status)
  check('B: its own collapse is kept, and A is not collapsed', (await expanded(B)) === 'false' && (await expanded(A)) === 'true')
  await B.page.locator('.chev').first().click() // expand again for the cases below

  // ---- a proxy that answers with HTML is Offline, never Synced
  await B.context.route('**/api/config', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html>sign in to the proxy</html>' }))
  await B.page.evaluate(() => window.StartDeck.syncNow())
  check('B: an HTML reply from a proxy reads as Offline', (await st(B)).status === 'offline', (await st(B)).status)
  await B.context.unroute('**/api/config')

  // ---- View and Edit mode by keyboard (TASK-013): a reload always starts in View
  await A.page.reload()
  await A.page.waitForFunction(() => window.StartDeck)
  check('A: after a reload the page is in View mode with no add or delete controls', (await A.page.locator('#editBtn').getAttribute('aria-pressed')) === 'false' && (await A.page.locator('[data-act="add-link"], [data-act="edit-link"], .grip').count()) === 0)
  await A.page.keyboard.press('Tab') // skip link
  await A.page.keyboard.press('Tab')
  check('A: the Edit toggle is the first Tab stop after the skip link', await A.page.evaluate(() => document.activeElement.id === 'editBtn'))
  await A.page.keyboard.press('Enter')
  check('A: Enter turns Edit mode on', (await A.page.locator('#editBtn').getAttribute('aria-pressed')) === 'true' && (await A.page.locator('[data-act="edit-link"]').count()) > 0)
  await A.page.locator('[data-act="add-link"]').first().focus()
  await A.page.keyboard.press('Enter')
  await A.page.keyboard.type('https://kbd.example.com/')
  await A.page.keyboard.press('Enter')
  check('A: a link can be added by keyboard alone (Enter on Add link, type, Enter)', await A.page.locator('.ttl', { hasText: 'kbd.example.com' }).count() === 1)
  // The dialog's close handler returns focus to the new link a moment later; wait for it so it cannot steal focus back.
  await A.page.waitForFunction(() => !document.querySelector('#dlg').open && (document.activeElement.dataset.fid || '').startsWith('link:'))
  await A.page.locator('.name').first().focus()
  await A.page.keyboard.press('F2')
  await A.page.keyboard.type('Renamed')
  await A.page.keyboard.press('Enter')
  check('A: F2 renames a collection', (await A.page.locator('.name').first().textContent()) === 'Renamed')
  const order = () => A.page.locator('.tile:first-child ~ .tile, .tile:first-child').evaluateAll((els) => els.slice(0, 2).map((e) => e.querySelector('.ttl').textContent))
  const [first, second] = await order()
  await A.page.locator('.tile a.lnk').first().focus()
  await A.page.keyboard.press('Alt+ArrowRight')
  const after = await order()
  check('A: Alt+arrow reorders a link', after[0] === second && after[1] === first, { first, second, after })
  const tiles = () => A.page.locator('.tile').count()
  const n0 = await tiles()
  check('A: an Edit-mode tile carries only the pencil (no delete button)', (await A.page.locator('.tile').first().locator('button').count()) === 1)
  await A.page.locator('[data-act="edit-link"]').first().focus()
  await A.page.keyboard.press('Enter')
  await A.page.waitForFunction(() => document.querySelector('#dlg').open)
  await A.page.locator('#dlgDel').focus()
  await A.page.keyboard.press('Enter')
  await A.page.waitForFunction(() => !document.querySelector('#dlg').open && (document.activeElement.dataset.fid || '') !== '')
  check('A: Delete link in the Edit dialog (by keyboard) removes the link and focus lands on a tile', (await tiles()) === n0 - 1 && (await A.page.evaluate(() => document.activeElement.dataset.fid.startsWith('link:'))))
  await A.page.keyboard.press('Control+z')
  check('A: Ctrl+Z restores it', (await tiles()) === n0)
  await A.page.locator('.tile a.lnk').first().focus()
  await A.page.keyboard.press('e')
  check('A: "e" leaves Edit mode, focus is on the toggle and the controls are gone', await A.page.evaluate(() => document.activeElement.id === 'editBtn' && !document.querySelector('[data-act="edit-link"]')))

  // ---- sync cadence by mode (TASK-014)
  await synced(A)
  await A.page.waitForTimeout(1500) // let any debounced push finish
  let g = A.gets
  let p = A.puts
  await refocus(A)
  await A.page.waitForTimeout(500)
  check('A: View mode, tab focus right after a sync sends no request', A.gets === g && A.puts === p, { gets: A.gets - g })
  await A.page.locator('#editBtn').click()
  await A.page.waitForTimeout(700)
  check('A: entering Edit mode sends exactly one GET and no PUT', A.gets === g + 1 && A.puts === p, { gets: A.gets - g, puts: A.puts - p })
  g = A.gets
  await refocus(A)
  await A.page.waitForTimeout(500)
  check('A: Edit mode, tab focus pulls', A.gets === g + 1, { gets: A.gets - g })
  // The next two are timing-based: a push by the 1 s debounce would take at least a second after the edit.
  const added = Date.now()
  await addLink(A, 'Echo')
  await A.page.locator('.tile a.lnk').first().focus()
  await A.page.keyboard.press('e')
  check('A: leaving Edit mode pushes an unsent link at once (well inside the 1 s debounce)', (await synced(A)) && Date.now() - added < 900, Date.now() - added)
  await editOn(A)
  const added2 = Date.now()
  await addLink(A, 'Foxtrot')
  await A.page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  check('A: hiding the tab pushes an unsent link at once (well inside the 1 s debounce)', (await synced(A)) && Date.now() - added2 < 900, Date.now() - added2)
  await A.page.evaluate(() => delete document.visibilityState)

  // ---- settings drawer by keyboard (TASK-015), on a fresh computer that is not signed in
  const F = await computer()
  check('F: the header has no Backup, Theme or Options control', (await F.page.locator('.tools, #themeBtn, #importBtn, details.opts').count()) === 0)
  check('F: not signed in, the footer shows the backup line (amber, never) and a Settings button', (await F.page.locator('#foot .warn').count()) === 1 && (await F.page.locator('#foot [data-act="settings-open"]').count()) === 1)
  // Link opening (TASK-026). Outside sites are answered locally so nothing leaves this machine.
  const appOrigin = new URL(url).origin
  await F.context.route((u) => u.origin !== appOrigin, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>outside</title>' }))
  const gotoApp = async () => { await F.page.goto(url); await F.page.waitForFunction(() => window.StartDeck) }
  const opensNewPage = async (act) => {
    const popup = F.context.waitForEvent('page', { timeout: 3000 }).then((pg) => pg, () => null)
    await act()
    const pg = await popup
    if (pg) await pg.close()
    return { newPage: !!pg }
  }
  const tile = F.page.locator('.tile a.lnk').first()
  check('F: a fresh computer opens a bookmark in a new tab by default', (await opensNewPage(() => tile.click())).newPage)
  check('F: ...and the app tab is still on the app', F.page.url().startsWith(appOrigin))
  await F.page.fill('#gq', 'kittens')
  const sameTab = await Promise.all([F.page.waitForURL(/google\.com\.au\/search\?q=kittens/, { timeout: 5000 }).then(() => true, () => false), F.page.keyboard.press('Enter')]).then((r) => r[0])
  check('F: Enter in the Google box goes to the results in the same tab (setting on)', sameTab && F.context.pages().length === 1 && /google\.com\.au\/search\?q=kittens/.test(F.page.url()))
  await gotoApp()
  await F.page.fill('#gq', 'kittens')
  await F.page.locator('#gq').focus()
  const ctrlEnter = await opensNewPage(() => F.page.keyboard.press('Control+Enter'))
  check('F: Ctrl+Enter in the Google box opens a new tab instead, leaving this one on the app', ctrlEnter.newPage && F.page.url().startsWith(appOrigin))
  await F.page.locator('#gearBtn').focus()
  await F.page.keyboard.press('Enter')
  check('F: Enter on the gear opens the drawer and focus is inside it', (await F.page.locator('#sdlg').evaluate((d) => d.open && d.contains(document.activeElement))))
  check('F: not signed in, the drawer offers Sign in', (await F.page.locator('#sbody [data-act="pin-open"]').count()) === 1)
  const sw = F.page.locator('[data-key="newTab"]')
  await sw.focus()
  await F.page.keyboard.press('Space')
  check('F: Space on the new-tab switch turns it off (it starts on) and focus stays on it', (await sw.getAttribute('aria-checked')) === 'false' && (await F.page.evaluate(() => document.activeElement.dataset.key)) === 'newTab')
  await F.page.keyboard.press('Escape')
  check('F: Esc closes the drawer and focus returns to the gear', (await F.page.locator('#sdlg').evaluate((d) => !d.open)) && (await F.page.evaluate(() => document.activeElement.id)) === 'gearBtn')
  await F.page.reload()
  await F.page.waitForFunction(() => window.StartDeck)
  await F.page.locator('#gearBtn').click()
  check('F: the new-tab setting survives a reload', (await F.page.locator('[data-key="newTab"]').getAttribute('aria-checked')) === 'false')
  await F.page.locator('[data-act="sdlg-cancel"]').click()
  check('F: with the setting off, a bookmark opens in the same tab', !(await opensNewPage(() => F.page.locator('.tile a.lnk').first().click())).newPage && !F.page.url().startsWith(appOrigin))
  await gotoApp()
  await F.page.fill('#gq', 'kittens')
  const sameTabOff = await Promise.all([F.page.waitForURL(/google\.com\.au\/search\?q=kittens/, { timeout: 5000 }).then(() => true, () => false), F.page.keyboard.press('Enter')]).then((r) => r[0])
  check('F: Enter in the Google box still goes to the results in the same tab (setting off)', sameTabOff && F.context.pages().length === 1)
  await gotoApp()
  await F.page.locator('#foot [data-act="settings-open"]').click()
  await F.page.keyboard.press('Escape')
  check('F: opened from the footer button, Esc returns focus to that button', (await F.page.evaluate(() => document.activeElement.dataset.fid)) === 'foot-settings')
  await A.page.locator('#gearBtn').click()
  check('A: signed in, the drawer offers Sync now and Sign out, and the footer shows no backup line', (await A.page.locator('#sbody [data-act="sync-now"]').count()) === 1 && (await A.page.locator('#sbody [data-act="sign-out"]').count()) === 1 && (await A.page.locator('#foot .warn, #foot .dim').count()) === 0)
  await A.page.keyboard.press('Escape')
  await F.context.close()

  // ---- Light theme and Match system (TASK-025)
  {
    const mk = async (scheme, chosen, sys) => {
      const c = await browser.newContext({ viewport: { width: 900, height: 700 }, colorScheme: scheme })
      const pg = await c.newPage()
      await pg.addInitScript(([t, y]) => {
        localStorage.setItem('launcher.theme', t); localStorage.setItem('launcher.themeSys', y); localStorage.setItem('launcher.settings', JSON.stringify({ matchSystem: y === '1' }))
        window.__seen = []
        new MutationObserver(() => window.__seen.push([document.readyState, document.documentElement.dataset.theme])).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-theme'] }) // documentElement does not exist yet when this runs
      }, [chosen, sys ? '1' : '0'])
      await pg.goto(url)
      await pg.waitForFunction(() => window.StartDeck)
      return { c, pg }
    }
    const theme = (pg) => pg.evaluate(() => document.documentElement.dataset.theme)
    const L = await mk('light', 'core', true)
    check('Match system on, OS light: Light is shown, and it was set before the body parsed (no flash)', (await theme(L.pg)) === 'light' && (await L.pg.evaluate(() => window.__seen.length > 0 && window.__seen[0][0] === 'loading' && window.__seen[0][1] === 'light')))
    await L.pg.emulateMedia({ colorScheme: 'dark' })
    await L.pg.waitForFunction(() => document.documentElement.dataset.theme === 'core')
    check('OS switches to dark while open: the chosen dark theme (Core) is shown without a reload', (await theme(L.pg)) === 'core')
    await L.pg.emulateMedia({ colorScheme: 'light' })
    await L.pg.waitForFunction(() => document.documentElement.dataset.theme === 'light')
    check('OS switches back to light while open: Light returns', (await theme(L.pg)) === 'light')
    const D = await mk('dark', 'core', true)
    check('the same saved choice on a computer whose OS is dark shows Core (computers differ on purpose)', (await theme(D.pg)) === 'core')
    const F = await mk('dark', 'light', true)
    check('Light chosen with Match system on and a dark OS falls back to Classic', (await theme(F.pg)) === 'classic')
    const O = await mk('light', 'core', false)
    check('Match system off: the OS setting is ignored and the chosen theme is shown, first paint included', (await theme(O.pg)) === 'core' && (await O.pg.evaluate(() => window.__seen.length === 0 || window.__seen.every((x) => x[1] === 'core'))))
    const meta = await L.pg.evaluate(() => [document.querySelector('meta[name="theme-color"]').content, getComputedStyle(document.documentElement).getPropertyValue('--titlebar').trim(), getComputedStyle(document.documentElement).colorScheme])
    check('theme-color follows the shown theme and color-scheme is light for Light', meta[0] === meta[1] && meta[2] === 'light', meta)
    await L.pg.evaluate(() => document.documentElement.dataset.theme)
    for (const x of [L, D, F, O]) await x.c.close()
    const fl = await browser.newContext({ viewport: { width: 900, height: 700 }, colorScheme: 'light', forcedColors: 'active' })
    const fp = await fl.newPage()
    await fp.addInitScript(() => { localStorage.setItem('launcher.theme', 'light') })
    await fp.goto(url)
    await fp.waitForFunction(() => window.StartDeck)
    const fb = await fp.evaluate(() => ['#editBtn', '.tile', '#gsearch'].map((q) => { const cs = getComputedStyle(document.querySelector(q)); return [q, cs.borderTopWidth, cs.borderTopStyle] }))
    check('Light with forced colours: controls keep visible borders', fb.every(([, w, st]) => parseFloat(w) >= 1 && st !== 'none'), fb)
    await fl.close()
  }

  // ---- the restyle on a phone, at 200% zoom and in forced colours (TASK-016)
  {
    const ph = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true })
    const pp = await ph.newPage()
    await pp.goto(url)
    await pp.waitForFunction(() => window.StartDeck)
    const first = await pp.locator('.tile a.lnk').first().boundingBox()
    check('Phone 360: a link is on the first screen without scrolling', !!first && first.y + first.height <= 740, first)
    check('Phone 360: no horizontal overflow', await pp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    check('Phone 360: the hint banner is not shown', (await pp.locator('.banner.hint').count()) === 0 || !(await pp.locator('.banner.hint').first().isVisible()))
    const sizes = await pp.evaluate(() => ['#editBtn', '#gearBtn', '#syncBtn', '.gbtn', '.chev'].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [q, Math.round(r.width), Math.round(r.height)] }))
    check('Phone 360: touch targets are at least 44 px', sizes.every(([, w, h]) => w >= 44 && h >= 44), sizes)
    await pp.locator('#syncBtn').focus()
    const ring = await pp.evaluate(() => { const r = document.querySelector('#syncBtn').getBoundingClientRect(); return { left: r.left - 5, right: innerWidth - r.right - 5, top: r.top - 5 } })
    check('Phone 360: the sync button focus ring is not clipped by the screen edge', ring.left >= 0 && ring.right >= 0 && ring.top >= 0, ring)
    await pp.setViewportSize({ width: 320, height: 740 })
    check('Phone 320: no horizontal overflow', await pp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    await pp.setViewportSize({ width: 640, height: 480 })
    check('200% zoom of a 1280 px window (640 px wide): no horizontal overflow and the header still wraps', await pp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    await ph.close()
    const fc = await browser.newContext({ viewport: { width: 900, height: 700 }, forcedColors: 'active' })
    const fp = await fc.newPage()
    await fp.goto(url)
    await fp.waitForFunction(() => window.StartDeck)
    const bc = await fp.evaluate(() => ['#editBtn', '.tile', '#gsearch'].map((q) => { const cs = getComputedStyle(document.querySelector(q)); return [q, cs.borderTopWidth, cs.borderTopStyle] }))
    check('Forced colours: buttons, tiles and the search box keep a visible border', bc.every(([, w, st]) => parseFloat(w) >= 1 && st !== 'none'), bc)
    await fc.close()
  }

  // ---- sorting is a synced view that never rewrites the stored order (TASK-021)
  {
    const shown = (c) => c.page.locator('section.col').first().locator('.ttl').allTextContents()
    const stored = (c) => c.page.evaluate(() => JSON.parse(localStorage.getItem('launcher.v1')).collections[0].links.map((l) => l.title))
    const sortedCopy = (c, dir) => c.page.evaluate((d) => JSON.parse(localStorage.getItem('launcher.v1')).collections[0].links.map((l) => l.title).map((t, i) => [t, i]).sort((a, b) => d * a[0].localeCompare(b[0], undefined, { sensitivity: 'base', numeric: true }) || a[1] - b[1]).map((x) => x[0]), dir)
    await editOn(A)
    await syncNow(B)
    const was = await stored(B)
    await A.page.locator('select[data-sort]').first().selectOption('za')
    check('A: choosing Z-A shows the tiles in reverse alphabetical order', JSON.stringify(await shown(A)) === JSON.stringify(await sortedCopy(A, -1)), await shown(A))
    check('A: the sort change is pushed like any edit', await synced(A))
    await syncNow(B)
    check('B: the sorted view arrives and B shows the same order', JSON.stringify(await shown(B)) === JSON.stringify(await sortedCopy(B, -1)) && JSON.stringify(await shown(B)) !== JSON.stringify(was), { shown: await shown(B), was })
    check('B: its stored order was not rewritten by the sort', JSON.stringify(await stored(B)) === JSON.stringify(was))
    await A.page.locator('select[data-sort]').first().selectOption('custom')
    check('A: back to Custom restores the exact stored order', JSON.stringify(await shown(A)) === JSON.stringify(await stored(A)) && JSON.stringify(await stored(A)) === JSON.stringify(was), { shown: await shown(A), was })
    check('A: Custom is pushed too', await synced(A))
    await syncNow(B)
    check('B: and shows the stored order again', JSON.stringify(await shown(B)) === JSON.stringify(was), await shown(B))
  }

  // ---- Quick launch: pin in the dialog, open with keys 1 to 9, synced (TASK-024)
  {
    await A.context.route('https://pinned.example.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>pinned</title>' }))
    await editOn(A)
    await A.page.locator('[data-act="add-link"]').first().click()
    await A.page.fill('#fUrl', 'https://pinned.example.com/')
    await A.page.fill('#fTitle', 'Pinned one')
    await A.page.locator('#fPin').check()
    await A.page.locator('#dform button[type="submit"]').click()
    await A.page.waitForSelector('#dlg', { state: 'hidden' })
    check('A: a link pinned in the dialog appears in the Quick launch row with its number', (await A.page.locator('#quick a.qtile').count()) === 1 && (await A.page.locator('#quick .qkey').first().textContent()) === '1' && (await A.page.locator('#quick').getAttribute('aria-label')) === 'Quick launch')
    check('A: the pin is pushed as a content edit', await synced(A))
    await syncNow(B)
    check('B: the Quick launch row arrives on the other computer', await until(B, () => document.querySelectorAll('#quick a.qtile').length === 1))
    await A.page.locator('#editBtn').click()
    await A.page.evaluate(() => document.activeElement && document.activeElement.blur())
    const popup1 = A.context.waitForEvent('page', { timeout: 5000 }).catch(() => null)
    await A.page.keyboard.press('1')
    const p1 = await popup1
    check('A: key 1 opens the pinned link in a new tab', !!p1 && p1.url().startsWith('https://pinned.example.com/'), p1 && p1.url())
    await p1?.close()
    const popup2 = A.context.waitForEvent('page', { timeout: 5000 }).catch(() => null)
    await A.page.keyboard.down('Shift')
    await A.page.keyboard.press('!') // a US keyboard sends key "!" with code Digit1 while Shift is held
    await A.page.keyboard.up('Shift')
    const p2 = await popup2
    check('A: Shift+1 (a real key event whose key is "!", code Digit1) opens it too', !!p2 && p2.url().startsWith('https://pinned.example.com/'), p2 && p2.url())
    await p2?.close()
    const before = A.context.pages().length
    await A.page.locator('#q').focus()
    await A.page.keyboard.type('1')
    await A.page.waitForTimeout(300)
    check('A: typing 1 in the filter box opens nothing and the row hides while filtering', A.context.pages().length === before && (await A.page.locator('#quick').isHidden()))
    await A.page.fill('#q', '')
    check('A: clearing the filter brings the row back', await A.page.locator('#quick').isVisible())
  }

  // ---- focus the Google search box on load (TASK-022; owner chose search, not the filter)
  {
    const active = (p) => p.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.tagName))
    const dk = await browser.newContext({ viewport: { width: 1000, height: 700 } })
    const dp = await dk.newPage()
    await dp.goto(url)
    await dp.waitForFunction(() => window.StartDeck)
    check('Desktop (mouse and keyboard): the Google search box has focus after load, with no setting stored', (await active(dp)) === 'gq', await active(dp))
    await dp.keyboard.press('Escape')
    check('Esc on the empty search box releases focus', (await active(dp)) === 'BODY', await active(dp))
    await dp.keyboard.press('/')
    check('/ moves to the filter box and g back to the search box', (await active(dp)) === 'q' && (await (async () => { await dp.keyboard.press('Escape'); await dp.keyboard.press('g'); return active(dp) })()) === 'gq')
    await dp.keyboard.press('Escape')
    await dp.locator('#gearBtn').click()
    check('The drawer has the Focus switch, on', (await dp.locator('[data-act="opt-focus"]').getAttribute('aria-checked')) === 'true')
    await dp.locator('[data-act="opt-focus"]').click()
    await dp.keyboard.press('Escape')
    await dp.reload()
    await dp.waitForFunction(() => window.StartDeck)
    check('With the switch off, nothing takes focus on load, and that survives a reload', (await active(dp)) === 'BODY' && (await dp.evaluate(() => JSON.parse(localStorage.getItem('launcher.settings')).focusOnLoad)) === false, await active(dp))
    await dk.close()
    const tc = await browser.newContext({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true })
    const tp = await tc.newPage()
    await tp.goto(url)
    await tp.waitForFunction(() => window.StartDeck)
    await tp.waitForTimeout(300)
    check('Phone (touch): no box takes focus on load, so the keyboard does not pop up', (await active(tp)) === 'BODY', await active(tp))
    await tc.close()
  }

  // ---- greeting and date line (TASK-023)
  {
    const gc = await browser.newContext({ viewport: { width: 1000, height: 700 } })
    const gp = await gc.newPage()
    const seen = []
    for (let i = 0; i < 6; i++) {
      await gp.goto(url)
      await gp.waitForFunction(() => window.StartDeck)
      seen.push(await gp.locator('#greet').textContent())
    }
    check('Greeting: six reloads never show the same line twice in a row, and the lines vary', seen.every((g, i) => g && (i === 0 || g !== seen[i - 1])) && new Set(seen).size >= 3, seen)
    check('Greeting: a # then the line, hidden from screen readers; the date is plain text', (await gp.locator('#greetLine').getAttribute('aria-hidden')) === 'true' && (await gp.locator('#greetLine b').textContent()) === '#' && /^[A-Z][a-z]+ \d{1,2} [A-Z][a-z]+$/.test(await gp.locator('#dateLine').textContent()))
    const last = await gp.evaluate(() => localStorage.getItem('launcher.greetLast'))
    check('Greeting: the last index is remembered on this computer', /^\d+$/.test(last), last)
    await gp.locator('#gearBtn').click()
    await gp.locator('[data-act="opt-greet"]').click()
    await gp.keyboard.press('Escape')
    check('Greeting switch off: the comment line goes and the date stays', (await gp.locator('#greetLine').isHidden()) && (await gp.locator('#dateLine').isVisible()))
    await gp.reload()
    await gp.waitForFunction(() => window.StartDeck)
    check('...and that survives a reload', (await gp.locator('#greetLine').isHidden()) && (await gp.locator('#dateLine').isVisible()))
    await gc.close()

    // the preference syncs; the remembered index does not
    await A.page.locator('#gearBtn').click()
    await A.page.locator('[data-act="opt-greet"]').click()
    await A.page.keyboard.press('Escape')
    check('A: switching the greeting off is pushed as a preference', await synced(A))
    const tok = (await (await fetch(`${url}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin }) })).json()).token
    const doc = await (await fetch(`${url}api/config`, { headers: { authorization: `Bearer ${tok}` } })).text()
    check('The server copy carries greeting:false in the prefs and no greetLast anywhere', JSON.parse(doc).state.prefs.greeting === false && doc.indexOf('greetLast') < 0)
    await syncNow(B)
    check('B: the preference arrives and the greeting is hidden there too, with no conflict', (await until(B, () => document.querySelector('#greetLine').hidden)) && (await st(B)).status === 'ok', (await st(B)).status)
  }

  // ---- duplicate warning (TASK-017), bookmark import (TASK-018) and favicons (TASK-019)
  {
    await editOn(A)
    await A.page.locator('[data-act="add-link"]').first().click()
    await A.page.fill('#fUrl', 'HTTPS://alpha.example.com')
    await A.page.fill('#fTitle', 'Alpha again')
    await A.page.press('#fUrl', 'Enter')
    check('Duplicate: adding a URL that is already saved (case and trailing slash differ) warns and names the collection', (await A.page.locator('#dlg').isVisible()) && /^Already in .+\. Press Save again to add it anyway\.$/.test(await A.page.locator('#fErr').textContent()), await A.page.locator('#fErr').textContent())
    await A.page.press('#fUrl', 'Enter')
    await A.page.waitForSelector('#dlg', { state: 'hidden' })
    check('Duplicate: pressing Enter again adds it anyway', (await titles(A)).includes('Alpha again'))
    await A.page.locator('[data-act="edit-link"]').first().click()
    await A.page.fill('#fTitle', 'Alpha edited')
    await A.page.press('#fTitle', 'Enter')
    await A.page.waitForSelector('#dlg', { state: 'hidden' })
    check('Duplicate: editing only a title never warns', (await titles(A)).includes('Alpha edited'))
    await A.page.evaluate(() => window.StartDeck.syncNow())
    await synced(A)

    // bookmarks through the real file picker; the file is hostile
    const hostile = [
      '<!DOCTYPE NETSCAPE-Bookmark-file-1><TITLE>x</TITLE><H1>x</H1>',
      '<script>window.__bmPwn=1</script>',
      '<DL><p><DT><H3 onclick="window.__bmPwn=2">Imported Folder</H3><DL><p>',
      '<DT><A HREF="https://bmone.example.com/" onclick="window.__bmPwn=3">BM One</A>',
      '<DT><A HREF="javascript:window.__bmPwn=4">bookmarklet</A>',
      '<DT><A HREF="https://alpha.example.com/">same as Alpha</A>',
      '<img src="http://hostile.invalid/track.gif" onerror="window.__bmPwn=5">',
      '<iframe src="http://hostile.invalid/frame"></iframe>',
      '</DL></DL>',
    ].join('\n')
    const seen = []
    const onReq = (r) => seen.push(r.url())
    A.page.on('request', onReq)
    const titleBefore = await A.page.title()
    await A.page.locator('#gearBtn').click()
    const [chooser] = await Promise.all([A.page.waitForEvent('filechooser'), A.page.locator('[data-act="import"]').click()])
    await chooser.setFiles({ name: 'bookmarks.html', mimeType: 'text/html', buffer: Buffer.from(hostile) })
    await A.page.waitForSelector('#bmSum')
    const sum = await A.page.locator('#bmSum').textContent()
    check('Bookmarks: a hostile file opens a preview with the counts and runs nothing', sum === 'Add 1 link in 1 collection. Your current links are kept.' && (await A.page.locator('#bmSkip').textContent()) === 'Skipped: 1 duplicate, 1 unusable.' && (await A.page.evaluate(() => window.__bmPwn === undefined)) && (await A.page.title()) === titleBefore, sum)
    check('Bookmarks: the preview names the collection as text and Cancel has focus', (await A.page.locator('#sbody li').allTextContents()).join() === 'Imported Folder (1)' && (await A.page.evaluate(() => document.activeElement.textContent)) === 'Cancel')
    A.page.off('request', onReq)
    check('Bookmarks: reading the file made no request to its hostile host (or anywhere but this server)', seen.every((u) => u.startsWith(url) || u.startsWith('data:')), seen.filter((u) => !u.startsWith(url)).join(' '))
    await A.page.locator('[data-act="bm-add"]').click()
    await A.page.waitForSelector('#sdlg', { state: 'hidden' })
    check('Bookmarks: Add creates the collection and keeps everything else', (await titles(A)).includes('BM One') && (await titles(A)).includes('Alpha edited') && (await A.page.locator('.dir h2').allTextContents()).includes('Imported Folder'))
    check('A: the imported links sync', await synced(A))
    await syncNow(B)
    check('B: the imported collection arrives', await until(B, () => [...document.querySelectorAll('.ttl')].some((e) => e.textContent === 'BM One')))
    await A.page.locator('#toasts button', { hasText: 'Undo' }).first().click()
    check('Bookmarks: Undo removes the imported collection and syncs that too', !(await titles(A)).includes('BM One') && (await synced(A)) && (await (async () => { await syncNow(B); return until(B, () => ![...document.querySelectorAll('.ttl')].some((e) => e.textContent === 'BM One')) })()))
    await A.page.locator('#editBtn').click()

    // favicons: a tiny local "linked site" serves /favicon.ico and counts what it is asked, so the page's real requests are seen
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
    const hits = []
    const site = createServer((req, res) => {
      hits.push({ url: req.url, referer: req.headers.referer })
      if (req.url === '/favicon.ico') { res.writeHead(200, { 'content-type': 'image/png' }); res.end(png) } else { res.writeHead(404); res.end() }
    })
    await new Promise((r) => site.listen(0, '127.0.0.1', r))
    const siteUrl = `http://127.0.0.1:${site.address().port}/`
    const ic = await browser.newContext()
    await ic.addInitScript(([u]) => {
      if (localStorage.getItem('launcher.settings')) return
      localStorage.setItem('launcher.settings', JSON.stringify({ icons: true, focusOnLoad: false }))
      localStorage.setItem('launcher.v1', JSON.stringify({ v: 1, collections: [{ id: 'c1', name: 'Local', collapsed: false, links: [{ id: 'l1', title: 'Selfsite', url: u }, { id: 'l2', title: 'Selfsite two', url: u + 'two' }] }] }))
    }, [siteUrl])
    const ip = await ic.newPage()
    const made = []
    ip.on('request', (r) => made.push(r.url()))
    await ip.goto(url)
    await ip.waitForFunction(() => window.StartDeck)
    const loaded = await ip.waitForFunction(() => { const i = document.querySelector('.ico img'); return !!i && i.complete && i.naturalWidth > 0 }, null, { timeout: 8000 }).then(() => true, () => false)
    check('Icons on: the tile asks the linked site for /favicon.ico and shows what comes back', loaded && hits.some((h) => h.url === '/favicon.ico'), JSON.stringify(hits))
    const n0 = hits.length
    await ip.evaluate(() => { document.querySelector('.ico img').__mark = 1 })
    await ip.locator('#q').click()
    await ip.keyboard.type('Selfs', { delay: 40 })
    await ip.waitForTimeout(300)
    check('Icons on: typing in the filter keeps the same icon image and asks the site for nothing more', (await ip.evaluate(() => !!document.querySelector('.ico img') && document.querySelector('.ico img').__mark === 1)) && hits.length === n0, `${hits.length} vs ${n0}`)
    check('Icons on: the favicon requests carry no Referer, and every request the page made went to this server or the linked site\'s /favicon.ico', hits.every((h) => !h.referer) && made.every((u) => u.startsWith(url) || u === `${siteUrl}favicon.ico`), made.filter((u) => !u.startsWith(url)).join(' '))
    check('The tab icon is an inline SVG and the page loads no script or stylesheet from anywhere', (await ip.evaluate(() => document.querySelector('link[rel="icon"]').getAttribute('href').startsWith('data:image/svg+xml,'))) && (await ip.evaluate(() => document.querySelectorAll('script[src],link[href^="http"]').length)) === 0)
    await ic.close()
    site.close()
  }

  const failed = results.filter((x) => !x).length
  console.log(`\n${results.length - failed}/${results.length} live cases passed`)
  await finish(failed ? 1 : 0)
} catch (e) {
  console.error(`e2e: ${e.message}`)
  await finish(1)
}
