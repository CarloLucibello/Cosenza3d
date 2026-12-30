import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launch } from './browser.mjs'

// Tries in Chromium the package of a phone app: node scripts/app-check.mjs ios|android
const mode = process.argv[2]
assert.ok(['ios', 'android'].includes(mode), 'Indica ios o android')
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
    await page.context().route('**/*', route => {
      if (new URL(route.request().url()).origin === url.origin) return route.continue()
      failures.push(route.request().url())
      return route.abort()
    })
    page.on('response', response => {
      if (!response.ok()) failures.push(response.url())
    })
    page.on('pageerror', error => failures.push(error.message))
    await page.goto(url.href)
    await page.waitForFunction(() => document.body.dataset.ready === 'true')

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
    assert.deepEqual(failures, [])
    console.log(`Pacchetto ${mode} OK · avvio locale, mappa, passeggiata, rotazione e ritorno dalle foto`)
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
