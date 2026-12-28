import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ExifReader from 'exifreader'
import { unzipSync, strFromU8 } from 'fflate'
import { launch, launchProfile } from './browser.mjs'

const host = await preview({
  base: '/cosenza3d-play/',
  preview: { host: '127.0.0.1', port: 4192, strictPort: false, open: false },
})
const url = host.resolvedUrls.local[0]
const browser = await launch()
const errors = []

const loaded = page => page.waitForFunction(() => document.body.dataset.atlasReady === 'true')
const noOverflow = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'La pagina entra in larghezza')
const link = (page, name) => page.getByRole('link', { name, exact: true })
async function open(options) {
  const page = await browser.newPage(options)
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  return page
}

async function home(page) {
  const requests = []
  page.on('request', r => requests.push(new URL(r.url()).pathname))
  await page.goto(url)
  await page.locator('.hero-image').evaluate(img => img.decode())
  assert.ok(await page.locator('.hero h1').isVisible())
  assert.ok(!(await page.locator('#view').count()))
  assert.ok(requests.every(path => !path.includes('/data/') && !path.includes('/three-') && !path.includes('/gioca-')))
  await noOverflow(page)
}

// Small, fictitious EXIF fixture with a rotated photo, date, GPS, azimuth and author.
function withExif(jpeg) {
  const tiff = Buffer.alloc(258)
  tiff.write('II', 0)
  tiff.writeUInt16LE(42, 2)
  tiff.writeUInt32LE(8, 4)
  function ifd(offset, entries) {
    tiff.writeUInt16LE(entries.length, offset)
    entries.forEach(([tag, type, count, value], i) => {
      const at = offset + 2 + i * 12
      tiff.writeUInt16LE(tag, at)
      tiff.writeUInt16LE(type, at + 2)
      tiff.writeUInt32LE(count, at + 4)
      tiff.writeUInt32LE(value, at + 8)
    })
  }
  ifd(8, [[0x112, 3, 1, 6], [0x13b, 2, 17, 178], [0x8769, 4, 1, 62], [0x8825, 4, 1, 80]])
  ifd(62, [[0x9003, 2, 20, 158]])
  ifd(80, [[1, 2, 2, 78], [2, 5, 3, 202], [3, 2, 2, 69], [4, 5, 3, 226], [16, 2, 2, 77], [17, 5, 1, 250]])
  tiff.write('2025:06:07 14:32:10\0', 158)
  tiff.write('Artista di prova\0', 178)
  const rationals = [39, 1, 18, 1, 30, 1, 16, 1, 15, 1, 0, 1, 1234, 10]
  rationals.forEach((value, i) => tiff.writeUInt32LE(value, 202 + 4 * i))
  const app = Buffer.concat([Buffer.from('Exif\0\0'), tiff])
  const header = Buffer.alloc(4)
  header.writeUInt16BE(0xffe1, 0)
  header.writeUInt16BE(app.length + 2, 2)
  return Buffer.concat([jpeg.subarray(0, 2), header, app, jpeg.subarray(2)])
}

async function photoArchive(page) {
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: /Scarica scheda con foto/ }).click()
  const download = await pending
  assert.equal(download.suggestedFilename(), 'cosenza3d-segnalazione.zip')
  return unzipSync(await readFile(await download.path()))
}

