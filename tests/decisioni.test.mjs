import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs, { readdirSync, readFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { after, before, beforeEach, test } from 'node:test'
import { atlante, esegui, leggiRevisioni, racconta } from '../scripts/raccolta/decidi.mjs'
import { controllaRevisioni, decidi, fileMetodo, improntaMetodo, ripiegoDi, rivedi, scattoDi, vedute } from '../scripts/raccolta/decisioni.mjs'
import { dubbi, fotoDelFronte, scriviRevisioni, unisciRisposte } from '../scripts/raccolta/lavoro.mjs'
import { allowed, handle } from '../supabase/functions/decisioni/gestore.ts'
import { LATO, SAGOMA } from './regia-lettore.mjs'
import { scattoVerso } from './regia-servizio.mjs'
import { anna, bruno, database } from './supabase.mjs'

const A = 'edificio-aaaaaaaa-0', B = 'edificio-bbbbbbbb-0', C = 'edificio-cccccccc-0', luogo = { soggetto: 'settore-d1', vista: 'incerta' }
const visto = (soggetto, p, vista = 'frontale', quadro = .2) => ({ sagoma: soggetto.slice(9), p, vista, quadro, lati: [{ lato: 0, p }] })
const esito = (...palazzi) => ({ palazzi, contorni: {} }), brevi = soggetti => soggetti.map(s => [s.soggetto, s.vista, s.origine])

test('il fronte conserva le ottiche della serie e le impronte delle copie senza le posizioni', () => {
  const dati = { latitudine: 39.3, longitudine: 16.25, larghezza: 1200, altezza: 800, focale_35: 24, gruppo_ottico: 1 }
  const [a, b, c] = fotoDelFronte(['uno', 'uno', 'due'].map((contributo, i) => ({ ...dati, contributo, foto: String(i) })), file => file)
  assert.equal(a.ottica.gruppo, b.ottica.gruppo)
  assert.notEqual(a.ottica.gruppo, c.ottica.gruppo)
  assert.ok(Math.abs(a.ottica.fov - 53.13) < .01)
  assert.notEqual(a.sha256, b.sha256)
  assert.doesNotMatch(JSON.stringify(a), /latitudine|longitudine/)
  assert.equal(scattoDi(dati).focale35, 24)
})

test('decide il calcolo, chi ha guardato la foto lo corregge, e senza palazzi conta il luogo', () => {
  const calcolo = esito(visto(A, .9, 'frontale', .1), visto(B, .55, 'scorcio', .3), visto(C, .4))
  assert.deepEqual(brevi(decidi({ esito: calcolo, ripiego: luogo }).soggetti), [[B, 'scorcio', 'calcolo'], [A, 'frontale', 'calcolo']])
  assert.deepEqual(brevi(decidi({ esito: calcolo, revisione: { [B]: 'assente', [C]: 'dettaglio' } }).soggetti), [[C, 'dettaglio', 'revisione'], [A, 'frontale', 'calcolo'], [B, 'assente', 'revisione']])
  assert.deepEqual(brevi(decidi({ esito: esito(visto(A, .9)), revisione: { [A]: 'assente' }, ripiego: luogo }).soggetti), [['settore-d1', 'incerta', 'calcolo'], [A, 'assente', 'revisione']])
  assert.deepEqual(decidi({ esito: null }).soggetti, [])
  assert.deepEqual(brevi(decidi({ esito: null, revisione: { [A]: 'assente' }, ripiego: { soggetto: A, vista: 'incerta' } }).soggetti), [[A, 'assente', 'revisione']])
  const { p } = decidi({ esito: calcolo })
  assert.deepEqual([p(C), p('edificio-altrove'), p('settore-d1'), decidi({ esito: null }).p(A)], [.4, 0, null, null])
})

test('una foto si decide di nuovo solo se cambiano il metodo o le risposte, e un metodo peggiore non tocca ciò che è deciso', async () => {
  const scatti = Array.from({ length: 6 }, (_, i) => ({ foto: 'f' + i, codice: 'C3D-0000000A', ordine: i + 1, contributo: 'serie', stato: i ? 'approvato' : 'ricevuto', decisa_con: null, viste: [] }))
  let chieste, calcolo = () => esito(visto(A, .8), visto(B, .6))
  const giro = (metodo, revisioni = {}) => rivedi(scatti, { metodo, revisioni, ripiego: () => luogo, calcola: async s => { chieste = s.map(x => x.foto); return new Map(s.map(x => [x.foto, calcolo(x)])) } })
  const salva = ({ decisioni }) => { for (const d of decisioni) Object.assign(scatti.find(s => s.foto === d.foto), { decisa_con: d.metodo, viste: d.soggetti }) }

  const primo = await giro('uno')
  assert.deepEqual([primo.decisioni.length, primo.accolte, primo.peggiora], [6, ['serie'], false])
  salva(primo)
  chieste = null
  assert.deepEqual([(await giro('uno')).decisioni, chieste], [[], null])

  const risposte = { 'C3D-0000000A': Object.fromEntries(scatti.map(s => [s.ordine, { [B]: 'assente' }])) }
  const guardate = await giro('uno', { 'C3D-0000000A': { 2: { [B]: 'assente', [C]: '?' } } })
  assert.deepEqual([chieste, brevi(guardate.decisioni[0].soggetti)], [['f1'], [[A, 'frontale', 'calcolo'], [B, 'assente', 'revisione']]])
  salva(await giro('uno', risposte))

  // The second method sees the building that is not there, and the third no longer.
  calcolo = () => esito(visto(A, .8), visto(B, .95))
  scatti.push({ ...scatti[0], foto: 'nuova', ordine: 7, decisa_con: null, viste: [] })
  for (const s of scatti) for (const v of s.viste) if (v.soggetto === B) v.p = .1
  const peggiore = await giro('due', risposte)
  assert.deepEqual([peggiore.peggiora, peggiore.decisioni.map(d => d.foto), peggiore.dopo.sbagliate, peggiore.prima.sbagliate], [true, ['nuova'], 6, 0])
  assert.match(racconta({ ...peggiore, totale: {}, scatti: 7 }).join('\n'), /::warning::/)
  calcolo = () => esito(visto(A, .8))
  const migliore = await giro('tre', risposte)
  assert.deepEqual([migliore.peggiora, migliore.decisioni.length, migliore.dopo.sbagliate], [false, 7, 0])
})

test('le risposte nel repository sono valide, scritte in ordine e riferite a palazzi della mappa', () => {
  const { noti } = atlante(), testo = readFileSync(new URL('../scripts/raccolta/revisioni.json', import.meta.url), 'utf8')
  assert.equal(scriviRevisioni(controllaRevisioni(leggiRevisioni(), noti)), testo)
  for (const errata of [{ 'C3D-1': {} }, { 'C3D-0000000A': { 0: { [A]: 'alto' } } }, { 'C3D-0000000A': { 1: { [A]: 'bella' } } }, { 'C3D-0000000A': { 1: { [B]: 'alto' } } }])
    assert.throws(() => controllaRevisioni(errata, new Set([A])), JSON.stringify(errata))
})

test('si chiedono solo i palazzi in dubbio mai guardati, e le risposte per lettera diventano viste', () => {
  const s = { foto: 'f', codice: 'C3D-0000000A', ordine: 3, viste: [{ soggetto: C, vista: 'alto', origine: 'persona' }] }, esiti = new Map([['f', esito(visto(A, .95), visto(B, .6, 'scorcio'), visto(C, .5))]])
  const [{ nome, domande }] = dubbi([s], esiti, {})
  assert.deepEqual([nome, domande.map(d => [d.lettera, d.soggetto])], ['C3D-0000000A/3', [['A', B]]])
  assert.deepEqual(dubbi([s], esiti, {}, { tutti: true })[0].domande.map(d => d.soggetto), [A, B])
  const rispondi = (A, prima = {}) => unisciRisposte(prima, { [nome]: { A } }, { [nome]: domande })
  assert.deepEqual(['si', 'no', 'dettaglio', '?'].map(r => rispondi(r)['C3D-0000000A'][3][B]), ['scorcio', 'assente', 'dettaglio', '?'])
  assert.deepEqual(rispondi(''), {})
  assert.deepEqual(dubbi([s], esiti, rispondi('?')), [])
  assert.throws(() => rispondi('boh'))
  assert.throws(() => unisciRisposte({}, { [nome]: { Z: 'si' } }, { [nome]: domande }))
  // For the fronts a building somebody saw is certain, and one that is not there is gone.
  const [b] = vedute([visto(A, .9), visto(B, .5)], [{ soggetto: A, vista: 'assente', origine: 'revisione' }, { soggetto: B, vista: 'scorcio', origine: 'persona' }])
  assert.deepEqual([b.sagoma, b.p, b.lati[0].p], [B.slice(9), 1, 1])
})

test('senza un palazzo la foto va al suo settore, senza posizione al palazzo indicato', () => {
  const { mappa, noti } = atlante(), { posizione } = scattoDi(scattoVerso(SAGOMA, LATO)), serie = { riferimento: null, edificio: SAGOMA, modo: 'palazzo', ordine: 2 }
  assert.match(ripiegoDi({ ...serie, posizione }, mappa, noti).soggetto, /^(settore-[a-z]\d+|[a-z0-9-]+_.+)$/)
  assert.deepEqual(ripiegoDi({ ...serie, posizione: null }, mappa, noti), { soggetto: 'edificio-' + SAGOMA, vista: 'frontale' })
  assert.deepEqual(ripiegoDi({ ...serie, posizione: null, modo: 'libera' }, mappa, noti), { soggetto: 'edificio-' + SAGOMA, vista: 'incerta' })
  assert.equal(ripiegoDi({ ...serie, edificio: null, posizione: null }, mappa, noti), null)
})

// ---- The service, with the real migrations
let data, servizio, chieste
const permesso = { repository_id: '1512743829', repository_owner_id: '7014210', ref: 'refs/heads/main', job_workflow_ref: 'CarloLucibello/Cosenza3d/.github/workflows/decidi.yml@refs/heads/main', event_name: 'push' }
const rpc = async (name, args) => (await data.server(`select ${name}(${Object.keys(args).map((_, i) => '$' + (i + 1)).join()}) as dati`, Object.values(args)))[0].dati
const richiesta = (corpo, method = 'POST') => new Request('https://example.org/decisioni', { method, headers: { 'x-github-token': 'firmato' }, ...method === 'POST' && { body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) } })
const chiama = (corpo, claims = permesso, method) => handle(richiesta(corpo, method), { rpc, claims: async token => { assert.equal(token, 'firmato'); if (!claims) throw Error('firma'); return claims } })

