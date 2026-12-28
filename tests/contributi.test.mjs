import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { AwsClient } from 'aws4fetch'
import { archive } from '../supabase/functions/contributi/archivio.ts'
import { handle } from '../supabase/functions/contributi/gestore.ts'
import { network, senderKey } from '../supabase/functions/contributi/mittente.ts'
import { anna, bruno, database } from './supabase.mjs'

const keys = { accessKeyId: 'prova', secretAccessKey: 'solo-per-il-collaudo' }
const objects = new Map()
let data, bucket, store, afterInspection, failCopyTo

// Recreate the signature over the method and headers actually sent.
async function signed(request, url) {
  const query = url.searchParams, given = query.get('X-Amz-Signature')
  if (!given) return request.headers.authorization?.includes('Credential=prova/')
  const names = query.get('X-Amz-SignedHeaders').split(';').filter(name => name !== 'host')
  const datetime = query.get('X-Amz-Date')
  const seconds = query.get('X-Amz-Expires')
  const issued = Date.parse(datetime.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, '$1-$2-$3T$4:$5:$6Z'))
  if (!(Date.now() < issued + Number(seconds) * 1000)) return false
  const plain = new URL(url.pathname, url)
  plain.searchParams.set('X-Amz-Expires', seconds)
  const again = await new AwsClient({ ...keys, service: 's3', region: 'auto' }).sign(plain, {
    method: request.method, headers: Object.fromEntries(names.map(name => [name, request.headers[name] ?? ''])),
    aws: { signQuery: true, allHeaders: true, datetime },
  })
  return new URL(again.url).searchParams.get('X-Amz-Signature') === given
}

before(async () => {
  data = await database()
  bucket = createServer(async (request, response) => {
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    const url = new URL(request.url, `http://${request.headers.host}`), key = url.pathname.slice('/foto/'.length)
    const end = (status, headers = {}, body = '') => response.writeHead(status, headers).end(body)
    if (!await signed(request, url)) return end(403)
    const etag = body => `"${body.length}-${body.at(-1)}"`
    if (request.method === 'DELETE') return objects.delete(key), end(204)
    if (request.method === 'GET') {
      const body = objects.get(key)
      if (!body) return end(404)
      if (!request.headers.range) return end(200, {}, body)
      end(206, { etag: etag(body), 'content-range': `bytes 0-15/${body.length}` }, body.subarray(0, 16))
      return afterInspection?.(key)
    }
    const source = request.headers['x-amz-copy-source']
    if (!source) return objects.set(key, Buffer.concat(chunks)), end(200)
    const body = objects.get(source.slice('/foto/'.length))
    if (!body) return end(404)
    if (etag(body) !== request.headers['x-amz-copy-source-if-match']) return end(412)
    if (key === failCopyTo) return end(409)
    objects.set(key, body)
    end(200, {}, '<CopyObjectResult/>')
  })
  await new Promise(resolve => bucket.listen(0, '127.0.0.1', resolve))
  store = archive({ endpoint: `http://127.0.0.1:${bucket.address().port}`, bucket: 'foto', ...keys })
})
after(async () => {
  bucket.closeAllConnections()
  bucket.close()
  await data.db.close()
})
beforeEach(async () => {
  objects.clear()
  afterInspection = null
  failCopyTo = null
  await data.server('delete from contributi')
  await data.server('delete from invii_ospiti')
})

async function send(body, { user = null, sender = 'rete', path = '' } = {}) {
  const request = new Request('https://example.org/contributi' + path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })
  const response = await handle(request, {
    user, sender, archive: () => store,
    rpc: async (name, args) => {
      const names = Object.keys(args)
      const [row] = await data.server(`select ${name}(${names.map((n, i) => `${n} => $${i + 1}`)}) as result`, Object.values(args))
      return row.result
    },
  })
  return { status: response.status, ...await response.json() }
}
const confirm = (id, user) => send({ id }, { user, path: '/conferma' })
const text = (extra = {}) => ({ id: randomUUID(), tipo: 'tecnico', luogo: '', descrizione: ' La mappa non si apre. ', ...extra })