async function photoReport(page, mobile) {
  const requests = []
  const recordRequest = request => {
    const target = new URL(request.url())
    if (['http:', 'https:'].includes(target.protocol)) requests.push([target.origin, request.method()])
  }
  page.on('request', recordRequest)
  const mimeType = mobile ? 'image/png' : 'image/jpeg'
  const encoded = await page.evaluate(mime => {
    const canvas = document.createElement('canvas')
    canvas.width = 96
    canvas.height = 48
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#d7bd85'
    ctx.fillRect(0, 0, 96, 48)
    ctx.fillStyle = '#39576b'
    ctx.fillRect(0, 0, 32, 48)
    return canvas.toDataURL(mime).split(',')[1]
  }, mimeType)
  const base = Buffer.from(encoded, 'base64')
  const original = mobile ? base : withExif(base)
  await page.locator('#photo-file').setInputFiles({ name: mobile ? 'scatto.png' : 'scatto.jpg', mimeType, buffer: original })
  await page.locator('#photo-preview').waitFor({ state: 'visible' })
  await page.locator('#photo-preview').evaluate(img => img.decode())
  await noOverflow(page)
  assert.equal(await page.locator('#photo-preview').evaluate(img => img.naturalWidth), mobile ? 96 : 48)
  assert.equal(await page.locator('#photo-preview').evaluate(img => img.naturalHeight), mobile ? 48 : 96)
  assert.equal(await page.locator('#photo-date').inputValue(), mobile ? '' : '2025-06-07')
  assert.equal(await page.locator('#photo-direction').inputValue(), mobile ? '' : '123.4')
  assert.equal(await page.locator('#photo-north').inputValue(), mobile ? '' : 'M')
  assert.equal(await page.locator('#photo-gps').inputValue(), mobile ? '' : '39.308333, 16.250000')
  for (const id of ['photo-gps-status', 'photo-metadata-note']) assert.equal(await page.locator('#' + id).getAttribute('data-missing'), String(mobile))
  assert.ok(await page.locator('#use-photo-gps').isHidden())
  assert.equal(await page.locator('#photo-fields input[type="checkbox"]').count(), 0)
  assert.match(await page.locator('#photo-permissions').innerText(), /conservarlo privatamente e a utilizzare la foto per la revisione e la creazione di texture del gioco/)
  await page.locator('#report-kind').selectOption('tecnico')
  assert.equal(await page.locator('#report-place').evaluate(input => input.required), false)
  assert.equal(await page.locator('#report-description').evaluate(input => input.required), true)
  await page.locator('#report-kind').selectOption('foto')

  if (mobile) {
    await page.locator('#report-description').fill('')
    await page.locator('#photo-date').fill('2025-06-07')
    await page.locator('#photo-direction').fill('90')
    await page.locator('#photo-north').selectOption('T')
    await page.evaluate(() => {
      const gps = navigator.geolocation, get = gps.getCurrentPosition
      gps.getCurrentPosition = (_success, error) => {
        gps.getCurrentPosition = get
        error({ code: 1 })
      }
    })
    await page.locator('#use-device-gps').click()
    assert.match(await page.locator('#photo-gps-status').innerText(), /Accesso alla posizione negato/)
    assert.equal(await page.locator('#photo-metadata-note').getAttribute('data-missing'), 'false')
    await page.setViewportSize({ width: 844, height: 390 })
    await noOverflow(page)
    await page.setViewportSize({ width: 390, height: 844 })
    await noOverflow(page)
    await page.context().setGeolocation({ latitude: 39.30, longitude: 16.25, accuracy: 10 })
    await page.context().grantPermissions(['geolocation'], { origin: new URL(url).origin })
    await page.locator('#use-device-gps').click()
    await page.waitForFunction(() => document.getElementById('photo-gps').value === '39.300000, 16.250000')
    assert.match(await page.locator('#photo-gps-status').innerText(), /circa 10 m/)
    await page.locator('#photo-gps').fill('Piazza Bilotti')
    assert.equal(await page.locator('#photo-gps').evaluate(input => input.validity.valid), false)
    await page.locator('#photo-gps').fill('39.2931, 16.2562')
  } else {
    assert.match(await page.locator('#photo-gps-status').innerText(), /lette dai metadati della foto/)
    await page.locator('#clear-photo-gps').click()
    assert.match(await page.locator('#photo-gps-status').innerText(), /restano nei metadati dell’originale/)
    const preview = await page.locator('#photo-preview').getAttribute('src')
    await page.locator('#photo-file').setInputFiles({ name: 'guasta.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('file non valido') })
    await page.waitForFunction(() => document.getElementById('photo-status').dataset.error === 'true')
    assert.equal(await page.locator('#photo-preview').getAttribute('src'), preview)
  }

  const archive = await photoArchive(page)
  const originalFile = mobile ? 'foto-originale.png' : 'foto-originale.jpg'
  assert.deepEqual(Object.keys(archive).sort(), [originalFile, 'foto-revisione.jpg', 'segnalazione.txt'])
  assert.deepEqual(Buffer.from(archive[originalFile]), original)
  const text = strFromU8(archive['segnalazione.txt'])
  assert.match(text, /G22/)
  assert.match(text, /Con l’invio del contributo autorizzo la revisione e l’uso della foto per creare texture del gioco/)
  assert.ok(text.includes('Conservazione privata dell’originale autorizzata con l’invio: ' + originalFile))
  assert.match(text, /Data dello scatto: 2025-06-07/)
  assert.doesNotMatch(text, /Artista di prova/)
  if (mobile) assert.match(text, /GPS: 39\.293100, 16\.256200 \(inserito a mano\)/)
  else assert.doesNotMatch(text, /\nGPS:/)
  const metadata = ExifReader.load(archive['foto-revisione.jpg'], { expanded: true })
  assert.equal(metadata.file['Image Width'].value, mobile ? 96 : 48)
  assert.equal(metadata.file['Image Height'].value, mobile ? 48 : 96)
  assert.ok(!metadata.exif?.DateTimeOriginal && !metadata.exif?.Artist && !metadata.gps?.Latitude && !metadata.xmp && !metadata.iptc)

  if (!mobile) {
    await page.locator('#use-photo-gps').click()
    await page.locator('#photo-credit').fill('Collaboratore di prova')
    const shared = await photoArchive(page)
    assert.deepEqual(Buffer.from(shared['foto-originale.jpg']), original)
    const report = strFromU8(shared['segnalazione.txt'])
    assert.match(report, /Data dello scatto: 2025-06-07/)
    assert.match(report, /Direzione dello scatto: 123\.4° \(nord magnetico\)/)
    assert.match(report, /GPS: 39\.308333, 16\.250000 \(dalla foto\)/)
    assert.match(report, /Credito: Collaboratore di prova/)
    const wide = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 4200
      canvas.height = 10
      return canvas.toDataURL('image/jpeg').split(',')[1]
    })
    await page.locator('#photo-file').setInputFiles({ name: 'altra.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(wide, 'base64') })
    await page.waitForFunction(() => !document.getElementById('photo-date').value && !document.getElementById('download-report').disabled)
    await page.locator('#photo-preview').evaluate(img => img.decode())
    assert.equal(await page.locator('#photo-preview').evaluate(img => img.naturalWidth), 4096)
    assert.equal(await page.locator('#photo-credit').inputValue(), '')
    assert.ok(await page.locator('#use-photo-gps').isHidden())
    assert.equal(await page.locator('#photo-gps').inputValue(), '')
  }
  await page.locator('#remove-photo').click()
  assert.ok(await page.locator('#photo-preview').isHidden())
  assert.ok(await page.getByRole('button', { name: /Scarica segnalazione/ }).isVisible())
  page.off('request', recordRequest)
  assert.ok(requests.every(([origin, method]) => origin === new URL(url).origin && method === 'GET'), 'Le foto restano sul dispositivo')
}

async function atlas(page, mobile = false) {
  await page.getByRole('link', { name: /Dove servono foto/ }).click()
  await loaded(page)
  const mapTop = await page.locator('#mappa').evaluate(heading => heading.getBoundingClientRect().top)
  assert.ok(mapTop >= 0 && mapTop < 60, 'Il link dalla home arriva alla mappa: ' + mapTop)
  await link(page, 'Contribuisci').first().click()
  await loaded(page)
  assert.deepEqual(await page.locator('.site-nav nav a:not([data-account-link])').allTextContents(), ['Gioca', 'Contribuisci'])
  assert.deepEqual(await page.locator('.contribution-ways a').evaluateAll(links => links.map(a => a.getAttribute('href'))),
    ['#mappa', './fotografa.html', './segnala.html'])
  assert.ok(await page.locator('#map-sectors').isVisible())
  assert.equal(await page.locator('#map-sectors button').count(), 88)
  await noOverflow(page)
  await page.locator('#missing-only').check()
  assert.ok((await page.locator('#map-sectors button:disabled').count()) > 0)
  await page.locator('[data-sector="d1"]').click()
  assert.equal(await page.locator('#sector-select').inputValue(), 'd1')
  assert.ok(await page.locator('#map-sectors').isHidden())
  assert.ok(await page.locator('#block-layer .coverage-0').count())
  assert.equal(await page.locator('#building-layer path').getAttribute('fill'), '#bcc5bf')
  const g22 = 'citta-2000_negozi-g22'
  const marker = page.locator('#map-pins [data-place="' + g22 + '"]')
  const mapBox = await page.locator('#map-frame').boundingBox(), markerBox = await marker.boundingBox()
  assert.ok(markerBox.x >= mapBox.x && markerBox.y >= mapBox.y
    && markerBox.x + markerBox.width <= mapBox.x + mapBox.width
    && markerBox.y + markerBox.height <= mapBox.y + mapBox.height, 'Il luogo sul bordo del settore resta visibile')
  await marker.click()
  assert.match(await page.locator('#place-detail').innerText(), /Isolato a nord-est, G22/)
  assert.match(await page.locator('#place-detail').innerText(), /Servono frontale e scorcio/)
  assert.match(await page.locator('#place-detail .view-counts').innerText(), /0\s+Frontale\s+0\s+Scorcio/)
  assert.equal(await marker.getAttribute('aria-pressed'), 'true')
  await page.locator('#place-detail summary', { hasText: 'Dall’alto' }).click()
  assert.ok(await page.locator('#place-detail a.reference-title').first().isVisible())
  await noOverflow(page)
  if (mobile) {
    await page.setViewportSize({ width: 844, height: 390 })
    await noOverflow(page)
    await page.setViewportSize({ width: 390, height: 844 })
    await noOverflow(page)
  }
  await page.reload()
  await loaded(page)
  assert.match(await page.locator('#place-detail h3').textContent(), /G22/)

  await link(page, 'Contribuisci qui →').click()
  await page.locator('#download-report:enabled').waitFor()
  assert.equal(await page.locator('#report-kind').inputValue(), 'foto')
  assert.match(await page.locator('#report-place').inputValue(), /G22/)
  assert.ok(await page.locator('#report-view').isVisible())
  assert.match(await page.locator('#view-link').getAttribute('href'), /gioca\.html\?view=/)
  await noOverflow(page)
  await page.locator('#report-description').fill('Fotografare il prospetto nord e i balconi.')
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: /Scarica segnalazione/ }).click()
  const downloaded = await pending
  assert.equal(downloaded.suggestedFilename(), 'cosenza3d-segnalazione.txt')
  const report = await readFile(await downloaded.path(), 'utf8')
  assert.match(report, /G22/)
  assert.match(report, /Riferimento: citta-2000_negozi-g22/)
  assert.match(report, /https:\/\/carlolucibello\.github\.io\/cosenza3d-play\/\?view=/)
  assert.match(report, /prospetto nord/)
  await photoReport(page, mobile)
  await page.getByRole('button', { name: 'Rimuovi la vista' }).click()
  assert.ok(await page.locator('#report-view').isHidden())
  assert.ok(!new URL(page.url()).searchParams.has('view'))
}

