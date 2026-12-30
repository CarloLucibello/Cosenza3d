import test from 'node:test'
import assert from 'node:assert/strict'
import { latiDelTratto, riferimentiVicini } from '../scripts/serie/tratto.mjs'
import { scegliTratti } from '../scripts/serie/strada.mjs'
import { parete } from '../scripts/facciate/geometria.mjs'

const casa = (id, x0, x1, z0, z1, extra = {}) => ({
  id, h: 8, ring: [[x0,z0],[x1,z0],[x1,z1],[x0,z1]], ...extra,
})
const muroDi = (b, i) => {
  const p = b.ring[i], q = b.ring[(i + 1) % b.ring.length]
  const area = b.ring.reduce((s, u, k) => { const v = b.ring[(k + 1) % b.ring.length]; return s + u[0] * v[1] - v[0] * u[1] }, 0)
  const [da, a] = area > 0 ? [q, p] : [p, q]
  return { da, a, basso: 0, alto: b.h }
}
const strada = { da: [-20, 0], a: [20, 0] }

test('censisce entrambi i lati, inclusi edifici senza copertura, e ordina lungo la direzione', () => {
  const edifici = [
    casa('nord', -12, -6, -6, -3),
    casa('sud', 5, 12, 3, 6),
    casa('corto', 14, 17, -4, -2),
    casa('basso', -4, 2, 2, 3, { h: 1 }),
  ]
  const lati = latiDelTratto(strada, edifici, muroDi)
  assert.deepEqual(lati.map(l => l.id), ['nord', 'sud'])
  assert.ok(lati[0].progressivaM < lati[1].progressivaM)
  assert.equal(lati[0].lato, 2)
  assert.equal(lati[0].larghezzaM, 6)
  assert.deepEqual(latiDelTratto({ da: strada.a, a: strada.da }, edifici, muroDi).map(l => l.id), ['sud', 'nord'])
})

test('scarta il retro quando il fronte dello stesso edificio lo occlude', () => {
  const edificio = casa('casa:2', -4, 4, -8, -3)
  const lati = latiDelTratto(strada, [edificio], muroDi)
  assert.deepEqual(lati.map(l => l.lato), [2])
  assert.equal(lati[0].id, 'casa:2')
})

test('anche un muro troppo corto o basso per entrare nella scheda può nascondere il vicino', () => {
  const edifici = [casa('dietro', -4, 4, -12, -8), casa('davanti', -5, 5, -4.1, -4, { h: 1.8 })]
  assert.deepEqual(latiDelTratto(strada, edifici, muroDi), [])
  assert.deepEqual(latiDelTratto(strada, [casa('confine', 0, 10, 4, 8, { party: [0] })], muroDi), [])
})

test('le foto da localizzare possono indicare la sagoma intera o solo il quartiere', () => {
  const gruppo = (sagome, punto, puntoIndicativo) => [{ l: { nome: 'Palazzo', sagome, punto, puntoIndicativo } }]
  const lavoro = new Map([
    ['nota', gruppo(['case'])], ['vicina', gruppo([], [65, 0], true)],
    ['altro', gruppo(['case:2'], [80, 0])], ['lontana', gruppo([], [-90, 0])],
  ])
  const vicini = riferimentiVicini(strada, [{ id: 'case:1' }], lavoro)
  assert.deepEqual(vicini.map(v => [v.foto, v.motivo]), [['nota', 'stessa sagoma'], ['vicina', 'posizione indicativa']])
})

test('accetta segmenti con coordinate negative e rifiuta input ambigui o fuori città', () => {
  const [t] = scegliTratti(['--tratto', '-775,-1474', '-776,-1374'])
  assert.deepEqual(t.da, [-775, -1474])
  assert.deepEqual(t.a, [-776, -1374])
  for (const punto of ['0,', 'zero,0', '0,0,0', '5000,0', '0,0'])
    assert.throws(() => scegliTratti(['--tratto', punto, '0,0']))
  assert.throws(() => scegliTratti(['--campione', 'a']))
})

test('non include muri oltre il raggio o fuori dal segmento', () => {
  const edifici = [casa('lontano', 2, 8, 26, 30), casa('fuori', 22, 28, -5, -2)]
  assert.deepEqual(latiDelTratto(strada, edifici, muroDi), [])
})

test('mantiene i fronti di una sagoma concava orientando i muri con la normale di parete', () => {
  const edificio = {
    id: 'concava', h: 8,
    ring: [[-10,-8],[10,-8],[10,-4],[2,-4],[2,-6],[-2,-6],[-2,-4],[-10,-4]],
  }
  const lati = latiDelTratto(strada, [edificio], muroDi)
  assert.deepEqual(lati.map(l => l.lato), [6, 2])
  for (const lato of lati) {
    const muro = muroDi(edificio, lato.lato), fuori = parete(muro).fuori
    assert.ok(fuori[2] > 0)
  }
})