const original = Buffer.concat([Buffer.from('\0\0\0\x18ftypheic\0\0\0\0', 'latin1'), Buffer.alloc(100, 1)])
const review = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(50, 2)])
const withPhoto = () => text({
  tipo: 'foto', luogo: 'Piazza Duomo', vista: [75.6, 242.19, -36.5, 180, 0], a_piedi: true,
  foto: { formato: 'heic', byte_originale: original.length, byte_revisione: review.length, larghezza: 4096, altezza: 3072,
    latitudine: 39.2931, longitudine: 16.2562, gps_origine: 'foto', credito: ' Anna ', consenso: '2026-12-27' },
})
const upload = ({ url, tipo }, body, type = tipo) => fetch(url, { method: 'PUT', headers: { 'content-type': type }, body })

test('un ospite invia un testo e un secondo invio della stessa scheda restituisce lo stesso codice', async () => {
  const report = text()
  const first = await send(report)
  assert.equal(first.status, 200)
  assert.equal(first.stato, 'ricevuto')
  assert.match(first.codice, /^C3D-/)
  assert.deepEqual(await send(report), first)
  assert.deepEqual(await data.server('select autore, luogo, descrizione from contributi'), [{ autore: null, luogo: null, descrizione: 'La mappa non si apre.' }])
  assert.equal((await send(report, { user: anna })).status, 409)
})

test('ogni rete invia cinque segnalazioni al giorno e ogni account venti', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await send(text())).status, 200)
  assert.equal((await send(text())).status, 429)
  assert.equal((await send(text(), { sender: 'altra rete' })).status, 200)
  for (let i = 0; i < 20; i++) assert.equal((await send(text(), { user: anna })).status, 200)
  assert.equal((await send(text(), { user: anna })).status, 429)
  assert.equal((await send(text(), { user: bruno })).status, 200)
  await data.db.exec(`update invii_ospiti set creato_il = now() - interval '25 hours'`)
  assert.equal((await send(text())).status, 200)
})

test('una foto passa dal caricamento firmato all’archivio privato anche dopo un URL scaduto', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  const report = withPhoto()
  assert.equal((await send(report)).status, 401)
  const first = await send(report, { user: anna })
  assert.deepEqual([first.status, first.stato], [200, 'in_attesa'])
  assert.equal((await confirm(report.id, anna)).status, 409)
  assert.equal(new URL(first.caricamenti.originale.url).searchParams.get('X-Amz-Expires'), '900')
  t.mock.timers.tick(900_000)
  assert.equal((await upload(first.caricamenti.originale, original)).status, 403)
  const { codice, caricamenti } = await send(report, { user: anna })
  assert.equal(codice, first.codice)

  assert.equal((await upload(caricamenti.originale, original, 'text/html')).status, 403)
  assert.equal((await upload(caricamenti.originale, Buffer.alloc(5000))).status, 403)
  assert.equal((await upload(caricamenti.originale, original)).status, 200)
  assert.equal((await upload(caricamenti.revisione, review)).status, 200)
  assert.equal((await confirm(report.id, bruno)).status, 404)

  const done = await confirm(report.id, anna)
  assert.deepEqual([done.status, done.stato, done.caricamenti], [200, 'ricevuto', undefined])
  assert.deepEqual(await confirm(report.id, anna), done)
  const [photo] = await data.server('select f.*, c.vista, c.a_piedi from foto f join contributi c on c.id = f.contributo')
  assert.deepEqual([...objects.keys()].sort(), [photo.chiave_originale, photo.chiave_revisione])
  assert.ok(objects.get(photo.chiave_originale).equals(original) && photo.caricata_il)
  assert.deepEqual([photo.vista, photo.a_piedi, photo.credito, photo.latitudine], [[75.6, 242.19, -36.5, 180, 0], true, 'Anna', 39.2931])
})