async function shotAtlas(page, mobile = false) {
  await page.goto(new URL('contribuisci.html', url).href)
  await loaded(page)
  const toggle = page.getByRole('checkbox', { name: 'Punti di scatto' })
  const layer = page.locator('#map-shot-pins')
  const tile = page.locator('[data-sector="f3"]')
  assert.ok(await layer.isHidden())
  await toggle.check()
  assert.match(await tile.getAttribute('class'), /has-shots/)
  await tile.click()
  const marker = layer.locator('[data-shot="bilotti-da-sud"]')
  assert.equal(await marker.locator('i').evaluate(arrow => arrow.style.rotate), '318deg')
  await marker.click()
  assert.equal(await marker.getAttribute('aria-pressed'), 'true')
  const detail = page.locator('#shot-detail')
  assert.match(await detail.innerText(), /318° dal nord/)
  assert.match(await detail.locator('a.reference-title').getAttribute('href'), /commons\.wikimedia\.org/)
  if (mobile) {
    await page.setViewportSize({ width: 844, height: 390 })
    await noOverflow(page)
    await page.setViewportSize({ width: 390, height: 844 })
  }
  await noOverflow(page)
  await page.reload()
  await loaded(page)
  assert.equal(await marker.getAttribute('aria-pressed'), 'true')
  await page.locator('#sector-select').selectOption('f4')
  assert.equal(await layer.locator('[data-shot="kennedy-asse"] i').textContent(), '•')
  await toggle.uncheck()
  assert.ok(await layer.isHidden())
  assert.ok(await page.locator('#map-pins').isVisible())
}