async function serie({ stato = 'ricevuto', scatti, ...campi }) {
  const id = randomUUID(), righe = { id, autore: anna, tipo: 'foto', luogo: 'Via Prova', stato, ...campi }, nomi = Object.keys(righe)
  await data.db.query(`insert into contributi (${nomi}) values (${nomi.map((_, i) => '$' + (i + 1))})`, Object.values(righe))
  const foto = []
  for (const [i, { ruolo = 'rilievo', caricata = true, ...s }] of scatti.entries()) {
    const f = { id: randomUUID(), contributo: id, autore: anna, ordine: i + 1, ruolo, formato: 'jpg', byte_originale: 10, byte_revisione: 10, consenso: '2026-12-27', caricata_il: caricata ? new Date() : null, gps_origine: s.latitudine == null ? null : 'foto', ...s }, k = Object.keys(f)
    await data.db.query(`insert into foto (${k}) values (${k.map((_, i) => '$' + (i + 1))})`, Object.values(f))
    foto.push(f.id)
  }
  return { id, foto, codice: (await data.db.query('select codice from contributi where id = $1', [id])).rows[0].codice }
}
const viste = async foto => (await data.db.query('select soggetto, vista, origine, p, principale from viste where foto = $1 order by principale desc, soggetto', [foto])).rows
const mappa = async () => (await data.as('anon', null, 'select viste_raccolta() as dati'))[0].dati.soggetti

