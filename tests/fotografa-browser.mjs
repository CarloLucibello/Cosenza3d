import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'
import { createServer } from 'vite'
import { launch } from '../scripts/browser.mjs'
import { fakeCamera, frame, shoot } from './fotocamera-browser.mjs'
import { verificationHref } from '../src/site/links.ts'
import { coperturaPubblica } from '../scripts/copertura-raccolta.mjs'
import { mappaFoto, vieSullaMappa } from '../scripts/mappa-foto.mjs'
import { catalogo } from '../scripts/riferimenti.mjs'

const api = 'http://127.0.0.1:4701'
process.env.VITE_SUPABASE_URL = api
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_fotografa_collaudo'
process.env.VITE_SUPABASE_PROVIDERS = 'google,facebook'

const server = await createServer({ server: { host: '127.0.0.1', port: 4702, strictPort: false } })
await server.listen()
const site = new URL(server.resolvedUrls.local[0])
const browser = await launch()
const owner = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const other = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const catalog = catalogo()
const atlas = mappaFoto()
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
const desktop = { viewport: { width: 1440, height: 900 } }

const text = (page, selector) => page.locator(selector).innerText()
const waitText = (page, selector, pattern) => page.locator(selector).filter({ hasText: pattern }).waitFor()
const onScreen = (page, selector) => page.locator(selector).evaluate(element => {
  const { top, bottom } = element.getBoundingClientRect()
  const header = document.querySelector('.site-header').getBoundingClientRect()
  return top >= Math.max(0, header.bottom) && bottom <= innerHeight && bottom > top
})
const login = (page, id) => page.evaluate(id => {
  localStorage.setItem('sb-127-auth-token', JSON.stringify({
    access_token: id, refresh_token: 'collaudo', expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id, email: 'collaudo@example.com', app_metadata: {}, user_metadata: {}, aud: 'authenticated' },
  }))
}, id)
const logout = page => page.evaluate(() => localStorage.removeItem('sb-127-auth-token'))

// A JPEG with capture time and an equivalent focal length.
function withTime(jpeg, time) {
  const tiff = Buffer.alloc(76)
  tiff.write('II', 0)
  tiff.writeUInt16LE(42, 2)
  tiff.writeUInt32LE(8, 4)
  const entry = (at, tag, type, count, value) => {
    tiff.writeUInt16LE(tag, at)
    tiff.writeUInt16LE(type, at + 2)
    tiff.writeUInt32LE(count, at + 4)
    tiff.writeUInt32LE(value, at + 8)
  }
  tiff.writeUInt16LE(1, 8)
  entry(10, 0x8769, 4, 1, 26)
  tiff.writeUInt16LE(2, 26)
  entry(28, 0x9003, 2, 20, 56)
  entry(40, 0xa405, 3, 1, 26)
  tiff.write(time + '\0', 56)
  const app = Buffer.concat([Buffer.from('Exif\0\0'), tiff])
  const header = Buffer.alloc(4)
  header.writeUInt16BE(0xffe1, 0)
  header.writeUInt16BE(app.length + 2, 2)
  return Buffer.concat([jpeg.subarray(0, 2), header, app, jpeg.subarray(2)])
}

// Distinct pictures: the draft refuses a photo it already has.
async function pictures(page, times) {
  const encoded = await page.evaluate(count => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 480
    const context = canvas.getContext('2d')
    return Array.from({ length: count }, (_, i) => {
      context.fillStyle = `hsl(${(i * 37) % 360} 35% 50%)`
      context.fillRect(0, 0, 640, 480)
      context.fillStyle = '#284950'
      for (let x = 20; x < 620; x += 50) context.fillRect(x, 100 + i % 7, 25, 100)
      return canvas.toDataURL('image/jpeg').split(',')[1]
    })
  }, times.length)
  return encoded.map((data, i) => ({
    name: 'foto-' + i + '.jpg', mimeType: 'image/jpeg',
    buffer: times[i] ? withTime(Buffer.from(data, 'base64'), times[i]) : Buffer.from(data, 'base64'),
  }))
}
const at = (day, minute, hour = 10) => `2026:12:${String(day).padStart(2, '0')} ${hour}:${String(minute).padStart(2, '0')}:00`

async function database(page, name = 'cosenza3d-serie') {
  return page.evaluate(async name => {
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open(name)
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    try {
      const rows = store => new Promise(resolve => {
        const all = db.transaction(store).objectStore(store).getAll()
        all.onsuccess = () => resolve(all.result)
      })
      const shots = (await rows('scatti')).map(({ id, photo }) => ({
        id, original: photo.original.bytes.byteLength, review: photo.review?.byteLength ?? null,
        preview: photo.preview?.byteLength ?? null, located: !!photo.gps,
      }))
      return { drafts: await rows('bozze'), shots }
    } finally { db.close() }
  }, name)
}

// The services are stand-ins on loopback; the series record is kept like the server does.
async function open(options) {
  const context = await browser.newContext(options)
  const errors = []
  context.on('page', opened => {
    opened.setDefaultTimeout(12_000)
    opened.on('pageerror', error => errors.push(error.message))
  })
  const state = { series: new Map(), manifests: [], uploads: [], profile: undefined, accepted: [], failAt: 0 }
  const headers = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'POST, PUT, GET, OPTIONS',
    'access-control-allow-headers': 'authorization, apikey, content-type',
  }
  await context.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === site.origin) return route.continue()
    assert.equal(url.origin, api, 'Il collaudo usa solo servizi fittizi su loopback')
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (url.pathname === '/rest/v1/rpc/viste_raccolta') {
      assert.equal(request.headers().authorization, undefined)
      assert.deepEqual(request.postDataJSON(), {})
      return route.fulfill({ status: state.counts === null ? 503 : 200, headers, json: state.counts ?? { soggetti: {}, principali: {} } })
    }
    if (url.pathname === '/rest/v1/profili') {
      if (request.method() === 'POST') state.profile = request.postDataJSON()
      return route.fulfill({ status: 200, headers, json: state.profile ? [state.profile] : [] })
    }
    if (url.pathname === '/rest/v1/accettazioni') {
      const user = request.headers().authorization.replace('Bearer ', '')
      if (state.acceptanceDown) return route.fulfill({ status: 503, headers, json: {} })
      if (request.method() === 'POST') state.accepted.push({ user, ...request.postDataJSON() })
      return route.fulfill({ status: 200, headers, json: state.accepted.filter(row => row.user === user).map(({ versione }) => ({ versione })) })
    }
    if (url.pathname === '/rest/v1/contributi' && request.method() === 'GET') return route.fulfill({ headers, json: [] })
    if (url.pathname === '/rest/v1/foto' && request.method() === 'HEAD') return route.fulfill({ headers: { ...headers, 'content-range': '*/0' } })
    if (request.method() === 'PUT') {
      const [id, part] = url.pathname.split('/').slice(-2)
      state.uploads.push({ id, part, bytes: request.postDataBuffer().length })
      return route.fulfill({ status: 200, headers })
    }
    const action = url.pathname.endsWith('/rilievo') ? 'registra' : url.pathname.split('/').at(-1)
    const data = request.postDataJSON()
    if (action === 'registra') {
      state.manifests.push(data)
      if (!state.series.has(data.id)) state.series.set(data.id, { payload: data, confirmed: new Set(), code: 'C3D-TEST' + String(state.series.size + 1).padStart(4, '0') })
    }
    const record = state.series.get(data.id)
    if (action === 'conferma') record.confirmed.add(data.foto_id)
    const foto = record.payload.foto.map((shot, index) => ({
      id: shot.id, ordine: index + 1, ruolo: shot.ruolo, caricata_il: record.confirmed.has(shot.id) ? '2026-12-28T07:00:00Z' : null,
    }))
    const result = { codice: record.code, stato: foto.every(photo => photo.caricata_il) ? 'ricevuto' : 'in_attesa', foto }
    if (action === 'conferma') {
      await state.beforeConfirmation?.(result)
      if (state.failAt && record.confirmed.size === state.failAt) {
        state.failAt = 0
        return route.abort('failed')
      }
    }
    if (action === 'carica' && !record.confirmed.has(data.foto_id)) {
      if (state.failUpload === data.foto_id) return route.abort('failed')
      const shot = record.payload.foto.find(photo => photo.id === data.foto_id)
      const target = part => ({ url: api + '/oggetto/' + data.foto_id + '/' + part, tipo: 'image/jpeg' })
      result.caricamenti = { originale: target('originale'), ...shot.byte_revisione !== undefined && { revisione: target('revisione') } }
    }
    return route.fulfill({ status: 200, headers, json: result })
  })
  return { context, errors, state, page: await context.newPage() }
}

