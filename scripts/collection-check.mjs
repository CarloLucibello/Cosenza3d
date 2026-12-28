import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { launch } from './browser.mjs'

const isLocal = url => ['http:', 'https:'].includes(url.protocol)
  && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
const site = new URL(process.env.COLLECTION_SITE_URL || 'http://localhost:5173/')
const mail = new URL(process.env.COLLECTION_MAIL_URL || 'http://127.0.0.1:54324')
const stack = process.env.COLLECTION_STACK
assert.ok(isLocal(site) && isLocal(mail), 'Il collaudo usa Vite e Mailpit su loopback')
const output = '.cache/collection'
await mkdir(output, { recursive: true })

const matchesFunction = suffix => url => isLocal(url) && url.pathname === '/functions/v1/contributi' + suffix
const signedObject = url => isLocal(url) && url.searchParams.has('X-Amz-Signature')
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
      const code = /\b\d{6,10}\b/.exec(Text || HTML)?.[0]
      assert.ok(code, 'L’email di prova contiene il codice monouso')
      return code
    }
    await delay(500)
  }
  throw new Error('Mailpit non ha ricevuto il codice monouso.')
}

async function signIn(page) {
  const address = 'collaudo-' + crypto.randomUUID() + '@example.com'
  await page.locator('#login-email').fill(address)
  await page.locator('#request-otp').click()
  await page.locator('#otp-form').waitFor()
  await page.locator('#login-otp').fill(await mailCode(address))
  await page.locator('#otp-form button').click()
  return address
}

async function saveProfile(page, name, link = '') {
  await page.locator('#profile-name').fill(name)
  await page.locator('#profile-link').fill(link)
  await page.locator('#profile-form button').click()
  await text(page, '#profile-status', 'Profilo salvato.')
}

