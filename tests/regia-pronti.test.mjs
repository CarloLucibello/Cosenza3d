import assert from 'node:assert/strict'
import { test } from 'node:test'
import { testo } from '../scripts/regia/app/fronte.js'
import { pronti } from '../scripts/regia/pronti.mjs'
import { indiceVie } from '../scripts/regia/vie.mjs'

// Side 2 of each box looks south, side 1 east. The street runs along the south fronts.
const casa = (id, x, z = 0, w = 12) => ({ id, ring: [[x, z - 10], [x + w, z - 10], [x + w, z], [x, z]] })
const edifici = [casa('a:1', 0), casa('a:2', 12), casa('b', 30), casa('c', 80), casa('dietro', 12, -30)]
const muroDi = ({ ring }, i) => ({ da: ring[(i + 1) % 4], a: ring[i], basso: 0, alto: 9 })
const trovaVia = indiceVie([{ nome: 'via Lunga', tratti: [[[-50, 10], [45, 10]]] }])
const lato = (lato, altro) => ({ lato, p: 1, quadro: .1, angolo: 20, celle: 50, lunghezza: 12, ...altro })
const foto = (codice, ordine, ...palazzi) => ({ contributo: codice + '-id', codice, foto: `${codice}-${ordine}`, ordine, palazzi: palazzi.map(([sagoma, ...lati]) => ({ sagoma, lati })) })
const calcola = (scatti, altro) => pronti({ scatti, edifici, generico: () => true, fatto: () => false, usata: () => false, trovaVia, muroDi, ...altro })

test('i muri vicini di più palazzi e più serie formano un fronte solo, da sinistra a destra', () => {
  const scatti = [foto('S2', 1, ['b', lato(2)]), foto('S1', 1, ['a:2', lato(2)], ['a:1', lato(2), lato(1, { angolo: 50 })]), foto('S1', 2, ['a:1', lato(2, { angolo: 40 })])]
  const [fronte, ...altri] = calcola(scatti)
  assert.deepEqual([fronte.via, fronte.metri, fronte.palazzi, fronte.serie], ['via Lunga', 36, 3, ['S1', 'S2']])
  assert.deepEqual(fronte.muri.map(m => m.sagoma), ['a:1', 'a:2', 'b'])
  assert.deepEqual(fronte.muri[0].foto[0], { contributo: 'S1-id', codice: 'S1', foto: 'S1-1', ordine: 1, angolo: 20, quadro: .1 })
  assert.deepEqual(altri.map(f => f.muri.map(m => [m.sagoma, m.lato])), [[['a:1', 1]]], 'il fianco guarda altrove')
  assert.deepEqual([altri[0].via, altri[0].vicino], [null, 'via Lunga'])
  assert.deepEqual(calcola(scatti.toReversed()), [fronte, ...altri])
})

test('una traversa larga, una seconda fila o una curva aprono un altro fronte', () => {
  const visti = scatti => calcola(scatti).map(f => f.muri.map(m => m.sagoma).join()).sort()
  assert.deepEqual(visti([foto('S', 1, ['b', lato(2)], ['c', lato(2)])]), ['b', 'c'])
  assert.deepEqual(visti([foto('S', 1, ['a:2', lato(2)], ['dietro', lato(2)])]), ['a:2', 'dietro'])
  // Each wall turns 20° from the one before: the first and the last do not look the same way.
  const arco = [0, 20, 40].reduce(({ muri, p }, g) => { const q = [p[0] + 12 * Math.cos(g * Math.PI / 180), p[1] - 12 * Math.sin(g * Math.PI / 180)]; return { muri: [...muri, { da: p, a: q }], p: q } }, { muri: [], p: [0, 0] }).muri
  const curva = calcola([foto('S', 1, ['a:1', lato(0)], ['a:2', lato(1)], ['b', lato(2)])], { muroDi: (_, i) => arco[i] })
  assert.deepEqual(curva.map(f => f.muri.length).sort(), [1, 2])
})

test('contano solo i muri generici visti bene, e accanto a uno certo ne basta uno probabile', () => {
  const uno = altro => calcola([foto('S', 1, ['b', lato(2, altro)])]).length
  assert.equal(uno(), 1)
  for (const debole of [{ p: .6 }, { angolo: 60 }, { celle: 20 }, { quadro: .01 }]) assert.equal(uno(debole), 0, JSON.stringify(debole))
  assert.equal(calcola([foto('S', 1, ['a:2', lato(2)], ['b', lato(2, { p: .6 })])])[0].palazzi, 2)
  const tutti = [foto('S', 1, ['a:1', lato(2)], ['a:2', lato(2)], ['b', lato(2)], ['ignoto', lato(0)]), { ...foto('S', 2), palazzi: null }]
  assert.deepEqual(calcola(tutti, { generico: id => id !== 'a:1', fatto: (id, l) => id === 'b' && l === 2 }).map(f => [f.motivo, f.muri.map(m => m.sagoma).join()]), [['fare', 'a:2'], ['rivedere', 'b']])
  assert.deepEqual(calcola([]), [])
})

test('in cima sta il fronte più utile, con al massimo tre foto per muro dalla migliore', () => {
  const [primo, secondo] = calcola([foto('S', 1, ['c', lato(2)], ['b', lato(2)]), foto('S', 2, ['b', lato(2, { angolo: 45 })]), foto('S', 3, ['b', lato(2, { quadro: .3 })]), foto('T', 4, ['b', lato(2, { celle: 30 })])])
  assert.deepEqual([primo.id, secondo.id], ['b/2', 'c/2'])
  assert.deepEqual(primo.muri[0].foto.map(f => f.ordine), [3, 1, 2])
  assert.deepEqual([secondo.via, secondo.vicino], [null, null])
})

test('un muro già fatto torna solo con le foto di una serie non ancora usata, e pesa meno', () => {
  const scatti = [foto('VECCHIA', 1, ['a:1', lato(2)]), foto('NUOVA', 1, ['c', lato(2)]), foto('NUOVA', 2, ['b', lato(2)])]
  const fronti = calcola(scatti, { fatto: id => id !== 'b', usata: codice => codice === 'VECCHIA' })
  assert.deepEqual(fronti.map(f => [f.muri[0].sagoma, f.motivo]), [['b', 'fare'], ['c', 'rivedere']])
  assert.equal(fronti[1].punteggio, +(fronti[0].punteggio / 2).toFixed(1))
  assert.match(testo(fronti[1]), /già fatto, con foto nuove\n- sagoma c, lato 2, 12 m: NUOVA scatto 1\n$/)
})
