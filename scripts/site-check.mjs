import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { launch } from './browser.mjs'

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

async function atlas(page, mobile = false) {
  await link(page, 'Contribuisci').first().click()
  await loaded(page)
  assert.ok(await page.locator('#map-sectors').isVisible())
  assert.equal(await page.locator('#map-sectors button').count(), 56)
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
  await page.getByRole('button', { name: 'Rimuovi la vista' }).click()
  assert.ok(await page.locator('#report-view').isHidden())
  assert.ok(!new URL(page.url()).searchParams.has('view'))
}

try {
  const desktop = await open({ viewport: { width: 1440, height: 900 } })
  await home(desktop)
  await atlas(desktop)
  await desktop.close()
  console.log('Sito desktop OK · home senza WebGL, griglia, filtro, isolato, fonti, segnalazione scaricabile')

  const mobile = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await home(mobile)
  await atlas(mobile, true)
  await mobile.setViewportSize({ width: 320, height: 568 })
  await noOverflow(mobile)
  await mobile.close()
  console.log('Sito touch OK · navigazione a 390 px, rotazione, salvataggio e schermo compatto')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await host.close()
}
