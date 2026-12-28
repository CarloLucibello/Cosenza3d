import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { verificaManifesto } from '../scripts/serie/analisi.mjs'
import { createServer } from 'vite'
import { launch } from '../scripts/browser.mjs'

const api = 'http://127.0.0.1:4701'
process.env.VITE_SUPABASE_URL = api
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_rilievo_collaudo'
process.env.VITE_SUPABASE_PROVIDERS = 'google,facebook'

const server = await createServer({ server: { host: '127.0.0.1', port: 4702, strictPort: false } })
await server.listen()
const site = new URL(server.resolvedUrls.local[0])
const browser = await launch()
const owner = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const other = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const path = '/functions/v1/contributi/rilievo'
const idPattern = /^[a-f0-9-]{36}$/

async function visibleText(page, selector, text) {
  await page.locator(selector).filter({ hasText: text }).waitFor()
}

async function stayInViewport(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
}

async function photos(page) {
  const buffers = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 480
    const context = canvas.getContext('2d')
    return ['#668066', '#85694a', '#58768a'].map(color => {
      context.fillStyle = color
      context.fillRect(0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/jpeg').split(',')[1]
    })
  })
  return buffers.map((buffer, index) => ({
    name: ['sinistra.jpg', 'frontale.jpg', 'destra.jpg'][index],
    mimeType: 'image/jpeg',
    buffer: Buffer.from(buffer, 'base64'),
  }))
}

async function login(page, id) {
  await page.evaluate(id => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify({
      access_token: id, refresh_token: 'collaudo', expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id, email: 'collaudo@example.com', app_metadata: {}, user_metadata: {}, aud: 'authenticated' },
    }))
  }, id)
}

async function draftCounts(page, database = 'cosenza3d-rilievi') {
  return page.evaluate(async database => {
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open(database)
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    try {
      return await Promise.all(['bozze', 'scatti'].map(name => new Promise(resolve => {
        const count = db.transaction(name).objectStore(name).count()
        count.onsuccess = () => resolve(count.result)
      })))
    } finally {
      db.close()
    }
  }, database)
}

