import test from 'node:test'
import assert from 'node:assert/strict'
import { muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { applica, inversa, omografiaDaPosa, ottica, parete, prodotto } from '../scripts/facciate/geometria.mjs'
import { cartaSerie } from '../scripts/regia/leggi.mjs'
import { componi, prospettoDi } from '../scripts/regia/muro.mjs'
import { automatizza } from '../scripts/serie/automatica.mjs'
import { misuraFronte } from '../scripts/raccolta/aperture.mjs'
import { misuraFile } from '../scripts/serie/prospetti.mjs'
import { makeBatch } from '../src/buildings.ts'
import { apartmentBlock, buildingLooks, houseKey } from '../src/palazzi.ts'
import { leggiProspetti, unpack } from '../src/prospetto.ts'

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
  assert.equal(cartaSerie(viste[1], r, g, {}).fiducia, 'alta')
  const parziale = { ...r, aperture: r.aperture.map((a, i) => i ? a : { ...a, foto: ['b'], dubbi: ['una sola vista'], scartoCentriM: null }) }
  const misura = misuraFile(parziale, 'b')
  assert.equal(misura.prospetto.floors, 6)
  assert.equal(cartaSerie(viste[1], parziale, { ...g, ...misura }, {}).fiducia, 'media')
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
  assert.equal(gruppi.filter(g => g.insufficiente).length, 2)
  assert.equal(gruppi.find(g => g.prospetto).prospetto.floors, 6)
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

test('usa la posa indipendente già disponibile e passa il prospetto verificato alla Regia', async () => {
  const [a, b] = [foto('a'), foto('b')], size = [a.larghezza, a.altezza]
  const altra = { ...camera, pose: [-502.67, 237.07, -1223.30, 172.51, 7.03] }
  const inquadra = nuova => {
    const versoA = prodotto(omografiaDaPosa(camera, size, muro), inversa(omografiaDaPosa(nuova, size, muro)))
    const versoB = inversa(versoA)
    b.allineamento.relativa = versoA
    b.proposte.cielo = { y: [0] }
    b.proposte.oggetti = oggetti.map(o => {
      const contorno = o.contorno.map(p => applica(versoB, p)), xs = contorno.map(p => p[0]), ys = contorno.map(p => p[1])
      return { ...o, contorno, riquadro: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }
    })
  }
  inquadra(altra)
  const chiamate = [], consultate = []
  const leggi = (candidate, consulta) => automatizza([a, b], [coppia], manifest,
    f => { chiamate.push(f.id); return posa },
    f => { consultate.push(f.id); return consulta ?? { ...posa, candidate: [candidate] } })
  const { gruppi: [g], fronti: [r] } = await leggi(altra)
  assert.deepEqual(chiamate, ['a'])
  assert.deepEqual(consultate, ['b'])
  assert.deepEqual(g.correzione?.foto, ['a', 'b'])
  assert.ok(g.correzione.aperture.every(a => a.correzione && a.residui.every(r => r.indipendente.massimoPx < .01)))
  assert.ok(g.correzione.scartoCampateM < .002)
  const carta = cartaSerie(a, r, g, {})
  assert.equal(carta.fiducia, 'alta')
  assert.deepEqual(prospettoDi(carta), g.correzione.prospetto)
  assert.equal(componi(carta, { piani: 5 }, a.proposte.oggetti).correzione, undefined)

  const fotoFronte = [a, b].map(({ id, sha256 }) => ({ id, sha256, size, file: id + '.jpg' }))
  const scatti = fotoFronte.map(({ id }) => ({ foto: id }))
  const fronte = { foto: fotoFronte, muri: [{ sagoma: edificio, lato: 5, foto: scatti }, { sagoma: edificio, lato: 4, foto: scatti.slice(0, 1) }] }
  const [letto, singolo] = await misuraFronte(fronte, scatti, {
    generico: () => true,
    segmentazione: foto => {
      assert.deepEqual(foto.map(f => f.id), ['a', 'b'])
      foto.forEach((f, i) => { f.proposte = [a, b][i].proposte })
    },
    posa: f => f.id === 'a' ? posa : { ...posa, candidate: [altra] },
  })
  assert.equal(letto.aperture.filter(a => a.correzione).length, 30)
  assert.deepEqual(letto.prospetto, g.correzione.prospetto)
  assert.equal(singolo.aperture.length, 0)
  assert.match(singolo.motivi[0], /due pose/)

  const fovErrata = { ...altra, fov: altra.fov + 1.5 }
  const { gruppi: [nonConcorde], fronti: [resto] } = await leggi(fovErrata)
  assert.ok(nonConcorde.correzione.motivi.length)
  assert.equal(nonConcorde.correzione.prospetto, undefined)
  assert.equal(cartaSerie(a, resto, nonConcorde, {}).fiducia, 'media')

  const vicina = { ...camera, pose: [camera.pose[0] - 1.3, ...camera.pose.slice(1)] }
  inquadra(vicina)
  const { gruppi: [ordinario] } = await automatizza([a, b], [coppia], manifest, () => posa)
  const { gruppi: [inCache], fronti: [pareteVicino] } = await leggi(vicina)
  assert.deepEqual(inCache.prospetto?.rows, Array(6).fill('WWWWW'))
  assert.deepEqual(inCache.prospetto, ordinario.prospetto)
  assert.equal(inCache.correzione, undefined)
  assert.equal(cartaSerie(a, pareteVicino, inCache, {}).fiducia, 'alta')
})

test('esclude i modelli dedicati e lascia disponibili gli altri lati della stessa sagoma', async () => {
  const { destinazioniMuri } = await import('../scripts/serie/generici.mjs')
  const destinazione = await destinazioniMuri()
  const valdesi = '1e59338205cb419e-0:2'
  const modello = (await import('../src/places/palazzo-degli-uffici.place.ts')).default
  assert.equal(destinazione(modello.replace[0], 0).file, 'src/places/palazzo-degli-uffici.place.ts')
  assert.deepEqual(destinazione(valdesi, 0), { tipo: 'dedicato', file: 'src/places/fronti/valdesi.ts' })
  assert.equal(destinazione(valdesi, 1).tipo, 'generico')
  assert.equal(destinazione('id-inesistente:0', 0).tipo, 'sconosciuto')
})

test('il generatore rispetta piani e ordine delle campate dalla strada con entrambi i versi del contorno', () => {
  try {
    for (const floors of [0, 3]) for (const segno of [-1, 1]) {
      const dati = { floors, bayWidths: [3, 4, 5], ground: 'PSG', rows: Array(floors).fill('WDA') }
      leggiProspetti({ casa: { 0: dati } })
      const b = { id: 'casa', ring: [[0, 0], [12, 0], [12, segno * 8], [0, segno * 8]], h: floors ? 16 : 4.5, source: 'LiDAR' }
      const sector = Object.fromEntries('walls roofs eaves details fixtures terraces rails parapets prospetti reliefs'.split(' ').map(k => [k, makeBatch()]))
      sector.prospetti.bay = []
      const shape = { bottom: 0, eave: b.h, planes: [[0, 0, 0]], faces: [], kind: 'flat' }
      apartmentBlock(sector, b, buildingLooks([b]).get(houseKey(b)), shape, true, () => 0, false)
      const lettura = [0, 24, 48].map(i => unpack(sector.prospetti.bay.slice(i, i + 4)))
      if (segno > 0) lettura.reverse()
      assert.deepEqual(lettura.map(t => t.width), [3, 4, 5])
      assert.deepEqual(lettura.map(t => t.floors), [floors, floors, floors])
      assert.equal(lettura.map(t => t.ground).join(''), 'PSG')
      if (floors) assert.equal(lettura.map(t => t.top).join(''), 'WDA')
    }
  } finally { leggiProspetti() }
})
