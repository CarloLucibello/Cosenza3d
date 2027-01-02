import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '@city3d/tools/foto/geometria'
import { cerca, divario, fiducia } from '@city3d/tools/foto/posa-spigoli'
import { latoInquadrato, muroDi, visibili, spigoli } from '@city3d/tools/foto/spigoli'

// A square with five blocks of different heights, seen from a corner.
const box = (id, x, z, w, d, h) => ({ id, h, ring: [[x, z], [x + w, z], [x + w, z + d], [x, z + d]], roof: [[0, 0, 100 + h]] })
const edifici = [box('nord', -14, -30, 27, 12, 13), box('alto', 17, -34, 14, 14, 22), box('est', 26, -14, 12, 30, 10), box('ovest', -34, -20, 12, 34, 16), box('lontano', -4, -62, 20, 14, 27)]
const ground = () => 100, size = [1200, 800], vera = { pose: [6.3, 101.6, 9.4, -12, 6], roll: .8, fov: 52 }, muro = { da: [-14, -18], a: [13, -18], basso: 100, alto: 113 }
let seed = 5
const caso = () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** The photo a perfect camera would take: visible edges, windows on the wall, lines that mean nothing, and the sky. */
function scatto(camera) {
  const { pezzi, profilo } = visibili(spigoli(edifici, ground, [0, 0]), camera.pose), view = g.ottica(camera, size), rel = g.ottica({ ...camera, pose: [0, 0, 0, ...camera.pose.slice(3)] }, size), segmenti = []
  const add = (a, b) => { if (a && b && [a, b].every(([u, v]) => u > 0 && v > 0 && u < size[0] && v < size[1]) && Math.hypot(a[0] - b[0], a[1] - b[1]) > 9) segmenti.push([...a, ...b].map(v => v + caso() - .5)) }
  for (let i = 0; i < pezzi.length; i += 8) add(rel.pixel([...pezzi.slice(i, i + 3)]), rel.pixel([...pezzi.slice(i + 3, i + 6)]))
  const { punto } = g.parete(muro)
  for (const s of [3, 8, 13.5, 19, 24]) for (const y of [102, 106, 109.8]) {
    const [a, b, c, d] = [[s - .6, y - 1], [s + .6, y - 1], [s + .6, y + 1], [s - .6, y + 1]].map(p => view.pixel(punto(p)))
    add(a, b); add(b, c); add(c, d); add(d, a)
  }
  for (let i = 0; i < 120; i++) { const u = caso() * 1150, v = 420 + caso() * 370, t = caso() * Math.PI; add([u, v], [u + 40 * Math.cos(t), v + 40 * Math.sin(t)]) }
  const y = Array(160).fill(size[1] / 2)
  profilo.forEach((slope, i) => { const t = (i + .5) * 2 * Math.PI / profilo.length, p = rel.pixel([Math.sin(t), Math.max(slope, 0), -Math.cos(t)]); if (p && p[0] >= 0 && p[0] < size[0]) y[Math.floor(p[0] / size[0] * 160)] = Math.max(0, p[1]) })
  return { segmenti, size, orizzonte: { y, albero: y.map(() => 0) } }
}

test('La facciata inquadrata usa il terreno e i tetti passati dalla città', () => {
  const lato = latoInquadrato(edifici, vera, size, ground)
  assert.equal(lato.sagoma, 'nord')
  assert.deepEqual(lato.muro, muro)
  const casa = { ...edifici[0], roof: undefined }
  assert.deepEqual(muroDi(casa, lato.lato, () => 230), { ...muro, basso: 230, alto: 243 })
})

test('Un edificio dietro la camera o fuori campo non ha un lato inquadrato', () => {
  const casa = box('casa', -6, -8, 12, 8, 12)
  const lato = azimut => latoInquadrato([casa], { pose: [0, 106, 20, azimut, 0], fov: 50 }, size, ground)
  assert.ok(lato(0).area > 0)
  assert.equal(lato(180), null)
  assert.equal(lato(60), null)
})

test('La camera si ritrova da spigoli e cielo, senza alcun punto indicato', () => {
  const foto = scatto(vera), { candidate, fiducia: f } = cerca({ ...foto, edifici, ground, muro, sagome: ['nord'], raggio: 40, passo: 4 }, 6), [prima] = candidate
  assert.ok(Math.hypot(prima.pose[0] - vera.pose[0], prima.pose[2] - vera.pose[2]) < 1.5, JSON.stringify(prima))
  assert.ok(divario(vera, prima, muro, size) < .25, `${divario(vera, prima, muro, size)} m sul muro`)
  assert.equal(f.livello, 'sicura')
  const conExif = cerca({ ...foto, edifici, ground, muro, sagome: ['nord'], raggio: 40, passo: 4, lenteExif: { fov: 54, scarto: 3 } }, 6)
  assert.equal(conExif.fiducia.livello, 'sicura')
  assert.ok(divario(vera, conExif.candidate[0], muro, size) < .25)
  assert.ok(Math.abs(conExif.candidate[0].fov - vera.fov) < 1)
})

test('I dati del telefono accorciano la ricerca, e una posa che li smentisce non è mai sicura', () => {
  const foto = scatto(vera), noti = { fov: 54, scarto: 3, inclinazione: 5, precisione: 6 }
  const trova = azimutBussola => cerca({ ...foto, edifici, ground, sagome: ['fuori campo'], centro: [9, 7], centroGPS: true, raggio: 12, passo: 3, azimutBussola, noti })
  const { candidate: [prima], fiducia: f } = trova(-4)
  assert.ok(Math.hypot(prima.pose[0] - vera.pose[0], prima.pose[2] - vera.pose[2]) < 1.5 && Math.abs(prima.fov - vera.fov) < 1.5, JSON.stringify(prima))
  assert.equal(f.livello, 'sicura')
  assert.notEqual(trova(38).fiducia.livello, 'sicura')
  const posa = { ...prima, punteggio: 90 }
  assert.equal(fiducia([posa]).livello, 'sicura')
  assert.equal(fiducia([{ ...posa, dissenso: 3 }]).livello, 'incerta')
})

test('La fiducia guarda dove cadono le aperture, non dove sta la camera', () => {
  const punti = { spigoli: 20, cielo: 5, note: 0 }, prima = { ...vera, punteggio: 50, ...punti }, zoom = { pose: [6.3, 101.6, 9.5, -12, 6], roll: .8, fov: 51.9, punteggio: 49, ...punti }, altrove = { pose: [-6, 101.6, 9, 10, 6], roll: .8, fov: 52, punteggio: 49, ...punti }
  assert.equal(fiducia([prima, zoom], muro, size).livello, 'sicura')
  assert.equal(fiducia([prima, altrove], muro, size).livello, 'incerta')
  assert.equal(fiducia([{ ...prima, spigoli: 2, cielo: -9 }], muro, size).livello, 'incerta')
  assert.equal(fiducia([]).livello, 'nessuna')
})
