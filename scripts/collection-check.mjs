import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { launch } from './browser.mjs'
import { apriRaccolta } from './regia/raccolta.mjs'

const isLocal = url => ['http:', 'https:'].includes(url.protocol)
  && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
const site = new URL(process.env.COLLECTION_SITE_URL || 'http://localhost:5173/')
const mail = new URL(process.env.COLLECTION_MAIL_URL || 'http://127.0.0.1:54324')
const stack = process.env.COLLECTION_STACK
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
  assert.ok(await page.locator('#download-report').isHidden() && await page.locator('#copy-report').isHidden())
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
  await page.getByRole('link', { name: 'Segnala un errore', exact: true }).click()
  await page.locator('#send-report').waitFor()
  assert.match(await page.locator('#report-place').inputValue(), /G22/)
  const view = await page.locator('#view-link').getAttribute('href')
  const photo = new URL(await page.locator('#report-photo').getAttribute('href'), page.url())
  assert.equal(photo.pathname, new URL('fotografa.html', site).pathname)
  assert.equal(photo.searchParams.get('riferimento'), 'citta-2000_negozi-g22')
  const description = 'Prova locale. Il prospetto nord è più alto del reale.'
  await page.locator('#report-description').fill(description)
  const reports = []
  await page.route(matchesFunction(''), route => {
    if (route.request().method() === 'POST') reports.push(route.request())
    return route.fallback()
  })
  await page.getByRole('link', { name: 'Accedi', exact: true }).click()
  await page.locator('#email-form').waitFor()
  assert.equal(reports.length, 0)
  await page.reload()
  await signIn(page)
  await saveProfile(page, 'Collaboratore di prova', 'https://example.com/')
  await page.getByRole('link', { name: 'Torna alla scheda' }).click()
  await text(page, '#report-status', 'Bozza ripristinata')
  assert.equal(await page.locator('#report-description').inputValue(), description)
  assert.equal(await page.locator('#view-link').getAttribute('href'), view)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.locator('#send-report').click()
  const code = await receipt(page)
  assert.equal(reports.length, 1)
  assert.match(reports[0].headers().authorization, /^Bearer /)
  assert.equal(reports[0].postDataJSON().riferimento, 'citta-2000_negozi-g22')
  await page.locator('#receipt-account').click()
  await text(page, '#contribution-list li', code)
  await text(page, '#contribution-list li', 'Ricevuto')
  await page.screenshot({ path: output + '/i-miei-contributi.jpg', fullPage: true })
  console.log('Segnalazione OK · accesso con codice, bozza di testo ripresa dopo l’accesso e storico')
  return code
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

async function accountIsolation(author, other, reportCode) {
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
  await text(author, rows, reportCode)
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

async function photosReceived(page, count) {
  await text(page, '#thanks-title', count + (count === 1 ? ' foto ricevuta' : ' foto ricevute'))
  const code = (await page.locator('#thanks-codes').textContent()).match(/C3D-[A-F0-9]{8}/)?.[0]
  assert.ok(code)
  return code
}

// A live shot travels and is stored as one file.
async function liveShot(page) {
  await page.goto(new URL('fotografa.html?riferimento=citta-2000_negozi-g22', site).href)
  await text(page, '#place-name', 'G22')
  await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 480
    const context = canvas.getContext('2d')
    let x = 0
    setInterval(() => { context.fillStyle = `hsl(${x += 40} 40% 50%)`; for (let i = 0; i < 640; i += 40) context.fillRect(i, 0, 20, 480) }, 60)
    navigator.mediaDevices.getUserMedia = async () => canvas.captureStream(15)
  })
  const uploads = []
  const record = request => { if (request.method() === 'PUT') uploads.push(new URL(request.url()).pathname.split('/').at(-1)) }
  page.on('request', record)
  await page.locator('#open-camera').click()
  await page.locator('#shutter:enabled').click()
  await page.getByRole('button', { name: 'Invia 1 foto' }).click()
  const code = await photosReceived(page, 1)
  page.off('request', record)
  assert.deepEqual(uploads, ['originale'])
  if (stack) {
    const [row] = await studio(`select c.riferimento, c.luogo, c.stato, f.byte_revisione, f.chiave_originale = f.chiave_revisione as unico
      from public.foto f join public.contributi c on f.contributo = c.id where c.codice = '${code}'`)
    assert.deepEqual({ ...row, luogo: undefined }, { riferimento: 'citta-2000_negozi-g22', luogo: undefined, stato: 'ricevuto', byte_revisione: null, unico: true })
    assert.match(row.luogo, /G22/)
  }
  console.log('Scatto dal vivo OK · luogo dall’atlante, un solo file caricato e archiviato')
}

