import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { citta } from '../scripts/facciate/citta.mjs'
import { controllaLetture, difettoLettura, diVerifica, esitoDi, leggiLetture, registra, resoconto, riserva, scriviLetture } from '../scripts/raccolta/letture.mjs'
import { completaElenco, completaPosizioni } from '../scripts/raccolta/posizioni.mjs'

const S = 'C3D-0000000A', CASA = 'aaaaaaaaaaaaaaaa-0:1', MODELLO = 'bbbbbbbbbbbbbbbb-0', muro = { da: [0, 0], a: [9, 0], basso: 240, alto: 253 }
const domande = { [S + '/1']: { lettere: { A: CASA + '/2', B: MODELLO + '/0' } }, [S + '/2']: { lettere: { A: CASA + '/2' } } }
const lettura = { floors: 2, rows: ['BWB', 'WWW'], ground: 'GPG' }
const famiglia = id => id === MODELLO ? 'dedicato' : 'generico'
const salva = (risposte, altro) => registra({ letture: {}, domande, risposte: { [S + '/2']: { A: 'illeggibile' }, ...risposte }, muroDi: () => muro, famiglia, ...altro })

test('una risposta per lettera: le letture vanno ai muri generati, il resto nel registro', () => {
  const { letture, muri } = salva({ [S + '/1']: { A: lettura, B: 'manca: balcone continuo al primo piano', altro: ['suolo: ciottoli al centro'] }, [S + '/2']: { A: { floors: 2, shutter: 'persiane' } } })
  assert.deepEqual(muri, [{ sagoma: CASA, lato: '2', prospetto: { ...lettura, shutter: 'persiane' } }])
  assert.deepEqual(letture[S], { 1: { [CASA + '/2']: 'letto', [MODELLO + '/0']: 'manca: balcone continuo al primo piano', altro: ['suolo: ciottoli al centro'] }, 2: { [CASA + '/2']: 'letto' } })
  assert.deepEqual(JSON.parse(scriviLetture(letture)), letture)
  assert.deepEqual([esitoDi(letture, S, 1, CASA + '/2'), esitoDi(letture, S, 1, MODELLO + '/0').manca, esitoDi(letture, S, 1, 'altro-0/1').esito, esitoDi(letture, S, 9, CASA + '/2')], [{ esito: 'letto', manca: false }, true, null, undefined])
  const { daLeggere, lette, aperte } = resoconto([1, 2, 3].map(ordine => ({ codice: S, ordine })), letture)
  assert.deepEqual([daLeggere.map(s => s.ordine), lette, aperte.map(a => [a.muro, a.nota])], [[3], 2, [[MODELLO + '/0', 'balcone continuo al primo piano'], [null, 'suolo: ciottoli al centro']]])
})

test('una foto nuova corregge i campi che legge e conserva quelli letti prima', () => {
  const nota = () => ({ ...lettura, wall: '#aabbcc', depth: .54 }), prova = nuova => salva({ [S + '/1']: { A: nuova, B: 'concorda' } }, { nota })
  assert.deepEqual(prova({ floors: 2, wall: '#ddeeff' }).muri[0].prospetto, { ...lettura, wall: '#ddeeff', depth: .54 })
  assert.throws(() => prova({ rows: ['WW', 'WW'] }), /lunghezza diversa/, 'se cambia il numero di campate servono tutte le file')
})

test('un muro che il calcolo non ha proposto si indica con la sua chiave', () => {
  const chiave = 'cccccccccccccccc-0/3', risposte = { [S + '/1']: { A: 'assente', B: 'assente', [chiave]: lettura } }
  const { letture, muri } = salva(risposte)
  assert.deepEqual([letture[S][1][chiave], muri.length], ['letto', 1])
  assert.throws(() => salva(risposte, { esiste: () => false }), /muro sconosciuto/)
})

