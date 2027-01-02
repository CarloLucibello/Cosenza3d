import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs, { readdirSync, readFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { after, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { atlante, esegui, racconta } from '../scripts/raccolta/decidi.mjs'
import { decidi, fileMetodo, improntaMetodo, ripiegoDi, rivedi, scattoDi, vedute } from '../scripts/raccolta/decisioni.mjs'
import { controllaAppunti, dubbi, fotoDelFronte, scriviAppunti, unisciRisposte } from '../scripts/raccolta/lavoro.mjs'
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

test('il calcolo ordina i palazzi sopra soglia e usa il luogo per una foto senza palazzi', () => {
  const calcolo = esito(visto(A, .9, 'frontale', .1), visto(B, .55, 'scorcio', .3), visto(C, .4))
  assert.deepEqual(brevi(decidi({ esito: calcolo, ripiego: luogo }).soggetti), [[B, 'scorcio', 'calcolo'], [A, 'frontale', 'calcolo']])
  assert.deepEqual(brevi(decidi({ esito: esito(visto(C, .4)), ripiego: luogo }).soggetti), [['settore-d1', 'incerta', 'calcolo']])
  assert.deepEqual(decidi({ esito: null }).soggetti, [])
  const { p } = decidi({ esito: calcolo })
  assert.deepEqual([p(C), p('edificio-altrove'), p('settore-d1'), decidi({ esito: null }).p(A)], [.4, 0, null, null])
})

test('le ipotesi storiche non cambiano le predizioni e il metodo nuovo aggiorna anche le foto già decise', async () => {
  const scatti = [
    { foto: 'storica', contributo: 'serie', stato: 'approvato', decisa_con: 'vecchio.impronta', viste: [
      { soggetto: A, vista: 'assente', origine: 'revisione', p: .1 }, { soggetto: B, vista: 'scorcio', origine: 'revisione', p: .9 },
    ] },
    { foto: 'nuova', contributo: 'nuova', stato: 'ricevuto', decisa_con: null, viste: [] },
  ]
  const calcola = scatti => new Map(scatti.map(s => [s.foto, esito(visto(A, .85), visto(B, .32))]))
  const giro = (metodo, calcolo = calcola) => rivedi(scatti, { metodo, ripiego: () => luogo, calcola: calcolo })
  const primo = await giro('attuale')
  assert.deepEqual(primo.accolte, ['nuova'])
  assert.deepEqual(primo.decisioni.map(d => brevi(d.soggetti)), Array(2).fill([[A, 'frontale', 'calcolo']]))
  assert.deepEqual(primo.decisioni[0].p, primo.decisioni[1].p)
  for (const [i, d] of primo.decisioni.entries()) Object.assign(scatti[i], { decisa_con: d.metodo, viste: d.soggetti })
  assert.deepEqual(await giro('attuale', () => assert.fail('foto già decise')), { decisioni: [], accolte: ['nuova'] })
  const nuovo = await giro('nuovo', scatti => new Map(scatti.map(s => [s.foto, esito(visto(A, .35), visto(B, .9))])))
  assert.deepEqual(nuovo.decisioni.map(d => brevi(d.soggetti)), Array(2).fill([[B, 'frontale', 'calcolo']]))
  assert.doesNotMatch(racconta({ totale: { decise: 2, cambiate: 2, accolte: 0 }, scatti: 2 }), /giuste|sbagliate|warning/)
})

test('la mappa rispetta le esclusioni della Regia e il ripiego non basta per accogliere una serie', async () => {
  const scatti = [
    { foto: 'proposta', stato: 'ricevuto', contributo: 'esclusa', viste: [{ soggetto: A, vista: 'assente', origine: 'persona' }] },
    { foto: 'senza-posizione', stato: 'ricevuto', contributo: 'ripiego', viste: [] },
  ]
  const { decisioni, accolte } = await rivedi(scatti, { metodo: 'attuale',
    ripiego: () => ({ soggetto: A, vista: 'incerta' }), calcola: () => new Map([['proposta', esito(visto(A, .85))]]) })
  assert.deepEqual(accolte, [])
  assert.deepEqual(decisioni.map(d => d.soggetti[0].p), [.85, null], 'la scelta operativa è separata dai punteggi')
})

test('il formato degli appunti si controlla su esempi sintetici', () => {
  const validi = { 'C3D-0000000A': { 1: { [A]: 'alto', [B]: 'assente', [C]: '?' } } }
  assert.deepEqual(JSON.parse(scriviAppunti(controllaAppunti(validi, new Set([A, B, C])))), validi)
  for (const errata of [{ 'C3D-1': {} }, { 'C3D-0000000A': { 0: { [A]: 'alto' } } }, { 'C3D-0000000A': { 1: { [A]: 'bella' } } }, { 'C3D-0000000A': { 1: { [B]: 'alto' } } }])
    assert.throws(() => controllaAppunti(errata, new Set([A])), JSON.stringify(errata))
})

test('i provini usano le stime correnti, gli appunti non cambiano i punteggi dei fronti', () => {
  const s = { foto: 'f', codice: 'C3D-0000000A', ordine: 3, viste: [
    { soggetto: B, vista: 'assente', origine: 'revisione' }, { soggetto: C, vista: 'alto', origine: 'persona' },
  ] }, esiti = new Map([['f', esito(visto(A, .95), visto(B, .6, 'scorcio'), visto(C, .5))]])
  const [{ nome, domande }] = dubbi([s], esiti)
  assert.deepEqual([nome, domande.map(d => [d.lettera, d.soggetto])], ['C3D-0000000A/3', [['A', B]]])
  const rispondi = (A, prima = {}) => unisciRisposte(prima, { [nome]: { A } }, { [nome]: domande })
  assert.deepEqual(['si', 'no', 'dettaglio', '?'].map(r => rispondi(r)['C3D-0000000A'][3][B]), ['scorcio', 'assente', 'dettaglio', '?'])
  const appunti = rispondi('?')
  assert.deepEqual(dubbi([s], esiti, { appunti }), [])
  assert.deepEqual(dubbi([s], esiti, { appunti, tutti: true })[0].domande.map(d => d.soggetto), [A, B])
  assert.deepEqual(rispondi(''), {})
  assert.throws(() => rispondi('boh'))
  assert.throws(() => unisciRisposte({}, { [nome]: { Z: 'si' } }, { [nome]: domande }))
  const palazzi = [visto(A, .9), visto(B, .6), visto(C, .5), visto('edificio-dddddddd-0', .75)]
  assert.deepEqual(vedute(palazzi, [...s.viste, { soggetto: A, vista: 'assente', origine: 'persona' }]), palazzi.slice(1))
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
  const { totale } = await esegui(servizio)
  assert.deepEqual(totale, { decise: 3, cambiate: 2, accolte: 1 })
  const [primo] = await viste(s.foto[0])
  assert.deepEqual([primo.soggetto, primo.origine, primo.principale], ['edificio-' + SAGOMA, 'calcolo', true])
  assert.ok(primo.p >= .5)
  assert.match((await viste(s.foto[1]))[0].soggetto, /^(settore-|[a-z0-9-]+_)/)
  assert.deepEqual(await viste(s.foto[2]), [])
  assert.doesNotMatch(JSON.stringify(chieste.slice(1)), /latitudine|39\.\d{3}/)

  chieste = []
  assert.deepEqual([(await esegui(servizio)).totale.decise, chieste], [0, [{}]])
  const soggetto = 'edificio-' + SAGOMA, [foto] = s.foto
  await data.db.query("update foto set decisa_con = 'precedente.impronta' where id = $1", [foto])
  await data.db.query("update viste set origine = 'revisione', vista = 'assente', principale = false, p = .1 where foto = $1 and soggetto = $2", [foto, soggetto])
  await data.db.query("insert into viste (foto, soggetto, vista, origine) values ($1,$2,'dettaglio','persona')", [foto, C])
  const migrato = await esegui(servizio)
  const riga = (await viste(foto)).find(v => v.soggetto === soggetto)
  assert.deepEqual([migrato.totale.decise, riga.vista, riga.origine, riga.p], [1, primo.vista, 'calcolo', primo.p])
  assert.ok((await viste(foto)).some(v => v.soggetto === C && v.origine === 'persona'))
  assert.equal((await mappa())[soggetto][primo.vista], 1)
  await assert.rejects(esegui(servizio, { metodo: 'x'.repeat(64), calcola: async () => { throw Error('calcolo interrotto') } }))
  assert.deepEqual((await viste(foto)).find(v => v.soggetto === soggetto), riga, 'un calcolo rotto non cancella nulla')
})

test('il ricalcolo sostituisce il soggetto storico e riprende le accoglienze interrotte, lasciando in revisione la serie riaperta', async () => {
  const scatto = { larghezza: 1200, altezza: 800 }
  const storica = await serie({ stato: 'approvato', scatti: [scatto] }), riaperta = await serie({ stato: 'approvato', scatti: [scatto] })
  const interrotta = await serie({ scatti: [scatto] }), metodo = 'attuale', [foto] = storica.foto
  const calcolata = (soggetto, origine, metodo, vista = 'frontale') => ({
    metodo, soggetti: [{ soggetto, vista, p: .9, origine }], p: { [soggetto]: .9 },
  })
  await servizio({ decisioni: [
    { foto, ...calcolata(A, 'revisione', 'storico') },
    { foto: riaperta.foto[0], ...calcolata(C, 'calcolo', metodo) },
    { foto: interrotta.foto[0], ...calcolata(C, 'calcolo', metodo) },
  ] })
  await data.as('authenticated', bruno, "select approva_catalogo($1,$2,$3,'approvato')", [storica.id, A, {
    [foto]: [{ soggetto: A, vista: 'frontale' }, { soggetto: B, vista: 'assente' }],
  }])
  await data.server("select cambia_stato_revisione($1,$2,'in_revisione')", [bruno, riaperta.id])
  const { totale } = await esegui(servizio, { metodo, calcola: scatti => {
    assert.deepEqual(scatti.map(s => s.foto), [foto])
    return new Map([[foto, esito(visto(C, .9))]])
  } })
  assert.deepEqual(totale, { decise: 1, cambiate: 1, accolte: 1 })
  const contributo = async ({ id }) => (await data.server('select stato, soggetto_catalogo from contributi where id = $1', [id]))[0]
  assert.deepEqual(await contributo(storica), { stato: 'approvato', soggetto_catalogo: C })
  assert.deepEqual(await contributo(riaperta), { stato: 'in_revisione', soggetto_catalogo: C })
  assert.deepEqual(await contributo(interrotta), { stato: 'approvato', soggetto_catalogo: C })
  assert.equal((await viste(foto)).find(v => v.soggetto === B).origine, 'persona')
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

test('il workflow decide senza installare pacchetti npm', () => {
  const visti = new Set(), esterni = []
  const visita = file => {
    if (visti.has(file)) return
    visti.add(file)
    for (const [, nome] of readFileSync(fileURLToPath(file), 'utf8').matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'"`;]*?\sfrom\s+)?'([^']+)'/gm)) {
      const url = nome.startsWith('#city3d/') ? import.meta.resolve(nome) : nome.startsWith('.') ? new URL(nome, file).href : null
      if (url) { if (/\.(mjs|ts|js)$/.test(url)) visita(url) } else if (!nome.startsWith('node:')) esterni.push(`${nome} in ${file.split('/').slice(-2).join('/')}`)
    }
  }
  visita(new URL('../scripts/raccolta/decidi.mjs', import.meta.url).href)
  assert.ok(visti.size > 15, 'segue gli import')
  assert.deepEqual(esterni, [])
})