test('soltanto i revisori ottengono URL temporanei per i file già archiviati', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  const report = withPhoto()
  const { caricamenti } = await send(report, { user: anna })
  const [photo] = await data.server('select id from foto')
  const read = (user, versione = 'revisione', id = photo.id) => send({ id, versione }, { user, path: '/revisione' })
  await data.db.query('insert into revisori (utente) values ($1)', [bruno])
  assert.equal((await read(null)).status, 401)
  assert.equal((await read(anna)).status, 403)
  assert.equal((await read(bruno)).status, 404)
  assert.equal((await read(bruno, 'revisione', randomUUID())).status, 404)
  assert.equal((await read(bruno, 'altra')).status, 400)

  await upload(caricamenti.originale, original)
  await upload(caricamenti.revisione, review)
  assert.equal((await confirm(report.id, anna)).status, 200)
  const urls = []
  for (const [versione, name, bytes] of [['revisione', photo.id + '.jpg', review], ['originale', photo.id + '.heic', original]]) {
    const file = await read(bruno, versione)
    assert.deepEqual([file.status, file.nome], [200, name])
    const url = new URL(file.url)
    assert.equal(url.searchParams.get('X-Amz-Expires'), '300')
    const response = await fetch(url)
    assert.equal(response.status, 200)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes)
    assert.equal((await fetch(new URL(url.pathname, url))).status, 403)
    urls.push(url)
  }
  t.mock.timers.tick(300_000)
  for (const url of urls) assert.equal((await fetch(url)).status, 403)
  const renewed = await read(bruno)
  assert.equal((await fetch(renewed.url)).status, 200)
  await data.db.query('delete from revisori where utente = $1', [bruno])
  assert.equal((await read(bruno)).status, 403)
})

test('un file che non è una foto o cambia dopo il controllo non entra in archivio', async () => {
  const report = withPhoto()
  const { caricamenti } = await send(report, { user: anna })
  await upload(caricamenti.originale, Buffer.alloc(original.length, 60))
  await upload(caricamenti.revisione, review)
  assert.equal((await confirm(report.id, anna)).status, 422)
  assert.equal(objects.size, 0)

  await upload(caricamenti.originale, original)
  await upload(caricamenti.revisione, review)
  afterInspection = key => objects.set(key, Buffer.alloc(original.length, 60))
  assert.equal((await confirm(report.id, anna)).status, 500)
  assert.ok([...objects.keys()].every(key => key.startsWith('in-arrivo/')))
  assert.deepEqual(await data.server('select stato from contributi'), [{ stato: 'in_attesa' }])
})

test('i dati non validi vengono rifiutati senza registrare nulla', async () => {
  for (const body of ['', '[]', text({ id: '1' }), text({ tipo: 'altro' }), text({ descrizione: ' ' }), text({ fonte: 'javascript:alert(1)' }),
    text({ vista: [1, 2] }), text({ vista: 'qui' }), text({ foto: 'sì' })]) assert.equal((await send(body)).status, 400, JSON.stringify(body))
  assert.equal((await send(text({ descrizione: 'a'.repeat(50_000) }))).status, 413)
  const huge = withPhoto()
  huge.foto.byte_originale = 30_000_001
  assert.equal((await send(huge, { user: anna })).status, 400)
  assert.deepEqual(await data.server('select id from contributi'), [])
  assert.deepEqual(await data.server('select id from invii_ospiti'), [])
})

test('la pulizia toglie le impronte dopo un giorno e le foto mai caricate dopo due', async () => {
  await send(text())
  await send(withPhoto(), { user: anna })
  await data.db.exec(`update invii_ospiti set creato_il = now() - interval '25 hours'; update contributi set creato_il = now() - interval '3 days'; select pulisci_contributi()`)
  assert.deepEqual(await data.server('select id from invii_ospiti'), [])
  assert.deepEqual(await data.server('select stato from contributi'), [{ stato: 'ricevuto' }])
})