test('salva si ferma su risposte mancanti, discordi, impossibili o prese da uno scatto di verifica', () => {
  const rotta = (prima, attesa, altro) => assert.throws(() => salva({ [S + '/1']: { A: lettura, B: 'concorda', ...prima }, ...altro }), attesa)
  rotta({ B: '' }, /1 B: manca la risposta/)
  rotta({ B: lettura }, /ha un modello suo/)
  rotta({ B: 'boh' }, /Lettura non valida/)
  rotta({ altro: ['gente: due persone'] }, /Lettura non valida/)
  rotta({ C: 'concorda' }, /muro sconosciuto/)
  rotta({}, /floors diverso da un’altra foto/, { [S + '/2']: { A: { floors: 3 } } })
  for (const [prospetto, attesa] of [[{ floors: 6 }, /7 piani in 13/], [{ rows: ['WW'], ground: 'GPG' }, /lunghezza diversa/], [{ rows: ['WWWWWWWWW'] }, /9 campate/], [{ floors: 1, rows: ['WW', 'WW'] }, /1 piani ma 2 file/], [{ rows: ['WQ'] }, /campo rows/], [{ tetto: 1 }, /campo tetto/], [{ floors: 1 }, /piani così alti/], [{ floors: 0 }, /piani così alti/], [{ bayWidths: [3, 3] }, /non sommano/]])
    assert.match(difettoLettura(muro, prospetto), attesa)
  assert.equal(difettoLettura(muro, { ...lettura, bayWidths: [3, 3, 3], wall: '#d8b45e', dirt: 6 }), null)
})

test('gli scatti di verifica seguono le condizioni accettate da chi li ha inviati', () => {
  const verifica = { ruolo: 'verifica', solo_verifica: false }
  assert.deepEqual([
    riserva({ ruolo: 'rilievo', solo_verifica: false, consenso: '2026-12-30-serie' }), riserva({ ...verifica, consenso: '2027-01-01-serie' }), riserva({ ...verifica, consenso: '2026-12-30-serie' }),
    riserva({ ...verifica, consenso: 'condizioni-future' }), riserva({ ruolo: 'rilievo', solo_verifica: true, consenso: '2027-01-01-serie' }),
  ], [null, 'dopo', 'sempre', 'sempre', 'sempre'], 'nel dubbio restano privati')
  const nome = S + '/3', prova = (riserva, risposta, letture = {}) => registra({ letture, domande: { [nome]: { riserva, lettere: { A: CASA + '/2' } } }, risposte: { [nome]: { A: risposta, altro: ['luci: un lampione'] } }, muroDi: () => muro, famiglia })
  // A whole walk may be private, not only one shot in eight.
  assert.deepEqual(prova('sempre', 'manca: portone ad arco').letture[S], { 3: { foto: 'confrontata' } }, 'resta scritto solo il confronto')
  assert.throws(() => prova('sempre', lettura, { [S]: { 3: { foto: 'confrontata' } } }), /confronto privato/)
  assert.throws(() => prova('dopo', lettura), /prima del confronto/)
  assert.equal(prova('dopo', 'manca: portone ad arco').letture[S][3][CASA + '/2'], 'manca: portone ad arco')
  assert.equal(prova('dopo', lettura, { [S]: { 3: { foto: 'concorda' } } }).muri.length, 1, 'dopo il confronto vale come gli altri')
  assert.throws(() => controllaLetture({ [S]: { 8: { foto: 'confrontata', altro: ['luci: un lampione'] } } }), /non lascia note/)
})

test('una foto senza lettere non si archivia in silenzio', () => {
  const nome = S + '/5', prova = risposta => registra({ letture: {}, domande: { [nome]: { lettere: {} } }, risposte: { [nome]: risposta }, muroDi: () => muro, famiglia }).letture[S][5]
  assert.throws(() => prova({ foto: '', altro: [] }), /scrivi in «altro»/)
  assert.deepEqual([prova({ foto: 'illeggibile' }), prova({ foto: '', altro: ['suolo: ciottoli'] })], [{ foto: 'illeggibile' }, { altro: ['suolo: ciottoli'] }])
})

