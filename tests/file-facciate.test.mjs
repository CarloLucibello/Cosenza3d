import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verifica } from '../scripts/facciate/archivio.mjs'
import { allineamentoRegolare, applicaModificheFile, campateRipetute, spostaFila, tipiPerCampata } from '../scripts/facciate/file.mjs'

const foto = { id: 'fronte', sha256: 'esempio', size: [800, 600], camera: { pose: [0, 0, 0, 0, 0], fov: 50 } }
const catalogo = [{ foto: [foto] }]
const apertura = (piano, s, basso, extra = {}) => ({
  piano, s, basso, alto: basso + 1.4, larghezza: 1, stato: 'proposta', tipo: 'W', foto: [foto.id], ...extra,
})
const schedaDi = aperture => verifica({
  id: 'facciata', nome: 'Facciata', sagome: ['id'],
  muro: { da: [0, 0], a: [18, 0], basso: 0, alto: 16 },
  piani: Array.from({ length: 5 }, (_, i) => ({ nome: `Piano ${i}`, da: i * 3.2, a: (i + 1) * 3.2 })),
  foto: [foto], aperture,
}, catalogo)

test('regolarizza tre file corroborate e ignora terra, aperture isolate e bordi incerti', () => {
  const aperture = [
    apertura(0, 3, .7, { tipo: 'S' }),
    apertura(1, 3, 4.2), apertura(1, 6, 4.2), apertura(1, 9, 4.4),
    apertura(2, 3, 7.5), apertura(2, 6, 7.4), apertura(2, 9, 7.3),
    apertura(2, 11, 8.5), apertura(2, 16, 8.5, { dubbi: ['al bordo del muro'] }),
    apertura(3, 3, 10.6), apertura(3, 6, 10.8), apertura(3, 9, 10.6),
  ]
  const scheda = schedaDi(aperture), originale = structuredClone(scheda)
  const proposta = allineamentoRegolare(scheda)
  assert.deepEqual(proposta.piani, [1, 2, 3])
  assert.ok(Math.abs(proposta.passo - 3.2) < .001)
  const corretta = verifica(applicaModificheFile(scheda, proposta.modifiche), catalogo)
  assert.equal(corretta.aperture[3].basso, 4.2)
  assert.equal(corretta.aperture[4].basso, 7.4)
  assert.equal(corretta.aperture[4].alto, 8.8)
  for (const i of [0, 7, 8]) assert.equal(corretta.aperture[i], aperture[i])
  assert.ok(corretta.aperture.every((a, i) => a.stato === aperture[i].stato && a.tipo === aperture[i].tipo))
  assert.deepEqual(scheda, originale)
})

test('richiede tre file consecutive con campate e passo coerenti', () => {
  const fila = (piano, basso, s = [3, 6, 9]) => s.map(x => apertura(piano, x, basso))
  assert.equal(allineamentoRegolare(schedaDi([...fila(1, 4.2), ...fila(2, 7.4)])), null)
  assert.equal(allineamentoRegolare(schedaDi([...fila(1, 4.2), ...fila(2, 7.4), ...fila(4, 13.8)])), null)
  assert.equal(allineamentoRegolare(schedaDi([...fila(1, 4.2), ...fila(2, 7.4, [4, 7, 10]), ...fila(3, 10.6)])), null)
  assert.equal(allineamentoRegolare(schedaDi([...fila(1, 4.2), ...fila(2, 6.7), ...fila(3, 11.2)])), null)
})

test('la ringhiera individua la campata ma la quota viene dalle finestre visibili', () => {
  const ringhiera = { tipo: 'B', dubbi: ['balcone senza finestra'] }
  const aperture = [1, 2, 3].flatMap(piano => {
    const y = piano * 3.2 + 1
    return [apertura(piano, 3, y), apertura(piano, 6, y),
      piano === 3 ? apertura(piano, 9, y - .9, ringhiera) : apertura(piano, 9, y),
      apertura(piano, 12, y - .8, ringhiera)]
  })
  const v = allineamentoRegolare(schedaDi(aperture))
  assert.equal(v.modifiche.size, 1)
  assert.equal(v.modifiche.get(aperture[10]).basso, 10.6)
})

test('spostamento e schema si applicano insieme alle sole proposte modificabili', () => {
  const aperture = [
    apertura(1, 3, 4.2), apertura(1, 6, 4.2),
    apertura(1, 9, 4.2, { stato: 'osservato' }), apertura(1, 12, 4.2), apertura(1, 15, 4.2),
    apertura(2, 3, 7.4, { tipo: 'B' }), apertura(2, 6, 7.4, { stato: 'stimato' }),
    apertura(3, 3, 10.6), apertura(3, 6, 10.6, { tipo: 'L' }),
  ]
  const scheda = verifica({
    ...schedaDi(aperture),
    ignoti: [{ piano: 1, da: 11, a: 12, resa: 'cieco' }],
    scartate: [{ piano: 1, s: 14.8, tipo: 'B', larghezza: 1, motivo: 'doppione' }],
  }, catalogo)
  const copia = structuredClone(scheda)
  const delta = spostaFila(scheda, 1, .2)
  assert.equal(delta.size, 2)
  const spostata = verifica(applicaModificheFile(scheda, delta), catalogo)
  assert.equal(spostata.aperture[0].basso, 4.4)
  assert.throws(() => spostaFila(scheda, 1, 2), /fuori dal piano/)
  assert.throws(() => spostaFila(scheda, 1, NaN), /spostamento in metri/)
  assert.equal(spostaFila(scheda, 1, 0).size, 0)

  assert.deepEqual(campateRipetute(spostata).map(c => c.s), [3, 6, 9, 12, 15])
  const tipi = new Map([[0, 'L'], [1, 'W'], [2, 'L'], [3, 'L'], [4, 'L']])
  const modifiche = tipiPerCampata(spostata, new Set([1, 2]), tipi)
  const corretta = verifica(applicaModificheFile(spostata, modifiche), catalogo)
  assert.equal(modifiche.size, 2)
  assert.equal(corretta.aperture[0].tipo, 'L')
  assert.equal(corretta.aperture[5].tipo, 'L')
  for (const i of [2, 3, 4, 6, 7, 8]) assert.equal(corretta.aperture[i], aperture[i])
  assert.deepEqual(corretta.ignoti, scheda.ignoti)
  assert.deepEqual(corretta.scartate, scheda.scartate)
  assert.deepEqual(scheda, copia)
})
