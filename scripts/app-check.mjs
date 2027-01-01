import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { preview } from 'vite'
import { digest } from '../src/blocchi/impronta.ts'
import { isCityManifest, phoneManifest } from '../src/blocchi/manifesto.ts'
import extensions from '../src/estensioni.json' with {type:'json'}
import { launch } from './browser.mjs'

// Uses the packaged city and serves a changed index, collision file and road names from a simulated release.
const mode = process.argv[2]
assert.ok(['ios', 'android'].includes(mode), 'Indica ios o android')
const local = file => readFile(`.cache/${mode}-web/${file}`)
const bundled = JSON.parse(await local(phoneManifest))
assert.ok(isCityManifest(bundled))
for (const { id } of extensions) {
  for (const file of [`data/telefono/${id}.ktx2`, `data/suolo-${id}.webp`])
    assert.ok(bundled.files[file]?.size > 0, file)
}
const index = JSON.parse(await local(bundled.index))
const oldSolids = 'citta/' + index.files.collisioni
const solids = await local(oldSolids)
solids[4] ^= 1 // Changes the gzip timestamp while preserving the geometry.
index.files.collisioni = 'collisioni-' + digest(solids) + '.bin'
const nextSolids = 'citta/' + index.files.collisioni
const nextIndex = Buffer.from(JSON.stringify(index))
const indexName = 'citta/indice-' + createHash('sha256').update(nextIndex).digest('hex').slice(0, 14) + '.json'
const names = 'data/vie.json'
const changed = new Map([
  [indexName, nextIndex],
  [nextSolids, solids],
  [names, Buffer.concat([await local(names), Buffer.from('\n')])],
])
const published = { ...bundled, revision: bundled.revision + 1, index: indexName, files: { ...bundled.files } }
delete published.files[bundled.index]
delete published.files[oldSolids]
for (const [file, bytes] of changed) published.files[file] = { size: bytes.length, hash: digest(bytes) }
published.id = digest(Buffer.from(JSON.stringify(published.files)))
assert.ok(isCityManifest(published))