before(async () => {
  data = await database()
  await data.db.query('insert into revisori (utente) values ($1)', [bruno])
  servizio = async corpo => { chieste?.push(corpo); const r = await chiama(corpo); assert.equal(r.status, 200); return r.json() }
})
after(() => data.db.close())
beforeEach(() => data.db.exec('delete from contributi'))

test('solo il workflow su main legge gli scatti e registra le decisioni', async () => {
  assert.ok(allowed(permesso))
  for (const altro of [{ ref: 'refs/heads/cl/prova' }, { repository_id: '1' }, { repository_owner_id: '1' }, { event_name: 'pull_request' }, { job_workflow_ref: 'CarloLucibello/Cosenza3d/.github/workflows/altro.yml@refs/heads/main' }, { job_workflow_ref: permesso.job_workflow_ref.replace('main', 'cl/prova') }])
    assert.equal((await chiama({}, { ...permesso, ...altro })).status, 403, JSON.stringify(altro))
  assert.deepEqual([(await chiama({}, null)).status, (await chiama(null, permesso, 'GET')).status, (await chiama('{')).status, (await chiama([])).status], [403, 405, 400, 400])
  for (const errate of [{ decisioni: 'x' }, { decisioni: [{ foto: 'x' }] }, { decisioni: [], accolte: ['x'] }]) assert.equal((await chiama(errate)).status, 400, JSON.stringify(errate))
  for (const ruolo of ['anon', 'authenticated']) for (const sql of ['select scatti_da_decidere()', "select registra_decisioni('[]')"])
    await assert.rejects(data.as(ruolo, ruolo === 'anon' ? null : bruno, sql), { code: '42501' })

  const scatto = { larghezza: 1200, altezza: 800, latitudine: 39.3, longitudine: 16.25 }
  const buona = await serie({ scatti: [scatto, { ...scatto, ruolo: 'verifica' }] })
  await serie({ stato: 'respinto', scatti: [scatto] }); await serie({ scatti: [scatto, { ...scatto, caricata: false }] })
  const { scatti } = await (await chiama({})).json()
  assert.deepEqual(scatti.map(s => [s.foto, s.codice, s.viste]), [[buona.foto[0], buona.codice, []]])
  assert.ok(!('autore' in scatti[0]))
})

