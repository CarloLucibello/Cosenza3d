import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launch } from './browser.mjs'

const server = await preview({
  mode: 'ios',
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
    await page.locator('#pause').tap()
    assert.equal(await page.getByRole('button', { name: 'Fotografa qui', exact: true }).count(), 0)
    assert.deepEqual(failures, [])
    console.log('Pacchetto iOS OK · avvio locale, mappa di Rende, passaggio a piedi e rotazione')
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
