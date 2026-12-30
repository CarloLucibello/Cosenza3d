import test from 'node:test'
import assert from 'node:assert/strict'
import { muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { ottica, parete } from '../scripts/facciate/geometria.mjs'
import { separaControlli } from '../scripts/serie.mjs'
import { automatizza } from '../scripts/serie/automatica.mjs'
import { aggiungiProspetti, misuraFile, raggruppaProspetti } from '../scripts/serie/prospetti.mjs'
import { makeBatch } from '../src/buildings.ts'
import { apartmentBlock, buildingLooks, houseKey } from '../src/palazzi.ts'
import { leggiProspetti, osservato, unpack } from '../src/prospetto.ts'

const edificio = '39b755d80029423a-0:1', manifest = { id: 'serie', edificio }
const camera = { pose: [-492.76, 237.07, -1224.61, -177.02, 2.14], fov: 36.38, roll: .42, punteggio: 28 }
const posa = { livello: 'sicura', candidate: [camera], margine: 11, prove: 30 }
const muro = muroDi(sagome([edificio])[0], 5)
const { punto, lunghezza } = parete(muro)
const pixel = (s, y) => ottica(camera, [1200, 800]).pixel(punto([s, y]))
const coppia = { accettata: true, erroreMedianoPx: .5, spostamentoRelativo: .08, punti: [] }
const oggetti = []
for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
  const s = (j + .5) * lunghezza / 5, y = muro.basso + 6.6 + i * 3.3
  const contorno = [[-.6, .8], [.6, .8], [.6, -.8], [-.6, -.8]].map(([x, h]) => pixel(s + x, y + h))
  const xs = contorno.map(p => p[0]), ys = contorno.map(p => p[1])
  const riquadro = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  oggetti.push({ classe: 'finestra', punteggio: .94, riquadro, contorno })
  coppia.punti.push(pixel(s, y).map(Math.round))
}
const foto = (id, gruppo = 0) => ({
  id, sha256: id.repeat(64), larghezza: 1200, altezza: 800, candidati: [],
  allineamento: { gruppo, scala: 1, relativa: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
  proposte: { modello: { id: 'prova', revisione: 'cd353890' }, cielo: { y: [80, 120] }, oggetti },
})

test('sceglie la seconda posa senza guide e misura solo le finestre confermate su quel muro', async () => {
  const viste = [foto('a'), foto('b'), foto('c')]
  const fuori = { ...coppia, punti: coppia.punti.map(([x, y]) => [x - 500, y]) }
  const { gruppi: [g], fronti: [r] } = await automatizza(viste, [coppia, fuori], manifest,
    f => f.id === 'a' ? { ...posa, livello: 'incerta' } : posa)
  assert.equal(g.riferimento, 'b')
  assert.equal(g.lato, 5)
  assert.equal(g.centriConcordi, 30)
  assert.deepEqual(g.riscontri.map(v => v.accettata), [true, false])
  assert.deepEqual(g.prospetto.rows, Array(6).fill('WWWWW'))
  assert.ok(g.prospetto.bayWidths.every(w => Math.abs(w - lunghezza / 5) <= .01))
  assert.ok(r.aperture.every(a => a.foto.length === 2 && !a.foto.includes('c')))
  const deboli = r.aperture.map(a => ({ ...a, punteggio: .45 }))
  assert.equal(misuraFile({ ...r, aperture: deboli }, 'b').prospetto, undefined)
  r.aperture[0].tipo = 'B'
  assert.equal(misuraFile(r, 'b').prospetto.rows, undefined)
  for (const a of r.aperture.filter(a => a.piano === 2)) a.scartoCentriM = .61
  assert.equal(misuraFile(r, 'b').prospetto, undefined)
})

test('salta gli scatti isolati e le coppie deboli, riparte dopo una discontinuità', async () => {
  const viste = [foto('a'), foto('b', 1), foto('c', 1), foto('d', 3), foto('e', 3)]
  const legami = [null, { ...coppia, punti: Array(12).fill([1, 2]) }, null, coppia]
  const chiamate = []
  const { gruppi } = await automatizza(viste, legami, manifest, f => { chiamate.push(f.id); return posa })
  assert.deepEqual(chiamate, ['d'])
  const { insufficienti, eccezioni, prospetti } = raggruppaProspetti([{ id: 'r', gruppi }])
  assert.equal(insufficienti.length, 2)
  assert.equal(eccezioni.length, 0)
  assert.equal(prospetti[edificio][5].floors, 6)
  const ripetuta = await automatizza([foto('a'), foto('b')], [{ ...coppia, spostamentoRelativo: .002 }], manifest, assert.fail)
  assert.ok(ripetuta.gruppi[0].insufficiente)
})

test('rifiuta una posa ambigua, un GPS incompatibile o punti concentrati in un angolo', async () => {
  const viste = [foto('a'), foto('b')]
  const dubbia = await automatizza(viste, [coppia], manifest, () => ({ ...posa, livello: 'probabile' }))
  assert.equal(dubbia.gruppi[0].prospetto, undefined)
  assert.ok(dubbia.gruppi[0].motivi.includes('Posa probabile'))
  const zoom = await automatizza(viste, [coppia], manifest, () => ({ ...posa, candidate: [{ ...camera, fov: 22 }] }))
  assert.ok(zoom.gruppi[0].motivi.includes('Muro tagliato dalla foto'))
  assert.equal(zoom.gruppi[0].prospetto, undefined)
  const punti = Array.from({ length: 10 }, (_, i) => pixel(2 + .1 * i, muro.basso + 4))
  const angolo = await automatizza(viste, [{ ...coppia, punti }], manifest, () => posa)
  assert.equal(angolo.gruppi[0].riscontri[0].celle, 1)
  assert.equal(angolo.gruppi[0].prospetto, undefined)
  const gps = viste.map(f => ({ ...f, posizione: { x: 0, z: 0 }, direzione: { gradi: 0 } }))
  const lontana = await automatizza(gps, [coppia], manifest, () => posa)
  assert.equal(lontana.gruppi[0].prospetto, undefined)
  assert.ok(lontana.gruppi[0].motivi.includes('Posa lontana dal GPS'))
})

test('esclude i controlli in tutto il lotto e segmenta una volta sola per impronta', () => {
  const scatto = (sha256, ruolo = 'rilievo') => ({ sha256, ruolo, esclusaStime: ruolo === 'verifica', avvisi: [] })
  const a = scatto('x'), b = scatto('y')
  const uniche = separaControlli([{ foto: [a, b, scatto('z')] }, { foto: [scatto('x', 'verifica'), scatto('y'), scatto('z')] },
    { foto: [scatto('isolata')] }])
  assert.equal(a.esclusaStime, true)
  assert.equal(b.esclusaStime, false)
  assert.deepEqual(uniche.map(f => f.sha256), ['y', 'z'])
})

test('esclude i modelli dedicati e lascia disponibili gli altri lati della stessa sagoma', async () => {
  const { destinazioniMuri, muriGenerici } = await import('../scripts/serie/generici.mjs')
  const destinazione = await destinazioniMuri()
  const generico = await muriGenerici()
  const valdesi = '1e59338205cb419e-0:2'
  const modello = (await import('../src/places/palazzo-degli-uffici.place.ts')).default
  const proposte = {
    [edificio]: { 5: { floors: 6 } },
    [valdesi]: { 0: { floors: 2 }, 1: { floors: 3 } },
    'fcc7662e4a8c46dd-2:3': { 1: { floors: 2 } },
    '818a24cd35684f8b-0:5': { 3: { floors: 2 } },
  }
  const attuali = {}
  assert.equal(aggiungiProspetti(attuali, proposte, generico), 1)
  assert.deepEqual(attuali, { [valdesi]: { 1: { floors: 3 } } })
  assert.equal(destinazione(modello.replace[0], 0).file, 'src/places/palazzo-degli-uffici.place.ts')
  assert.deepEqual(destinazione(valdesi, 0), { tipo: 'dedicato', file: 'src/places/fronti/valdesi.ts' })
  assert.equal(destinazione(valdesi, 1).tipo, 'generico')
  assert.equal(destinazione('id-inesistente:0', 0).tipo, 'sconosciuto')
})

test('per muro unisce letture compatibili, scarta i conflitti e conserva le correzioni esistenti', () => {
  const serie = (id, prospetto) => ({ id, gruppi: [{ gruppo: 'privato', sagoma: 'x:1', lato: 2, prospetto }] })
  const a = serie('a', { floors: 2, bayWidths: [3, 4], rows: ['WA', 'WW'] })
  const b = serie('b', { floors: 2, bayWidths: [3.2, 3.8] })
  const { prospetti } = raggruppaProspetti([a, b])
  assert.deepEqual(prospetti, raggruppaProspetti([b, a]).prospetti)
  assert.deepEqual(prospetti['x:1'][2], { floors: 2, bayWidths: [3.1, 3.9], rows: ['WA', 'WW'] })
  for (const c of [{ floors: 3 }, { floors: 2, bayWidths: [2.8, 4.2] }, { floors: 2, rows: ['WW', 'WW'] }]) {
    const r = raggruppaProspetti([a, b, serie('c', c)])
    assert.deepEqual(r.prospetti, {})
    assert.equal(r.eccezioni.length, 1)
  }
  const attuali = { 'x:1': { 1: { wall: '#ccaa99' } } }
  assert.equal(aggiungiProspetti(attuali, prospetti), 1)
  assert.equal(aggiungiProspetti(attuali, prospetti), 0)
  assert.equal(aggiungiProspetti({ x: { 3: { floors: 5 } } }, prospetti), 0)
  leggiProspetti(attuali)
  try {
    assert.equal(osservato('x:1', 1).wall, '#ccaa99')
    assert.equal(osservato('x:1', 2).floors, 2)
  } finally { leggiProspetti() }
})

test('il generatore rispetta piani e ordine delle campate dalla strada con entrambi i versi del contorno', () => {
  const dati = { floors: 3, bayWidths: [3, 4, 5], rows: Array(3).fill('WDA') }
  leggiProspetti({ casa: { 0: dati } })
  try {
    for (const segno of [-1, 1]) {
      const b = { id: 'casa', ring: [[0, 0], [12, 0], [12, segno * 8], [0, segno * 8]], h: 16, source: 'LiDAR' }
      const sector = Object.fromEntries('walls roofs eaves details fixtures terraces rails parapets prospetti reliefs'.split(' ').map(k => [k, makeBatch()]))
      sector.prospetti.bay = []
      const shape = { bottom: 0, eave: b.h, planes: [[0, 0, 0]], faces: [], kind: 'flat' }
      apartmentBlock(sector, b, buildingLooks([b]).get(houseKey(b)), shape, true, () => 0, false)
      const lettura = [0, 24, 48].map(i => unpack(sector.prospetti.bay.slice(i, i + 4)))
      if (segno > 0) lettura.reverse()
      assert.deepEqual(lettura.map(t => t.width), [3, 4, 5])
      assert.deepEqual(lettura.map(t => t.floors), [3, 3, 3])
      assert.equal(lettura.map(t => t.top).join(''), 'WDA')
    }
  } finally { leggiProspetti() }
})
