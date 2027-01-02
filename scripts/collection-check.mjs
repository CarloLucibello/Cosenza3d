import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { launch } from './browser.mjs'
import { fakeCamera, shoot, withExif } from '../tests/fotocamera-browser.mjs'
import { apriRaccolta } from './regia/raccolta.mjs'

const isLocal = url => ['http:', 'https:'].includes(url.protocol)
  && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
const site = new URL(process.env.COLLECTION_SITE_URL || 'http://localhost:5173/')
const mail = new URL(process.env.COLLECTION_MAIL_URL || 'http://127.0.0.1:54324')
const stack = process.env.COLLECTION_STACK
assert.ok(isLocal(site) && isLocal(mail), 'Il collaudo usa Vite e Mailpit su loopback')
const output = '.cache/collection'
await mkdir(output, { recursive: true })

const text = (page, selector, expected) => page.locator(selector).filter({ hasText: expected }).waitFor()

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

async function accountIsolation(author, other, seriesCode) {
  const account = new URL('account.html', site).href
  const rows = '#contribution-list li'
  await other.goto(account)
  const address = await signIn(other)
  await saveProfile(other, 'Secondo account di prova')
  await text(other, '#history-status', 'Qui compariranno i tuoi contributi.')
  const otherCode = await liveShots(other)
  await other.goto(account)
  await text(other, rows, otherCode)
  assert.equal(await other.locator(rows).count(), 1)
  await author.goto(account)
  await text(author, rows, seriesCode)
  assert.equal(await author.locator(rows).count(), 2)
  assert.equal(await author.locator(rows).filter({ hasText: otherCode }).count(), 0)
  await author.screenshot({ path: output + '/i-miei-contributi.jpg', fullPage: true })
  console.log('Account OK · storico delle serie isolato')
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

// Each live shot travels and is stored as one file.
async function liveShots(page, count = 1, accepted = false) {
  await page.goto(new URL('fotografa.html?riferimento=marulla_stadio', site).href)
  await text(page, '#place-name', 'Marulla')
  await page.locator('#unselect').waitFor()
  await page.context().setGeolocation({ latitude: 39.3083, longitude: 16.25, accuracy: 5 })
  await page.context().grantPermissions(['geolocation'])
  await page.evaluate(fakeCamera)
  const uploads = []
  const record = request => { if (request.method() === 'PUT') uploads.push(new URL(request.url()).pathname.split('/').at(-1)) }
  page.on('request', record)
  await shoot(page, count)
  if (accepted) {
    await text(page, '#photo-consent summary', 'già accettato')
    assert.ok(await page.locator('#accept-photos').isHidden())
  } else await page.locator('#accept-photos').check()
  await page.getByRole('button', { name: 'Invia ' + count + ' foto' }).click()
  const code = await photosReceived(page, count)
  page.off('request', record)
  assert.deepEqual(uploads, Array(count).fill('originale'))
  if (stack) {
    const rows = await studio(`select c.riferimento, c.luogo, c.stato, f.byte_revisione, f.chiave_originale = f.chiave_revisione as unico,
        f.gps_origine, f.latitudine, f.longitudine
      from public.foto f join public.contributi c on f.contributo = c.id where c.codice = '${code}'`)
    assert.equal(rows.length, count)
    for (const { luogo, ...row } of rows) {
      assert.deepEqual(row, { riferimento: 'marulla_stadio', stato: 'ricevuto', byte_revisione: null, unico: true,
        gps_origine: 'attuale', latitudine: 39.3083, longitudine: 16.25 })
      assert.match(luogo, /Marulla/)
    }
  }
  console.log(count + ' foto dal vivo OK · luogo dall’atlante, un solo file caricato e archiviato per scatto')
  return code
}

async function seriesFromGallery(page) {
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 32
    const context = canvas.getContext('2d')
    context.fillStyle = '#40635a'
    context.fillRect(0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg').split(',')[1]
  })
  const image = withExif(Buffer.from(encoded, 'base64'))
  const url = new URL('fotografa.html?riferimento=marulla_stadio', site)
  await page.goto(url.href)
  await page.locator('#unselect').waitFor()
  await page.locator('#gallery').setInputFiles({ name: 'prova.jpg', mimeType: 'image/jpeg', buffer: image })
  await text(page, '#capture-title', 'Le tue foto')
  await page.getByRole('button', { name: 'Accedi per inviare' }).click()
  await signIn(page)
  await page.waitForURL(url.href)
  await page.locator('#accept-photos').check()
  await page.getByRole('button', { name: 'Invia 1 foto' }).click()
  const code = await photosReceived(page, 1)
  if (stack) {
    const [row] = await studio(`select c.modo, c.edificio, c.stato, c.luogo, c.riferimento, f.ruolo, f.consenso, f.credito, f.scattata_il, f.gps_origine, f.longitudine
      from public.foto f join public.contributi c on f.contributo = c.id where c.codice = '${code}'`)
    assert.equal(row.modo, 'galleria')
    assert.ok(row.edificio)
    assert.equal(row.gps_origine, 'foto')
    assert.equal(row.longitudine, 16.25)
    assert.equal(row.stato, 'ricevuto')
    assert.equal(row.riferimento, 'marulla_stadio')
    assert.match(row.luogo, /Marulla/)
    assert.equal(row.ruolo, 'rilievo')
    assert.equal(row.consenso, '2027-01-01-serie')
    assert.match(row.credito, /^Cosenza · [A-F0-9]{6}$/)
    assert.equal(row.scattata_il, null)
  }
  console.log('Serie OK · galleria con GPS, email, profilo automatico e consegna')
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
    assert.equal((await collection.approvaCatalogo(contribution, 'edificio-' + contribution.edificio, { [photo.id]: 'frontale' })).stato, 'approvato')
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
  const mobile = await open(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await mobile.goto(new URL('privacy.html', site).href)
  await mobile.locator('#privacy-collaudo').waitFor()
  const series = await seriesFromGallery(mobile)
  await liveShots(mobile, 2, true)
  await mobile.goto(new URL('account.html', site).href)
  await saveProfile(mobile, 'Collaboratore di prova', 'https://example.com/')
  const other = await open(browser, { viewport: { width: 1440, height: 900 } })
  const address = await accountIsolation(mobile, other, series.code)
  if (stack) await reviewPhoto(mobile, other, address, series)
  await mobile.getByRole('button', { name: 'Esci', exact: true }).click()
  await mobile.locator('#email-form').waitFor()
  assert.ok(await mobile.locator('#account-history').isHidden())
} finally {
  await browser.close()
}
