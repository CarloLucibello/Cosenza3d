import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Euler, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { catalogo } from '../scripts/riferimenti.mjs'
import { elenco, esportaFile, leggi } from '../scripts/facciate/archivio.mjs'
import inps from '../src/isonzo/inps.ts'
import * as g from '../scripts/facciate/geometria.mjs'
import { candidati, esporta, fondi, modulo, testo } from '../scripts/facciate/scheda.mjs'

const muro = { da: [-583.33, -330.94], a: [-583.46, -300.23] }, size = [970, 606]
const camera = { pose: [-633.43, 244.26, -323.61, 111.95, -7.4], fov: 49.58, roll: .72 }
const near = (a, b, e, why) => assert.ok(Math.abs(a - b) < e, `${why ?? ''} ${a} ≠ ${b}`)
const punti = [[0, 240.5], [30, 240.5], [30, 248.7], [0, 248.7], [12, 244], [21, 247]]

test('La camera delle facciate è quella del gioco', () => {
  const c = new PerspectiveCamera(camera.fov, size[0] / size[1], .4, 13500), [x, y, z, heading, pitch] = camera.pose
  c.position.set(x, y, z)
  c.setRotationFromEuler(new Euler(...[pitch, -heading, camera.roll].map(MathUtils.degToRad), 'YXZ'))
  c.updateMatrixWorld()
  const { punto } = g.parete(muro), view = g.ottica(camera, size), H = g.omografiaDaPosa(camera, size, muro), front = g.omografiaDaPosa(camera, size, muro, .8)
  for (const p of punti) {
    const v = new Vector3(...punto(p)).project(c), expected = [(1 + v.x) * size[0] / 2, (1 - v.y) * size[1] / 2]
    for (const got of [view.pixel(punto(p)), g.applica(H, p)]) got.forEach((n, i) => near(n, expected[i], 1e-6))
    view.pixel(punto(p, .8)).forEach((n, i) => near(n, g.applica(front, p)[i], 1e-6))
  }
})

test('L’omografia raddrizza il muro e riconosce una foto specchiata', () => {
  const H = g.omografiaDaPosa(camera, size, muro), coppie = punti.map(p => ({ muro: p, pixel: g.applica(H, p) }))
  const solved = g.omografia(coppie.slice(0, 4)), back = g.inversa(solved)
  for (const { muro: p, pixel } of coppie) g.applica(back, pixel).forEach((n, i) => near(n, p[i], 1e-6))
  assert.equal(g.specchiata(solved, [15, 245]), false)
  const flipped = coppie.map(c => ({ ...c, pixel: [size[0] - c.pixel[0], c.pixel[1]] }))
  assert.equal(g.specchiata(g.omografia(flipped), [15, 245]), true)
  assert.throws(() => g.omografia(coppie.slice(0, 3)), /quattro/)
  assert.throws(() => g.omografia([[0, 241], [10, 241], [20, 241], [5, 246]].map(p => ({ muro: p, pixel: g.applica(H, p) }))), /allineati/)
})

test('Un clic sbagliato non trascina l’omografia né la posa', () => {
  const H = g.omografiaDaPosa(camera, size, muro), view = g.ottica(camera, size), { punto } = g.parete(muro)
  const noisy = punti.concat([[6, 242], [25, 243.5]]).map((p, i) => ({ muro: p, pixel: g.applica(H, p).map((n, k) => n + (i === 4 ? 60 : Math.sin(i * 7 + k) * .5)) }))
  const solved = g.omografia(noisy), [u, v] = g.applica(solved, [15, 245]), [x, y] = g.applica(H, [15, 245])
  near(Math.hypot(u - x, v - y), 0, 2.5, 'omografia')
  const mondo = [...punti.map(p => punto(p)), [-600, 239.9, -290], [-615, 239.7, -330], [-575, 257, -327]].map(p => ({ mondo: p, pixel: view.pixel(p) }))
  mondo[2].pixel = mondo[2].pixel.map(n => n + 40)
  const start = { pose: camera.pose.map((n, i) => n + [1.5, -.6, 1, 2, -1.5][i]), fov: camera.fov + 3, roll: 0 }
  const fit = g.affinaPosa(start, size, mondo)
  fit.pose.forEach((n, i) => near(n, camera.pose[i], i < 3 ? .8 : .35, 'posa ' + i))
  near(fit.fov, camera.fov, .5, 'fov')
  assert.throws(() => g.affinaPosa(start, size, mondo.slice(0, 3)), /al più 6/)
})

