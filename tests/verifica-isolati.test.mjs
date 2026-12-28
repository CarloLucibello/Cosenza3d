import assert from 'node:assert/strict'
import { test } from 'node:test'
import { confronta } from '../scripts/isolati/verifica.mjs'

const punto = (x, y = 0, tipo) => ({ x, y, tipo })
const rettangolo = (xMin, yMin, xMax, yMax) => ({ xMin, yMin, xMax, yMax })
const coppie = risultato => risultato.abbinamenti.map(a => [a.osservata, a.prevista])

test('misura separatamente posizione, tipo e aperture rimaste', () => {
  const r = confronta(
    [punto(10, 10, 'W'), punto(20, 20, 'P'), punto(50, 50, 'W')],
    [punto(13, 14, 'B'), punto(20, 20), punto(100, 100, 'W')],
  )
  assert.deepEqual(r.abbinamenti, [
    { osservata: 0, prevista: 0, dxPx: 3, dyPx: 4, scartoPx: 5, tipoErrato: true },
    { osservata: 1, prevista: 1, dxPx: 0, dyPx: 0, scartoPx: 0, tipoErrato: null },
  ])
  assert.deepEqual(r.scartiPx, [5, 0])
  assert.deepEqual(r.statistichePx, { media: 2.5, rmse: Math.sqrt(12.5), massimo: 5 })
  assert.deepEqual(r.denominatori, { osservate: 3, previste: 3, abbinate: 2, tipiConfrontabili: 1 })
  assert.deepEqual(r.indiciMancanti, [2])
  assert.deepEqual(r.indiciSpurie, [2])
  assert.equal(r.apertureMancanti, 1)
  assert.equal(r.apertureSpurie, 1)
  assert.equal(r.apertureErrate, 1)
})

test('massimizza le coppie anche quando il vicino più prossimo bloccherebbe un punto', () => {
  const r = confronta([punto(0), punto(4)], [punto(1), punto(-3)], { tolleranzaPx: 3 })
  assert.deepEqual(coppie(r), [[0, 1], [1, 0]])
  assert.deepEqual(r.scartiPx, [3, 3])
  assert.equal(r.apertureMancanti, 0)
  assert.equal(r.apertureSpurie, 0)
})

test('a parità di coppie minimizza lo scarto geometrico senza favorire tipi uguali', () => {
  const r = confronta([punto(0, 0, 'W'), punto(5, 0, 'B'), punto(30)],
    [punto(4, 0, 'W'), punto(1, 0, 'B')])
  assert.deepEqual(coppie(r), [[0, 1], [1, 0]])
  assert.deepEqual(r.scartiPx, [1, 1])
  assert.equal(r.apertureErrate, 2)
})

test('risolve geometrie ambigue nello stesso modo a inventari riordinati', () => {
  const osservate = [punto(-1, 0, 'W'), punto(1, 0, 'B')]
  const previste = [punto(0, -1, 'B'), punto(0, 1, 'W')]
  assert.deepEqual(coppie(confronta(osservate, previste)), [[0, 0], [1, 1]])
  assert.deepEqual(coppie(confronta(osservate, [...previste].reverse())), [[0, 1], [1, 0]])
  assert.deepEqual(coppie(confronta([...osservate].reverse(), previste)), [[0, 1], [1, 0]])
  const duplicata = confronta([punto(3, 4)], [punto(3, 4), punto(3, 4)], { tolleranzaPx: 0 })
  assert.deepEqual(coppie(duplicata), [[0, 0]])
  assert.deepEqual(duplicata.indiciSpurie, [1])
})

test('usa distanza euclidea e include il bordo della tolleranza', () => {
  const r = confronta([punto(0), punto(20)], [punto(3, 4), punto(23, 4.001)], { tolleranzaPx: 5 })
  assert.deepEqual(coppie(r), [[0, 0]])
  assert.deepEqual(r.indiciMancanti, [1])
  assert.deepEqual(r.indiciSpurie, [1])
})

test('esclude zone e centri marcati conservando gli indici originali degli altri', () => {
  const coperta = { x: 5, y: 5, esclusa: 'coperta' }
  const calibrazione = { x: 3, y: 3, esclusa: 'calibrazione' }
  const r = confronta(
    [punto(1, 1, 'W'), calibrazione, coperta, punto(8, 8), punto(12, 12), punto(21, 21, 'P')],
    [coperta, punto(1, 1, 'W'), calibrazione, punto(12, 12), punto(8, 8), punto(22, 22, 'P')],
    { tolleranzaPx: 2, zoneVisibili: [rettangolo(0, 0, 8, 8), rettangolo(20, 20, 22, 22)],
      zoneInvisibili: [rettangolo(7, 7, 8, 8)] },
  )
  assert.deepEqual(coppie(r), [[0, 1], [5, 5]])
  assert.deepEqual(r.denominatori, { osservate: 2, previste: 2, abbinate: 2, tipiConfrontabili: 2 })
  assert.equal(r.apertureErrate, 0)
  assert.equal(confronta([calibrazione], [punto(3, 3)]).apertureSpurie, 1)
})

test('distingue inventario assente, assenza di coppie e zero misurato', () => {
  const assente = confronta(null, [punto(3)])
  assert.deepEqual(assente.denominatori, { osservate: null, previste: 1, abbinate: null, tipiConfrontabili: null })
  assert.equal(assente.apertureMancanti, null)
  assert.equal(assente.apertureSpurie, null)
  assert.equal(assente.apertureErrate, null)
  assert.equal(assente.scartiPx, null)
  assert.equal(confronta([punto(3)], null).apertureMancanti, null)
  const vuoto = confronta([], [punto(3)])
  assert.deepEqual(vuoto.denominatori, { osservate: 0, previste: 1, abbinate: 0, tipiConfrontabili: 0 })
  assert.equal(vuoto.apertureMancanti, 0)
  assert.equal(vuoto.apertureSpurie, 1)
  assert.equal(vuoto.apertureErrate, null)
  assert.equal(vuoto.statistichePx, null)
  const esatto = confronta([punto(3)], [punto(3)], { tolleranzaPx: 0 })
  assert.deepEqual(esatto.scartiPx, [0])
  assert.deepEqual(esatto.statistichePx, { media: 0, rmse: 0, massimo: 0 })
  assert.equal(esatto.apertureErrate, null)
})

test('segnala input malformati prima di produrre uno score', () => {
  assert.throws(() => confronta([], [], { tolleranzaPx: -1 }), /tolleranzaPx/)
  assert.throws(() => confronta([punto(NaN)], []), /osservate\[0\].*finite/)
  assert.throws(() => confronta([], [{ x: 0, y: 0, esclusa: 'forse' }]), /esclusa/)
  assert.throws(() => confronta([], [], { zoneInvisibili: [rettangolo(3, 1, 2, 4)] }), /zoneInvisibili/)
})
