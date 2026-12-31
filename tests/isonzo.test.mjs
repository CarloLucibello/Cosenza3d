import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Raycaster, Vector3 } from 'three'
import { palazzi as model } from '../src/corso/palazzo.ts'
import inps from '../src/isonzo/inps.ts'
import nord from '../src/isonzo/nord.ts'
import { piazzetta } from '../src/isonzo/piazzetta.ts'
import scala from '../src/isonzo/scalinata.ts'
import sud from '../src/isonzo/sud.ts'
import { openLamp, tints } from '../src/lampada.ts'
import { lampList } from '../src/lampade.ts'
import { frame } from '../src/places/kit.ts'
import { walkingSurface } from '../src/walk/surface.ts'

const blocks = [nord, sud, inps, scala], palazzi = blocks.flatMap(b => b.palazzi)
const buildings = JSON.parse(readFileSync(new URL('../public/data/buildings.json', import.meta.url)))
const area = r => Math.abs(r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
const inside = ([x, z], r) => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit }
const solid = (p, q) => inside(q, p.ring) && !(p.holes ?? []).some(h => inside(q, h))
const replaced = b => blocks.some(k => k.replace.includes(b.id) || k.replace.includes(b.id.split(':')[0]))

test('Le righe di via Isonzo hanno tante campate quante larghezze', () => {
  for (const p of palazzi) for (const [i, s] of Object.entries(p.sides ?? {})) {
    assert.ok(+i < p.ring.length, `${p.name}: lato ${i}`)
    if (s.shopWidths) assert.equal(s.shops.length, s.shopWidths.length, `${p.name}: vetrine del lato ${i}`)
    for (const row of s.rows ?? []) {
      assert.match(row, /^[WDBCLSAZ.]+$/, p.name)
      if (s.bayWidths) assert.equal(row.length, s.bayWidths.length, `${p.name}: campate del lato ${i}`)
    }
  }
})

test('I palazzi di via Isonzo coprono le sagome sostituite senza sovrapporsi', () => {
  const footprint = buildings.filter(replaced), low = palazzi.filter(p => !p.from)
  let both = 0, lost = 0, extra = 0
  for (let x = -712; x < -395; x += .5) for (let z = -722; z < -550; z += .5) {
    const n = low.filter(p => solid(p, [x, z])).length, real = footprint.some(b => solid(b, [x, z]))
    if (n > 1) both++
    if (real && !n) lost++
    if (n && !real) extra++
  }
  const total = footprint.reduce((s, b) => s + area(b.ring), 0)
  assert.ok(both * .25 < 12, `${both * .25} m² coperti due volte`)
  assert.ok(lost * .25 < .03 * total, `${lost * .25} m² persi su ${total.toFixed(0)}`)
  assert.ok(extra * .25 < .03 * total, `${extra * .25} m² aggiunti su ${total.toFixed(0)}`)
})

test('L’ex clinica sta sul muro della sua scheda, con gli stessi piani', () => {
  const { muro, piani } = JSON.parse(readFileSync(new URL('../docs/riferimenti/facciate/santoro.json', import.meta.url)))
  const p = palazzi.find(q => q.name === 'Ex clinica Santoro'), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  assert.ok(far(p.ring[0], muro.a) < .1 && far(p.ring[1], muro.da) < .1, 'estremi del fronte')
  for (const [i, { a }] of piani.entries()) assert.ok(Math.abs(p.street + p.ground + i * p.floor - a) < .1, piani[i].nome)
})

