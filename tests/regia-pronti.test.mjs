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
const calcola = (scatti, altro) => pronti({ scatti, edifici, generico: () => true, fatto: () => false, lettura: () => undefined, trovaVia, muroDi, ...altro })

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

test('contano i muri visti bene, anche di scorcio, e non quelli quasi di taglio, piccoli o incerti', () => {
  const uno = altro => calcola([foto('S', 1, ['b', lato(2, altro)])]).length
  assert.equal(uno(), 1)
  for (const debole of [{ p: .4 }, { angolo: 85 }, { celle: 20 }, { quadro: .01 }]) assert.equal(uno(debole), 0, JSON.stringify(debole))
  const [vicolo] = calcola([foto('S', 1, ['b', lato(2, { angolo: 72 })])]), [misto] = calcola([foto('S', 1, ['b', lato(2, { angolo: 72 })]), foto('S', 2, ['b', lato(2)])])
  assert.deepEqual([vicolo.muri[0].scorcio, misto.muri[0].scorcio], [true, undefined])
  assert.match(testo(vicolo), /lato 2, 12 m, solo di scorcio: S scatto 1/)
  assert.ok(vicolo.punteggio < misto.punteggio)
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

function vista(ordine, angolo, angoloCentro, quadro, conta, poseVisibili = 48) {
  const conteggi = Buffer.from(Array.from({ length: 60 }, (_, i) => conta(i)))
  return foto('S', ordine, ['b', lato(2, {
    angolo, quadro, p: poseVisibili / 48, celle: Math.round(conteggi.reduce((s, n) => s + n, 0) / poseVisibili),
    copertura: { pose: 48, viste: poseVisibili, celle: conteggi.toString('base64'), angolo: angoloCentro },
  })])
}

test('la quarta foto entra se con la prima e la terza aggiunge celle e un altro angolo', () => {
  const scatti = [
    vista(1, 7, 7, .14, i => i < 48 ? 48 : 0),
    vista(2, 8, 8, .13, i => i < 48 ? 48 : 0),
    vista(3, 6, 6, .12, i => i < 50 ? 48 : 0),
    vista(4, 35, -35, .1, i => i < 13 || i === 50 || i === 51 ? 48 : 23),
  ]
  assert.deepEqual(calcola(scatti)[0].muri[0].foto.map(f => f.ordine), [1, 3, 4])
  assert.deepEqual(calcola(scatti.toReversed()), calcola(scatti))
})

test('due angoli opposti contano anche quando l’angolo senza segno è uguale', () => {
  const scatti = [
    vista(1, 7, 7, .2, () => 48),
    vista(2, 7, 7, .19, () => 48),
    vista(3, 7, -7, .18, () => 48),
  ]
  const [fronte] = calcola(scatti)
  assert.deepEqual(fronte.muri[0].foto.map(f => f.ordine), [1, 3])
  assert.ok(fronte.punteggio > calcola(scatti.slice(0, 2))[0].punteggio)
})

test('tre angoli diversi restano per la parallasse anche quando due coprono già tutto il muro', () => {
  const scatti = [0, 15, 16, -15].map((angolo, i) => vista(i + 1, Math.abs(angolo), angolo, .2 - i * .01, () => 48))
  const [fronte] = calcola(scatti)
  assert.deepEqual(fronte.muri[0].foto.map(f => f.ordine), [1, 2, 4])
  const altraSerie = { ...scatti[3], ordine: 5, contributo: 'altra', codice: 'T', foto: 'T-5' }
  assert.deepEqual(calcola([...scatti, altraSerie])[0].muri[0].foto.map(f => f.ordine), [1, 2, 5])
})

test('una cella confermata da due foto resta coperta da entrambe le soglie', () => {
  const scatti = [
    vista(1, 5, 5, .2, () => 48),
    vista(2, 1, 1, .19, i => i < 45 ? 48 : 0),
    vista(3, 4, 4, .18, i => i < 40 ? 36 : i === 59 ? 18 : 0, 36),
    vista(4, 35, -35, .09, i => i < 45 ? 48 : 0),
  ]
  const [fronte] = calcola(scatti)
  assert.deepEqual(fronte.muri[0].foto.map(f => f.ordine), [1, 3, 4], 'la terza foto è l’unica che conferma la cella 59')
  const senzaUltima = scatti.slice(0, 3)
  assert.deepEqual(calcola(senzaUltima)[0].muri[0].foto.map(f => f.ordine), [1, 2, 3], 'la seconda foto è l’unica che conferma le celle da 40 a 44')
})

test('anche la conferma da angoli distinti resta per ogni cella che l’aveva', () => {
  const scatti = [
    vista(1, 5, 5, .2, () => 48),
    vista(2, 20, 20, .2, i => i < 36 ? 48 : 0),
    vista(3, 5, 5, .16, i => i === 0 || (i >= 20 && i < 46) ? 48 : 0),
    vista(4, 30, -30, .09, i => (i > 0 && i < 36) || i >= 46 ? 48 : 0),
  ]
  const [fronte] = calcola(scatti)
  assert.deepEqual(fronte.muri[0].foto.map(f => f.ordine), [1, 2, 3], 'la quarta foto aggiunge altri angoli ma perderebbe la conferma distinta della prima cella')
})

test('un muro già fatto torna finché qualcuno non ha letto la foto, o se la foto mostra ciò che manca', () => {
  const scatti = [foto('VECCHIA', 1, ['a:1', lato(2)]), foto('NUOVA', 1, ['c', lato(2)]), foto('NUOVA', 2, ['b', lato(2)])]
  const registro = { 'VECCHIA/1/a:1/2': 'concorda' }, lettura = (codice, ordine, muro) => { const esito = registro[`${codice}/${ordine}/${muro}`]; return esito && { esito, manca: esito.startsWith('manca') } }
  const fronti = calcola(scatti, { fatto: id => id !== 'b', lettura })
  assert.deepEqual(fronti.map(f => [f.muri[0].sagoma, f.motivo]), [['b', 'fare'], ['c', 'rivedere']])
  assert.equal(fronti[1].punteggio, +(fronti[0].punteggio / 2).toFixed(1))
  assert.match(testo(fronti[1]), /già fatto, da rivedere\n- sagoma c, lato 2, 12 m: NUOVA scatto 1\n$/)
  Object.assign(registro, { 'VECCHIA/1/a:1/2': 'manca: un balcone', 'NUOVA/1/c/2': 'letto', 'NUOVA/2/b/2': 'illeggibile' })
  const [resta, ...altri] = calcola(scatti, { fatto: id => id !== 'b', lettura })
  assert.deepEqual([resta.muri[0].sagoma, resta.motivo, resta.muri[0].note, altri.length], ['a:1', 'rivedere', ['un balcone'], 0])
  assert.match(testo(resta), /VECCHIA scatto 1\n  · un balcone\n$/)
})