async function run(options) {
  const context = await browser.newContext(options)
  const errors = []
  context.on('page', opened => {
    opened.setDefaultTimeout(12_000)
    opened.on('pageerror', error => errors.push(error.message))
  })
  let page = await context.newPage()
  let record
  let interrupted = false
  let interruptAt = 2
  const uploads = []
  const copies = new Map()
  const manifests = []
  const access = []
  let profile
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
    if (url.pathname === '/rest/v1/profili') {
      if (request.method() === 'POST') {
        profile = request.postDataJSON()
        assert.deepEqual(Object.keys(profile), ['nome'])
      }
      return route.fulfill({ status: 200, headers, json: profile ? [profile] : [] })
    }
    if (request.method() === 'PUT') {
      const [id, part] = url.pathname.split('/').slice(-2)
      const shot = record.payload.foto.find(photo => photo.id === id)
      assert.ok(shot)
      assert.equal(request.postDataBuffer().length, shot['byte_' + part])
      if (part === 'revisione') copies.set(id, request.postDataBuffer())
      uploads.push([id, part])
      return route.fulfill({ status: 200, headers })
    }
    if (request.method() === 'GET' && url.pathname.startsWith('/copie/')) {
      return route.fulfill({ status: 200, headers, contentType: 'image/jpeg', body: copies.get(url.pathname.split('/').at(-1)) })
    }
    const parts = url.pathname.split('/')
    const action = url.pathname === path ? 'registra' : parts.at(-1)
    const user = request.headers().authorization?.slice('Bearer '.length)
    const data = request.postDataJSON()
    access.push([user, action])
    assert.equal(user, owner)
    assert.match(data.id, idPattern)
    if (action === 'revisione') {
      assert.equal(data.versione, 'revisione')
      const { foto, ...serie } = record.payload
      const index = foto.findIndex(shot => shot.id === data.id)
      assert.ok(record.confirmed.has(data.id))
      return route.fulfill({ status: 200, headers, json: {
        nome: 'copia.jpg', url: api + '/copie/' + data.id, metadati: {
          serie: { ...serie, scatti: foto.map(f => f.id) }, foto: { ...foto[index], ordine: index + 1 },
        },
      } })
    }
    if (action === 'registra') {
      if (!record || record.payload.id !== data.id) record = { payload: data, confirmed: new Set() }
      else assert.deepEqual(data, record.payload)
      manifests.push(data)
    } else assert.equal(data.id, record.payload.id)
    if (action === 'conferma') {
      assert.ok(uploads.some(([id, part]) => id === data.foto_id && part === 'originale'))
      assert.ok(uploads.some(([id, part]) => id === data.foto_id && part === 'revisione'))
      record.confirmed.add(data.foto_id)
      if (!interrupted && record.confirmed.size === interruptAt) {
        interrupted = true
        return route.abort('failed')
      }
    }
    const foto = record.payload.foto.map((shot, index) => ({
      id: shot.id, ordine: index + 1, ruolo: shot.ruolo,
      caricata_il: record.confirmed.has(shot.id) ? '2026-12-28T07:00:00Z' : null,
    }))
    const result = { codice: 'C3D-ABCD1234', stato: foto.every(photo => photo.caricata_il) ? 'ricevuto' : 'in_attesa', foto }
    const upload = part => ({ url: api + '/oggetto/' + data.foto_id + '/' + part, tipo: 'image/jpeg' })
    if (action === 'carica') {
      assert.ok(!record.confirmed.has(data.foto_id), 'Non ricarica foto archiviate')
      result.caricamenti = { originale: upload('originale'), revisione: upload('revisione') }
    }
    return route.fulfill({ status: 200, headers, json: result })
  })
  try {
    await page.goto(new URL('segnala.html?rilievo&luogo=Piazza%20della%20Riforma&riferimento=riforma-est', site).href)
    await visibleText(page, '#survey-send', 'Accedi per inviare')
    await page.locator('#survey-description').fill('Presa da sinistra a destra, dicembre 2026')
    const files = await photos(page)
    await page.locator('#survey-files').setInputFiles(files)
    await visibleText(page, '#survey-counts', '3 per il rilievo')
    assert.match(await page.locator('#survey-counts').textContent(), /[1-9][\d,]* kB/)
    const preview = page.locator('#survey-shots img').first()
    await preview.scrollIntoViewIfNeeded()
    assert.equal(await preview.evaluate(async img => { await img.decode(); return img.naturalWidth }), 320)
    const reorder = page.getByRole('button', { name: 'Sposta su lo scatto 2' })
    if (options.hasTouch) await reorder.tap()
    else await reorder.click()
    await page.getByRole('checkbox', { name: 'Riserva lo scatto 3 alla verifica' }).check()
    await page.getByRole('checkbox', { name: 'Frontale completa' }).check()
    assert.doesNotMatch(await page.locator('#survey-gaps').textContent(), /frontale/)
    assert.match(await page.locator('#survey-gaps').textContent(), /scorcio da destra/)
    await page.locator('#survey-measures').fill('Portone, 2,42 m, foto 1')
    await page.locator('#survey-gaps-note').fill('Base del muro coperta dal furgone')
    await stayInViewport(page)
    if (options.hasTouch) {
      await page.setViewportSize({ width: 844, height: 390 })
      await stayInViewport(page)
      await page.setViewportSize({ width: 320, height: 620 })
      await stayInViewport(page)
    }
    await page.locator('#survey-send').click()
    await page.waitForURL(/account\.html$/)
    await page.locator('#resume-survey').waitFor()
    await login(page, owner)
    await page.locator('#resume-survey').click()
    await visibleText(page, '#survey-send', 'Invia rilievo')
    await visibleText(page, '#survey-counts', '2 per il rilievo · 1 per la verifica')
    assert.match(await page.locator('#survey-shots li').first().textContent(), /frontale.jpg/)
    assert.equal(await page.locator('#survey-place').inputValue(), 'Piazza della Riforma')
    await page.locator('#survey-credit').fill('Autrice fittizia')
    await page.locator('#survey-terms').fill('Scatti propri')
    await page.locator('#survey-send').click()
    assert.equal(manifests.length, 0, 'Il consenso è obbligatorio')
    await page.locator('#survey-consent').check()
    await page.locator('#survey-send').click()
    await visibleText(page, '#survey-status', 'Impossibile contattare')
    await visibleText(page, '#survey-progress-label', '1 di 3 foto archiviate')
    assert.equal(manifests.length, 1)
    const changed = manifests[0]
    assert.equal(changed.consenso, '2026-12-28-rilievi')
    assert.equal(changed.foto[0].larghezza, 640)
    assert.equal(changed.riferimento, 'riforma-est')
    assert.equal(changed.credito, 'Autrice fittizia')
    assert.equal(changed.condizioni, 'Scatti propri')
    assert.equal(changed.misure, 'Portone, 2,42 m, foto 1')
    assert.match(changed.lacune, /scorcio da destra[\s\S]*Base del muro/)
    assert.deepEqual(changed.foto.map(f => f.ruolo), ['rilievo', 'rilievo', 'verifica'])
    assert.ok(changed.foto.every(f => !('latitudine' in f) && !('longitudine' in f)))
    assert.deepEqual(await draftCounts(page), [1, 3])
    const accessBefore = access.length
    await login(page, other)
    await page.reload()
    await visibleText(page, '#survey-access', 'Accedi con l’account con cui hai iniziato')
    assert.equal(await page.locator('#survey-shots li').count(), 0)
    assert.equal(await page.locator('#survey-place').inputValue(), '')
    assert.equal(access.length, accessBefore)
    await page.close()
    page = await context.newPage()
    await page.goto(new URL('segnala.html?rilievo', site).href)
    await visibleText(page, '#survey-send', 'Invia rilievo')
    assert.equal(await page.locator('#survey-shots li').count(), 0)
    assert.equal(await page.locator('#survey-place').inputValue(), '')
    assert.equal(access.length, accessBefore)
    await login(page, owner)
    await page.close()
    page = await context.newPage()
    await page.goto(new URL('account.html', site).href)
    await page.getByRole('link', { name: 'Torna al rilievo fotografico' }).click()
    await visibleText(page, '#survey-progress-label', '2 di 3 foto archiviate')
    assert.ok(await page.locator('#survey-place').isDisabled())
    await page.getByRole('button', { name: 'Riprendi invio' }).click()
    await visibleText(page, '#survey-receipt', 'C3D-ABCD1234')
    assert.deepEqual(manifests.map(({ id }) => id), [changed.id, changed.id])
    assert.equal(uploads.length, 6)
    assert.deepEqual(await draftCounts(page), [0, 0])

    await page.getByRole('link', { name: 'Nuovo rilievo' }).click()
    await visibleText(page, '#survey-send', 'Invia rilievo')
    await page.locator('#survey-place').fill('Test di scarto')
    await page.locator('#survey-credit').fill('Autrice fittizia')
    await page.locator('#survey-files').setInputFiles(files.slice(0, 2))
    await visibleText(page, '#survey-counts', '2 per il rilievo')
    await page.getByRole('checkbox', { name: 'Riserva lo scatto 2 alla verifica' }).check()
    await page.locator('#survey-consent').check()
    interrupted = false
    interruptAt = 1
    await page.locator('#survey-send').click()
    await visibleText(page, '#survey-status', 'Impossibile contattare')
    await visibleText(page, '#survey-transfer-code', 'C3D-ABCD1234')
    page.once('dialog', dialog => dialog.accept())
    await page.getByRole('button', { name: 'Scarta bozza' }).click()
    await visibleText(page, '#survey-status', 'Bozza locale eliminata.')
    assert.deepEqual(await draftCounts(page), [0, 0])

    await page.evaluate(() => localStorage.removeItem('sb-127-auth-token'))
    await page.goto(new URL('fotografa.html', site).href)
    await page.locator('#photo-map[data-ready]').waitFor()
    await page.locator('#gallery').setInputFiles(files)
    await visibleText(page, '#capture-title', 'Quale palazzo')
    const box = await page.locator('#photo-map').boundingBox()
    const x = box.x + box.width / 2 + 74, y = box.y + box.height / 2 - 29
    if (options.hasTouch) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
    await visibleText(page, '#tip', 'Palazzo selezionato')
    await page.getByRole('button', { name: 'Accedi per inviare' }).click()
    await page.waitForURL(/account\.html\?foto$/)
    await page.locator('#login-google').waitFor()
    assert.ok(await page.locator('#login-facebook').isVisible())
    assert.equal(await page.locator('#login-otp').getAttribute('autocomplete'), 'one-time-code')
    await login(page, owner)
    await page.addInitScript(() => {
      Object.defineProperty(navigator.connection, 'type', { value: 'cellular', configurable: true })
    })
    await page.reload()
    await page.waitForURL(/fotografa\.html$/)
    await visibleText(page, '#send', 'Invia 3 foto')
    assert.equal(await page.locator('#strip img').count(), 3)
    const sentBefore = uploads.length
    await page.locator('#wifi').check()
    await page.locator('#send').click()
    await visibleText(page, '#capture-status', 'Collegati al Wi-Fi')
    assert.equal(uploads.length, sentBefore)
    await page.locator('#wifi').uncheck()
    interrupted = false
    await page.locator('#send').click()
    await visibleText(page, '#capture-status', 'Impossibile contattare')
    const series = manifests.at(-1)
    assert.equal(series.edificio, '7d2599c1529f44d0-0:1')
    assert.equal(series.modo, 'galleria')
    assert.equal(series.consenso, '2026-12-28-serie')
    assert.equal(series.credito, profile.nome)
    assert.equal(series.foto.length, 3)
    assert.ok(series.foto.every(f => f.ruolo === 'rilievo' && !f.scattata_il && !f.latitudine))
    await login(page, other)
    await page.reload()
    await visibleText(page, '#capture-title', 'Bozza privata')
    assert.equal(await page.locator('#strip img').count(), 0)
    await login(page, owner)
    await page.reload()
    await page.getByRole('button', { name: 'Riprendi invio' }).click()
    await visibleText(page, '#capture-status', 'C3D-ABCD1234')
    assert.deepEqual(manifests.at(-1), series)
    assert.equal(uploads.length - sentBefore, 6)
    assert.deepEqual(await draftCounts(page, 'cosenza3d-serie'), [0, 0])
    await page.goto(new URL('account.html?revisione', site).href)
    await page.locator('#review-id').fill(series.foto[1].id)
    await page.getByRole('button', { name: 'Carica foto' }).click()
    const downloading = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Scarica serie in ZIP' }).click()
    const zip = unzipSync(await readFile(await (await downloading).path()))
    const manifest = verificaManifesto(JSON.parse(Buffer.from(zip[series.id + '/serie.json'])))
    assert.equal(manifest.edificio, series.edificio)
    assert.deepEqual(manifest.foto.map(f => f.id), series.foto.map(f => f.id))
    assert.ok(!('credito' in manifest) && !('consenso' in manifest))
    assert.equal(Object.keys(zip).length, 4)
    for (const shot of manifest.foto) {
      assert.ok(!('byte_originale' in shot) && !('url' in shot))
      assert.deepEqual(Buffer.from(zip[series.id + '/' + shot.file]), copies.get(shot.id))
    }
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

try {
  await run({ viewport: { width: 1440, height: 900 } })
  await run({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  console.log('Rilievi e serie desktop e touch OK · consenso, ordine, scelta del palazzo, accesso, ripresa, isolamento e pulizia locale')
} finally {
  await browser.close()
  await server.close()
}
