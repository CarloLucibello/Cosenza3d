import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { comparison, handle, readList } from '../supabase/functions/avvisi/gestore.ts'
import { mappaFoto } from '../scripts/mappa-foto.mjs'
import { anna, bruno, database } from './supabase.mjs'

const published = JSON.parse(readFileSync(new URL('../public/data/contributi-usati.json', import.meta.url), 'utf8'))
const image = new Uint8Array([0xff, 0xd8, 0xff])
let data, site, address, list, images, sent, failure

const rpc = async (name, args) => {
  const names = Object.keys(args)
  const values = Object.values(args).map(value => typeof value === 'object' ? JSON.stringify(value) : value)
  const [row] = await data.server(`select ${name}(${names.map((n, i) => `${n} => $${i + 1}`)}) as result`, values)
  return row.result
}
const notify = async (method = 'POST') => {
  const response = await handle(new Request('https://example.org/avvisi', { method }), {
    site: address, rpc,
    archive: () => ({ read: async key => images.get(key) ?? null, remove: async key => { images.delete(key) } }),
    send: async message => { if (failure) throw failure; sent.push(message) },
  })
  return { status: response.status, ...await response.json() }
}
const outcome = async () => { const { status, inviati, senza_confronto, non_riusciti, sconosciuti } = await notify(); return [status, inviati, senza_confronto, non_riusciti, sconosciuti] }

async function contribution(author, photos = 1, stato = 'ricevuto') {
  const [{ id, codice }] = await data.server(`insert into contributi (autore, tipo, luogo, stato) values ($1, 'foto', 'Corso Mazzini', $2) returning id, codice`, [author, stato])
  for (let i = 0; i < photos; i++) await data.server(`insert into foto (contributo, autore, formato, byte_originale, byte_revisione, larghezza, altezza, consenso, caricata_il)
    values ($1, $2, 'jpg', 10, 10, 10, 10, '2026-12-27', now())`, [id, author])
  return codice
}
const used = (codice, extra = {}) => ({ codice, elementi: ['corso-sud'], novita: 'rifare il palazzo.', ...extra })

before(async () => {
  data = await database()
  await data.server(`insert into profili (id, nome) values ($1, 'Anna'), ($2, 'Bruno')`, [anna, bruno])
  site = createServer((request, response) => {
    if (request.url.startsWith('/gioco/data/contributi-usati.json')) return response.end(JSON.stringify(list))
    if (request.url === '/functions/v1/avvisi') return response.end(JSON.stringify({ inviati: ['C3D-00000001'], senza_confronto: list.length ? [] : ['C3D-00000002'], non_riusciti: [], sconosciuti: [], rimasti: 0 }))
    response.writeHead(404).end()
  })
  await new Promise(resolve => site.listen(0, '127.0.0.1', resolve))
  address = `http://127.0.0.1:${site.address().port}/gioco/`
})
after(async () => { site.closeAllConnections(); site.close(); await data.db.close() })
beforeEach(async () => {
  images = new Map(); sent = []; failure = null
  await data.server('delete from utilizzi')
  await data.server('delete from contributi')
  await data.server('update profili set avvisi = true')
})

test('l’elenco pubblicato è valido', () => {
  readList(published)
  assert.throws(() => readList([used('C3D-1')]))
  assert.throws(() => readList([used('C3D-00000001'), used('C3D-00000001')]))
  readList([used('C3D-00000001', { mappa: { soggetto: 'settore-g4', viste: { frontale: [1], scorcio: [2, 3] } } })])
  for (const mappa of [null, { soggetto: 'Piazza' }, { viste: { incerta: [1] } }, { viste: { frontale: [0] } }, { viste: { frontale: [1], scorcio: [1] } }, { vista: {} }])
    assert.throws(() => readList([used('C3D-00000001', { mappa })]), undefined, JSON.stringify(mappa))
})

test('i soggetti indicati nell’elenco esistono sulla mappa', () => {
  const { buildings, places, sectors } = mappaFoto()
  const keys = new Set([...buildings.map(([id]) => 'edificio-' + id), ...places.map(p => p.id), ...sectors.map(s => 'settore-' + s.key)])
  for (const { codice, mappa } of published) if (mappa?.soggetto) assert.ok(keys.has(mappa.soggetto), codice + ' ' + mappa.soggetto)
})

test('chi ha contribuito riceve una sola email con il confronto, e gli usi restano registrati', async () => {
  const codice = await contribution(anna, 2)
  list = [used(codice, { vista: [-301.6, 233, -578.8, 84.7, -6], a_piedi: true })]
  assert.deepEqual(await outcome(), [200, [], [codice], [], []])
  assert.equal(sent.length, 0)
  images.set(comparison(codice), image)
  assert.deepEqual(await outcome(), [200, [codice], [], [], []])
  assert.deepEqual(await outcome(), [200, [], [], [], []])
  const [message] = sent
  assert.deepEqual([sent.length, message.to, message.attachment, images.size], [1, 'anna@example.org', image, 0])
  assert.match(message.text, /^Ciao Anna,\n\ngrazie per le 2 foto del contributo C3D-\w+\. Con il tuo aiuto abbiamo potuto rifare il palazzo\.\n/)
  assert.ok(message.text.includes(address + 'gioca.html?view=-301.6,233,-578.8,84.7,-6&piedi'))
  assert.deepEqual(await data.as('authenticated', anna, 'select c.stato, u.elemento from contributi c join foto f on f.contributo = c.id join utilizzi u on u.foto = f.id'),
    Array(2).fill({ stato: 'approvato', elemento: 'corso-sud' }))
})