// The first reading is an error, as after a timeout; positions follow unless the permission is refused.
const fakeGps = () => {
  const state = window.__gps = { watches: 0, cleared: 0, fixes: 0, code: 3 }
  const timers = new Map(), stopped = new Set()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      watchPosition(ok, fail) {
        const id = ++state.watches
        const timer = setTimeout(() => {
          fail({ code: state.code, message: 'prova' })
          if (state.code === 1 || stopped.has(id)) return
          timers.set(id, setInterval(() => {
            state.fixes++
            ok({ coords: { latitude: 39.30132, longitude: 16.25314, accuracy: 5, speed: 1 }, timestamp: Date.now() })
          }, 400))
        }, 200)
        timers.set(id, timer)
        return id
      },
      clearWatch(id) {
        state.cleared++
        stopped.add(id)
        clearTimeout(timers.get(id))
        clearInterval(timers.get(id))
      },
    },
  })
}

async function ready(page, query = '') {
  await page.goto(new URL('fotografa.html' + query, site).href)
  await page.locator('#photo-map[data-ready]').waitFor()
  await page.waitForFunction(() => !document.querySelector('#pick-photos').disabled)
}

// The map moves as the capture panel grows with the thumbnails.
async function settled(page) {
  const map = page.locator('#photo-map')
  await map.scrollIntoViewIfNeeded()
  await map.evaluate(canvas => new Promise(resolve => {
    const box = () => JSON.stringify(canvas.getBoundingClientRect())
    let last = box(), frames = 0
    const check = () => {
      const now = box()
      frames = now === last ? frames + 1 : 0
      last = now
      if (frames >= 20) resolve()
      else requestAnimationFrame(check)
    }
    check()
  }))
}

async function findBuilding(page, from = .15, offsets = [0]) {
  await settled(page)
  return page.locator('#photo-map').evaluate((canvas, { from, offsets }) => {
    const r = canvas.getBoundingClientRect(), ctx = canvas.getContext('2d')
    for (let y = canvas.height * from; y < canvas.height * (1 - from); y += 6) {
      for (let x = canvas.width * from; x < canvas.width * (1 - from); x += 6) {
        const pixels = ctx.getImageData(x - 4, y - 4, 9, 9).data
        const at = [r.x + x * r.width / canvas.width, r.y + y * r.height / canvas.height]
        if (pixels.every((v, i) => v === [194, 204, 199, 255][i % 4])
          && offsets.every(dy => document.elementFromPoint(at[0], at[1] + dy) === canvas)) return at
      }
    }
    throw new Error('Nessuna sagoma visibile')
  }, { from, offsets })
}
async function tapBuilding(page, options) {
  const [x, y] = await findBuilding(page)
  if (options.hasTouch) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
}

async function draftsAcrossTabs(options) {
  const { context, errors, page } = await open(options)
  try {
    await ready(page)
    await page.locator('#gallery').setInputFiles(await pictures(page, [at(20, 0), at(20, 1)]))
    await waitText(page, '#kicker', 'Galleria · 2 foto')
    // A draft just started in one tab is not offered to another.
    const peer = await context.newPage()
    await ready(peer)
    assert.equal(await peer.locator('#strip img').count(), 0)
    await peer.close()
    await page.close()

    // Closing the tab keeps the photos: a new tab finds them.
    const second = await context.newPage()
    await ready(second)
    await waitText(second, '#kicker', 'Galleria · 2 foto')
    assert.equal(await second.locator('#strip img').count(), 2)
    // While it is open there, a third tab must not take the same draft.
    const third = await context.newPage()
    await ready(third)
    assert.equal(await text(third, '#capture-title'), 'Fotografa la città')
    assert.equal(await third.locator('#strip img').count(), 0)
    await third.close()
    // The tab that has it can be reloaded.
    await second.reload()
    await waitText(second, '#kicker', 'Galleria · 2 foto')
    assert.equal(await second.evaluate(() => import('/src/site/serie.ts').then(m => m.drafts.hasAny())), false)
    await second.close()

    const fourth = await context.newPage()
    await fourth.goto(new URL('account.html', site).href)
    assert.equal(await fourth.evaluate(() => import('/src/site/serie.ts').then(m => m.drafts.hasAny())), true)
    await ready(fourth)
    await waitText(fourth, '#kicker', 'Galleria · 2 foto')
    await fourth.close()

    // With an account the draft belongs to it and nobody else sees it.
    const fifth = await context.newPage()
    await ready(fifth)
    await login(fifth, owner)
    await fifth.reload()
    await fifth.locator('#photo-map[data-ready]').waitFor()
    await waitText(fifth, '#kicker', 'Galleria · 2 foto')
    await waitText(fifth, '#photo-account', 'Account')
    await waitText(fifth, '#send', 'Scegli il palazzo')
    await logout(fifth)
    await fifth.close()
    const sixth = await context.newPage()
    await sixth.goto(new URL('fotografa.html', site).href)
    await sixth.locator('#photo-map[data-ready]').waitFor()
    assert.equal(await text(sixth, '#capture-title'), 'Fotografa la città')
    assert.equal(await sixth.evaluate(() => import('/src/site/serie.ts').then(m => m.drafts.hasAny())), false)
    await login(sixth, other)
    assert.equal(await sixth.evaluate(owner => import('/src/site/serie.ts').then(m => m.drafts.hasAny(owner)), other), false)
    assert.equal(await sixth.evaluate(owner => import('/src/site/serie.ts').then(m => m.drafts.hasAny(owner)), owner), true)
    assert.equal((await database(sixth)).drafts.length, 1)
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

async function photoLogin(options) {
  const { context, errors, page, state } = await open(options)
  const send = () => options.hasTouch ? page.locator('#send').tap() : page.locator('#send').click()
  try {
    const view = '-578,245,-1405,30,-5'
    await ready(page, options.hasTouch ? '#ios=1&view=' + view : '?view=' + view + '&piedi=1&ora=21:30')
    const photos = page.url()
    const back = page.getByRole('link', { name: 'Torna al gioco' })
    const href = await back.getAttribute('href')
    if (options.hasTouch) assert.equal(href, 'cosenza3d://gioco')
    else {
      const target = new URL(href, site)
      assert.equal(target.pathname, '/gioca.html')
      assert.deepEqual(Object.fromEntries(target.searchParams), { view, piedi: '1', ora: '21:30' })
    }
    const [photo] = await pictures(page, [at(20, 1)])
    const pick = page.getByRole('button', { name: 'Carica dalla galleria' })
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), options.hasTouch ? pick.tap() : pick.click()])
    await chooser.setFiles(photo)
    await waitText(page, '#capture-title', 'Dove hai scattato?')
    // WebKit can stall on the first write if even the thumbnail is a Blob.
    const [saved] = (await database(page)).shots
    assert.equal(saved.original, photo.buffer.length)
    assert.ok(saved.review > 0 && saved.preview > 0)
    await waitText(page, '#send', 'Scegli il palazzo sulla mappa')
    if (options.hasTouch) {
      await page.evaluate(() => {
        navigator.geolocation.watchPosition = (_, fail) => { window.refuseLocation = () => fail({ code: 1 }); return 1 }
      })
      await page.locator('#allow-location').tap()
    }
    await send()
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'photo-map')
    assert.ok(await onScreen(page, '#map-hint'))
    await tapBuilding(page, options)
    await waitText(page, '#send', 'Accedi per inviare')
    if (options.hasTouch) {
      await page.evaluate(() => window.refuseLocation())
      assert.ok(await page.locator('#location-access').isHidden(), 'Un rifiuto tardivo non interrompe la scelta manuale')
    }
    assert.ok(await onScreen(page, '#send'))
    await send()
    await page.waitForURL(new URL('account.html?foto', site).href)
    await page.locator('#account-login').waitFor()
    await login(page, owner)
    await page.reload({ waitUntil: 'commit' })
    await page.waitForURL(photos)
    await waitText(page, '#send', 'Invia 1 foto')
    assert.equal(await page.locator('#strip img').evaluate(async img => { await img.decode(); return img.naturalWidth }), 320)
    if (options.hasTouch) await page.setViewportSize({ width: 844, height: 390 })
    await send()
    await waitText(page, '#capture-status', 'accetta le condizioni')
    assert.ok(await onScreen(page, '#capture-status') && await onScreen(page, '#accept-photos'))
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'accept-photos')
    assert.deepEqual([state.accepted.length, state.manifests.length, state.uploads.length], [0, 0, 0])
    await acceptPhotos(page)
    assert.ok(await page.locator('#capture-status').isHidden())
    await send()
    await thanks(page, 1, 'C3D-TEST0001')
    assert.equal(state.uploads.find(u => u.part === 'originale').bytes, saved.original)
    assert.equal(state.uploads.find(u => u.part === 'revisione').bytes, saved.review)
    assert.equal(state.manifests[0].foto[0].scattata_il, '2026-12-20')
    assert.equal(state.manifests[0].foto[0].focale_35, 26)
    assert.equal(await back.getAttribute('href'), href)
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

