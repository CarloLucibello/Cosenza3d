import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { pianifica, elabora } from '../scripts/isolati.mjs'
import { delimita, prepara, riscontro, ritaglia } from '../scripts/isolati/tratto.mjs'
import { catalogo } from '../scripts/riferimenti.mjs'
import { percorsoFoto, verifica } from '../scripts/facciate/archivio.mjs'
import { allineamentoRegolare, applicaModificheFile } from '../scripts/facciate/file.mjs'

const muro = { da: [-5, 0], a: [5, 0], basso: 0, alto: 10 }
const foto = { id: 'strada', size: [400, 200], camera: { pose: [0, 5, 10, 0, 0], fov: 90 } }
const guide = [[0, [150, 150], [250, 150]], [10, [150, 50], [250, 50]]]
const fronte = { id: 'casa', sagoma: 'edificio:1', guide, tolleranzaPx: 3, solai: [4, 7] }
const modello = { id: 'prova', revisione: '12345678' }
const leggi = file => JSON.parse(readFileSync(new URL('../docs/verifica-fronti/' + file + '.json', import.meta.url)))
const zone = catalogo()

test('Il tratto si misura da sinistra e ha una propria origine', () => {
  assert.deepEqual(ritaglia(muro, { tratto: [2, 6], quote: [3, 7] }), { da: [-3, 0], a: [1, 0], basso: 3, alto: 7 })
  for (const tratto of [[5, 5], [-1, 3], [2, 11], [7, 2]]) assert.throws(() => ritaglia(muro, { tratto }), /Tratto/)
  assert.throws(() => ritaglia(muro, { quote: [5, 2] }), /Quote/)
})

test('Un paio di estremi verifica la posa, un secondo permette la rettifica sul singolo muro', () => {
  const uno = { ...fronte, guide: [guide[0]] }
  const spostata = { ...foto, camera: { ...foto.camera, pose: [4, 5, 10, 0, 0] } }
  assert.equal(delimita(muro, foto, uno).metodo, 'posa')
  assert.equal(delimita(muro, spostata, uno).metodo, 'fermo')
  const esito = delimita(muro, spostata, fronte)
  assert.equal(esito.metodo, 'rettifica')
  assert.ok(Math.abs(esito.posa.scarto - 40) < 1e-8)
  assert.equal(esito.foto.camera, undefined)
  assert.deepEqual(spostata.camera.pose, [4, 5, 10, 0, 0])
  assert.equal(esito.foto.punti.length, 4)
  assert.equal(delimita(muro, { ...foto, camera: null }, { ...fronte, guide: [guide[0], guide[0]] }).metodo, 'fermo')
  const dietro = { ...foto, camera: { ...foto.camera, pose: [0, 5, -10, 0, 0] } }
  assert.match(delimita(muro, dietro, uno).posa.errore, /dietro/)
  const retro = { ...foto, camera: { ...foto.camera, pose: [0, 5, -10, 180, 0] } }
  assert.match(delimita(muro, retro, uno).posa.errore, /retro/)
  const invertita = { ...fronte, guide: guide.map(([y, a, b]) => [y, b, a]) }
  assert.throws(() => delimita(muro, foto, invertita), /invertiti/)
  assert.equal(delimita(muro, { ...foto, specchiata: true }, invertita).metodo, 'posa')
})

