import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../scripts/facciate/geometria.mjs'
import { latoInquadrato, muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { cerca, divario, fiducia } from '../scripts/facciate/posa.mjs'
import { visibili, spigoli } from '../scripts/facciate/spigoli.mjs'
import { inquadratura, stimaPiani } from '../scripts/facciate/scheda.mjs'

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
  const { punto } = g.parete(muro), vani = []
  for (const s of [3, 8, 13.5, 19, 24]) for (const y of [102, 106, 109.8]) {
    const [a, b, c, d] = [[s - .6, y - 1], [s + .6, y - 1], [s + .6, y + 1], [s - .6, y + 1]].map(p => view.pixel(punto(p)))
    add(a, b); add(b, c); add(c, d); add(d, a)
    vani.push({ classe: 'finestra', punteggio: .9, riquadro: [a[0], d[1], b[0], a[1]] })
  }
  for (let i = 0; i < 120; i++) { const u = caso() * 1150, v = 420 + caso() * 370, t = caso() * Math.PI; add([u, v], [u + 40 * Math.cos(t), v + 40 * Math.sin(t)]) }
  const y = Array(160).fill(size[1] / 2)
  profilo.forEach((slope, i) => { const t = (i + .5) * 2 * Math.PI / profilo.length, p = rel.pixel([Math.sin(t), Math.max(slope, 0), -Math.cos(t)]); if (p && p[0] >= 0 && p[0] < size[0]) y[Math.floor(p[0] / size[0] * 160)] = Math.max(0, p[1]) })
  return { segmenti, size, orizzonte: { y, albero: y.map(() => 0) }, vani }
}

test('La camera si ritrova da spigoli e cielo, senza alcun punto indicato', () => {
  const { vani, ...foto } = scatto(vera), { candidate, fiducia: f } = cerca({ ...foto, edifici, ground, muro, sagome: ['nord'], raggio: 40, passo: 4 }, 6), [prima] = candidate
  assert.ok(Math.hypot(prima.pose[0] - vera.pose[0], prima.pose[2] - vera.pose[2]) < 1.5, JSON.stringify(prima))
  assert.ok(divario(vera, prima, muro, size) < .25, `${divario(vera, prima, muro, size)} m sul muro`)
  assert.equal(f.livello, 'sicura')
})

test('La fiducia guarda dove cadono le aperture, non dove sta la camera', () => {
  const punti = { spigoli: 20, cielo: 5, note: 0 }, prima = { ...vera, punteggio: 50, ...punti }, zoom = { pose: [6.3, 101.6, 9.5, -12, 6], roll: .8, fov: 51.9, punteggio: 49, ...punti }, altrove = { pose: [-6, 101.6, 9, 10, 6], roll: .8, fov: 52, punteggio: 49, ...punti }
  assert.equal(fiducia([prima, zoom], muro, size).livello, 'sicura')
  assert.equal(fiducia([prima, altrove], muro, size).livello, 'incerta')
  assert.equal(fiducia([{ ...prima, spigoli: 2, cielo: -9 }], muro, size).livello, 'incerta')
  assert.equal(fiducia([]).livello, 'nessuna')
})

test('Trascinare gli angoli del muro sposta la camera del minimo necessario', () => {
  const at = (camera, p) => g.applica(g.omografiaDaPosa(camera, size, muro), p), [u, v] = at(vera, [0, 113])
  const una = g.adattaPosa(vera, size, muro, [{ muro: [0, 113], pixel: [u + 40, v - 15] }]), [a, b] = at(una, [0, 113])
  assert.ok(Math.hypot(a - u - 40, b - v + 15) < 2)
  assert.ok(Math.hypot(una.pose[0] - vera.pose[0], una.pose[2] - vera.pose[2]) < .3, 'con un punto solo la camera gira')
  const storta = { pose: [9, 101.7, 11, -18, 4], roll: 0, fov: 49 }, quattro = [[0, 100], [27, 100], [27, 113], [0, 113]].map(p => ({ muro: p, pixel: at(vera, p) }))
  assert.ok(divario(vera, g.adattaPosa(storta, size, muro, quattro), muro, size) < .1)
})

test('Il lato fotografato e i suoi piani vengono dalla camera e dalle finestre', () => {
  const casa = sagome(['321255fabaa546f5-0:7'])[0], camera = { pose: [-626.68, 244.26, -322.47, 113.57, -8.82], fov: 57.84, roll: .09 }, lato = latoInquadrato(['321255fabaa546f5-0:7'], camera, [970, 606])
  assert.deepEqual(lato.muro, muroDi(casa, lato.lato))
  assert.deepEqual([lato.muro.da, lato.muro.a], [[-583.33, -330.94], [-583.39, -315.76]])
  assert.ok(lato.muro.alto > 248 && lato.muro.alto < 249.2 && lato.muro.basso > 239 && lato.muro.basso < 240)
  const piani = stimaPiani({ muro, piani: [] }, { size, camera: vera }, scatto(vera).vani)
  assert.equal(piani.length, 3)
  assert.deepEqual([piani[0].da, piani[2].a], [100, 113])
  assert.ok(piani.every((p, i) => !i || p.da === piani[i - 1].a))
  const foto = { size, camera: vera }, visto = inquadratura({ muro, piani }, foto)
  assert.deepEqual(visto.map(v => v.piano), [0, 1, 2])
  const [u] = g.applica(g.omografiaDaPosa(vera, size, muro), [visto[0].da, 102])
  assert.ok(visto[0].da === 0 || u < 15, `il tratto comincia a ${visto[0].da} m`)
})