test('di un capannone si legge solo ciò che il generatore disegna, e le aperture misurate seguono le loro campate', () => {
  const capannone = { famiglia: () => 'capannone' }, prova = (nuova, altro) => salva({ [S + '/1']: { A: nuova, B: 'concorda' } }, altro).muri[0].prospetto
  const soloA = { ...capannone, famiglia: id => id === MODELLO ? 'dedicato' : 'capannone' }
  assert.throws(() => prova({ floors: 2, rows: ['WDW', 'BBB'] }, soloA), /di un capannone/)
  assert.deepEqual(prova({ ground: 'RW.', wall: '#9c917e' }, soloA), { ground: 'RW.', wall: '#9c917e' })
  const aperture = [{ piano: 1, campata: 0, sinistra: 1, destra: 2, basso: 245, alto: 247 }], nota = () => ({ ...lettura, aperture })
  assert.deepEqual(prova({ wall: '#9c917e' }, { nota }).aperture, aperture)
  assert.equal(prova({ rows: ['BB', 'WW'], ground: 'GP' }, { nota }).aperture, undefined)
})

test('il registro pubblico è valido, parla di muri che esistono e copre ogni serie usata nel gioco', () => {
  const letture = controllaLetture(leggiLetture()), perId = new Map(citta().edifici.map(b => [b.id, b])), usati = JSON.parse(readFileSync(new URL('../public/data/contributi-usati.json', import.meta.url)))
  for (const [codice, foto] of Object.entries(letture)) for (const [ordine, voci] of Object.entries(foto)) for (const chiave of Object.keys(voci)) {
    if (!chiave.includes('/')) continue
    const [id, lato] = chiave.split('/')
    assert.ok(perId.get(id)?.ring[lato], `${codice}/${ordine}: ${chiave} non esiste`)
  }
  // Reports without photos have nothing to compare.
  for (const { codice } of usati.filter(u => u.confronto !== false)) {
    const scatti = Object.keys(letture[codice] ?? {}).map(Number), ultimo = Math.max(0, ...scatti)
    assert.ok(ultimo, `${codice} è nel gioco ma nessuno ha letto le sue foto: npm run raccolta -- leggi ${codice}`)
    assert.deepEqual(Array.from({ length: ultimo }, (_, i) => i + 1).filter(n => !diVerifica(n) && !scatti.includes(n)), [], `${codice}: scatti non letti`)
  }
})

test('uno scatto senza posizione o impreciso prende quella dei vicini nel tempo, gli altri restano come sono', () => {
  const scatto = (ordine, secondi, lat, gps_precisione) => ({ foto: 'f' + ordine, contributo: 'c', ordine, istante: new Date(1.8e12 + secondi * 1000).toISOString(), latitudine: lat, longitudine: lat && 16, gps_precisione })
  const serie = [scatto(1, 0, null), scatto(2, 4, 39.0001, 30), scatto(3, 6, 39.0002, 5), scatto(4, 10, 39.0003, 4), scatto(5, 400, null)]
  const [a, b, c, d, e] = completaPosizioni(serie)
  assert.ok(a.posizione_stimata && a.latitudine === 39.0002 && a.gps_precisione < 8)
  assert.ok(b.posizione_stimata && b.latitudine > 39.0001 && b.gps_precisione < 6)
  assert.deepEqual([c, d], serie.slice(2, 4))
  assert.equal(e.latitudine, null, 'dopo sei minuti i vicini non dicono più nulla')
  assert.deepEqual(completaPosizioni(serie.map(({ istante, ...s }) => s)), serie.map(({ istante, ...s }) => s), 'senza orario non si indovina')
  assert.deepEqual(completaPosizioni([serie[0], { ...serie[2], contributo: 'altra' }])[0], serie[0])
  assert.equal(completaPosizioni([{ ...serie[0], istante: serie[2].istante }, { ...serie[2], gps_precisione: 0 }])[0].latitudine, 39.0002, 'una precisione di zero metri non è un numero da credere')
  const contributi = [{ id: 'c', scatti: Object.fromEntries(serie.map(({ foto, contributo, ...s }) => [foto, s])) }, { id: 'vuoto' }]
  completaElenco(contributi)
  assert.ok(contributi[0].scatti.f1.posizione_stimata && !('contributo' in contributi[0].scatti.f1))
})