test('il gateway lascia passare le chiamate a ogni funzione, che controlla da sé chi chiama', () => {
  const { functions } = JSON.parse(readFileSync('supabase/config.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, ''))
  for (const nome of readdirSync('supabase/functions')) assert.equal(functions[nome]?.verify_jwt, false, nome)
})

test('le decisioni si registrano, si rifanno, e quelle di una persona restano', async () => {
  const scatto = { larghezza: 1200, altezza: 800 }, s = await serie({ scatti: [scatto, scatto] }), respinta = await serie({ stato: 'respinto', scatti: [scatto] }), [f, g] = s.foto
  const decidiCosi = (foto, metodo, ...soggetti) => ({ foto, metodo, soggetti: soggetti.map(([soggetto, vista, p = null, origine = 'calcolo']) => ({ soggetto, vista, origine, p })), p: Object.fromEntries(soggetti.filter(x => x[2] != null).map(x => [x[0], x[2]])) })
  const registra = async (decisioni, accolte = []) => (await chiama({ decisioni, accolte })).json()
  assert.deepEqual(await registra([decidiCosi(f, 'm1', [A, 'frontale', .9], [B, 'scorcio', .6]), decidiCosi(g, 'm1', [A, 'scorcio', .8]), decidiCosi(respinta.foto[0], 'm1', [A, 'alto', .9])], [s.id, respinta.id]), { decise: 2, cambiate: 2, accolte: 1 })
  assert.deepEqual(await mappa(), { [A]: { frontale: 1, scorcio: 1 }, [B]: { scorcio: 1 } })
  assert.deepEqual((await data.db.query('select stato, soggetto_catalogo from contributi order by stato')).rows.map(r => [r.stato, r.soggetto_catalogo]).sort(), [['approvato', A], ['respinto', null]])

  assert.deepEqual(await registra([decidiCosi(f, 'm2', [B, 'scorcio', .7], [A, 'assente', .2, 'revisione']), decidiCosi(g, 'm2', [A, 'scorcio', .9])]), { decise: 2, cambiate: 1, accolte: 0 })
  assert.deepEqual(await viste(f), [{ soggetto: B, vista: 'scorcio', origine: 'calcolo', p: .7, principale: true }, { soggetto: A, vista: 'assente', origine: 'revisione', p: .2, principale: false }])
  assert.deepEqual(await mappa(), { [A]: { scorcio: 1 }, [B]: { scorcio: 1 } }, 'un palazzo assente non si conta')

  // In the Regia somebody removes B and adds C. What is left as it was stays open to the calculation.
  const salva = viste => data.as('authenticated', bruno, "select approva_catalogo($1,$2,$3,'approvato')", [s.id, C, viste])
  await salva({ [f]: [{ soggetto: C, vista: 'dettaglio' }, { soggetto: B, vista: 'assente' }], [g]: [{ soggetto: A, vista: 'scorcio' }] })
  assert.deepEqual([(await viste(f)).map(v => [v.soggetto, v.origine, v.p]), (await viste(g)).map(v => [v.soggetto, v.origine, v.p])], [[[C, 'persona', null], [B, 'persona', .7]], [[A, 'calcolo', .9]]])
  await registra([decidiCosi(f, 'm3', [B, 'frontale', .95], [A, 'frontale', .8]), decidiCosi(g, 'm3', [B, 'frontale', .9])])
  assert.deepEqual((await viste(f)).map(v => [v.soggetto, v.vista, v.origine, v.p, v.principale]), [[C, 'dettaglio', 'persona', null, true], [A, 'frontale', 'calcolo', .8, false], [B, 'assente', 'persona', .95, false]])
  assert.deepEqual((await viste(g)).map(v => v.soggetto), [B])
  await assert.rejects(data.db.query("update viste set principale = true where vista = 'assente'"), { code: '23514' })
})

test('una serie nuova si accoglie da sola e un secondo giro non rifà nulla', async () => {
  const scatto = scattoVerso(SAGOMA, LATO), cielo = { ...scatto, inclinazione: 85 }, s = await serie({ modo: 'libera', scatti: [scatto, cielo, { larghezza: 1200, altezza: 800 }] })
  chieste = []
  const { totale } = await esegui(servizio, { revisioni: {} })
  assert.deepEqual(totale, { decise: 3, cambiate: 2, accolte: 1 })
  const [primo] = await viste(s.foto[0])
  assert.deepEqual([primo.soggetto, primo.origine, primo.principale], ['edificio-' + SAGOMA, 'calcolo', true])
  assert.ok(primo.p >= .5)
  assert.match((await viste(s.foto[1]))[0].soggetto, /^(settore-|[a-z0-9-]+_)/)
  assert.deepEqual(await viste(s.foto[2]), [])
  assert.doesNotMatch(JSON.stringify(chieste.slice(1)), /latitudine|39\.\d{3}/)

  chieste = []
  assert.deepEqual([(await esegui(servizio, { revisioni: {} })).totale.decise, chieste], [0, [{}]])
  const corretto = await esegui(servizio, { revisioni: { [s.codice]: { 1: { ['edificio-' + SAGOMA]: 'assente' } } } })
  assert.deepEqual([corretto.totale.decise, (await viste(s.foto[0])).find(v => v.soggetto === 'edificio-' + SAGOMA).vista], [1, 'assente'])
  await assert.rejects(esegui(servizio, { revisioni: {}, metodo: 'x'.repeat(64), calcola: async () => { throw Error('calcolo interrotto') } }))
  assert.equal((await viste(s.foto[0])).find(v => v.soggetto === 'edificio-' + SAGOMA).vista, 'assente', 'un calcolo rotto non cancella nulla')
})

test('l’impronta del metodo copre i file da cui dipende il calcolo', async t => {
  assert.match(improntaMetodo(), /^[0-9a-f]{64}$/)
  assert.equal(improntaMetodo(), improntaMetodo())
  const letture = t.mock.method(fs, 'readFileSync')
  syncBuiltinESMExports()
  try { (await import('../scripts/facciate/citta.mjs?letture')).citta() }
  finally { letture.mock.restore(); syncBuiltinESMExports() }
  const letti = letture.mock.calls.map(c => String(c.arguments[0])).filter(x => x.includes('/public/data/')).map(x => x.slice(x.indexOf('public/data/')))
  assert.ok(letti.length > 10)
  assert.deepEqual(letti.filter(x => !fileMetodo().includes(x)), [])
})