test('Risoluzione, sporgenza e prospetto sono in metri', () => {
  const H = g.omografiaDaPosa(camera, size, muro), view = g.ottica(camera, size), { punto } = g.parete(muro)
  const [ds, dy] = g.risoluzione(H, [15, 245])
  assert.ok(ds > .05 && ds < .15 && dy > .05 && dy < .12, `${ds} ${dy}`)
  const edge = g.sporgenza(camera, size, muro, view.pixel(punto([10, 244.6], .62)), 244.6)
  near(edge.out, .62, 1e-6)
  near(edge.s, 10, 1e-6)
  const photo = { width: size[0], height: size[1], data: new Uint8ClampedArray(size[0] * size[1] * 4).fill(255) }
  const [u, v] = g.applica(H, [15, 245]).map(Math.floor)
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) photo.data.set([255, 0, 0, 255], ((v + j) * size[0] + u + i) * 4)
  const flat = g.raddrizza(photo, H, { da: 0, a: 30, basso: 240, alto: 250, scala: 20 })
  assert.deepEqual([flat.width, flat.height], [600, 200])
  assert.deepEqual([...flat.data.slice((100 * 600 + 300) * 4, (100 * 600 + 300) * 4 + 4)], [255, 0, 0, 255])
  assert.deepEqual([...flat.data.slice((20 * 600 + 60) * 4, (20 * 600 + 60) * 4 + 3)], [255, 255, 255])
})

const base = (extra = {}) => ({
  id: 'prova', nome: 'Muro di prova', sagome: ['321255fabaa546f5-0:7'], uscita: 'src/prova/est.ts', muro: { ...muro, basso: 239.7, alto: 248.5 },
  piani: [{ nome: 'terra', da: 239.7, a: 244 }, { nome: 'primo', da: 244, a: 248.5 }],
  foto: [{ id: 'qc-286057', size, camera, visibile: [{ piano: 0, da: 0, a: 30.71 }, { piano: 1, da: 0, a: 30.71 }] }], aperture: [], ...extra,
})
const vano = (piano, s, tipo, larghezza = 1.2, stato = 'osservato') => ({ piano, s, larghezza, basso: 240, alto: 243, tipo, stato, foto: ['qc-286057'] })
// What a perfect detector would draw around [s0, y0]–[s1, y1] on the wall.
const visto = (classe, [s0, y0, s1, y1], punteggio = .9, shift = 0) => {
  const H = g.omografiaDaPosa(camera, size, muro), contorno = [[s0, y0], [s1, y0], [s1, y1], [s0, y1]].map(p => g.applica(H, [p[0] + shift, p[1]]))
  const u = contorno.map(p => p[0]), v = contorno.map(p => p[1])
  return { classe, punteggio, contorno, riquadro: [Math.min(...u), Math.min(...v), Math.max(...u), Math.max(...v)] }
}
const fronte = shift => [4.8, 10.4, 16, 21.3, 26.4].flatMap(s => [visto('finestra', [s - .6, 244.1, s + .6, 246.7], .8, shift), visto('balcone', [s - 1.1, 244, s + 1.1, 245], .7, shift)])

test('Le sagome del modello diventano campate in metri, con i dubbi in vista', () => {
  const scheda = base(), found = candidati(scheda, scheda.foto[0], [...fronte(0),
    visto('porta', [26.3, 239.8, 27.9, 242.8]), visto('finestra', [40, 244, 41, 246]), visto('finestra', [20.9, 244.1, 21.7, 246.6], .4),
    visto('vetrina', [10, 239.8, 12, 242.5]), visto('auto', [9.6, 239.7, 12.4, 242]), visto('balcone', [12.6, 244, 14, 245], .5)])
  const upper = found.filter(o => o.piano === 1)
  assert.deepEqual(upper.map(o => o.tipo).join(''), 'BBBBBB')
  assert.deepEqual(upper.map(o => o.s), [4.8, 10.4, 13.3, 16, 21.3, 26.4])
  assert.deepEqual(upper[2].dubbi, ['balcone senza finestra'])
  assert.deepEqual(found.filter(o => !o.piano).map(o => [o.tipo, o.s, o.larghezza]), [['S', 11, 2], ['P', 27.1, 1.6]])
  assert.deepEqual(found[0].dubbi, ['coperta da un ostacolo'])
})

