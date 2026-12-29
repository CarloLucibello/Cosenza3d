import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'
import { unzipSync } from 'fflate'
import { createServer } from 'vite'
import { verificaManifesto } from '../scripts/serie/analisi.mjs'
import { launch } from '../scripts/browser.mjs'

const api = 'http://127.0.0.1:4711'
const siteKey = '1x00000000000000000000AA'
process.env.VITE_SUPABASE_URL = api
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_revisione_collaudo'
process.env.VITE_SUPABASE_PROVIDERS = 'google,facebook'

async function serve(port) {
  const server = await createServer({ server: { host: '127.0.0.1', port, strictPort: false } })
  await server.listen()
  return { server, site: new URL(server.resolvedUrls.local[0]) }
}
process.env.VITE_TURNSTILE_SITE_KEY = siteKey
const protectedSite = await serve(4712)
delete process.env.VITE_TURNSTILE_SITE_KEY
const plainSite = await serve(4713)
const browser = await launch()
const captures = process.env.REVISIONE_CATTURE
if (captures) mkdirSync(captures, { recursive: true })

const reviewer = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const author = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const functions = '/functions/v1/contributi'
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const building = '7d2599c1529f44d0-0:1'

function jpeg(color) {
  const canvas = createCanvas(640, 480)
  const context = canvas.getContext('2d')
  context.fillStyle = color
  context.fillRect(0, 0, 640, 480)
  return canvas.toBuffer('image/jpeg')
}
const colors = ['#668066', '#85694a', '#58768a', '#7a5f7d']
const originals = new Map()
const copies = new Map()

function contributions() {
  const base = { fonte: null, riferimento: null, modo: null, edificio: null, vista: null, a_piedi: false, credito: null, usate: 0 }
  const photos = (first, count) => Array.from({ length: count }, (_, index) => {
    copies.set(uuid(first + index), jpeg(colors[index % colors.length]))
    originals.set(uuid(first + index), Buffer.from('originale ' + (first + index)))
    return uuid(first + index)
  })
  return [
    { ...base, id: uuid(1), codice: 'C3D-6E04C968', tipo: 'foto', stato: 'ricevuto', luogo: 'Corso Mazzini 12', descrizione: 'Dal marciapiede, sera.',
      riferimento: 'citta-2000_negozi-g22', modo: 'galleria', edificio: building, vista: [-301.6, 233, -578.8, 84.7, -6], a_piedi: true,
      creato_il: '2026-12-28T14:03:00Z', credito: 'Autrice fittizia', foto: photos(100, 3), usate: 1 },
    { ...base, id: uuid(2), codice: 'C3D-11111111', tipo: 'foto', stato: 'in_revisione', luogo: 'Via Isonzo', descrizione: null,
      riferimento: 'settore-d1', modo: 'palazzo', creato_il: '2026-12-28T10:00:00Z', credito: 'Altro autore', foto: photos(200, 1) },
    { ...base, id: uuid(3), codice: 'C3D-22222222', tipo: 'ricostruzione', stato: 'ricevuto', luogo: 'Piazza Bilotti', descrizione: 'Manca il lampione.',
      fonte: 'https://example.org/fonte', creato_il: '2026-12-27T09:00:00Z', foto: [] },
    { ...base, id: uuid(4), codice: 'C3D-33333333', tipo: 'suggerimento', stato: 'approvato', luogo: null, descrizione: 'Già fatto.',
      creato_il: '2026-12-26T09:00:00Z', foto: [] },
  ]
}

async function login(page, id) {
  await page.addInitScript(id => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify({
      access_token: id, refresh_token: 'collaudo', expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id, email: 'collaudo@example.com', app_metadata: {}, user_metadata: {}, aud: 'authenticated' },
    }))
  }, id)
}

