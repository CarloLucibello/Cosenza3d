import assert from 'node:assert/strict'
import test from 'node:test'
import { radice } from '../scripts/facciate/archivio.mjs'
import { citta } from '../scripts/facciate/citta.mjs'
import { calcolaSezioni, sezioniStradali } from '../scripts/regia/sezioni.mjs'

const tratto = { da: [0, 0], a: [20.4, 0] }
const strada = [[[-10, 0], [10, 0], [30, 0]], 8]
const striscia = (da, a, cordolo, interno) => [da * 100, cordolo * 100, da * 100, interno * 100, 14, (a - da) * 100, 0, (a - da) * 100, 0, -11]
const edificio = (id, x0, z0, x1, z1) => ({ id, ring: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] })
const strips = [striscia(-10, 30, -4, -6), striscia(-10, 30, 4, 6)]
const calcola = (dati, t = tratto) => calcolaSezioni(t, { strade: [strada], strips, edifici: [], ...dati }).sezioni

test('la progressiva parte da A, include B e inverte sinistra e destra con il verso di marcia', () => {
  const dati = { edifici: [edificio('fronte', -5, 9, 25, 16)] }, sezioni = calcola(dati)
  assert.deepEqual(sezioni.map(s => s.metro), [...Array.from({ length: 21 }, (_, i) => i), 20.4])
  const { carreggiata, sinistra, destra } = sezioni[10]
  assert.equal(carreggiata, 8)
  assert.equal(sinistra.marciapiede, 2)
  assert.equal(destra.marciapiede, 2)
  assert.equal(destra.rialzoCm, 8.5)
  assert.equal(destra.arretramento, 3)
  assert.deepEqual(destra.muro, { id: 'fronte', lato: 0, scarto: 9 })
  const inversa = calcola(dati, { da: tratto.a, a: tratto.da })[10]
  assert.equal(inversa.sinistra.muro.scarto, -9)
  assert.equal(inversa.destra.muro, undefined)
})

test('interruzioni, raccordi e altre carreggiate non forniscono larghezze inventate', () => {
  const incrocio = [[[10, 0], [10, 12]], 4]
  const sezioni = calcola({ strade: [strada, incrocio], strips: [strips[0], striscia(-10, 18, 4, 6), striscia(20, 30, 4, 6)] })
  assert.equal(sezioni[10].motivo, 'Incrocio o raccordo sulla sezione.')
  assert.equal(sezioni[15].carreggiata, undefined, 'il raccordo vicino alla strada incrociata resta escluso')
  assert.equal(sezioni[17].carreggiata, 8)
  for (const i of [18, 19, 20]) {
    assert.equal(sezioni[i].carreggiata, undefined)
    assert.equal(sezioni[i].destra, null)
    assert.equal(sezioni[i].sinistra.marciapiede, 2)
  }
  const servizio = [[[-10, 10], [30, 10]], 2]
  const parallela = calcola({ strade: [strada, servizio], edifici: [edificio('oltre', -5, 14, 25, 20)] })[10]
  assert.equal(parallela.carreggiata, 8)
  assert.equal(parallela.destra.marciapiede, 2)
  assert.equal(parallela.destra.muro, undefined)
})

test('un muro può restare leggibile senza marciapiede, anche con una sovrapposizione', () => {
  const davanti = edificio('davanti', -5, 5, 25, 9)
  const sovrapposta = calcola({ edifici: [davanti] })[10].destra
  assert.equal(sovrapposta.muro.scarto, 5)
  assert.ok(sovrapposta.conflitto)
  assert.equal(sovrapposta.marciapiede, undefined)
  assert.equal(sovrapposta.arretramento, undefined)
  const senza = calcola({ strips: [], edifici: [davanti] })[10].destra
  assert.deepEqual(senza, { muro: { scarto: 5, id: 'davanti', lato: 0 } })
})

test('la larghezza finisce a filo muro entro il margine del generatore', () => {
  const muro = { id: 'obliquo', ring: [[5, 3.84], [15, 7.84], [15, 12], [5, 12]] }
  const s = calcola({ edifici: [muro] })[10].destra
  assert.ok(s.filoMuro, 'la sovrapposizione di 16 cm sulla sezione è di meno di 15 cm ortogonalmente alla parete')
  assert.equal(s.marciapiede, 1.84)
  assert.equal(s.arretramento, 0)
  assert.equal(s.interno, 5.84)
})

test('il taglio si ferma sul primo ingombro anche se è cieco, condiviso o racchiude un cortile', () => {
  const davanti = { ...edificio('davanti', -5, 9, 25, 16), party: [0] }, dietro = edificio('dietro', -5, 20, 25, 23)
  assert.equal(calcola({ edifici: [davanti, dietro] })[10].destra.muro, undefined)
  const corte = { ...edificio('corte', -8, -9, 28, 12), holes: [edificio('vuoto', -6, -8, 26, 10).ring] }
  assert.equal(calcola({ edifici: [corte, dietro] })[10].destra.muro, undefined)
})

test('i tratti reali rispettano il campionamento e riproducono il riscontro della scuola in via Misasi', () => {
  const dati = sezioniStradali(radice, citta().edifici)
  const loreto = dati.get('Piazza Loreto'), misasi = dati.get('Via Riccardo Misasi')
  assert.equal(loreto.sezioni.length, 102)
  assert.equal(loreto.sezioni.at(-1).metro, 100.67)
  assert.equal(misasi.sezioni.length, 101)
  for (const { sezioni } of [loreto, misasi]) {
    for (const [indice, s] of sezioni.slice(0, -1).entries()) assert.equal(s.metro, indice)
    assert.equal(sezioni[0].motivo, 'Incrocio o raccordo sulla sezione.')
  }
  const misure = [[20, 12], [50, 18.1], [80, 12.1]]
  for (const [i, facciata] of misure) {
    const { carreggiata, destra } = misasi.sezioni[i]
    for (const [valore, atteso] of [[carreggiata, 9], [destra.marciapiede, 2.5], [destra.arretramento, facciata]]) {
      assert.ok(Math.abs(valore - atteso) < .1, `sezione ${i} m: ${valore} invece di ${atteso}`)
    }
    assert.match(destra.muro.id, /^a8195a151d28480c-0:/)
  }
  assert.ok(loreto.sezioni[10].destra.marciapiede > 0)
  assert.equal(loreto.sezioni[25].carreggiata, undefined)
  assert.equal(loreto.sezioni[80].destra.arretramento, 0)
  assert.ok(loreto.sezioni[80].destra.filoMuro)
})
