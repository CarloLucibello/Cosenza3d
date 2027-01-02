import assert from 'node:assert/strict'
import test from 'node:test'
import { ottica, parete } from '../scripts/facciate/geometria.mjs'
import { misuraAperture } from '../scripts/serie/correzione.mjs'

const muro = { da: [0, 0], a: [20, 0], basso: 0, alto: 12 }
const { punto } = parete(muro)
const size = [1440, 960]
const fotoDa = (id, x, z) => ({ id, size, livello: 'sicura',
  camera: { pose: [x, 5, z, Math.atan2(10 - x, z) * 180 / Math.PI, 0], fov: 48 } })
const foto = [fotoDa('a', 1, 15), fotoDa('b', 8, 12), fotoDa('c', 19, 17), fotoDa('d', 14, 14)]
const angoli = [[8, 7], [10, 7], [8, 5.9], [10, 5.9]]

function osserva(f, out, { contorno = true, rumore = 0, sposta = 0, alza = 0 } = {}) {
  const { pixel } = ottica(f.camera, f.size)
  const punti = angoli.map(([s, y], i) => pixel(punto([s + sposta, y + alza], out))
    .map((v, j) => v + rumore * Math.sin(i * 19 + j * 7 + f.id.charCodeAt(0))))
  return { foto: f.id, ...(contorno ? { contorno: [punti[0], punti[1], punti[3], punti[2]] } : { angoli: punti }) }
}

function calcola(foto, osservazioni, extra = {}) {
  return misuraAperture({ muro, foto, aperture: [{ id: 'fronte', osservazioni, ...extra }] }).aperture[0]
}

test('misura una ringhiera sporgente e verifica la parallasse su foto escluse', () => {
  const scatti = foto.slice(0, 3)
  const r = calcola(scatti, scatti.map(f => osserva(f, .86, { rumore: 1 })), { classe: 'balcone' })
  assert.equal(r.profondita.stato, 'stimata', JSON.stringify(r))
  assert.ok(Math.abs(r.out - .86) < .05)
  assert.ok(Math.abs(r.correzione.sinistra - 8) < .04)
  assert.ok(Math.abs(r.altezza - 1.1) < .04)
  assert.equal(r.profondita.verifica.length, 3)
  assert.ok(r.profondita.verifica.every(v => v.fotoStima.length === 2 && !v.fotoStima.includes(v.foto)))
  assert.ok(r.profondita.verifica.some(v => v.valida && v.traslatoPx1280 < v.pianoPx1280 / 2))
  const perturbata = calcola(scatti, scatti.map((f, i) => osserva(f, .86, { sposta: i === 2 ? .4 : 0 })))
  assert.equal(perturbata.profondita.verifica[2].out, .86)
  assert.equal(perturbata.profondita.verifica[2].valida, false)
  assert.equal(perturbata.profondita.stato, 'incerta')
})

test('stima un rientro con angoli e ignora una vista discordante', () => {
  const r = calcola(foto, foto.map((f, i) => osserva(f, -.72, { contorno: false, alza: i === 3 ? .35 : 0 })), { classe: 'loggia' })
  assert.equal(r.profondita.stato, 'stimata', JSON.stringify(r))
  assert.ok(Math.abs(r.out + .72) < .02)
  assert.deepEqual(r.profondita.foto, ['a', 'b', 'c'])
})

test('stima la profondità da tre pose indipendenti anche con uno scatto vicino a due di loro', () => {
  const scatti = [8, 6, 10, 15].map((x, i) => fotoDa(String(i), x, 15))
  const osservazioni = scatti.map(f => osserva(f, .86))
  for (const ordine of [osservazioni, [...osservazioni].reverse()]) {
    const r = calcola(scatti, ordine, { classe: 'balcone' })
    assert.equal(r.profondita.stato, 'stimata')
    assert.equal(r.out, .86)
    assert.deepEqual(r.profondita.foto.toSorted(), ['1', '2', '3'])
  }
})

test('il confronto con il modello precedente tiene conto del solo cambio di profondità', () => {
  const scatti = foto.slice(0, 3), osservazioni = scatti.map(f => osserva(f, -.72))
  const precedente = { sinistra: 8, destra: 10, basso: 5.9, alto: 7 }
  const aFilo = calcola(scatti, osservazioni, { precedente })
  assert.equal(aFilo.out, -.72)
  assert.deepEqual(aFilo.correzione, precedente)
  assert.ok(aFilo.residui.every(r => r.precedente.medioPx > 0 && r.indipendente.medioPx === 0))
  const rientrante = calcola(scatti, osservazioni, { precedente: { ...precedente, out: -.72 } })
  assert.equal(rientrante.correzione, undefined)
  assert.ok(rientrante.residui.every(r => r.precedente.medioPx === 0))
})

test('torna al piano con misura planare, poca parallasse, due viste o foto riservate', () => {
  const piana = calcola(foto, foto.map(f => osserva(f, 0, { rumore: 1 })))
  assert.equal(piana.profondita.stato, 'incerta')
  assert.equal(piana.out, 0)
  assert.ok(piana.correzione)
  const vicine = [fotoDa('a', 5, 15), fotoDa('b', 5.4, 15), fotoDa('c', 5.8, 15)]
  for (const scatti of [vicine, foto.slice(0, 2), [foto[0], foto[1], { ...foto[2], riservata: true }]]) {
    const r = calcola(scatti, scatti.map(f => osserva(f, .9)))
    assert.equal(r.profondita.stato, 'incerta')
    assert.equal(r.out, 0)
  }
  const esplicita = calcola(foto, foto.map(f => osserva(f, .9)), { out: 0 })
  assert.equal(esplicita.out, 0)
  assert.equal(esplicita.profondita.stato, 'esplicita')
})