async function referenceLocation(page) {
  await page.goto(new URL('contribuisci.html?luogo=quartieri-centro_misasi', url).href)
  await loaded(page)
  assert.match(await page.locator('#place-detail .coverage-label').textContent(), /Posizione di zona/)
  assert.ok(await page.locator('[data-place="quartieri-centro_misasi"]').isVisible())
  assert.ok(new URL(await link(page, 'Vedi nel gioco ↗').getAttribute('href'), url).searchParams.has('view'))
  await page.goto(new URL('privacy.html', url).href)
  assert.ok(await page.locator('#privacy-offline').isVisible())
  assert.ok(await page.locator('#privacy-online').isHidden())
  await noOverflow(page)
}

async function offlineSurvey(page) {
  await page.goto(new URL('contribuisci.html#come-fotografare', url).href)
  await link(page, 'Prepara un rilievo fotografico').click()
  await page.locator('#survey-offline').waitFor()
  assert.ok(await page.locator('#survey-form').isHidden())
  await noOverflow(page)
  await link(page, 'Proponi una foto').click()
  await page.locator('#download-report:enabled').waitFor()
  assert.equal(await page.locator('#report-kind').inputValue(), 'foto')
  assert.ok(await page.locator('#survey-layout').isHidden())
}

const isFull = () => document.fullscreenElement === document.documentElement
const gameReady = page => page.waitForFunction(() => document.body.dataset.ready === 'true')