async function guest(page) {
  await page.goto(site.href)
  await page.locator('[data-account-link]').waitFor()
  await page.getByRole('link', { name: /Hai trovato qualcosa da correggere/ }).click()
  await page.locator('#send-report').waitFor()
  const notice = page.locator('#report-data-link a')
  assert.ok(await notice.isVisible())
  const [privacy] = await Promise.all([page.waitForEvent('popup'), notice.click()])
  await privacy.locator('#privacy-collaudo').waitFor()
  await privacy.close()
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
  const image = Buffer.from(encoded, 'base64')
  await page.locator('#photo-file').setInputFiles({ name: 'collaudo.png', mimeType: 'image/png', buffer: image })
  await page.locator('#photo-preview').waitFor()
  await page.locator('#photo-gps').fill('39.2931, 16.2562')
  const uploads = []
  await page.route(matchesFunction(''), route => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON()
      if (body.foto) uploads.push(body)
    }
    return route.fallback()
  })
  await page.getByRole('button', { name: 'Accedi per inviare la foto' }).click()
  await page.locator('#email-form').waitFor()
  const notice = page.getByRole('link', { name: 'Informativa sulla privacy ↗' })
  assert.equal(new URL(await notice.getAttribute('href'), page.url()).pathname, new URL('privacy.html', site).pathname)
  assert.equal(uploads.length, 0)
  await page.reload()
  await signIn(page)
  await saveProfile(page, 'Fotografo di prova', 'https://example.com/')
  await page.getByRole('link', { name: 'Torna alla scheda' }).click()
  await text(page, '#report-status', 'Bozza ripristinata')
  assert.equal(await page.locator('#report-description').inputValue(), description)
  assert.equal(await page.locator('#view-link').getAttribute('href'), view)
  assert.equal(await page.locator('#photo-gps').inputValue(), '39.2931, 16.2562')
  await page.locator('#photo-preview').evaluate(image => image.decode())
  await text(page, '#profile-credit', 'Fotografo di prova')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

  const copies = []
  const lifetimes = []
  await page.route(signedObject, route => {
    if (route.request().method() !== 'PUT') return route.fallback()
    copies.push(route.request().headers()['content-type'])
    lifetimes.push(new URL(route.request().url()).searchParams.get('X-Amz-Expires'))
    // R2 returns the expiry error without CORS headers.
    if (copies.length === 2) return route.fulfill({ status: 403 })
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
  assert.deepEqual(lifetimes, ['900', '900', '900', '900'])
  assert.equal(uploads[1].foto.credito, 'Fotografo di prova')
  assert.equal(uploads[1].foto.gps_origine, 'manuale')
  assert.equal(uploads[1].foto.scattata_il, '')
  await page.locator('#receipt-account').click()
  await text(page, '#contribution-list li', code)
  await text(page, '#contribution-list li', 'Ricevuto')
  await text(page, '#approved-photos', '0')
  await text(page, '#used-photos', '0')
  await page.screenshot({ path: output + '/i-miei-contributi.jpg', fullPage: true })
  console.log('Foto OK · accesso con codice, bozza, recupero dopo la scadenza simulata di un upload e storico')
  return { code, image }
}

async function report(page, description) {
  await page.goto(new URL('segnala.html?tipo=tecnico', site).href, { waitUntil: 'domcontentloaded' })
  await page.locator('#report-description').fill(description)
  await page.locator('#send-report').click()
}

async function accountLimit(page) {
  for (let i = 2; i <= 20; i++) {
    await report(page, `Segnalazione di prova ${i}.`)
    await receipt(page)
  }
  const excess = 'Segnalazione di prova oltre il limite.'
  await report(page, excess)
  await text(page, '#report-status[data-error="true"]', 'numero massimo di invii per oggi')
  assert.equal(await page.locator('#report-description').inputValue(), excess)
  console.log('Limite OK · 20 schede per account, la proposta in eccesso resta nel modulo')
}

async function accountIsolation(author, other, photoCode) {
  const account = new URL('account.html', site).href
  await other.goto(account)
  const address = await signIn(other)
  await saveProfile(other, 'Secondo account di prova')
  await text(other, '#history-status', 'Qui compariranno i tuoi contributi.')
  await report(other, 'Prova dal secondo account.')
  const code = await receipt(other)
  await other.locator('#receipt-account').click()
  const rows = '#contribution-list li'
  await text(other, rows, code)
  assert.equal(await other.locator(rows).count(), 1)
  await author.goto(account)
  await text(author, rows, photoCode)
  assert.equal(await author.locator(rows).count(), 20)
  assert.equal(await author.locator(rows).filter({ hasText: code }).count(), 0)
  console.log('Account OK · storico isolato e limite indipendente per il secondo account')
  return address
}

async function studio(sql) {
  const { stdout } = await promisify(execFile)('supabase', ['db', 'query', `--stack=${stack}`, '--output-format', 'json', sql], {
    env: { ...process.env, SUPABASE_EXPERIMENTAL_STACK_ENABLED: '1', SUPABASE_TELEMETRY_DISABLED: '1' },
  })
  return JSON.parse(stdout).rows
}

async function seriesFromGallery(page, image) {
  await page.goto(new URL('fotografa.html', site).href)
  await page.locator('#photo-map[data-ready]').waitFor()
  await page.locator('#gallery').setInputFiles({ name: 'prova.png', mimeType: 'image/png', buffer: image })
  await text(page, '#capture-title', 'Quale palazzo')
  const box = await page.locator('#photo-map').boundingBox()
  await page.touchscreen.tap(box.x + box.width / 2 + 74, box.y + box.height / 2 - 29)
  await text(page, '#tip', 'Palazzo selezionato')
  await page.getByRole('button', { name: 'Accedi per inviare' }).click()
  await signIn(page)
  await page.waitForURL(/fotografa\.html$/)
  await page.getByRole('button', { name: 'Invia 1 foto' }).click()
  await text(page, '#capture-status', 'Foto ricevute')
  const code = (await page.locator('#capture-status').textContent()).match(/C3D-[A-F0-9]{8}/)?.[0]
  assert.ok(code)
  if (stack) {
    const [row] = await studio(`select c.modo, c.edificio, c.stato, f.ruolo, f.consenso, f.credito, f.scattata_il
      from public.foto f join public.contributi c on f.contributo = c.id where c.codice = '${code}'`)
    assert.equal(row.modo, 'galleria')
    assert.equal(row.edificio, '7d2599c1529f44d0-0:1')
    assert.equal(row.stato, 'ricevuto')
    assert.equal(row.ruolo, 'rilievo')
    assert.equal(row.consenso, '2026-12-28-serie')
    assert.match(row.credito, /^Cosenza · [A-F0-9]{6}$/)
    assert.equal(row.scattata_il, null)
  }
  console.log('Serie OK · galleria senza EXIF, sagoma, email, profilo automatico e consegna')
}

async function reviewPhoto(author, reviewer, address, { code, image }) {
  const [photo] = await studio(`select f.id, f.credito from public.foto f join public.contributi c on c.id = f.contributo
    where c.codice = '${code}'`)
  assert.equal(photo?.credito, 'Fotografo di prova')
  await reviewer.goto(new URL('account.html?revisione', site).href)
  await reviewer.locator('#review-id').fill(photo.id)
  const load = reviewer.getByRole('button', { name: 'Carica foto' })
  const failure = '#review-status[data-error="true"]'
  const download = reviewer.locator('#review-download')
  await load.click()
  await text(reviewer, failure, 'non è abilitato alla revisione')

  const target = `(select id from auth.users where email = '${address}')`
  const [grant] = await studio(`insert into public.revisori (utente) values (${target}) returning utente`)
  assert.ok(grant?.utente)
  try {
    const lifetimes = []
    await reviewer.route(signedObject, route => {
      if (route.request().method() !== 'GET') return route.fallback()
      lifetimes.push(new URL(route.request().url()).searchParams.get('X-Amz-Expires'))
      if (lifetimes.length === 1) return route.fulfill({ status: 403 })
      return route.fallback()
    })
    await load.click()
    await text(reviewer, failure, 'Impossibile leggere il file in archivio')
    assert.ok(await download.isHidden())
    await load.click()
    await download.waitFor()
    await reviewer.locator('#review-preview img').evaluate(preview => preview.decode())
    await reviewer.locator('#review-version').selectOption('originale')
    await load.click()
    await download.waitFor()
    const [file] = await Promise.all([reviewer.waitForEvent('download'), download.click()])
    assert.deepEqual(await readFile(await file.path()), image)
    assert.deepEqual(lifetimes, ['300', '300', '300'])
  } finally {
    await studio(`delete from public.revisori where utente = ${target} returning utente`)
  }
  await load.click()
  await text(reviewer, failure, 'non è abilitato alla revisione')
  assert.ok(await download.isHidden())

  const used = await studio(`with approvata as (
      update public.contributi set stato = 'approvato' where codice = '${code}' returning id
    )
    insert into public.utilizzi (foto, elemento)
    select f.id, v.elemento from public.foto f join approvata a on f.contributo = a.id
    cross join (values ('facciata-collaudo'), ('dettaglio-collaudo')) as v(elemento) returning id`)
  assert.equal(used.length, 2)
  await author.reload()
  await text(author, '#contribution-list li', 'Approvato')
  assert.equal(await author.locator('#approved-photos').textContent(), '1')
  assert.equal(await author.locator('#used-photos').textContent(), '1')
  console.log('Revisione OK · abilitazione e revoca, lettura dopo scadenza simulata, originale e conteggi')
}

const browser = await launch()
try {
  const desktop = await open(browser, { viewport: { width: 1440, height: 900 } })
  await guest(desktop)
  await desktop.close()
  const mobile = await open(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const photo = await collector(mobile)
  await accountLimit(mobile)
  const other = await open(browser, { viewport: { width: 1440, height: 900 } })
  const address = await accountIsolation(mobile, other, photo.code)
  if (stack) await reviewPhoto(mobile, other, address, photo)
  await mobile.getByRole('button', { name: 'Esci', exact: true }).click()
  await mobile.locator('#email-form').waitFor()
  assert.ok(await mobile.locator('#account-history').isHidden())
  await seriesFromGallery(mobile, photo.image)
} finally {
  await browser.close()
}