async function seriesFromGallery(page) {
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
  const code = await photosReceived(page, 1)
  if (stack) {
    const [row] = await studio(`select c.modo, c.edificio, c.stato, c.luogo, c.riferimento, f.ruolo, f.consenso, f.credito, f.scattata_il
      from public.foto f join public.contributi c on f.contributo = c.id where c.codice = '${code}'`)
    assert.equal(row.modo, 'galleria')
    assert.equal(row.edificio, '7d2599c1529f44d0-0:1')
    assert.equal(row.stato, 'ricevuto')
    assert.match(row.riferimento, /^[a-z0-9_-]+$/)
    assert.doesNotMatch(row.luogo, /7d2599c1529f44d0/)
    assert.equal(row.ruolo, 'rilievo')
    assert.equal(row.consenso, '2026-12-28-serie')
    assert.match(row.credito, /^Cosenza · [A-F0-9]{6}$/)
    assert.equal(row.scattata_il, null)
  }
  console.log('Serie OK · galleria senza EXIF, sagoma, email, profilo automatico e consegna')
  return { code, image }
}

// The Regia signs in with the session of the second account, against the same local service.
async function regia(reviewer) {
  const url = new URL(process.env.VITE_SUPABASE_URL), chiave = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  assert.ok(isLocal(url) && chiave, 'La revisione usa la funzione su loopback')
  const session = await reviewer.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.endsWith('-auth-token')))))
  const files = new Map([['sessione.json', { token: session.access_token, rinnovo: session.refresh_token, scade: session.expires_at * 1000 }]])
  return apriRaccolta({ url: url.origin, chiave }, {
    leggiFile: name => files.get(name) ?? null, scriviFile: (name, data) => files.set(name, data), togliFile: name => files.delete(name),
    cartellaDi: id => resolve(output, 'regia', id),
  })
}

async function reviewPhoto(author, reviewer, address, { code, image }) {
  const [photo] = await studio(`select f.id, f.credito from public.foto f join public.contributi c on c.id = f.contributo
    where c.codice = '${code}'`)
  assert.match(photo?.credito, /^Cosenza · [A-F0-9]{6}$/)
  const collection = await regia(reviewer), refused = () => assert.rejects(collection.elenco(['ricevuto']), /non è abilitato alla revisione/)
  await refused()

  const target = `(select id from auth.users where email = '${address}')`
  const [grant] = await studio(`insert into public.revisori (utente) values (${target}) returning utente`)
  assert.ok(grant?.utente)
  try {
    const { contributi, archivio } = await collection.elenco(['ricevuto', 'in_revisione', 'approvato'])
    const contribution = contributi.find(c => c.codice === code)
    assert.deepEqual(contribution?.foto, [photo.id])
    assert.ok(archivio.byte > 0)
    const { file } = await collection.anteprima(contribution.id, photo.id)
    assert.deepEqual([...(await readFile(file)).subarray(0, 2)], [0xff, 0xd8])
    assert.deepEqual((await collection.originale(photo.id)).dati, image)
    assert.equal((await collection.cambiaStato(contribution.id, 'approvato')).stato, 'approvato')
  } finally {
    await studio(`delete from public.revisori where utente = ${target} returning utente`)
  }
  await refused()

  const used = await studio(`insert into public.utilizzi (foto, elemento)
    select f.id, v.elemento from public.foto f join public.contributi c on c.id = f.contributo and c.codice = '${code}' and c.stato = 'approvato'
    cross join (values ('facciata-collaudo'), ('dettaglio-collaudo')) as v(elemento) returning id`)
  assert.equal(used.length, 2)
  await author.goto(new URL('account.html', site).href)
  await text(author, '#contribution-list li', 'Approvato')
  assert.equal(await author.locator('#approved-photos').textContent(), '1')
  assert.equal(await author.locator('#used-photos').textContent(), '1')
  console.log('Revisione OK · abilitazione e revoca, elenco e foto letti dalla Regia, originale e conteggi')
}

const browser = await launch()
try {
  const desktop = await open(browser, { viewport: { width: 1440, height: 900 } })
  await guest(desktop)
  await desktop.close()
  const mobile = await open(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const code = await collector(mobile)
  await accountLimit(mobile)
  const other = await open(browser, { viewport: { width: 1440, height: 900 } })
  const address = await accountIsolation(mobile, other, code)
  await mobile.getByRole('button', { name: 'Esci', exact: true }).click()
  await mobile.locator('#email-form').waitFor()
  assert.ok(await mobile.locator('#account-history').isHidden())
  const series = await seriesFromGallery(mobile)
  await liveShot(mobile)
  if (stack) await reviewPhoto(mobile, other, address, series)
} finally {
  await browser.close()
}