test('Una nuova inferenza rispetta le decisioni e segnala la camera spostata', () => {
  const scheda = base({ aperture: [vano(1, 4.8, 'D'), vano(1, 10.4, 'B'), vano(1, 16, 'B')], scartate: [{ piano: 1, s: 21.3, larghezza: 1.2, tipo: 'B', motivo: 'riflesso' }] }), [foto] = scheda.foto
  const first = fondi(scheda, foto, candidati(scheda, foto, fronte(0)))
  assert.deepEqual(first.scheda.aperture.map(a => [a.s, a.tipo, a.stato]), [[4.8, 'D', 'osservato'], [10.4, 'B', 'osservato'], [16, 'B', 'osservato'], [26.4, 'B', 'proposta']])
  assert.deepEqual([first.aggiunte, first.confermate, first.slittamento], [1, 3, 0])
  assert.deepEqual(fondi(first.scheda, foto, candidati(scheda, foto, fronte(0))).scheda, first.scheda)
  assert.equal(fondi(scheda, foto, candidati(scheda, foto, fronte(.4))).slittamento, .4)
})

test('L’esportazione centra le campate sulle aperture e rifiuta ciò che non è deciso', () => {
  const upper = [4.8, 10.4, 16, 21.3, 26.4].map(s => ({ ...vano(1, s, 'B'), alto: 246.6 })), ground = [vano(0, 4.9, 'F', 2), vano(0, 26.5, 'F', 1.8)]
  const scheda = base({ aperture: [...ground, ...upper], misure: { balconyOut: { valore: .6, stato: 'stimato' } } }), { livelli, lato } = esporta(scheda)
  assert.deepEqual(livelli, { street: 239.7, ground: 4.3, heights: [4.5] })
  assert.equal(lato.balconyOut, .6)
  for (const [row, widths, openings, list] of [[lato.rows[0], lato.bayWidths, lato.openingWidths, upper], [lato.shops, lato.shopWidths, lato.shopOpenings, ground]]) {
    assert.equal(row.length, widths.length)
    assert.equal(row.replaceAll('.', '').length, list.length)
    near(widths.reduce((a, b) => a + b), 30.71, .03, 'lunghezza')
    let at = 0
    const centres = widths.flatMap((w, i) => { at += w; return row[i] === '.' ? [] : [at - w / 2] })
    centres.forEach((c, i) => near(c, list[i].s, .03, 'centro'))
    assert.deepEqual(openings.filter(Boolean), list.map(a => a.larghezza))
  }
  assert.equal(lato.head, 2.6)
  const comune = esporta(base({ aperture: [vano(1, 5, 'C'), vano(1, 12, 'C'), vano(1, 20, 'W'), vano(1, 26, 'C')] })).lato.rows[0]
  assert.match(comune, /^\.?C-?C\.?W\.?C\.?$/)
  assert.match(modulo(scheda), /^import type \{ Side \} from '\.\.\/corso\/types\.ts'/)
  assert.equal(modulo(JSON.parse(testo(scheda))), modulo(scheda))
  assert.throws(() => esporta(base({ aperture: [vano(1, 5, 'B', 1.2, 'proposta')] })), /da confermare/)
  assert.throws(() => esporta(base({ aperture: [vano(0, 5, 'B')] })), /non previsto/)
  const cieca = base()
  cieca.foto[0].visibile = [{ piano: 1, da: 0, a: 30.71 }, { piano: 0, da: 0, a: 12 }]
  assert.throws(() => esporta(cieca), /terra: nessuno ha visto il tratto 12–30,71/)
  assert.throws(() => esporta({ ...cieca, ignoti: [{ piano: 0, da: 12, a: 30.71, motivo: 'tenda' }] }), /cieco o stimato/)
  assert.doesNotThrow(() => esporta({ ...cieca, ignoti: [{ piano: 0, da: 12, a: 30.71, motivo: 'tenda', resa: 'cieco' }] }))
})

test('Le schede pubblicate sono valide e i dati del gioco vengono da lì', () => {
  const zone = catalogo()
  for (const id of elenco()) {
    const scheda = leggi(id, zone)
    assert.equal(testo(scheda) + '\n', readFileSync(new URL(`../docs/riferimenti/facciate/${id}.json`, import.meta.url), 'utf8'), `${id}: salva la scheda con npm run facciate`)
    if (scheda.uscita) assert.ok(esportaFile(scheda, true), `Esegui npm run facciate -- esporta ${id}`)
  }
})

test('La scheda dell’ex INPS ritrova le campate contate a mano', () => {
  const { sides: { 4: sides }, heights } = inps.palazzi[0], { lato, livelli } = esporta(leggi('inps-centro'))
  assert.deepEqual(lato.rows.map(r => r.replaceAll('.', '')), sides.rows)
  assert.deepEqual(livelli.heights, heights)
  const centri = (row, widths) => { let at = 0; return widths.flatMap((w, i) => { at += w; return row[i] === '.' ? [] : [at - w / 2] }) }
  const a = centri(lato.rows[1], lato.bayWidths), b = centri(sides.rows[1], sides.bayWidths)
  a.forEach((s, i) => near(s, b[i], .3, `campata ${i + 1}`))
})