test('le funzioni del database si chiamano solo dal server', async () => {
  for (const role of ['anon', 'authenticated'])
    for (const call of [`registra_contributo('{}', null, 'x')`, `contributo_inviato('${anna}', null)`, `conferma_foto('${anna}', '${anna}')`,
      `file_da_revisionare('${anna}', '${bruno}', false)`, 'pulisci_contributi()'])
      await assert.rejects(data.as(role, anna, 'select ' + call), { code: '42501' }, call)
})

test('gli ospiti si distinguono per rete, senza conservarne l’indirizzo', async () => {
  assert.equal(network('203.0.113.7'), '203.0.113.7')
  assert.equal(network('::ffff:203.0.113.7'), '203.0.113.7')
  assert.equal(network('2001:db8:1:2::1'), network('2001:0DB8:0001:0002:aaaa:bbbb:cccc:dddd'))
  assert.notEqual(network('2001:db8:1:2::1'), network('2001:db8:1:3::1'))
  assert.equal(network('2001:db8::1'), '2001:db8:0:0::/64')
  const key = await senderKey('203.0.113.7', 'segreto')
  assert.match(key, /^[0-9a-f]{64}$/)
  assert.notEqual(key, await senderKey('203.0.113.7', 'altro segreto'))
})

const withSurvey = () => ({
  id: randomUUID(), luogo: 'Facciata di prova', credito: 'Autrice di prova', consenso: '2026-12-28-rilievi',
  foto: ['rilievo', 'verifica', 'rilievo'].map(ruolo => {
    const { consenso, credito, ...file } = withPhoto().foto
    return { ...file, id: randomUUID(), ruolo }
  }),
})
const withSeries = (count = 1) => ({
  id: randomUUID(), luogo: 'Via di prova', credito: 'Autrice di prova', consenso: '2026-12-28-serie',
  modo: 'palazzo', edificio: '987654321',
  foto: Array.from({ length: count }, (_, i) => {
    const { consenso, credito, ...file } = withPhoto().foto
    return { ...file, id: randomUUID(), ruolo: (i + 1) % 8 === 0 ? 'verifica' : 'rilievo',
      istante: '2026-12-28T10:15:30.000Z', inclinazione: -10.5 }
  }),
})
const surveyRequest = (id, path = '', user = anna, foto_id) => send({ id, foto_id }, { user, path: '/rilievo' + path })

test('la serie accetta una sola foto, valida modo e metadati prima del database', async () => {
  const series = withSeries()
  const registered = await send(series, { user: anna, path: '/rilievo' })
  assert.equal(registered.status, 200)
  assert.deepEqual(registered.foto, [{ id: series.foto[0].id, ordine: 1, ruolo: 'rilievo', caricata_il: null }])
  const badMode = { ...withSeries(), modo: 'panorama' }
  assert.equal((await send(badMode, { user: anna, path: '/rilievo' })).status, 400)
  const badRole = withSeries(8)
  badRole.foto[7].ruolo = 'rilievo'
  assert.equal((await send(badRole, { user: anna, path: '/rilievo' })).status, 400)
  const badTime = withSeries()
  badTime.foto[0].istante = 'ieri'
  assert.equal((await send(badTime, { user: anna, path: '/rilievo' })).status, 400)
})

test('il rilievo manuale elimina i campi EXIF vuoti prima della validazione', async () => {
  const survey = withSurvey()
  survey.foto[0].scattata_il = ''
  survey.foto[0].direzione = null
  survey.foto[0].nord = ''
  const response = await send(survey, { user: anna, path: '/rilievo' })
  assert.equal(response.status, 200)
  assert.equal(response.foto.length, 3)
})