async function gallerySeries(options) {
  const { context, errors, page } = await open(options)
  const tap = () => tapBuilding(page, options)
  try {
    await ready(page)
    // Ten photos a minute apart, none with a position: one series and one tap.
    const minutes = Array.from({ length: 10 }, (_, i) => at(20, i))
    await page.locator('#gallery').setInputFiles(await pictures(page, minutes))
    await waitText(page, '#capture-title', 'Dove hai scattato?')
    assert.equal(await text(page, '#group-label'), '10 foto')
    await tap()
    await waitText(page, '#tip', 'Palazzo selezionato')
    await waitText(page, '#send', 'Accedi per inviare')
    assert.equal(await page.locator('#same').isVisible(), false)

    // More photos join the draft without discarding it, and the choice stays.
    await page.locator('#pick-photos', { hasText: 'Aggiungi altre foto' }).waitFor()
    assert.equal(await page.locator('#open-camera').isVisible(), false)
    await page.locator('#gallery').setInputFiles((await pictures(page, ['', at(20, 11), at(20, 12)])).slice(1))
    await waitText(page, '#group-label', '12 foto')
    assert.equal(await page.locator('#unselect').isVisible(), true)

    // Several series: after the first choice the next one comes up, and one tap covers the rest.
    await page.locator('#discard').click()
    await page.locator('button[value=discard]').click()
    await waitText(page, '#capture-status', 'Bozza rimossa')
    await page.locator('#gallery').setInputFiles(await pictures(page, [at(20, 0), at(20, 1), at(21, 0), at(21, 1), at(22, 0), at(22, 1)]))
    await waitText(page, '#group-label', 'Serie 1 di 3')
    await tap()
    await waitText(page, '#group-label', 'Serie 2 di 3')
    await waitText(page, '#capture-title', 'Dove hai scattato?')
    await page.locator('#previous').click()
    await waitText(page, '#tip', 'Palazzo selezionato')
    await page.locator('#send').click()
    await waitText(page, '#map-hint', 'Serie 2 di 3')
    assert.ok(await onScreen(page, '#map-hint'))
    await page.locator('#same').click()
    await waitText(page, '#tip', 'Palazzo selezionato')
    assert.equal(await page.locator('#same').isVisible(), false)
    for (const label of ['Serie 3 di 3', 'Serie 1 di 3']) {
      await page.locator(label === 'Serie 1 di 3' ? '#previous' : '#next').click()
      if (label === 'Serie 1 di 3') await page.locator('#previous').click()
      await waitText(page, '#group-label', label)
      assert.equal(await page.locator('#unselect').isVisible(), true)
    }
    await waitText(page, '#send', 'Accedi per inviare')
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

async function gpsErrors(options) {
  const { context, errors, page } = await open(options)
  await context.addInitScript(fakeGps)
  await context.addInitScript(fakeCamera)
  const status = () => text(page, '#capture-status')
  try {
    await ready(page)
    // A timeout is reported to whoever asked for the position, and the watch goes on until it answers.
    await page.locator('#locate').click()
    await waitText(page, '#capture-status', 'Posizione non disponibile')
    await page.waitForFunction(() => window.__gps.fixes > 0 && !document.querySelector('#capture-status').textContent)
    assert.deepEqual(await page.evaluate(() => [__gps.watches, __gps.cleared]), [1, 0])

    // Nobody asked while the camera is open: no message, and the shots get the position that arrives.
    await page.reload()
    await page.locator('#photo-map[data-ready]').waitFor()
    await page.evaluate(() => { window.__gps.code = 3 })
    await page.locator('#open-camera').click()
    await page.locator('#shutter:enabled').waitFor()
    await page.waitForFunction(() => window.__gps.fixes > 0)
    assert.equal(await status(), '')
    await frame(page, 1)
    await page.locator('#shutter').click()
    await waitText(page, '#camera-count', '1 foto in bozza')
    assert.deepEqual((await database(page)).shots.map(s => s.located), [true])
    assert.equal(await page.evaluate(() => __gps.cleared), 0)
    await page.locator('#shutter').click()
    await waitText(page, '#camera-tip', 'Foto già presente')
    assert.equal(await text(page, '#camera-count'), '1 foto in bozza')
    // Close before the JPEG is ready. The last shot still belongs to the draft.
    await frame(page, 2)
    await page.evaluate(() => {
      document.querySelector('#shutter').click()
      document.querySelector('#stop-camera').click()
    })
    await page.locator('#strip img').nth(1).waitFor()
    assert.ok(await page.locator('#camera').isHidden())
    assert.deepEqual(await page.evaluate(() => [__gps.watches, __gps.cleared]), [1, 1])
    assert.deepEqual((await database(page)).shots.map(s => s.located), [true, true])
    assert.equal(await status(), '')
    await page.locator('#discard').click()
    await page.locator('button[value=discard]').click()
    await waitText(page, '#capture-status', 'Bozza rimossa')

    // A refusal stops the watch, and only whoever asked is told.
    await page.evaluate(() => { window.__gps.code = 1; window.__gps.cleared = 0 })
    await page.locator('#open-camera').click()
    await page.locator('#shutter:enabled').waitFor()
    await page.waitForTimeout(500)
    assert.doesNotMatch(await status(), /posizione|negato/i)
    await page.locator('#stop-camera').click()
    assert.equal(await page.locator('#strip img').count(), 0)
    await page.locator('#locate').click()
    await waitText(page, '#capture-status', 'negato')
    assert.ok(await page.evaluate(() => __gps.cleared) >= 2)
    await page.evaluate(() => { window.__gps.code = 3 })
    await page.locator('#allow-location').click()
    await page.waitForFunction(() => window.__gps.fixes > 0 && document.activeElement?.id === 'photo-map')
    assert.ok(await page.locator('#location-access').isHidden())
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

async function locationPermission() {
  const geolocation = { latitude: 39.30132, longitude: 16.25314, accuracy: 5 }
  const { context, errors, page, state } = await open({ ...phone, geolocation, permissions: [] })
  await context.addInitScript(fakeCamera)
  try {
    await ready(page)
    await login(page, owner)
    await ready(page)
    await shoot(page)
    const allow = page.getByRole('button', { name: 'Consenti l’accesso alla posizione' })
    await allow.tap()
    await waitText(page, '#capture-status', 'Accesso alla posizione negato')
    assert.ok(await onScreen(page, '#allow-location') && await onScreen(page, '#location-help'))
    await page.locator('#location-help summary').tap()
    await waitText(page, '#location-help p', 'Impostazioni sito web')
    await waitText(page, '#send', 'Scegli il palazzo sulla mappa')

    await context.grantPermissions(['geolocation'])
    const reload = page.waitForEvent('framenavigated')
    await page.getByRole('button', { name: 'Ricarica e riprova' }).tap()
    await reload
    await page.waitForFunction(() => document.activeElement?.id === 'photo-map')
    assert.ok(await onScreen(page, '#map-hint') && await page.locator('#location-access').isHidden())
    const { x, y, width, height } = await page.locator('#photo-map').boundingBox()
    assert.deepEqual(await colorAt(page, x + width / 2, y + height / 2), [23, 122, 186, 255])
    await tapBuilding(page, phone)
    await waitText(page, '#send', 'Invia 1 foto')
    await acceptPhotos(page)
    await page.locator('#send').tap()
    await thanks(page, 1, 'C3D-TEST0001')
    assert.equal(state.manifests[0].foto[0].latitudine, undefined)
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

const pixelsPerMetre = async page => page.locator('#photo-scale').evaluate(el => parseFloat(el.style.width) / parseFloat(el.textContent))
const colorAt = (page, x, y) => page.locator('#photo-map').evaluate((canvas, [x, y]) => {
  const r = canvas.getBoundingClientRect()
  return [...canvas.getContext('2d').getImageData((x - r.x) * canvas.width / r.width, (y - r.y) * canvas.height / r.height, 1, 1).data]
}, [x, y])
const plain = [194, 204, 199, 255]

async function zoomGestures() {
  const touch = await open(phone)
  try {
    const { context, page } = touch
    await ready(page)
    const [x, y] = await findBuilding(page, .3, [-68, 0, 68])
    const before = await pixelsPerMetre(page)
    const cdp = await context.newCDPSession(page)
    // The zoom reached when the first finger rises is the one that must remain.
    await page.evaluate(() => {
      const label = document.querySelector('#photo-scale')
      window.risen = []
      window.addEventListener('pointerup', () => window.risen.push(parseFloat(label.style.width) / parseFloat(label.textContent)), true)
    })
    await cdp.send('Input.synthesizePinchGesture', { x, y, scaleFactor: 2.5, relativePointerDistance: 60, gestureSourceType: 'touch' })
    await page.waitForTimeout(300)
    const after = await pixelsPerMetre(page)
    assert.ok(after > before * 2, 'Il pizzico ingrandisce: ' + before + ' → ' + after)
    assert.equal(after, (await page.evaluate(() => window.risen)).at(-1), 'Alzare le dita non è un tocco')
    assert.deepEqual(await colorAt(page, x, y), plain, 'Il punto fra le dita resta fermo')
    assert.ok(await page.locator('#unselect').isHidden(), 'Un pizzico non sceglie il palazzo')
    const [cx, cy] = await findBuilding(page, .3, [-68, 0, 68])
    const touchPoints = radius => [{ x: cx, y: cy - radius, id: 1 }, { x: cx, y: cy + radius, id: 2 }]
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchPoints(64) })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchPoints(46) })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchPoints(32) })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForFunction(limit => parseFloat(document.querySelector('#photo-scale').style.width) / parseFloat(document.querySelector('#photo-scale').textContent) < limit, after * .8)
    assert.ok(await page.locator('#unselect').isHidden())
    // A tap afterwards still chooses.
    await tapBuilding(page, phone)
    await page.locator('#unselect').waitFor()
  } finally { await touch.context.close() }
  const mouse = await open(desktop)
  try {
    const { page } = mouse
    await ready(page)
    const [x, y] = await findBuilding(page, .3)
    const before = await pixelsPerMetre(page)
    await page.mouse.move(x, y)
    await page.mouse.wheel(0, -400)
    await page.waitForFunction(before => parseFloat(document.querySelector('#photo-scale').style.width) / parseFloat(document.querySelector('#photo-scale').textContent) > before * 1.5, before)
    assert.deepEqual(await colorAt(page, x, y), plain, 'Il puntatore resta sullo stesso punto')
    await page.mouse.wheel(0, 800)
    await page.waitForFunction(before => parseFloat(document.querySelector('#photo-scale').style.width) / parseFloat(document.querySelector('#photo-scale').textContent) < before, before)
    assert.deepEqual(mouse.errors, [])
  } finally { await mouse.context.close() }
}