const server = await preview({
  mode,
  preview: { host: '127.0.0.1', port: 4193, strictPort: false, open: false },
})
const url = new URL('?check=1', server.resolvedUrls.local[0])
try {
  const browser = await launch()
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })
    const failures = []
    const downloads = []
    const headers = { 'access-control-allow-origin': '*' }
    let remote
    let interrupted = false
    await page.context().route('**/*', route => {
      const request = new URL(route.request().url())
      if (request.origin === url.origin) return route.continue()
      if (request.origin === 'https://www.cosenza3d.it') {
        const file = request.pathname.slice(1)
        if (file === phoneManifest) return remote ? route.fulfill({ json: remote, headers }) : route.abort('internetdisconnected')
        downloads.push(file)
        if (interrupted && file === names) return route.abort('internetdisconnected')
        const body = changed.get(file)
        if (body) return route.fulfill({ body, headers })
      }
      failures.push(route.request().url())
      return route.abort()
    })
    page.on('response', response => {
      if (!response.ok()) failures.push(response.url())
    })
    page.on('pageerror', error => failures.push(error.message))
    await page.goto(url.href)
    await page.waitForFunction(() => document.body.dataset.ready === 'true')
    assert.equal(await page.evaluate(() => window.sim.appCity.id), bundled.id)

    assert.ok(await page.locator('#full').isHidden())
    await page.locator('#mini').tap()
    await page.locator('#atlas').waitFor()
    assert.ok(await page.locator('#locate').isHidden())
    await page.getByRole('button', { name: 'Rende', exact: true }).tap()
    await page.getByRole('button', { name: /Via Pietro Mascagni/ }).tap()
    await page.locator('#panel').waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.querySelector('#location').textContent.includes('Mascagni'))

    await page.locator('#home').tap()
    await page.locator('#walk').tap()
    await page.waitForFunction(() => !!window.sim.flight.walker)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.locator('#rotate[open]').waitFor()
    await page.setViewportSize({ width: 844, height: 390 })
    await page.locator('#rotate').waitFor({ state: 'hidden' })
    assert.ok(await page.evaluate(() => !!window.sim.flight.walker))
    const snapshot = await page.evaluate(() => {
      window.open = (url, target) => { window.photoLink = { url, target } }
      return window.sim.flight.pose
    })
    await page.getByRole('button', { name: 'Invia foto' }).tap()
    const { url: external, target } = await page.evaluate(() => window.photoLink)
    const photos = new URL(external)
    assert.equal(target, '_blank')
    assert.equal(photos.origin + photos.pathname + photos.search, 'https://www.cosenza3d.it/fotografa.html')
    const point = new URLSearchParams(photos.hash.slice(1))
    assert.equal(point.get('ios'), mode === 'ios' ? '1' : null)
    assert.deepEqual(point.get('view').split(',').map(Number), [snapshot.x, snapshot.y, snapshot.z, snapshot.heading, snapshot.pitch])
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.locator('#panel').waitFor({ state: 'hidden' })
    assert.deepEqual(await page.evaluate(() => window.sim.flight.pose), snapshot)
    await page.locator('#pause').tap()
    if (mode === 'ios') {
      await page.getByRole('button', { name: /Fotografa qui/ }).tap()
      // Simulate iOS reclaiming the game while the browser is open.
      await page.reload()
      await page.waitForFunction(() => document.body.dataset.ready === 'true')
      assert.deepEqual(await page.evaluate(() => window.sim.flight.pose), snapshot)
      assert.ok(await page.evaluate(() => !!window.sim.flight.walker))
      assert.ok(await page.locator('#panel').isHidden())
    } else {
      await page.locator('#resume').tap()
      const back = () => page.evaluate(() => window.indietro())
      const panel = page.locator('#panel')
      await page.locator('#sun').tap()
      assert.ok(await back())
      assert.ok(await page.locator('#daytime').isHidden())
      await page.locator('#mini').tap()
      assert.ok(await back())
      assert.ok(await panel.isHidden())
      assert.ok(await back())
      assert.ok(await panel.getByText('in pausa').isVisible())
      assert.equal(await back(), false)
    }

    const refresh = () => page.evaluate(() => window.sim.appCity.refresh())
    await refresh()
    if (mode === 'android') {
      remote = { ...published, format: published.format + 1 }
      assert.equal(await refresh(), undefined)
      assert.deepEqual(downloads, [])

      remote = published
      interrupted = true
      assert.equal(await refresh(), undefined)
      assert.deepEqual(downloads.sort(), [...changed.keys()].sort())
      remote = undefined
      await page.reload()
      await page.waitForFunction(() => document.body.dataset.ready === 'true')
      assert.equal(await page.evaluate(() => window.sim.appCity.id), bundled.id)
      await refresh()
      downloads.length = 0
    }

    remote = published
    interrupted = false
    assert.equal(await refresh(), published.id)
    assert.deepEqual(downloads.sort(), mode === 'android' ? [names] : [...changed.keys()].sort())
    assert.equal(await page.evaluate(() => window.sim.appCity.id), bundled.id)
    remote = undefined
    await page.reload()
    await page.waitForFunction(() => document.body.dataset.ready === 'true')
    assert.equal(await page.evaluate(() => window.sim.appCity.id), published.id)
    assert.ok(await page.evaluate(file => window.sim.appCity.url(file).startsWith('blob:'), nextSolids))
    assert.equal(await page.evaluate(file => fetch(window.sim.appCity.url(file)).then(response => response.text()).then(text => text.endsWith('\n')), names), true)
    await page.locator('#mini').tap()
    await page.getByRole('button', { name: 'Rende centro storico', exact: true }).tap()
    const sheet = page.waitForResponse('**/data/suolo-rende-borgo.webp')
    await page.getByRole('button', { name: /Piazza degli Eroi/ }).tap()
    assert.ok((await sheet).ok())
    await page.waitForFunction(() => document.querySelector('#location').textContent === 'Piazza degli Eroi')
    assert.deepEqual(failures, [])
    console.log(`Pacchetto ${mode} OK · avvio offline, mappa, passeggiata, rotazione, foto e aggiornamento della città`)
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