test('Gli ostacoli e i vani già decisi non producono nuove proposte', () => {
  const opzioni = { ...fronte, coperture: [{ xMin: 231, xMax: 249, yMin: 60, yMax: 100 }] }
  const stato = delimita(muro, foto, opzioni)
  const oggetti = [140, 160, 180, 200, 220, 240].map(x => ({
    classe: 'finestra', punteggio: .9, riquadro: [x-5, 66, x+5, 84],
    contorno: [[x-5, 66], [x+5, 66], [x+5, 84], [x-5, 84]],
  }))
  const dati = { modello, oggetti }
  const { scheda } = prepara(opzioni, muro, stato, dati)
  assert.deepEqual(scheda.aperture.map(a => a.s), [1, 3, 5, 7])
  assert.deepEqual(scheda.foto[0].visibile, [])
  const prima = { ...scheda.aperture[0], stato: 'osservato', tipo: 'B' }
  const rivista = { ...scheda, aperture: [prima], scartate: [scheda.aperture[1]], ignoti: [{ piano: 2, da: 4, a: 6 }] }
  const r = prepara(opzioni, muro, stato, dati, rivista)
  assert.equal(r.aggiunte, 1)
  assert.equal(r.confermate, 1)
  assert.deepEqual(r.scheda.aperture, [prima, scheda.aperture[3]])
  assert.equal(rivista.aperture.length, 1)
  assert.throws(() => prepara(opzioni, muro, stato, dati, { ...rivista, muro: { ...muro, alto: 20 } }), /cambiato/)
  assert.throws(() => prepara({ ...opzioni, solai: [7, 4] }, muro, stato, dati), /Solai/)
})

test('Bilotti–Kennedy usa una segmentazione per scatto e ferma due muri prima delle finestre', () => {
  const piano = pianifica(leggi('isolati/bilotti-kennedy'), zone)
  assert.deepEqual(piano.map(p => p.esito.metodo), ['posa', 'posa', 'rettifica', 'fermo', 'posa', 'fermo'])
  const chiamate = []
  const esiti = elabora(piano, ({ id, size, sha256 }) => {
    chiamate.push(id)
    return { modello, size, sha256, oggetti: [] }
  })
  assert.deepEqual(chiamate, ['bilotti-da-sud', 'kennedy-asse'])
  assert.equal(esiti.filter(e => e.scheda).length, 4)
  const ferme = piano.filter(p => p.esito.metodo === 'fermo')
  elabora(ferme, () => assert.fail('Nessuna inferenza'))
  assert.throws(() => elabora(piano, () => ({})), /Segmentazione/)
})

test('Impronte duplicate, foto riservate, porzioni sovrapposte e lati ambigui si fermano prima di SAM', () => {
  const dati = leggi('isolati/bilotti-kennedy')
  const f = dati.foto[0], alias = { ...f, id: 'altro-id' }
  const duplicato = [...zone, { foto: [alias] }]
  assert.throws(() => pianifica({ ...dati, controllo: [alias.id] }, duplicato), /riservata/)
  assert.throws(() => pianifica({ ...dati, foto: [...dati.foto, alias] }, duplicato), /stesso scatto/)
  const riservata = zone.flatMap(z => z.foto).find(p => p.id === dati.controllo[0])
  assert.throws(() => pianifica({ ...dati, controllo: [], foto: [riservata] }, zone), /riservata/)
  const primo = dati.fronti[0]
  assert.throws(() => pianifica({ ...dati, fronti: [primo, { ...primo, id: 'replica' }] }, zone), /sovrapposti/)
  assert.throws(() => pianifica({ ...dati, fronti: [{ ...primo, sagoma: primo.sagoma.split(':')[0] }] }, zone), /suffisso/)
})

test('La seconda vista verifica i centri senza segmentare e rifiuta la foto di partenza', () => {
  const sorgente = pianifica(leggi('isolati/bilotti-kennedy'), zone)
  const scheda = elabora(sorgente, f => ({ ...f, modello, oggetti: [] })).find(e => e.id === 'kennedy-torre-nord').scheda
  const piano = pianifica(leggi('isolati/vista-kennedy'), zone, true)
  const [r] = elabora(piano, assert.fail, () => scheda)
  assert.equal(r.verifica.apertureMancanti, 15)
  assert.equal(r.scheda, undefined)
  assert.throws(() => elabora(piano, assert.fail, () => ({ ...scheda, foto: [piano[0].esito.foto] })), /già usato/)
})