test('un rilievo interrotto riparte con gli stessi scatti e viene revisionato e cancellato come gruppo', async () => {
  const survey = withSurvey(), { id } = survey
  const [first, held, last] = survey.foto.map(f => f.id)
  const start = () => send(survey, { path: '/rilievo', user: anna })
  const load = foto => surveyRequest(id, '/carica', anna, foto)
  const finish = foto => surveyRequest(id, '/conferma', anna, foto)
  const progress = () => surveyRequest(id, '/stato')
  const read = (user, foto, versione = 'revisione') => send({ id: foto, versione }, { user, path: '/revisione' })
  await data.db.query('insert into revisori (utente) values ($1) on conflict do nothing', [bruno])
  assert.equal((await send(survey, { path: '/rilievo' })).status, 401)
  const registered = await start()
  assert.equal(registered.stato, 'in_attesa')
  assert.deepEqual(await start(), registered)
  assert.deepEqual(await progress(), registered)
  assert.equal((await send(survey, { path: '/rilievo', user: bruno })).status, 409)
  assert.equal((await send({ id }, { user: anna, path: '/conferma' })).status, 404)
  for (const path of ['/stato', '/carica', '/conferma']) {
    assert.equal((await surveyRequest(id, path, bruno, first)).status, 404)
  }
  assert.equal((await load(randomUUID())).status, 404)
  assert.ok((await load(first)).caricamenti)
  assert.equal((await finish(first)).status, 409)

  const { caricamenti } = await load(first)
  assert.equal((await upload(caricamenti.originale, Buffer.alloc(original.length + 1))).status, 403)
  assert.equal((await upload(caricamenti.originale, original)).status, 200)
  assert.equal((await finish(first)).status, 409)
  assert.equal((await upload(caricamenti.revisione, review)).status, 200)
  failCopyTo = `revisione/${first}.jpg`
  assert.equal((await finish(first)).status, 500)
  assert.deepEqual(await progress(), registered)
  assert.ok(objects.get(`originali/${first}.heic`).equals(original))
  failCopyTo = null

  const different = Buffer.from(original)
  different[different.length - 1] = 23
  assert.equal((await upload(caricamenti.originale, different)).status, 200)
  assert.equal((await finish(first)).status, 409)
  assert.ok(objects.get(`originali/${first}.heic`).equals(original))
  const renewed = (await load(first)).caricamenti
  assert.equal((await upload(renewed.originale, original)).status, 200)
  const partial = await finish(first)
  assert.equal(partial.stato, 'in_attesa')
  assert.ok(partial.foto[0].caricata_il)
  assert.deepEqual(await start(), partial)
  assert.deepEqual(await load(first), partial)
  assert.deepEqual(await finish(first), partial)
  assert.equal((await read(bruno, first)).status, 404)

  for (const foto of [last, held]) {
    const { caricamenti: urls } = await load(foto)
    assert.equal((await upload(urls.originale, original)).status, 200)
    assert.equal((await upload(urls.revisione, review)).status, 200)
  }
  assert.deepEqual((await Promise.all([finish(last), finish(held)])).map(result => result.status), [200, 200])
  const complete = await progress()
  assert.equal(complete.codice, registered.codice)
  assert.equal(complete.stato, 'ricevuto')
  assert.deepEqual(complete.foto.map(f => [f.id, f.ordine, f.ruolo, Boolean(f.caricata_il)]),
    [[first, 1, 'rilievo', true], [held, 2, 'verifica', true], [last, 3, 'rilievo', true]])
  assert.deepEqual(await finish(held), complete)
  assert.equal(objects.size, 6)
  assert.equal((await read(anna, held)).status, 403)
  const file = await read(bruno, held, 'originale')
  assert.deepEqual([file.status, file.nome], [200, held + '.heic'])
  assert.deepEqual(Buffer.from(await (await fetch(file.url)).arrayBuffer()), original)

  await data.server("insert into utilizzi (foto, elemento) values ($1, 'facciata-di-prova.glb')", [first])
  const used = 'select credito, elemento from foto join utilizzi u on u.foto = foto.id where contributo = $1'
  assert.deepEqual(await data.as('authenticated', anna, used, [id]), [
    { credito: survey.credito, elemento: 'facciata-di-prova.glb' },
  ])
  assert.deepEqual(await data.as('authenticated', bruno, used, [id]), [])
  await assert.rejects(data.server('delete from contributi where id = $1', [id]), { code: '23503' })
  await data.server('delete from utilizzi where foto = $1', [first])
  for (const key of objects.keys()) await store.remove(key)
  await data.server('delete from contributi where id = $1', [id])
  assert.equal(objects.size, 0)
  assert.deepEqual(await data.server('select id from foto where contributo = $1', [id]), [])
  assert.equal((await progress()).status, 404)
  await data.db.query('delete from revisori where utente = $1', [bruno])
})