test('In cima ai Leoni si cammina sulle lastre fra i tavoli e sotto l’ombrellone', () => {
  const ground = (x, z) => 249.7 + .05 * Math.max(0, z - 7) + .05 * Math.min(x, 3) - .022 * Math.max(0, x - 11)
  const { object, obstacles } = piazzetta(frame(0, 0, 0), 250, ground, 13.76, false)
  const foot = walkingSurface({ area: { x: 10, z: 7, width: 30, depth: 20 }, ground, floor: ground,
    buildings: obstacles, barriers: [], bridges: [], furniture: [], trees: [] })
  object.updateMatrixWorld(true)
  for (let x = .1; x < 21; x += .25) assert.ok(Number.isFinite(foot(x, 3)), 'passaggio dalla scala')
  assert.equal(foot(2.42, 4.93), -Infinity, 'tavolino')
  assert.equal(foot(3.46, 6.84), -Infinity, 'palo')
  const floor = object.getObjectByName('Pavimentazione')
  const { words } = lampList({ scene: object, roads: [], houses: [], ground })
  const bulbs = Array.from({ length: words.length / 4 }, (_, i) => openLamp(words, i)).filter(l => tints[l.tint] === 'red')
  assert.equal(bulbs.length, 36)
  assert.ok(bulbs.every(l => l.y >= 252 && l.y < 253.3 && !l.radius))
  assert.ok(bulbs.some(l => l.x === 1 && l.z === 5.1), 'filo sul bordo dell’ombrellone')
  for (const [x, z] of [[4.5, 6], [1.55, 12.85], [2.4, 11], [16, 3]]) {
    const ray = new Raycaster(new Vector3(x, 254, z), new Vector3(0, -1, 0))
    assert.ok(Math.abs(ray.intersectObject(floor)[0].point.y - foot(x, z)) < .001, `quota a ${x}, ${z}`)
  }
})

test('Le finiture dei singoli piani si vedono anche da lontano', () => {
  const p = { name: 'prova', ring: [[0, 0], [-12, 0], [-12, -10], [0, -10]], ground: 4, floor: 3, floors: 3, look: { wall: '#cccccc' }, sides: { 0: { shops: '....', rows: ['WWWW'], storeys: [{ wall: '#aa3322', rustic: true }, undefined, { wall: '#774433', brick: true }] } }, roof: { kind: 'flat', equipment: false } }
  for (const mobile of [false, true]) {
    const { object } = model([{ replace: [], palazzi: [p] }], () => 0, mobile)
    object.updateMatrixWorld(true)
    const seen = (far, y) => {
      const list = object.children.filter(m => far ? m.userData.range === undefined : m.userData.beyond === undefined)
      const hit = new Raycaster(new Vector3(-6, y, 5), new Vector3(0, 0, -1)).intersectObjects(list)[0], g = hit.object.geometry
      return [hit.object.name, new Vector3().fromBufferAttribute(g.attributes.color, hit.face.a)]
    }
    const red = ({ x, y }) => x / y
    for (const far of [false, true]) {
      assert.ok(red(seen(far, 5.6)[1]) > 2, 'primo piano rosso')
      assert.ok(red(seen(far, 8.6)[1]) < 1.2, 'secondo piano grigio')
    }
    assert.equal(seen(false, 11.6)[0], 'brick')
    assert.equal(seen(true, 11.6)[0], 'brick')
  }
})

test('Il tetto a corte copre le ali e lascia aperto il cortile', () => {
  const p = palazzi.find(q => q.name === 'Palazzo arancio a corte'), { object } = model([{ replace: [], palazzi: [p] }], () => p.street, false)
  object.updateMatrixWorld(true)
  const eave = p.street + p.ground + p.floors * p.floor, roof = object.children.filter(m => m.name === 'roofs')
  const top = ([x, z]) => new Raycaster(new Vector3(x, 400, z), new Vector3(0, -1, 0)).intersectObjects(roof)[0]?.point.y
  const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [hole] = p.holes
  p.ring.forEach((a, i) => {
    const b = p.ring[(i + 1) % 4], outer = between(a, b, .5), h = hole.map(q => q).sort((u, v) => Math.hypot(u[0] - a[0], u[1] - a[1]) - Math.hypot(v[0] - a[0], v[1] - a[1]))[0]
    const g = hole.map(q => q).sort((u, v) => Math.hypot(u[0] - b[0], u[1] - b[1]) - Math.hypot(v[0] - b[0], v[1] - b[1]))[0], inner = between(h, g, .5)
    assert.ok(Math.abs(top(between(outer, inner, .5)) - eave - 2) < .5, `colmo del lato ${i}`)
    assert.ok(Math.abs(top(between(outer, inner, .05)) - eave) < .5, `gronda del lato ${i}`)
  })
  assert.equal(top([hole.reduce((s, q) => s + q[0] / 4, 0), hole.reduce((s, q) => s + q[1] / 4, 0)]), undefined)
})
