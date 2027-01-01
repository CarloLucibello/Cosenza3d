import assert from 'node:assert/strict'
import test from 'node:test'
import { azimutVero, cameraTelefono, contorni, DECLINAZIONE, inquadrati, lente, SOGLIE } from '../scripts/serie/inquadrati.mjs'

const casa = (id, x0, z0, x1, z1, h = 12) => ({ id, ring: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], h })
const ground = () => 0
// The wall as seen from outside, left to right, like `muroDi` of the city.
function muroDi({ ring, h }, i) {
  const p = ring[i], q = ring[(i + 1) % 4], cx = (ring[0][0] + ring[2][0]) / 2, cz = (ring[0][1] + ring[2][1]) / 2
  const fuori = [(p[0] + q[0]) / 2 - cx, (p[1] + q[1]) / 2 - cz]
  const [da, a] = (q[0] - p[0]) * fuori[1] - (q[1] - p[1]) * fuori[0] > 0 ? [p, q] : [q, p]
  return { da, a, basso: 0, alto: h }
}
// A street going east: two houses side by side to the north, one behind them, one across the street to the south.
const edifici = [casa('sinistra', -16, -30, 0, -15), casa('destra', 0, -30, 16, -15), casa('dietro', -10, -60, 10, -45, 9), casa('alle-spalle', -10, 15, 10, 30)]
const mondo = { edifici, ground, muroDi }
const scatto = (extra = {}) => ({ posizione: { x: 0, z: 5 }, precisione: 3, direzione: 0, nord: 'T', inclinazione: 8, size: [1080, 1920], ...extra })
const ids = lista => lista.map(b => b.sagoma).sort()
const sicuri = lista => lista.filter(b => b.p >= SOGLIE.sicuro)

test('una foto vale per tutti i palazzi che mostra, non per quelli nascosti o alle spalle', () => {
  const visti = inquadrati(scatto(), mondo)
  assert.deepEqual(ids(sicuri(visti)), ['destra', 'sinistra'])
  assert.equal(visti.some(b => ['dietro', 'alle-spalle'].includes(b.sagoma)), false)
  for (const b of visti) {
    assert.ok(b.quadro > SOGLIE.quadro && b.quadro < 1)
    assert.ok(Math.abs(b.distanza - 20) < 6)
    assert.equal(b.lati[0].lunghezza, 16)
  }
  assert.deepEqual(inquadrati(scatto(), mondo), visti, 'due letture uguali danno lo stesso risultato')
})

test('la vista segue l’angolo: di fronte, di scorcio', () => {
  const [fronte] = inquadrati(scatto({ posizione: { x: 8, z: 5 }, size: [1920, 1080] }), { ...mondo, edifici: [edifici[1]] })
  assert.equal(fronte.vista, 'frontale')
  const [scorcio] = inquadrati(scatto({ posizione: { x: -18, z: -4 }, direzione: 65, size: [1920, 1080] }), { ...mondo, edifici: [edifici[1]] })
  assert.equal(scorcio.vista, 'scorcio')
  assert.ok(scorcio.angolo > 35)
})

test('con una posizione imprecisa nessun palazzo lontano dal centro resta sicuro', () => {
  const preciso = inquadrati(scatto({ posizione: { x: 12, z: 5 } }), mondo), incerto = inquadrati(scatto({ posizione: { x: 12, z: 5 }, precisione: 40 }), mondo)
  const p = (lista, id) => lista.find(b => b.sagoma === id)?.p ?? 0
  assert.ok(p(preciso, 'destra') >= .9)
  assert.ok(p(incerto, 'destra') < p(preciso, 'destra'))
  assert.ok(sicuri(incerto).length < 2)
})

test('senza posizione o bussola non propone niente', () => {
  assert.equal(inquadrati(scatto({ posizione: null }), mondo), null)
  assert.equal(inquadrati(scatto({ direzione: null }), mondo), null)
  assert.deepEqual(contorni(scatto({ direzione: undefined }), ['destra'], mondo), {})
  assert.deepEqual(inquadrati(scatto({ posizione: { x: 2000, z: 2000 } }), mondo), [])
})

test('la bussola del telefono segna il nord magnetico, salvo indicazione contraria', () => {
  assert.equal(azimutVero({ direzione: 10, nord: 'T' }), 10)
  for (const nord of ['M', null, undefined]) assert.equal(azimutVero({ direzione: 10, nord }), 10 + DECLINAZIONE)
  const { pose, fov } = cameraTelefono(scatto({ nord: null }), () => 200)
  assert.deepEqual(pose, [0, 201.6, 5, DECLINAZIONE, 8])
  assert.equal(Math.round(fov), 78)
})

test('l’obiettivo copre lo stesso angolo sul lato lungo, in verticale e in orizzontale', () => {
  const orizzontale = lente([1920, 1080]).fov, lungo = 2 * Math.atan(Math.tan(orizzontale * Math.PI / 360) * 16 / 9) * 180 / Math.PI
  assert.equal(Math.round(lungo), 78)
  assert.equal(Math.round(lente([1500, 2000]).fov), 70)
})

test('i contorni stanno sul palazzo, in frazioni del fotogramma', () => {
  const linee = contorni(scatto(), ['destra', 'dietro'], mondo)
  assert.deepEqual(Object.keys(linee), ['destra'])
  const xs = linee.destra.flat().map(p => p[0]), ys = linee.destra.flat().map(p => p[1])
  assert.ok(Math.min(...xs) > .49 && Math.min(...xs) < .51, 'la casa di destra comincia al centro')
  assert.ok(Math.min(...ys) > 0 && Math.max(...ys) < 1)
  // A GPS point a few metres off, inside the house across the street, still gives the outlines seen from the street.
  const spostata = contorni(scatto({ posizione: { x: 0, z: 17 }, precisione: 12 }), ['destra', 'sinistra'], mondo)
  assert.ok(Object.keys(spostata).length > 0)
})