// Without Web Locks nothing is held, and the drafts are still found.
async function withoutLocks() {
  const { context, errors, page } = await open(desktop)
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'locks', { value: undefined })
    Object.defineProperty(navigator, 'wakeLock', { value: undefined })
  })
  try {
    await ready(page)
    await page.locator('#gallery').setInputFiles(await pictures(page, [at(20, 0)]))
    await waitText(page, '#kicker', 'Galleria · 1 foto')
    await page.close()
    const next = await context.newPage()
    await ready(next)
    await waitText(next, '#kicker', 'Galleria · 1 foto')
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

const covers = (code, id) => code.includes(':') ? code === id : id.split(':')[0] === code
const accepted = id => Object.keys(coperturaPubblica({ [id]: 1 }, catalog)).length === 1
const wanted = atlas.places.find(p => p.edificio && p.manca === 'entrambe' && p.sagome.length === 1
  && atlas.buildings.filter(b => covers(p.sagome[0], b[0])).length === 1)

async function thanks(page, count, code, checkOnly = false) {
  const card = page.locator('#thanks')
  await card.waitFor()
  assert.equal(await text(page, '#thanks-title'), 'Grazie! ' + count + (count === 1 ? ' foto ricevuta' : ' foto ricevute'))
  assert.match(await text(page, '#thanks-codes'), new RegExp(code))
  assert.match(await text(page, '#thanks-note'), checkOnly ? /riservati al confronto con il gioco/ : /Una persona controlla le foto.*«I miei contributi»/s)
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'thanks')
  assert.equal(await page.getByRole('link', { name: 'I miei contributi' }).getAttribute('href'), './account.html')
  await page.waitForTimeout(700)
  assert.ok(await card.isVisible() && await page.locator('#send').isHidden(), 'La conferma resta finché non si sceglie')
}