test('la revisione privata restituisce i metadati della serie solo al revisore', async () => {
  const series = withSeries(), photo = series.foto[0]
  await data.db.query('insert into revisori (utente) values ($1) on conflict do nothing', [bruno])
  const registered = await send(series, { user: anna, path: '/rilievo' })
  const { caricamenti } = await surveyRequest(series.id, '/carica', anna, photo.id)
  await upload(caricamenti.originale, original)
  await upload(caricamenti.revisione, review)
  assert.equal((await surveyRequest(series.id, '/conferma', anna, photo.id)).stato, 'ricevuto')
  const result = await send({ id: photo.id, versione: 'revisione' }, { user: bruno, path: '/revisione' })
  assert.equal(result.status, 200)
  assert.equal(Date.parse(result.metadati.foto.istante), Date.parse(photo.istante))
  delete result.metadati.foto.istante
  assert.deepEqual(result.metadati, {
    serie: { id: series.id, luogo: series.luogo, riferimento: null, modo: 'palazzo', edificio: '987654321',
      credito: series.credito, consenso: series.consenso, descrizione: null, misure: null, lacune: null,
      condizioni: null, codice: registered.codice, scatti: [photo.id] },
    foto: { id: photo.id, ordine: 1, ruolo: 'rilievo', formato: 'heic', byte_originale: original.length,
      byte_revisione: review.length, larghezza: 4096, altezza: 3072, scattata_il: null,
      direzione: null, nord: null, inclinazione: photo.inclinazione, latitudine: 39.2931, longitudine: 16.2562,
      gps_origine: 'foto', gps_precisione: null },
  })
  assert.equal((await send({ id: photo.id, versione: 'revisione' }, { user: anna, path: '/revisione' })).status, 403)
  await data.db.query('delete from revisori where utente = $1', [bruno])
})

test('i rilievi scaduti con possibili copie in archivio restano individuabili per la cancellazione', async () => {
  const started = withSurvey(), untouched = withSurvey()
  for (const survey of [started, untouched]) assert.equal((await send(survey, { user: anna, path: '/rilievo' })).status, 200)
  const foto = started.foto[0].id
  const { caricamenti } = await surveyRequest(started.id, '/carica', anna, foto)
  await upload(caricamenti.originale, original)
  await upload(caricamenti.revisione, review)
  failCopyTo = `revisione/${foto}.jpg`
  assert.equal((await surveyRequest(started.id, '/conferma', anna, foto)).status, 500)
  await data.db.exec("update contributi set creato_il = now() - interval '9 days'; select pulisci_contributi()")
  assert.equal((await surveyRequest(untouched.id, '/stato')).status, 404)
  assert.equal((await surveyRequest(started.id, '/stato')).status, 410)
  assert.equal((await surveyRequest(started.id, '/carica', anna, foto)).status, 410)
  const [record] = await data.server('select chiave_originale, caricata_il from foto where id = $1', [foto])
  assert.equal(record.caricata_il, null)
  assert.ok(objects.has(record.chiave_originale))
})