async function run(name, options) {
  const context = await browser.newContext(options)
  const errors = []
  const press = locator => options.hasTouch ? locator.tap() : locator.click()
  const shot = async (page, label) => {
    if (!captures) return
    await page.waitForTimeout(400)
    await page.screenshot({ path: `${captures}/${name}-${label}.png`, fullPage: true })
  }
  context.on('page', opened => {
    opened.setDefaultTimeout(12_000)
    opened.on('pageerror', error => errors.push(error.message))
    opened.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text()) })
  })
  await context.addInitScript(() => {
    const created = new Map()
    const create = URL.createObjectURL
    const revoke = URL.revokeObjectURL
    URL.createObjectURL = blob => { const url = create.call(URL, blob); created.set(url, blob.type); return url }
    URL.revokeObjectURL = url => { created.delete(url); revoke.call(URL, url) }
    window.liveBlobs = type => [...created.values()].filter(value => value === type).length
  })

  let items = contributions()
  let archive = { byte: 41_000_000_000, limite: 50_000_000_000 }
  let listCalls = []
  let photoCalls = []
  let changes = []
  let pageSize = 2
  let held = null
  let heldList = false
  const auth = []
  const cloudflare = []
  const unexpected = []
  const historyQueries = []
  let scriptBody = ''
  let scriptMode = 'ok'
  const cors = request => ({
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, HEAD, OPTIONS',
    'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? '*',
    'access-control-expose-headers': 'content-range',
  })
  const json = (route, status, body, headers = {}) => route.fulfill({
    status, headers: { ...cors(route.request()), ...headers }, contentType: 'application/json', body: JSON.stringify(body),
  })

  await context.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === protectedSite.site.origin || url.origin === plainSite.site.origin) return route.continue()
    if (url.hostname === 'challenges.cloudflare.com') {
      cloudflare.push(url.href)
      assert.equal(url.pathname, '/turnstile/v0/api.js')
      assert.equal(url.searchParams.get('render'), 'explicit')
      if (scriptMode === 'blocked') return route.abort('failed')
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: scriptBody })
    }
    assert.equal(url.origin, api, 'Il collaudo usa solo servizi fittizi su loopback')
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors(request) })
    const user = request.headers().authorization?.slice('Bearer '.length)
    const body = request.method() === 'POST' ? request.postDataJSON() : null

    if (url.pathname === '/auth/v1/otp' || url.pathname === '/auth/v1/verify') {
      auth.push([url.pathname.split('/').at(-1), body])
      return url.pathname.endsWith('/otp') ? json(route, 200, {})
        : json(route, 400, { code: 400, error_code: 'otp_expired', msg: 'Token has expired or is invalid' })
    }
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers: cors(request) })
    if (url.pathname === '/rest/v1/profili') return json(route, 200, [{ nome: 'Pseudonimo', link: null }])
    if (url.pathname === '/rest/v1/foto') return route.fulfill({ status: 200, headers: { ...cors(request), 'content-range': '*/2' } })
    if (url.pathname === '/rest/v1/contributi') {
      historyQueries.push(url.searchParams.get('select'))
      return json(route, 200, [
        { codice: 'C3D-AAAAAAAA', tipo: 'foto', stato: 'ricevuto', luogo: 'Cosenza · Galleria · ' + building, descrizione: null, vista: null,
          a_piedi: false, creato_il: '2026-12-28T10:00:00Z', modo: 'galleria', edificio: building, foto: [{ ordine: 1 }, { ordine: 2 }, { ordine: 3 }] },
        { codice: 'C3D-BBBBBBBB', tipo: 'foto', stato: 'approvato', luogo: 'Corso Mazzini 12', descrizione: null, vista: null,
          a_piedi: false, creato_il: '2026-12-27T10:00:00Z', modo: 'palazzo', edificio: building, foto: [{ ordine: 1 }] },
        { codice: 'C3D-CCCCCCCC', tipo: 'suggerimento', stato: 'ricevuto', luogo: null, descrizione: 'Un’idea.', vista: null,
          a_piedi: false, creato_il: '2026-12-26T10:00:00Z', modo: null, edificio: null, foto: [] },
      ])
    }
    if (url.pathname.startsWith('/archivio/')) {
      const [, , version, id] = url.pathname.split('/')
      return route.fulfill({ status: 200, headers: cors(request), contentType: version === 'originale' ? 'image/heic' : 'image/jpeg',
        body: version === 'originale' ? originals.get(id) : copies.get(id) })
    }
    if (url.pathname.startsWith(functions)) {
      const path = url.pathname.slice(functions.length)
      if (path === '/revisione/elenco') {
        listCalls.push(body)
        if (heldList) await new Promise(() => {})
        if (user !== reviewer) return json(route, 403, { errore: 'Questo account non è abilitato alla revisione.' })
        const wanted = items.filter(item => body.stati.includes(item.stato) && (!body.prima_di || item.creato_il < body.prima_di))
        const page = wanted.slice(0, pageSize)
        return json(route, 200, { contributi: page, altri: wanted.length > page.length, archivio: archive })
      }
      if (path === '/revisione/stato') {
        assert.equal(user, reviewer)
        changes.push(body)
        const item = items.find(entry => entry.id === body.id)
        item.stato = body.stato
        return json(route, 200, { id: item.id, stato: item.stato })
      }
      if (path === '/revisione') {
        assert.equal(user, reviewer)
        photoCalls.push(body)
        if (held === body.id) await new Promise(() => {})
        const item = items.find(entry => entry.foto.includes(body.id))
        const index = item.foto.indexOf(body.id)
        const file = { url: `${api}/archivio/${body.versione}/${body.id}`, nome: body.id + (body.versione === 'originale' ? '.heic' : '.jpg') }
        if (item.modo) {
          file.metadati = {
            serie: { id: item.id, modo: item.modo, edificio: item.edificio, misure: 'Portone 2,42 m', scatti: item.foto },
            foto: { id: body.id, ordine: index + 1, ruolo: 'rilievo', larghezza: 640, altezza: 480, scattata_il: '2026-12-28' },
          }
        }
        return json(route, 200, file)
      }
    }
    unexpected.push(request.method() + ' ' + url.pathname)
    return json(route, 404, {})
  })
  const cardOf = (page, text) => page.locator('#review-list > li', { hasText: text })
  const gate = (page, selector, text) => page.locator(selector).filter({ hasText: text }).waitFor()
  const stay = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'La pagina esce dallo schermo')

  // Turnstile: the script loads on first use, one token per code, nothing sent to Cloudflare when it is off.
  scriptBody = `window.turnstile = (() => {
    let count = 0
    const state = window.turnstileState = { options: null, resets: 0, removed: 0 }
    const issue = () => setTimeout(() => state.options.callback('token-' + ++count), 20)
    return {
      render(container, options) { state.options = options; issue(); return 'widget' },
      reset() { state.resets++; issue() },
      remove() { state.removed++ },
    }
  })()`
  let page = await context.newPage()
  await page.goto(new URL('account.html', protectedSite.site).href)
  await page.locator('#login-email').waitFor()
  assert.equal(cloudflare.length, 0, 'Cloudflare non si contatta prima di usare il modulo email')
  await page.locator('#login-email').fill('collaudo@example.com')
  await page.waitForFunction(() => window.turnstileState?.options)
  assert.deepEqual(await page.evaluate(() => {
    const { sitekey, language, appearance } = window.turnstileState.options
    return { sitekey, language, appearance }
  }), { sitekey: siteKey, language: 'it', appearance: 'interaction-only' })
  await press(page.locator('#request-otp'))
  await gate(page, '#account-status', 'Codice inviato')
  await page.locator('#login-otp').fill('123456')
  await press(page.locator('#otp-form button'))
  await gate(page, '#account-status', 'non è valido')
  await press(page.locator('#request-otp'))
  await page.waitForFunction(() => window.turnstileState.resets === 2)
  await gate(page, '#account-status', 'Codice inviato')
  const sent = auth.filter(([kind]) => kind === 'otp').map(([, body]) => body.gotrue_meta_security.captcha_token)
  assert.deepEqual(sent, ['token-1', 'token-2'])
  assert.ok(!auth.find(([kind]) => kind === 'verify')[1].gotrue_meta_security?.captcha_token, 'Il codice si verifica senza controllo anti-bot')
  assert.equal(cloudflare.length, 1)
  await shot(page, 'accesso')
  await stay(page)
  await page.close()

  scriptMode = 'blocked'
  page = await context.newPage()
  auth.length = 0
  await page.goto(new URL('account.html', protectedSite.site).href)
  await page.locator('#login-email').fill('collaudo@example.com')
  await press(page.locator('#request-otp'))
  await gate(page, '#account-status', 'controllo anti-bot non si è caricato')
  assert.match(await page.locator('#account-status').textContent(), /Google/)
  assert.deepEqual(auth, [], 'Senza controllo anti-bot non parte alcuna richiesta di codice')
  assert.ok(await page.locator('#login-google').isEnabled())
  await shot(page, 'accesso-bloccato')
  await page.close()

  cloudflare.length = 0
  page = await context.newPage()
  await page.goto(new URL('account.html', plainSite.site).href)
  await page.locator('#login-email').fill('collaudo@example.com')
  await press(page.locator('#request-otp'))
  await gate(page, '#account-status', 'Codice inviato')
  assert.equal(auth.at(-1)[1].gotrue_meta_security?.captcha_token, undefined)
  assert.deepEqual(cloudflare, [], 'Senza la variabile non parte alcuna richiesta a Cloudflare')
  await page.close()

  // History: readable titles, mode and photo count from one request.
  page = await context.newPage()
  await login(page, author)
  await page.goto(new URL('account.html', plainSite.site).href)
  await gate(page, '#contribution-list li', 'C3D-AAAAAAAA')
  const rows = await page.locator('#contribution-list li').allTextContents()
  assert.equal(rows.length, 3)
  assert.match(rows[0], /^Cosenza · Galleria/)
  assert.doesNotMatch(rows.join(), /7d2599c1529f44d0/)
  assert.match(rows[0], /Ricevuto · Galleria · 3 foto · C3D-AAAAAAAA/)
  assert.match(rows[1], /^Corso Mazzini 12/)
  assert.match(rows[1], /Approvato · Palazzo · 1 foto/)
  assert.match(rows[2], /^Suggerimento/)
  assert.doesNotMatch(rows[2], /foto/)
  assert.equal(historyQueries.length, 1, 'Lo storico non fa una richiesta per riga')
  assert.match(historyQueries[0], /modo.*edificio.*foto\(ordine\)/)
  assert.ok(await page.locator('#resume-photos').isHidden())
  await page.evaluate(() => sessionStorage.setItem('cosenza3d-bozza-serie', 'x'))
  await page.reload()
  await page.locator('#resume-photos').waitFor()
  assert.ok(await page.locator('#resume-survey').count() === 0)
  await shot(page, 'storico')
  await stay(page)
  await page.close()

  // Not a reviewer.
  page = await context.newPage()
  await login(page, author)
  listCalls = []
  await page.goto(new URL('account.html?revisione', plainSite.site).href)
  await gate(page, '#review-status', 'non è abilitato alla revisione')
  assert.equal(await page.locator('#review-list > li').count(), 0)
  assert.ok(await page.locator('.review-toolbar').isHidden())
  assert.equal(listCalls.length, 1)
  await shot(page, 'non-revisore')
  await page.close()

  // Reviewer: list, paging, one photo at a time, downloads, status changes.
  listCalls = []
  page = await context.newPage()
  await login(page, reviewer)
  await page.goto(new URL('account.html?revisione', plainSite.site).href)
  await cardOf(page, 'Corso Mazzini 12').waitFor()
  assert.equal(await page.locator('#review-list > li').count(), 2)
  assert.deepEqual(listCalls[0], { stati: ['ricevuto', 'in_revisione'] })
  assert.equal(await page.locator('#review-storage').textContent(), 'Archivio: 41 di 50 GB · quasi pieno')
  assert.equal(await page.locator('#review-storage').getAttribute('data-warn'), 'true')
  const first = cardOf(page, 'Corso Mazzini 12')
  const text = await first.textContent()
  for (const part of ['Ricevuto', 'Galleria · 3 foto (1 nel gioco)', 'C3D-6E04C968', 'Credito: Autrice fittizia', 'Dal marciapiede, sera.']) assert.ok(text.includes(part), part)
  assert.doesNotMatch(text, /7d2599c1529f44d0/)
  assert.equal(await first.getByRole('link', { name: 'Vedi nel gioco' }).getAttribute('href'), './gioca.html?view=-301.6%2C233%2C-578.8%2C84.7%2C-6&piedi=1')
  assert.equal(await first.getByRole('link', { name: 'Vedi nell’atlante' }).getAttribute('href'), './contribuisci.html?luogo=citta-2000_negozi-g22')
  const second = cardOf(page, 'Via Isonzo')
  assert.equal(await second.getByRole('link', { name: 'Vedi nell’atlante' }).getAttribute('href'), './contribuisci.html?settore=d1')
  assert.equal(await second.getByRole('link', { name: 'Vedi nel gioco' }).count(), 0)
  await stay(page)
  await shot(page, 'elenco')

  await press(page.locator('#review-more'))
  await cardOf(page, 'Piazza Bilotti').waitFor()
  assert.deepEqual(listCalls[1], { stati: ['ricevuto', 'in_revisione'], prima_di: '2026-12-28T10:00:00Z' })
  assert.ok(await page.locator('#review-more').isHidden())
  const note = cardOf(page, 'Piazza Bilotti')
  assert.equal(await note.getByRole('link', { name: 'Fonte' }).getAttribute('href'), 'https://example.org/fonte')
  assert.equal(await note.getByRole('button', { name: /^Apri/ }).count(), 0)

  await press(first.getByRole('button', { name: /^Apri/ }))
  const image = first.locator('.review-photo img')
  await gate(page, '.review-counter', 'Foto 1 di 3')
  await page.waitForFunction(selector => document.querySelector(selector)?.naturalWidth === 640, '.review-photo img[src]')
  assert.equal(photoCalls.length, 1, 'Scarica solo la foto che si guarda')
  assert.ok(await first.getByRole('button', { name: 'Foto precedente' }).isDisabled())
  await shot(page, 'foto')
  await press(first.getByRole('button', { name: 'Foto successiva' }))
  await gate(page, '.review-counter', 'Foto 2 di 3')
  await page.waitForFunction(() => window.liveBlobs('image/jpeg') === 1 && document.querySelector('.review-photo img:not([aria-busy])'))
  assert.equal(photoCalls.length, 2)
  assert.deepEqual(photoCalls.map(call => call.versione), ['revisione', 'revisione'])
  await stay(page)

  const original = page.waitForEvent('download')
  await press(first.getByRole('button', { name: 'Scarica l’originale di questa foto' }))
  assert.deepEqual(readFileSync(await (await original).path()), originals.get(uuid(101)))
  assert.deepEqual(photoCalls.at(-1), { id: uuid(101), versione: 'originale' })
  assert.equal(await page.evaluate(() => window.liveBlobs('image/heic')), 1)

  const zipped = page.waitForEvent('download')
  await press(first.getByRole('button', { name: 'Scarica la serie in ZIP' }))
  const zip = unzipSync(readFileSync(await (await zipped).path()))
  const manifest = verificaManifesto(JSON.parse(Buffer.from(zip[uuid(1) + '/serie.json'])))
  assert.deepEqual(manifest.foto.map(photo => photo.id), [uuid(100), uuid(101), uuid(102)])
  assert.equal(manifest.edificio, building)
  assert.equal(manifest.misure, 'Portone 2,42 m')
  for (const photo of manifest.foto) assert.deepEqual(Buffer.from(zip[uuid(1) + '/' + photo.file]), copies.get(photo.id))
  assert.equal(photoCalls.filter(call => call.id === uuid(100)).length, 2, 'La prima foto dello ZIP si scarica una volta')
  assert.equal(await second.getByRole('button', { name: 'Scarica la serie in ZIP' }).count(), 0)

  await press(first.getByRole('button', { name: /^Chiudi/ }))
  assert.equal(await page.locator('.review-viewer').count(), 0)
  assert.equal(await page.evaluate(() => window.liveBlobs('image/jpeg')), 0)

  const elencoBefore = listCalls.length
  await press(first.getByRole('button', { name: /^In revisione/ }))
  await gate(page, '#review-list > li', 'Stato aggiornato: In revisione')
  assert.deepEqual(changes, [{ id: uuid(1), stato: 'in_revisione' }])
  assert.equal(await first.locator('.review-badge').textContent(), 'In revisione')
  assert.ok(await first.getByRole('button', { name: /^In revisione/ }).isDisabled())
  await press(first.getByRole('button', { name: /^Approva/ }))
  await gate(page, '#review-list > li', 'Stato aggiornato: Approvato')
  assert.equal(await first.locator('.review-badge').textContent(), 'Approvato')
  page.once('dialog', dialog => dialog.dismiss())
  await press(first.getByRole('button', { name: /^Respingi/ }))
  assert.equal(changes.length, 2, 'Respingi chiede conferma')
  page.once('dialog', dialog => dialog.accept())
  await press(first.getByRole('button', { name: /^Respingi/ }))
  await gate(page, '#review-list > li', 'Stato aggiornato: Respinto')
  assert.equal(changes.at(-1).stato, 'respinto')
  assert.equal(listCalls.length, elencoBefore, 'Dopo un cambio di stato la lista non si ricarica')
  assert.equal(await page.locator('#review-list > li').count(), 3)

  await press(page.getByRole('button', { name: 'Tutti' }))
  await page.waitForFunction(() => document.querySelectorAll('#review-list > li').length === 2)
  assert.deepEqual(listCalls.at(-1).stati, ['ricevuto', 'in_revisione', 'approvato', 'respinto'])
  await press(page.locator('#review-more'))
  await cardOf(page, 'Già fatto.').waitFor()
  assert.equal(await cardOf(page, 'Già fatto.').locator('h3').textContent(), 'Suggerimento')
  assert.equal(await page.locator('#review-list > li').count(), 4)
  await press(page.getByRole('button', { name: 'Aggiorna' }))
  await page.waitForFunction(() => document.querySelectorAll('#review-list > li').length === 2)

  await press(cardOf(page, 'Corso Mazzini 12').getByRole('button', { name: /^Apri/ }))
  await page.waitForFunction(() => document.querySelector('.review-photo img[src]'))
  await press(cardOf(page, 'Via Isonzo').getByRole('button', { name: /^Apri/ }))
  await page.waitForFunction(() => document.querySelectorAll('.review-viewer').length === 1 && window.liveBlobs('image/jpeg') === 1)
  assert.equal(await cardOf(page, 'Corso Mazzini 12').locator('.review-viewer').count(), 0, 'Una sola serie aperta per volta')
  await page.evaluate(() => dispatchEvent(new Event('pagehide')))
  assert.equal(await page.evaluate(() => window.liveBlobs('image/jpeg') + window.liveBlobs('image/heic')), 0, 'Anteprime e file scaricati si revocano')
  await page.close()

  // Leaving the account interrupts the request in flight.
  page = await context.newPage()
  await login(page, reviewer)
  items = contributions()
  const failed = []
  page.on('requestfailed', request => failed.push(request.url()))
  held = uuid(100)
  await page.goto(new URL('account.html?revisione', plainSite.site).href)
  await press(cardOf(page, 'Corso Mazzini 12').getByRole('button', { name: /^Apri/ }))
  await page.waitForFunction(() => document.querySelector('.review-viewer'))
  await page.waitForTimeout(100)
  await press(page.locator('#sign-out'))
  await page.locator('#login-email').waitFor()
  await page.waitForFunction(() => !document.querySelector('.review-viewer'))
  assert.ok(failed.some(url => url.endsWith('/revisione')), 'La richiesta della foto viene interrotta')
  assert.equal(await page.locator('#review-list > li').count(), 0)
  await shot(page, 'uscita')
  await page.close()

  page = await context.newPage()
  await login(page, reviewer)
  heldList = true
  failed.length = 0
  page.on('requestfailed', request => failed.push(request.url()))
  await page.goto(new URL('account.html?revisione', plainSite.site).href)
  await page.locator('#sign-out:not([hidden])').waitFor()
  await page.waitForTimeout(100)
  await press(page.locator('#sign-out'))
  await page.locator('#login-email').waitFor()
  await page.waitForFunction(() => document.querySelector('#review-panel').hidden)
  assert.ok(failed.some(url => url.endsWith('/revisione/elenco')), 'Anche la richiesta dell’elenco viene interrotta')
  await page.close()

  assert.deepEqual(unexpected, [])
  assert.deepEqual(errors, [])
  await context.close()
}

try {
  await run('desktop', { viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  await run('telefono', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true })
  console.log('Revisione desktop e touch OK · elenco, serie foto per foto, stati, non revisore, storico ripulito, Turnstile')
} finally {
  await browser.close()
  await protectedSite.server.close()
  await plainSite.server.close()
}