async function acceptPhotos(page, reserved = false) {
  const consent = page.locator('#photo-consent p:visible')
  assert.equal(await consent.getAttribute('data-consent'), reserved ? '2026-12-30-verifica' : '2027-01-01-serie')
  assert.equal((await consent.innerText()).includes('CC0'), !reserved)
  assert.doesNotMatch(await consent.innerText(), /ottavo scatto|riservat/)
  const check = page.locator('#accept-photos')
  assert.ok(!await check.isChecked())
  await check.check()
  assert.ok(await page.locator('#send').isEnabled())
}

async function alreadyAccepted(page, reserved = false) {
  await page.locator('#send:enabled').waitFor()
  assert.ok(await page.locator('#accept-terms').isHidden())
  const summary = page.locator('#photo-consent summary'), full = page.locator('#photo-consent p:visible')
  assert.match(await summary.innerText(), /scattate da te.*già accettato/)
  assert.equal(await full.count(), 0)
  await summary.click()
  assert.equal(await full.getAttribute('data-consent'), reserved ? '2026-12-30-verifica' : '2027-01-01-serie')
  await summary.click()
}

async function sending(options) {
  const { context, errors, page, state } = await open(options)
  await context.addInitScript(fakeCamera)
  try {
    await ready(page)
    await login(page, owner)
    await page.evaluate(id => localStorage.setItem('cosenza3d-palazzi-' + id, '3'), owner)
    if (options.hasTouch) {
      await page.setViewportSize({ width: 320, height: 568 })
      await page.route('**/data/mappa-foto.json', route => route.fulfill({ json: { ...atlas, richieste: [] } }), { times: 1 })
      await ready(page)
      await page.evaluate(() => document.fonts.ready)
      assert.ok(await page.locator('#open-camera').evaluate(b => b.getBoundingClientRect().bottom <= innerHeight))
      await page.setViewportSize(options.viewport)
    }
    // A block drawn as a single outline still has its own card.
    const block = atlas.places.find(p => p.id === 'citta-2000_negozi-g22')
    await ready(page, '?riferimento=' + block.id)
    await waitText(page, '#place-name', block.nome)
    assert.ok(await page.locator('#unselect').isHidden())
    // From the atlas with a place: the card, the building already chosen, then the series carries the place.
    await ready(page, '?riferimento=' + wanted.id)
    await waitText(page, '#place-name', wanted.nome)
    assert.equal(await page.locator('[data-mode]').count(), 0)
    assert.equal(await page.getByText('Uso delle foto', { exact: true }).count(), 0)
    assert.equal(await page.getByRole('checkbox', { name: /riserva la passeggiata/i }).count(), 0)
    assert.match(await text(page, '#photo-tips'), /rendere più realistico il modello 3D di Cosenza/)
    assert.match(await text(page, '#place-missing'), /frontale e uno scorcio/)
    assert.equal(await text(page, '#place-note'), wanted.nota)
    await page.locator('#unselect').waitFor()
    await page.locator('#gallery').setInputFiles(await pictures(page, ['', '', '']))
    await waitText(page, '#send', 'Invia 3 foto')
    await acceptPhotos(page)
    await page.locator('#send').click()
    await thanks(page, 3, 'C3D-TEST0001')
    const [series] = state.manifests
    assert.equal(series.consenso, '2027-01-01-serie')
    assert.equal(series.riferimento, wanted.id)
    assert.equal(series.luogo, wanted.nome.slice(0, 160))
    assert.ok(series.edificio && !series.luogo.includes(series.edificio))
    assert.ok(accepted(series.riferimento))
    assert.ok(series.foto.every(f => f.byte_revisione > 0 && f.formato === 'jpg'))
    assert.deepEqual(state.uploads.map(u => u.part).sort(), Array(3).fill(['originale', 'revisione']).flat().sort())
    assert.deepEqual((await database(page)).drafts, [])
    await page.getByRole('button', { name: 'Fotografa ancora' }).click()
    assert.ok(await page.locator('#thanks').isHidden() && await page.locator('#open-camera').isVisible())
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'open-camera')
    assert.equal(await text(page, '#capture-title'), 'Fotografa la città')

    // Live shots are one file: not re-encoded, not stored twice, and the copy for review is not sent.
    state.uploads.length = 0
    await shoot(page, 2)
    await waitText(page, '#group-label', '2 foto')
    const live = await database(page)
    assert.equal(live.shots.length, 2)
    assert.ok(live.shots.every(s => s.original > 0 && s.review === null && s.preview > 0))
    assert.ok(await page.locator('#strip img').first().evaluate(async img => { await img.decode(); return img.naturalWidth > 0 }))
    await page.locator('#zoom-out').click({ clickCount: 2 })
    await tapBuilding(page, options)
    await waitText(page, '#tip', 'Palazzo selezionato')
    await alreadyAccepted(page)
    await page.locator('#send').click()
    await thanks(page, 2, 'C3D-TEST0002')
    const liveSeries = state.manifests.at(-1)
    assert.equal(liveSeries.modo, 'libera')
    assert.ok(liveSeries.foto.every(f => !('byte_revisione' in f) && f.formato === 'jpg'))
    assert.deepEqual(state.uploads.map(u => u.part), ['originale', 'originale'])
    for (const shot of liveSeries.foto) assert.equal(state.uploads.find(u => u.id === shot.id)?.bytes, shot.byte_originale)
    assert.ok(accepted(liveSeries.riferimento) && !/[0-9a-f]{16}-\d/.test(liveSeries.luogo), liveSeries.riferimento + ' · ' + liveSeries.luogo)

    // Back from the login on a slow connection, the photos are sent before the map has loaded.
    await ready(page, '?riferimento=' + wanted.id)
    await page.locator('#gallery').setInputFiles(await pictures(page, ['']))
    await waitText(page, '#send', 'Invia 1 foto')
    await page.route('**/data/mappa-foto.json', async route => { await new Promise(resolve => setTimeout(resolve, 1500)); await route.continue() })
    await page.reload()
    await alreadyAccepted(page)
    await page.locator('#send').click()
    assert.equal(await page.locator('#photo-map[data-ready]').count(), 0)
    await thanks(page, 1, 'C3D-TEST0003')
    assert.equal(state.manifests.at(-1).riferimento, wanted.id)
    assert.ok(state.manifests.every(m => m.consenso === '2027-01-01-serie'))
    assert.deepEqual(state.accepted, [{ user: owner, versione: '2027-01-01-serie' }])
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

// Each account accepts for itself, and an acceptance that was not saved is asked again.
async function acceptance(options) {
  const { context, errors, page, state } = await open(options)
  const prepare = async count => {
    await ready(page, '?riferimento=' + wanted.id)
    await page.locator('#gallery').setInputFiles(await pictures(page, Array(count).fill('')))
    await waitText(page, '#send', 'Invia ' + count + ' foto')
  }
  try {
    state.accepted.push({ user: other, versione: '2027-01-01-serie' }, { user: owner, versione: '2026-12-30-verifica' })
    state.acceptanceDown = true
    await ready(page)
    await login(page, owner)
    await prepare(2)
    await acceptPhotos(page)
    await page.locator('#strip button').first().click()
    await waitText(page, '#send', 'Invia 1 foto')
    assert.ok(await page.locator('#accept-photos').isChecked(), 'La scelta resta se cambiano le foto')
    await page.locator('#send').click()
    await thanks(page, 1, 'C3D-TEST0001')
    state.acceptanceDown = false
    await prepare(1)
    await acceptPhotos(page)
    await page.locator('#send').click()
    await thanks(page, 1, 'C3D-TEST0002')
    await prepare(1)
    await alreadyAccepted(page)
    assert.equal(state.accepted.length, 3)
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

// Choosing a requested street only moves the map.
async function requests(options) {
  const { context, errors, page } = await open(options), richieste = vieSullaMappa(['Via Popilia', 'Via Panebianco', 'Viale della Repubblica', 'Via Riccardo Misasi'])
  await context.addInitScript(fakeCamera)
  try {
    await page.route('**/data/mappa-foto.json', route => route.fulfill({ json: { ...atlas, richieste } }))
    await ready(page, '?riferimento=' + wanted.id)
    assert.ok(await page.locator('#street-card').isHidden())
    await ready(page)
    assert.ok(await page.locator('#photo-legend [data-coverage=via]').isVisible())
    const names = page.locator('#street-card button'), scale = () => text(page, '#photo-scale')
    assert.deepEqual(await names.allTextContents(), ['Via Popilia', 'Via Panebianco', 'Viale della Repubblica'])
    const before = await scale()
    await (options.hasTouch ? names.first().tap() : names.first().click())
    assert.ok(await page.locator('#photo-tips').isVisible())
    assert.ok(await page.locator('#pick-photos').isVisible())
    assert.equal(await names.first().getAttribute('aria-pressed'), 'true')
    assert.notEqual(await scale(), before)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (process.env.FOTOGRAFA_CATTURE) await page.screenshot({ path: `${process.env.FOTOGRAFA_CATTURE}/richieste-${options.hasTouch ? 'telefono' : 'desktop'}.png` })
    await shoot(page)
    await waitText(page, '#kicker', 'Fotocamera · 1 foto')
    assert.equal((await database(page)).drafts[0].draft.groups[0].mode, 'libera')
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

async function coverage(options) {
  const { context, errors, page, state } = await open(options)
  const roof = (id, x) => [id, 'M' + (x - 6) + ',-1738h12v12h-12Z', x - 6, -1738, x + 6, -1726]
  const buildings = [roof('prima', -775), roof('seconda', -752), roof('parziale', -724), roof('base', -696), roof('vuota', -668)]
  const place = (id, sagome, manca, more = {}) => ({ id, tipo: 'isolato', nome: id, punto: null, sagome, manca, nota: '', ...more })
  const punto = [-726, -1760]
  const places = [
    place('Isolato documentato', ['prima', 'seconda'], null, { punto }),
    place('Luogo indicativo', [], 'entrambe', { punto, puntoIndicativo: true, tipo: 'luogo' }),
    place('Una vista', ['parziale'], 'scorcio', { edificio: 'E000001' }),
    place('Viste di base', ['base'], null, { edificio: 'E000002' }),
    place('Viste mancanti', ['vuota'], 'entrambe', { edificio: 'E000003', fotoApprovate: 2 }),
  ]
  try {
    await page.route('**/data/mappa-foto.json', route => route.fulfill({
      json: { ...atlas, buildings, places, labels: [], rivers: [], roads: [], richieste: [] },
    }))
    state.counts = null
    await ready(page)
    await settled(page)
    const legend = page.getByRole('button', { name: 'Come leggere la mappa' })
    assert.ok(await legend.isVisible() && await legend.locator('[data-coverage=via]').isHidden())
    const at = async (x, z) => {
      const box = await page.locator('#photo-map').boundingBox(), scale = await pixelsPerMetre(page)
      return [box.x + box.width / 2 + (x + 726) * scale, box.y + box.height / 2 + (z + 1732) * scale]
    }
    const click = async (x, z) => {
      const [px, py] = await at(x, z)
      await (options.hasTouch ? page.touchscreen.tap(px, py) : page.mouse.click(px, py))
    }
    const expected = [[194, 204, 199, 255], [194, 204, 199, 255], [239, 208, 120, 255], [114, 182, 173, 255], [233, 151, 120, 255]]
    for (const [i, [, , left, , right]] of buildings.entries()) {
      assert.deepEqual(await colorAt(page, ...await at((left + right) / 2, -1732)), expected[i])
    }
    await click(-775, -1732)
    await waitText(page, '#place-missing', 'Copertura fotografica da censire')
    await click(...punto)
    const coverage = page.getByRole('dialog', { name: 'Copertura fotografica' })
    await coverage.waitFor()
    assert.match(await coverage.innerText(), /Isolato documentato.*frontale e uno scorcio.*Luogo indicativo.*Posizione indicativa/s)
    const close = coverage.getByRole('button', { name: 'Chiudi' })
    await (options.hasTouch ? close.tap() : close.click())
    assert.match(await text(page, '#place-missing'), /da censire/)
    await click(-668, -1732)
    await waitText(page, '#place-missing', 'Servono una frontale e uno scorcio')
    assert.deepEqual(await colorAt(page, ...await at(-668, -1732)), expected[4])
    assert.equal(await text(page, '#place-approved'), '2 foto approvate dalla raccolta')
    const guide = page.getByRole('dialog', { name: 'Come leggere la mappa' })
    await (options.hasTouch ? legend.getByText('Da fotografare').tap() : legend.press('Enter'))
    await guide.waitFor()
    assert.ok(await page.locator('#photo-counts-offline').isVisible())
    assert.deepEqual(await guide.locator('dt').allTextContents(), [
      'Da censire', 'Da fotografare', 'Parziale', 'Viste di base', 'Posizione indicativa', 'Luogo o isolato', 'Via richiesta',
    ])
    const descriptions = await guide.locator('dd').allTextContents()
    assert.equal(descriptions.length, 7)
    assert.ok(descriptions.every(s => s.trim()))
    assert.match(descriptions[6], /priorità.*altre vie/)
    if (options.hasTouch) {
      await page.setViewportSize({ width: 320, height: 568 })
      assert.ok(await guide.evaluate(el => {
        el.scrollTop = el.scrollHeight
        return el.scrollTop > 0 && el.scrollWidth === el.clientWidth
      }))
      await guide.getByRole('button', { name: 'Chiudi' }).tap()
      await legend.tap()
      assert.equal(await guide.evaluate(el => el.scrollTop), 0)
    }
    await page.keyboard.press('Escape')
    assert.ok(await guide.isHidden())
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'photo-legend')
    assert.equal(await text(page, '#place-approved'), '2 foto approvate dalla raccolta')
    // The detail of the last building comes from the front of the first one.
    const principali = { 'edificio-prima': { frontale: 1 }, 'edificio-parziale': { scorcio: 2 } }
    state.counts = { soggetti: { ...principali, 'edificio-vuota': { dettaglio: 1 } }, principali }
    if (options.hasTouch) await page.setViewportSize(options.viewport)
    await ready(page)
    assert.ok(await page.locator('#photo-counts-offline').evaluate(el => el.hidden))
    await settled(page)
    for (const [i, colore] of [2, 1, 3, 3, 4].entries()) {
      const [, , left, , right] = buildings[i]
      assert.deepEqual(await colorAt(page, ...await at((left + right) / 2, -1732)), expected[colore])
    }
    await click(-775, -1732)
    await waitText(page, '#place-missing', 'Manca uno scorcio')
    assert.match(await text(page, '#place-approved'), /1 foto approvata dalla raccolta · 1 frontale/)
    await settled(page)
    await click(-724, -1732)
    await waitText(page, '#place-missing', 'Ha già una frontale e uno scorcio')
    assert.match(await text(page, '#place-approved'), /2 scorci/)
    await settled(page)
    await click(-668, -1732)
    await waitText(page, '#place-approved', '1 foto approvata dalla raccolta · 1 dettaglio')
    assert.equal(await page.locator('#place-sources a').count(), 0)
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

async function screenDuringUpload() {
  const { context, errors, page, state } = await open(phone)
  await context.addInitScript(() => {
    const wake = window.__wake = { held: 0, requests: 0 }
    Object.defineProperty(navigator, 'wakeLock', { value: {
      async request(type) {
        if (type !== 'screen' || document.hidden) throw new Error('Schermo non disponibile')
        wake.held++
        wake.requests++
        return { async release() { wake.held-- } }
      },
    } })
  })
  const visible = value => page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { value: !value, configurable: true })
    Object.defineProperty(document, 'visibilityState', { value: value ? 'visible' : 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, value)
  const wake = () => page.evaluate(() => window.__wake)
  const first = Promise.withResolvers()
  try {
    await ready(page)
    await login(page, owner)
    const prepare = async count => {
      await ready(page, '?riferimento=' + wanted.id)
      await page.locator('#gallery').setInputFiles(await pictures(page, Array(count).fill('')))
      await waitText(page, '#send', 'Invia ' + count + ' foto')
      await (state.accepted.length ? alreadyAccepted(page) : acceptPhotos(page))
      assert.equal((await wake()).held, 0)
    }

    // The second shot must finish even while the reply for the first one is still on its way.
    await prepare(2)
    state.beforeConfirmation = result => result.stato === 'in_attesa' ? first.promise : undefined
    await page.locator('#send').tap()
    await waitText(page, '#sending', '2 di 2 foto')
    assert.equal(await page.locator('#sent').evaluate(bar => bar.position), 1)
    assert.equal((await wake()).held, 1)
    await visible(false)
    assert.equal((await wake()).held, 0)
    await visible(true)
    assert.equal((await wake()).held, 1)
    first.resolve()
    await page.locator('#thanks').waitFor()
    assert.equal((await wake()).held, 0)
    assert.equal(state.uploads.length, 4)

    // The phone locked after the PUTs. The server kept the photo but its reply was lost.
    await prepare(1)
    state.failAt = 1
    state.beforeConfirmation = () => visible(false)
    const dropped = page.waitForEvent('requestfailed', r => r.url().endsWith('/rilievo/conferma'))
    await page.locator('#send').tap()
    await dropped
    const asleep = await wake()
    assert.equal(asleep.held, 0)
    await visible(true)
    await page.locator('#thanks').waitFor()
    assert.equal(state.uploads.length, 6)
    assert.deepEqual((await database(page)).drafts, [])
    await visible(false)
    await visible(true)
    assert.deepEqual(await wake(), { requests: asleep.requests + 1, held: 0 })

    // The failed transfer is reported after unlocking. Keep the original that arrived.
    await prepare(1)
    state.beforeConfirmation = undefined
    await page.route('**/oggetto/*/revisione', async route => {
      await visible(false)
      await visible(true)
      await route.abort('failed')
    }, { times: 1 })
    await page.locator('#send').tap()
    await page.locator('#thanks').waitFor()
    assert.deepEqual(state.uploads.slice(6).map(u => u.part), ['originale', 'revisione'])
    assert.equal((await wake()).held, 0)
    assert.deepEqual(errors, [])
  } finally { first.resolve(); await context.close() }
}

async function resuming() {
  const { context, errors, page, state } = await open(desktop)
  await context.addInitScript(() => {
    Object.defineProperty(navigator.connection, 'type', { value: 'cellular', configurable: true })
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { throw new DOMException('Risparmio energetico', 'NotAllowedError') } } })
  })
  try {
    await ready(page)
    await login(page, owner)
    await ready(page, '?riferimento=' + wanted.id)
    await page.locator('#gallery').setInputFiles(await pictures(page, ['', '', '']))
    await waitText(page, '#send', 'Invia 3 foto')
    assert.equal(await page.locator('#submission').getByRole('checkbox').count(), 1)
    await acceptPhotos(page)
    // The third photo fails while the first two can finish in either order.
    const third = (await database(page)).drafts[0].draft.groups[0].shots[2].id
    state.failUpload = third
    await page.locator('#send').click()
    await waitText(page, '#capture-status', 'Impossibile contattare')
    await waitText(page, '#send', 'Riprendi invio')
    assert.ok(await page.locator('#accept-photos').isHidden())
    assert.equal((await database(page)).drafts[0].draft.consent, '2027-01-01-serie')
    assert.equal(state.uploads.length, 4)
    state.failUpload = undefined
    // Another account sees a private draft and the service is not asked anything.
    const asked = state.manifests.length
    await login(page, other)
    await page.reload()
    await waitText(page, '#capture-title', 'Bozza privata')
    assert.equal(await page.locator('#strip img').count(), 0)
    // The owner resumes: the same series, and only the missing photo goes up.
    await login(page, owner)
    await page.reload()
    await page.getByRole('button', { name: 'Riprendi invio' }).click()
    await page.locator('#thanks').waitFor()
    assert.deepEqual(state.manifests.at(-1), state.manifests[0])
    assert.equal(state.manifests.length, asked + 1)
    assert.equal(state.uploads.length, 6)
    assert.ok(state.uploads.slice(4).every(u => u.id === third))
    assert.deepEqual((await database(page)).drafts, [])
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

async function invitedWalk(options) {
  const { context, errors, page, state } = await open(options)
  await context.addInitScript(fakeCamera)
  const click = selector => options.hasTouch ? page.locator(selector).tap() : page.locator(selector).click()
  const start = 'ef387dd1db3e48cd-0:2'
  const invite = new URL(verificationHref(start), site)
  try {
    await ready(page)
    await page.locator('#gallery').setInputFiles(await pictures(page, ['']))
    await waitText(page, '#kicker', 'Galleria · 1 foto')
    const [{ draft: regular }] = (await database(page)).drafts
    await ready(page, invite.search)
    await waitText(page, '#capture-title', 'Seconda passeggiata')
    assert.ok(await page.locator('#pick-photos').isHidden())
    assert.ok(await page.locator('#photo-tips').isHidden())
    assert.ok(await page.locator('#unselect').isHidden())
    assert.equal(await page.locator('#strip img').count(), 0)
    assert.ok(await page.locator('#capture-status').isHidden())
    await click('#open-camera')
    await page.locator('#shutter:enabled').waitFor()
    await waitText(page, '#camera-count', 'Verifica privata · 0 foto')
    await frame(page, 1)
    await click('#shutter')
    await waitText(page, '#camera-count', 'Verifica privata · 1 foto')
    await click('#stop-camera')
    await waitText(page, '#group-label', '1 foto · Riservate alla verifica')
    await waitText(page, '#capture-title', 'Dove hai scattato?')
    await tapBuilding(page, options)
    await waitText(page, '#tip', 'Palazzo selezionato')
    await ready(page, '?verifica=palazzo-sconosciuto')
    await waitText(page, '#capture-status', 'Le foto restano riservate')
    assert.equal(await page.locator('#strip img').count(), 0)
    await ready(page)
    await waitText(page, '#kicker', 'Galleria · 1 foto')
    await ready(page, invite.search)
    await waitText(page, '#group-label', '1 foto · Riservate alla verifica')
    await waitText(page, '#tip', 'Palazzo selezionato')
    await click('#send')
    await page.waitForURL(new URL('account.html?foto', site).href)
    await page.locator('#account-login').waitFor()
    await login(page, owner)
    await page.reload({ waitUntil: 'commit' })
    await page.waitForURL(invite.href)
    await waitText(page, '#send', 'Invia 1 foto')
    await acceptPhotos(page, true)
    state.failAt = 1
    await click('#send')
    await waitText(page, '#capture-status', 'Impossibile contattare')
    await click('#photo-account')
    await click('#resume-photos')
    await page.waitForURL(invite.href)
    await waitText(page, '#send', 'Riprendi invio')
    await click('#send')
    await thanks(page, 1, 'C3D-TEST0001', true)
    const [sent, resumed] = state.manifests
    assert.deepEqual(resumed, sent)
    assert.equal(sent.solo_verifica, true)
    assert.equal(sent.consenso, '2026-12-30-verifica')
    assert.equal(sent.modo, 'strada')
    assert.deepEqual(sent.foto.map(f => f.ruolo), ['verifica'])
    assert.deepEqual((await database(page)).drafts.map(row => row.draft), [regular])
    await click('#again')
    await waitText(page, '#open-camera', 'Fotografa per la verifica')
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

async function legacyReservedWalk(options) {
  const { context, errors, page, state } = await open(options)
  await context.addInitScript(fakeCamera)
  const click = selector => options.hasTouch ? page.locator(selector).tap() : page.locator(selector).click()
  const collectionModule = '**/src/site/raccolta.ts*'
  await page.route(collectionModule, async route => {
    const response = await route.fetch()
    const body = (await response.text()).replace('const collectionEnabled = Boolean', 'const collectionEnabled = false && Boolean')
    await route.fulfill({ response, body })
  })
  try {
    await ready(page, '?riferimento=' + wanted.id)
    await page.locator('#unselect').waitFor()
    await shoot(page)
    await page.locator('#strip img').first().waitFor()
    assert.equal((await database(page)).drafts[0].draft.groups[0].mode, 'libera')
    await page.evaluate(async () => {
      const { drafts } = await import('/src/site/serie.ts')
      const { draft } = await drafts.read()
      Object.assign(draft.groups[0], { mode: 'strada', checkOnly: true })
      await drafts.save(draft)
    })
    await page.reload()
    await waitText(page, '#group-label', '1 foto · Riservate alla verifica')
    assert.ok(await page.locator('#pick-photos').isHidden())

    await click('#open-camera')
    await page.locator('#shutter:enabled').waitFor()
    await waitText(page, '#camera-count', 'Verifica privata · 1 foto in bozza')
    await frame(page, 2)
    await click('#shutter')
    await waitText(page, '#camera-count', 'Verifica privata · 2 foto in bozza')
    await click('#stop-camera')
    await waitText(page, '#group-label', '2 foto · Riservate alla verifica')
    await page.reload()
    await waitText(page, '#group-label', '2 foto · Riservate alla verifica')
    assert.ok(await page.locator('#accept-photos').isHidden())
    const [download] = await Promise.all([page.waitForEvent('download'), click('#send')])
    const files = unzipSync(await readFile(await download.path()))
    const path = Object.keys(files).find(key => key.endsWith('/serie.json'))
    const saved = JSON.parse(strFromU8(files[path]))
    assert.equal(saved.modo, 'strada')
    assert.equal(saved.solo_verifica, true)
    assert.deepEqual(saved.foto.map(f => f.ruolo), ['verifica', 'verifica'])
    assert.ok(saved.foto.every(f => files[saved.id + '/' + f.file].length > 0))

    await page.unroute(collectionModule)
    await login(page, owner)
    await page.reload()
    state.failAt = 1
    await waitText(page, '#send', 'Invia 2 foto')
    await acceptPhotos(page, true)
    await click('#send')
    await waitText(page, '#capture-status', 'Impossibile contattare')
    await page.reload()
    await waitText(page, '#send', 'Riprendi invio')
    await click('#send')
    await thanks(page, 2, 'C3D-TEST0001', true)
    const [sent, resumed] = state.manifests
    assert.deepEqual(resumed, sent)
    assert.equal(sent.id, saved.id)
    assert.equal(sent.solo_verifica, true)
    assert.equal(sent.consenso, '2026-12-30-verifica')
    assert.deepEqual(sent.foto.map(f => [f.id, f.ruolo]), saved.foto.map(f => [f.id, f.ruolo]))
    assert.deepEqual(state.uploads.map(u => u.id).sort(), saved.foto.map(f => f.id).sort())
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

async function legacyDraft(options, started = false, consent = undefined) {
  const { context, errors, page, state } = await open(options)
  try {
    await ready(page)
    // A draft as the previous version stored it: a live shot with a re-encoded copy of its own.
    const building = atlas.buildings[0][0]
    await page.evaluate(async ({ building, started, owner, consent }) => {
      const jpeg = async color => {
        const canvas = document.createElement('canvas')
        canvas.width = 320
        canvas.height = 240
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = color
        ctx.fillRect(0, 0, 320, 240)
        return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .9))
      }
      const db = await new Promise(resolve => {
        const open = indexedDB.open('cosenza3d-serie')
        open.onsuccess = () => resolve(open.result)
      })
      const id = crypto.randomUUID(), shot = crypto.randomUUID()
      const photo = {
        original: new File([await jpeg('#668066')], 'scatto.jpg', { type: 'image/jpeg' }), review: await jpeg('#668067'),
        extension: 'jpg', width: 320, height: 240, date: '2026-12-20', direction: null, north: '', gps: null,
      }
      const series = { id: crypto.randomUUID(), mode: 'rilievo', measures: 'Ingresso largo 2 m', building, shots: [{ id: shot, fingerprint: 'vecchia' }] }
      const draft = { id, owner: started ? owner : null, started: started ? Date.now() : null, consent, credit: started ? 'Prova' : '', wifi: true, groups: [series] }
      await new Promise(resolve => {
        const tx = db.transaction(['bozze', 'scatti'], 'readwrite')
        tx.objectStore('bozze').put({ expires: Date.now() + 86_400_000, draft }, id)
        tx.objectStore('scatti').put({ id: shot, photo }, [id, shot])
        tx.oncomplete = resolve
      })
      db.close()
    }, { building, started, owner, consent })
    await login(page, owner)
    if (started) await page.reload()
    else await ready(page)
    await waitText(page, '#send', started ? 'Riprendi invio' : 'Invia 1 foto')
    if (started) {
      assert.ok(await page.locator('#accept-photos').isHidden())
      assert.equal(await page.locator('#photo-consent p:visible').getAttribute('data-consent'), consent ?? '2026-12-28-serie')
    } else await acceptPhotos(page)
    assert.ok(await page.locator('#strip img').first().evaluate(async img => { await img.decode(); return img.naturalWidth === 320 }))
    await page.locator('#send').click()
    await thanks(page, 1, 'C3D-TEST0001')
    const [series] = state.manifests
    assert.equal(series.consenso, started ? consent ?? '2026-12-28-serie' : '2027-01-01-serie')
    assert.equal(series.modo, 'rilievo')
    assert.equal(series.misure, 'Ingresso largo 2 m')
    assert.ok(series.foto[0].byte_revisione > 0)
    assert.deepEqual(state.uploads.map(u => u.part).sort(), ['originale', 'revisione'])
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

try {
  await zoomGestures()
  await withoutLocks()
  // The pointer is the only difference between the two, and it matters for the map and the camera.
  for (const options of [desktop, phone]) {
    await coverage(options)
    await photoLogin(options)
    await sending(options)
    await gallerySeries(options)
    await requests(options)
    await invitedWalk(options)
    await legacyReservedWalk(options)
  }
  await screenDuringUpload()
  await resuming()
  await acceptance(phone)
  await legacyDraft(desktop)
  await legacyDraft(desktop, true)
  await legacyDraft(desktop, true, '2026-12-30-serie')
  await draftsAcrossTabs(desktop)
  await gpsErrors(desktop)
  await locationPermission()
  console.log('Foto desktop e touch OK · copertura, legenda, bozza fra schede, GPS, scatti multipli, galleria, seconda passeggiata, vecchie bozze riservate, ripresa dell’invio, condizioni accettate una volta e conferma')
} finally {
  await browser.close()
  await server.close()
}