// The game takes the place of the page it is opened from, because a change of page would leave fullscreen.
async function fullscreenGame(options) {
  const context = await launchProfile(options)
  try {
    const page = await context.newPage()
    page.on('pageerror', e => errors.push(String(e)))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    const press = target => options.hasTouch ? target.tap() : target.click()
    await page.goto(url)
    await page.evaluate(() => scrollTo(0, 60))
    await press(page.locator('.hero').getByRole('link', { name: /Gioca/ }))
    await page.waitForFunction(isFull)
    await gameReady(page)
    assert.ok(await page.evaluate(isFull), 'Il gioco parte a schermo intero')
    assert.equal(new URL(page.url()).pathname, '/cosenza3d-play/gioca.html')
    assert.equal(await page.title(), 'Cosenza3d')
    assert.equal(await page.locator('.site-header').count(), 0)
    assert.equal(await page.locator('link[rel=stylesheet]').count(), 1, 'Restano solo gli stili del gioco')
    const exit = page.getByRole('button', { name: 'Esci dallo schermo intero', exact: true })
    await press(exit)
    await page.waitForFunction(() => !document.fullscreenElement)
    await press(page.locator('#pins'))
    assert.ok(await page.evaluate(() => !document.fullscreenElement), 'Dopo l’uscita il gioco resta nella finestra')
    await page.goBack()
    await page.locator('.hero h1').waitFor()
    assert.equal(await page.locator('#view').count(), 0)
    await page.waitForFunction(() => scrollY === 60)
    await page.goForward()
    await gameReady(page)
    await page.goBack()
    await page.locator('.hero h1').waitFor()

    await press(link(page, 'Città 2000'))
    await gameReady(page)
    assert.ok(await page.evaluate(isFull))
    assert.equal(new URL(page.url()).search, '?luogo=citta-2000')
    await page.waitForFunction(() => document.querySelector('#location').textContent.includes('Città 2000'))
    await page.reload()
    await gameReady(page)
    assert.ok(await page.locator('#hud').isVisible(), 'L’indirizzo apre il gioco anche da solo')
    await page.goBack()
    await page.locator('.hero h1').waitFor()

    // Without permission for fullscreen the link still leads to the game.
    await page.goto(url)
    await page.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.reject(new TypeError('negato')) })
    await press(page.locator('.hero').getByRole('link', { name: /Gioca/ }))
    await page.waitForURL(/gioca\.html$/)
    await gameReady(page)
    assert.ok(await page.evaluate(() => !document.fullscreenElement))
  } finally {
    await context.close()
  }
}