test('La scala indicata blocca anche una rettifica locale finché la gronda è incoerente', () => {
  const m = leggi('isolati/santoro-riscontro')
  const [piano] = pianifica(m, zone)
  assert.equal(piano.esito.metodo, 'posa')
  assert.equal(piano.esito.controlli.scala.stato, 'compatibile')
  assert.deepEqual(piano.muro, piano.precedente.muro)
  const f = m.fronti[0]
  assert.throws(() => pianifica({ ...m, fronti: [{ ...f, lato: 1 }] }, zone), /muro intero/)
  f.guide.push([239.38, [10, 1393], [1290, 1583]])
  m.foto[0].camera = m.automatica
  assert.equal(delimita(piano.muro, m.foto[0], f).metodo, 'rettifica')
  const [r] = elabora(pianifica(m, zone), assert.fail)
  assert.equal(r.metodo, 'fermo')
  assert.equal(r.controlli.scala.stato, 'scarto')
  assert.equal(r.scheda, undefined)
  f.scala.pixel = []
  const [incerto] = elabora(pianifica(m, zone), assert.fail)
  assert.equal(incerto.metodo, 'fermo')
  assert.equal(incerto.controlli.scala.stato, 'incerto')
})

test('Le file della torre migliorano la seconda vista senza cambiare la scheda né usare foto riservate', () => {
  const m = leggi('isolati/vista-kennedy')
  const piano = pianifica(m, zone, true)
  const scheda = verifica(leggi('isolati/proposte/kennedy-torre-nord'), zone)
  const prima = structuredClone(scheda)
  const conta = ({ verifica: v }) => [v.denominatori.abbinate, v.apertureMancanti, v.apertureSpurie]
  const [r] = elabora(piano, assert.fail, () => scheda)
  assert.equal(r.anteprima.spostate, 23)
  assert.deepEqual(conta(r), [9, 6, 6])
  assert.deepEqual(conta(r.anteprima), [15, 0, 0])
  const fronte = leggi('isolati/bilotti-kennedy').fronti.find(f => f.id === scheda.id)
  const corretta = applicaModificheFile(scheda, allineamentoRegolare(scheda).modifiche)
  for (const s of [scheda, corretta]) assert.deepEqual(conta(riscontro(s, s.foto[0], fronte)), [15, 0, 0])
  assert.deepEqual(elabora(piano, assert.fail, () => corretta)[0].verifica, r.anteprima.verifica)
  assert.deepEqual(prima, scheda)
  m.controllo = [m.foto[0].id]
  const [riservato] = elabora(pianifica(m, zone, true), assert.fail, () => scheda)
  assert.equal(riservato.anteprima, undefined)
  assert.deepEqual(riservato.verifica, r.verifica)
  m.controllo = [scheda.foto[0].id]
  assert.throws(() => elabora(pianifica(m, zone, true), assert.fail, () => scheda), /riservata/)
})

test('La revisione di una facciata blocca anche le copie di foto riservate prima della lettura', () => {
  const controllo = leggi('isolati/bilotti-kennedy').controllo[0]
  const f = zone.flatMap(z => z.foto).find(p => p.id === controllo)
  const alias = { ...f, id: 'copia' }
  const catalogo = [...zone, { foto: [alias] }]
  assert.throws(() => percorsoFoto(controllo, zone), /riservata/)
  assert.throws(() => percorsoFoto(alias.id, catalogo), /riservata/)
  assert.throws(() => verifica({ id: 'fronte', nome: 'Test', muro, sagome: ['a'], piani: [{ nome: 'terra', da: 0, a: 10 }], foto: [alias] }, catalogo), /riservata/)
})

test('La retrospettiva usa gli stessi centri di lavoro per la #105 e per le nuove proposte', () => {
  const piano = pianifica(leggi('isolati/tre-fronti'), zone)
  const risultati = piano.map(({ fronte, esito }) => {
    const vecchia = leggi('prova/proposte/' + fronte.id.replace('-tratto', ''))
    assert.equal(esito.metodo, 'rettifica')
    assert.equal(esito.foto.sha256, vecchia.foto[0].sha256)
    const { centri, verifica: v } = riscontro(vecchia, vecchia.foto[0], fronte)
    const { xMin, xMax } = fronte.lettura.zoneVisibili[0]
    return [centri.length, centri.filter(([x]) => x >= xMin && x <= xMax).length, v.denominatori.osservate, v.denominatori.abbinate, v.apertureSpurie]
  })
  assert.deepEqual(risultati, [[16, 10, 8, 8, 0], [16, 0, 13, 0, 0], [14, 9, 8, 3, 3]])
})
