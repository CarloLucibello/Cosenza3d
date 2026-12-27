import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { launch } from './browser.mjs'

const isLocal = url => ['http:', 'https:'].includes(url.protocol)
  && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
const site = new URL(process.env.COLLECTION_SITE_URL || 'http://localhost:5173/')
const mail = new URL(process.env.COLLECTION_MAIL_URL || 'http://127.0.0.1:54324')
assert.ok(isLocal(site) && isLocal(mail), 'Il collaudo usa Vite e Mailpit su loopback')
const output = '.cache/collection'
await mkdir(output, { recursive: true })

const matchesFunction = suffix => url => isLocal(url) && url.pathname === '/functions/v1/contributi' + suffix
const text = (page, selector, expected) => page.locator(selector).filter({ hasText: expected }).waitFor()
const receipt = async page => {
  await page.locator('#report-confirmation').waitFor()
  const code = await page.locator('#report-code').textContent()
  assert.match(code, /^C3D-[A-F0-9]{8}$/)
  return code
}

async function open(browser, options) {
  const page = await browser.newPage(options)
  await page.route('**/*', route => isLocal(new URL(route.request().url())) ? route.fallback() : route.abort())
  page.setDefaultTimeout(15_000)
  return page
}

async function mailCode(address) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const url = new URL('/api/v1/search', mail)
    url.searchParams.set('query', 'to:' + address)
    const response = await fetch(url)
    assert.ok(response.ok, 'API di Mailpit disponibile')
    const { messages } = await response.json()
    if (messages?.length) {
      const { Text, HTML } = await fetch(new URL('/api/v1/message/' + messages[0].ID, mail)).then(r => r.json())
      const code = /\b\d{6}\b/.exec(Text || HTML)?.[0]
      assert.ok(code, 'L’email di prova contiene il codice monouso')
      return code
    }
    await delay(500)
  }
  throw new Error('Mailpit non ha ricevuto il codice monouso.')
}

async function guest(page) {
  await page.goto(site.href)
  await page.locator('[data-account-link]').waitFor()
  await page.getByRole('link', { name: /Hai trovato qualcosa da correggere/ }).click()
  await page.locator('#send-report').waitFor()
  const description = 'Prova locale. Il marciapiede termina prima dell’incrocio.'
  await page.locator('#report-description').fill(description)
  const attempts = []
  let firstCode
  await page.route(matchesFunction(''), async route => {
    if (route.request().method() !== 'POST') return route.fallback()
    assert.equal(route.request().headers().authorization, undefined)
    attempts.push(route.request().postDataJSON().id)
    if (attempts.length > 1) return route.fallback()
    const response = await route.fetch()
    assert.ok(response.ok(), await response.text())
    firstCode = (await response.json()).codice
    await route.abort()
  })
  await page.locator('#send-report').click()
  await page.locator('#report-status[data-error="true"]').waitFor()
  assert.equal(await page.locator('#report-description').inputValue(), description)
  await page.locator('#send-report').click()
  assert.equal(await receipt(page), firstCode)
  assert.deepEqual(attempts, [attempts[0], attempts[0]])
  await page.screenshot({ path: output + '/segnalazione-ricevuta.jpg' })
  console.log('Ospite OK · perdita della risposta, nuovo tentativo con lo stesso codice')
}

async function collector(page) {
  await page.goto(new URL('contribuisci.html?luogo=citta-2000_negozi-g22', site).href)
  await page.getByRole('link', { name: 'Contribuisci qui →' }).click()
  await page.locator('#send-report').waitFor()
  assert.match(await page.locator('#report-place').inputValue(), /G22/)
  const view = await page.locator('#view-link').getAttribute('href')
  const description = 'Prova locale. Vista frontale del prospetto nord.'
  await page.locator('#report-description').fill(description)
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 32
    const context = canvas.getContext('2d')
    context.fillStyle = '#40635a'
    context.fillRect(0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page.locator('#photo-file').setInputFiles({ name: 'collaudo.png', mimeType: 'image/png', buffer: Buffer.from(encoded, 'base64') })
  await page.locator('#photo-preview').waitFor()
  await page.locator('#photo-gps').fill('39.2931, 16.2562')
  const uploads = []
  await page.route(matchesFunction(''), route => {
    if (route.request().method() === 'POST') uploads.push(route.request().postDataJSON())
    return route.fallback()
  })
  await page.getByRole('button', { name: 'Accedi per inviare la foto' }).click()
  await page.locator('#email-form').waitFor()
  assert.equal(uploads.length, 0)
  await page.reload()
  const address = 'collaudo-' + crypto.randomUUID() + '@example.com'
  await page.locator('#login-email').fill(address)
  await page.locator('#request-otp').click()
  await page.locator('#otp-form').waitFor()
  await page.locator('#login-otp').fill(await mailCode(address))
  await page.locator('#otp-form button').click()
  await page.locator('#profile-name').fill('Fotografo di prova')
  await page.locator('#profile-link').fill('https://example.com/')
  await page.locator('#profile-form button').click()
  await text(page, '#profile-status', 'Profilo salvato.')
  await page.getByRole('link', { name: 'Torna alla scheda' }).click()
  await text(page, '#report-status', 'Bozza ripristinata')
  assert.equal(await page.locator('#report-description').inputValue(), description)
  assert.equal(await page.locator('#view-link').getAttribute('href'), view)
  assert.equal(await page.locator('#photo-gps').inputValue(), '39.2931, 16.2562')
  await page.locator('#photo-preview').evaluate(image => image.decode())
  await text(page, '#profile-credit', 'Fotografo di prova')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

  const copies = []
  await page.route(url => isLocal(url) && url.searchParams.has('X-Amz-Signature'), route => {
    if (route.request().method() !== 'PUT') return route.fallback()
    copies.push(route.request().headers()['content-type'])
    if (copies.length === 2) return route.abort()
    return route.fallback()
  })
  await page.getByRole('button', { name: 'Invia contributo con foto' }).click()
  await text(page, '#report-status[data-error="true"]', 'Caricamento della foto interrotto')
  assert.ok(await page.locator('#photo-preview').isVisible())
  await page.locator('#send-report').click()
  const code = await receipt(page)
  assert.equal(uploads.length, 2)
  assert.deepEqual(uploads[0], uploads[1])
  assert.deepEqual(copies, ['image/png', 'image/jpeg', 'image/png', 'image/jpeg'])
  assert.equal(uploads[1].foto.credito, 'Fotografo di prova')
  assert.equal(uploads[1].foto.gps_origine, 'manuale')
  assert.equal(uploads[1].foto.scattata_il, '')
  await page.locator('#receipt-account').click()
  await text(page, '#contribution-list li', code)
  await text(page, '#contribution-list li', 'Ricevuto')
  await text(page, '#approved-photos', '0')
  await text(page, '#used-photos', '0')
  await page.screenshot({ path: output + '/i-miei-contributi.jpg', fullPage: true })
  await page.getByRole('button', { name: 'Esci', exact: true }).click()
  await page.locator('#email-form').waitFor()
  assert.ok(await page.locator('#account-history').isHidden())
  console.log('Foto OK · accesso con codice, bozza, retry dei caricamenti, storico e uscita')
  console.log('Contributo di prova', code)
}

const browser = await launch()
try {
  const desktop = await open(browser, { viewport: { width: 1440, height: 900 } })
  await guest(desktop)
  await desktop.close()
  const mobile = await open(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await collector(mobile)
  await mobile.close()
} finally {
  await browser.close()
}