async function photoWalk(page, mobile) {
  await page.context().clearPermissions()
  await page.goto(new URL('fotografa.html', url).href)
  await page.locator('#photo-map[data-ready]').waitFor()
  assert.equal(await page.locator('[aria-pressed=true]').textContent(), 'Libera')
  assert.equal(await page.locator('#photo-account').isVisible(), false)
  const image = await page.evaluate(() => {
    // Chromium can send an empty hardware reading while the test is driving the compass.
    for (const type of ['deviceorientation', 'deviceorientationabsolute']) {
      window.addEventListener(type, event => { if (event.isTrusted) event.stopImmediatePropagation() })
    }
    const canvas = document.createElement('canvas')
    canvas.width = 480
    canvas.height = 320
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#dbcb94'
    ctx.fillRect(0, 0, 480, 320)
    ctx.fillStyle = '#284950'
    for (let x = 20; x < 450; x += 50) ctx.fillRect(x, 100, 25, 100)
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = canvas.captureStream(10)
      window.fakeCamera = stream
      window.newFrame = i => {
        ctx.fillStyle = 'rgb(' + i * 40 + ',65,90)'
        ctx.fillRect(0, 0, 110, 110)
      }
      requestAnimationFrame(() => ctx.fillRect(0, 0, 2, 2))
      return stream
    }
    return canvas.toDataURL('image/jpeg').split(',')[1]
  })
  await page.locator('#open-camera').click()
  await page.locator('#shutter:enabled').waitFor()
  await page.evaluate(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute',
    { absolute: true, alpha: 90, beta: 100, gamma: 0 })))
  await page.locator('#shutter').click()
  await page.locator('#strip img').waitFor()
  assert.equal(await page.evaluate(() => window.fakeCamera.active), false)
  await page.locator('#discard').click()
  await page.locator('button[value=discard]').click()
  await page.locator('#pick-photos:enabled').waitFor()
  await page.evaluate(() => {
    navigator.geolocation.watchPosition = success => {
      const timestamp = Date.now()
      window.setPoint = (i, speed) => success({
        timestamp: timestamp - 3000 + 3000 * i,
        coords: { latitude: 39.30224 + .000027 * i, longitude: 16.25223, accuracy: 3, speed },
      })
      window.setPoint(0, 0)
      return 42
    }
    navigator.geolocation.clearWatch = () => { window.setPoint = null }
  })
  await page.locator('[data-mode=palazzo]').click()
  await page.locator('#open-camera').click()
  await page.locator('#shutter:enabled').waitFor()
  await page.evaluate(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute',
    { absolute: true, alpha: 90, beta: 100, gamma: 0 })))
  await page.locator('#shutter').click()
  await page.locator('#camera-mode', { hasText: '1 / 4' }).waitFor()
  await page.evaluate(() => {
    window.newFrame(1)
    window.setPoint(1, 0)
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute',
      { absolute: true, alpha: 120, beta: 80, gamma: 0 }))
  })
  await page.locator('#camera-mode', { hasText: '2 / 4' }).waitFor({ timeout: 6000 })
  assert.equal(await page.locator('#angles .taken').count(), 2)
  await page.locator('#stop-camera').click()
  assert.equal(await page.evaluate(() => window.setPoint), null)
  const guided = page.waitForEvent('download')
  await page.locator('#send').click()
  const archive = unzipSync(await readFile(await (await guided).path()))
  const manifest = JSON.parse(strFromU8(archive[Object.keys(archive).find(file => file.endsWith('serie.json'))]))
  assert.equal(manifest.modo, 'palazzo')
  assert.deepEqual(manifest.foto.map(f => [f.direzione, f.inclinazione, f.gps_precisione]), [[270, 10, 3], [240, -10, 3]])
  assert.ok(manifest.foto.every(f => f.istante && f.gps_origine === 'attuale'))
  await page.locator('#discard').click()
  await page.locator('button[value=discard]').click()
  await page.locator('#pick-photos:enabled').waitFor()
  const jpeg = Buffer.from(image, 'base64')
  const one = { name: 'uno.jpg', mimeType: 'image/jpeg', buffer: jpeg }
  await page.locator('#gallery').setInputFiles([one, { ...one, name: 'copia.jpg' }, { ...one, name: 'due.jpg', buffer: withExif(jpeg) }])
  await page.locator('#capture-status', { hasText: 'già presente' }).waitFor()
  assert.match(await page.locator('#group-label').textContent(), /Serie 1 di 2/)
  await page.locator('#next').click()
  assert.match(await page.locator('#capture-title').textContent(), /Quale palazzo/)
  await page.reload()
  await page.locator('#photo-map[data-ready]').waitFor()
  await page.locator('#next').click()
  const [x, y] = await page.locator('#photo-map').evaluate(canvas => {
    const r = canvas.getBoundingClientRect(), ctx = canvas.getContext('2d')
    for (let y = canvas.height * .4; y < canvas.height * .7; y += 6) {
      for (let x = canvas.width * .3; x < canvas.width * .7; x += 6) {
        const pixels = ctx.getImageData(x - 4, y - 4, 9, 9).data
        if (pixels.every((v, i) => v === [194, 204, 199, 255][i % 4])) return [r.x + x * r.width / canvas.width, r.y + y * r.height / canvas.height]
      }
    }
    throw new Error('Nessuna sagoma visibile')
  })
  if (mobile) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
  await page.locator('#tip', { hasText: 'Palazzo selezionato' }).waitFor()
  await noOverflow(page)
  if (mobile) {
    await page.setViewportSize({ width: 844, height: 390 })
    await noOverflow(page)
    await page.setViewportSize({ width: 390, height: 844 })
  }
  const pending = page.waitForEvent('download')
  await page.locator('#send').click()
  const zip = unzipSync(await readFile(await (await pending).path()))
  const entries = Object.keys(zip).filter(name => name.endsWith('serie.json')).map(name => JSON.parse(strFromU8(zip[name])))
  assert.equal(entries.length, 2)
  assert.equal(entries[0].foto[0].scattata_il, '2025-06-07')
  assert.equal(entries[0].foto[0].direzione, 123.4)
  assert.ok(entries[1].edificio)
  assert.equal(entries[1].foto[0].scattata_il, undefined)
  for (const series of entries) {
    const file = zip[series.id + '/' + series.foto[0].file]
    assert.ok(file && !Buffer.from(file).includes('Exif'))
  }
}

try {
  const desktop = await open({ viewport: { width: 1440, height: 900 } })
  await home(desktop)
  await atlas(desktop)
  await shotAtlas(desktop)
  await referenceLocation(desktop)
  await offlineSurvey(desktop)
  await photoWalk(desktop, false)
  await desktop.close()
  console.log('Sito desktop OK · home senza WebGL, atlante, punti di scatto, segnalazione, foto con EXIF, orientamento, consensi, GPS e ZIP')

  const mobile = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await home(mobile)
  await atlas(mobile, true)
  await shotAtlas(mobile, true)
  await photoWalk(mobile, true)
  await mobile.setViewportSize({ width: 320, height: 568 })
  await noOverflow(mobile)
  await mobile.close()
  console.log('Sito touch OK · navigazione, rotazione, fotocamera simulata, galleria, GPS negato, mappa e ZIP delle serie')

  await Promise.all([
    fullscreenGame({ viewport: { width: 1440, height: 900 } }),
    fullscreenGame({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }),
  ])
  console.log('Gioca OK · schermo intero dal clic e dal tocco, uscita, ritorno al sito e rifiuto del browser')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await host.close()
}