test('le foto usate entrano nella mappa da sole, e le viste scelte in Regia restano', async () => {
  const map = async () => (await data.as('anon', null, 'select viste_raccolta() as dati'))[0].dati.soggetti
  const series = async (fields, photos = 3) => {
    const codice = await contribution(anna, photos)
    await data.server('update contributi set edificio = $2, riferimento = $3 where codice = $1', [codice, fields.edificio ?? null, fields.riferimento ?? null])
    await data.server(`update foto f set ordine = n.ordine, ruolo = case when n.ordine = $2 then 'verifica' else 'rilievo' end
      from (select f.id, row_number() over (order by f.id) as ordine from foto f join contributi c on c.id = f.contributo where c.codice = $1) n where f.id = n.id`, [codice, photos])
    return codice
  }
  const building = await series({ edificio: '12345678:2', riferimento: 'settore-g4' })
  const sector = await series({ riferimento: 'settore-g3' })
  const unknown = await series({ riferimento: 'dato-non-verificato' })
  const entry = codice => used(codice, { confronto: false })
  list = [building, sector, unknown].map(entry)
  assert.deepEqual((await notify()).senza_mappa, [unknown])
  assert.deepEqual(await map(), { 'edificio-12345678:2': { incerta: 2 }, 'settore-g3': { incerta: 2 } })

  list = [entry(building), { ...entry(sector), mappa: { soggetto: 'settore-g5', viste: { frontale: [1], scorcio: [3] } } }, { ...entry(unknown), mappa: { soggetto: 'mancini_parco' } }]
  const expected = { 'edificio-12345678:2': { incerta: 2 }, 'settore-g5': { frontale: 1, incerta: 1 }, mancini_parco: { incerta: 2 } }
  for (let i = 0; i < 2; i++) {
    assert.deepEqual((await notify()).senza_mappa, [])
    assert.deepEqual(await map(), expected)
  }

  // Chosen in the Regia: a photo of two buildings stays so, with or without a view.
  await data.db.query('insert into revisori (utente) values ($1) on conflict do nothing', [bruno])
  const choose = async (codice, soggetto, viste) => {
    const foto = await data.server("select c.id as scheda, f.id from foto f join contributi c on c.id = f.contributo where c.codice = $1 and f.ruolo = 'rilievo'", [codice])
    await data.as('authenticated', bruno, "select approva_catalogo($1,$2,$3,'approvato')", [foto[0].scheda, soggetto, Object.fromEntries(foto.map(f => [f.id, viste]))])
  }
  await choose(sector, 'settore-d1', [{ soggetto: 'settore-d1', vista: 'dettaglio' }])
  await choose(building, 'edificio-a', [{ soggetto: 'edificio-a', vista: 'incerta' }, { soggetto: 'edificio-b', vista: 'incerta' }])
  await notify()
  assert.deepEqual(await map(), { 'settore-d1': { dettaglio: 2 }, 'edificio-a': { incerta: 2 }, 'edificio-b': { incerta: 2 }, mancini_parco: { incerta: 2 } })
})

test('non riceve nulla chi ha disattivato gli avvisi, chi scrive da ospite o chi ha un contributo respinto', async () => {
  const [off, guest, refused] = [await contribution(bruno), await contribution(null, 0), await contribution(anna, 1, 'respinto')]
  await data.as('authenticated', bruno, 'update profili set avvisi = false')
  list = [off, guest, refused].map(codice => used(codice, { confronto: false }))
  assert.deepEqual(await outcome(), [200, [], [], [], [refused]])
  assert.equal(sent.length, 0)
})

test('un invio rifiutato riparte, uno dall’esito incerto no', async () => {
  const codice = await contribution(anna)
  list = [used(codice, { confronto: false })]
  failure = Object.assign(new Error('accesso rifiutato'), { command: 'AUTH PLAIN', responseCode: 535 })
  assert.deepEqual(await outcome(), [200, [], [], [codice], []])
  failure = Object.assign(new Error('collegamento caduto'), { command: 'DATA' })
  assert.deepEqual(await outcome(), [200, [], [], [codice], []])
  failure = null
  assert.deepEqual(await outcome(), [200, [], [], [], []])
  assert.equal(sent.length, 0)
})

test('due chiamate insieme non spediscono due volte', async () => {
  list = [used(await contribution(anna), { confronto: false })]
  await Promise.all([notify(), notify()])
  assert.equal(sent.length, 1)
  assert.equal((await notify('GET')).status, 405)
})

test('soltanto il server legge gli indirizzi e gli avvisi', async () => {
  for (const [role, user] of [['anon', null], ['authenticated', anna]])
    for (const query of [`select prendi_avviso('${anna}')`, `select registra_usi('[]')`, `select chiudi_avviso('${anna}', true)`, 'select * from avvisi'])
      await assert.rejects(data.as(role, user, query), { code: '42501' })
})

test('dopo la pubblicazione il job aspetta il sito e segnala ciò che manca', async () => {
  const run = env => promisify(execFile)(process.execPath, [fileURLToPath(new URL('../scripts/raccolta/avvisa.mjs', import.meta.url))], {
    env: { PATH: process.env.PATH, RACCOLTA_ATTESA: '50', VITE_SUPABASE_URL: new URL(address).origin, VITE_SUPABASE_PUBLISHABLE_KEY: 'prova', ...env },
  })
  list = []
  setTimeout(() => { list = published }, 300)
  assert.match((await run({ SITO: address })).stdout, /Avvisi inviati: C3D-00000001/)
  list = []
  await assert.rejects(run({}), error => /C3D-00000002: manca il confronto/.test(error.stdout))
  assert.match((await run({ VITE_SUPABASE_URL: '' })).stdout, /nessuno da avvisare/)
})
