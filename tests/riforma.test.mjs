import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ShapeUtils, Vector2 } from 'three'
import { city } from '../src/areas.ts'
import { blocco } from '../src/riforma/casa.ts'
import { piazza } from '../src/riforma/piazza.ts'
import { eyeHeight, Walker } from '../src/walk/motion.ts'
import { walkingSurface } from '../src/walk/surface.ts'
import { ground, placesOf } from './citta.mjs'

const { buildings } = JSON.parse(readFileSync(new URL('../public/data/collegamento.json', import.meta.url)))
const area = r => Math.abs(ShapeUtils.area(r.map(p => new Vector2(...p))))
const inside = ([x, z], r) => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit }

test('La casa e il chiosco coprono le sagome che sostituiscono', () => {
  const old = blocco.replace.flatMap(id => buildings.filter(b => b.id === id || b.id.startsWith(id + ':')))
  assert.equal(old.length, 5)
  const before = old.reduce((s, b) => s + area(b.ring), 0), after = blocco.palazzi.reduce((s, p) => s + area(p.ring), 0)
  assert.ok(Math.abs(after - before) < .02 * before, `${after.toFixed(0)} m² invece di ${before.toFixed(0)}`)
})

test('Il pavimento della piazza non ha buchi né sovrapposizioni', () => {
  const { object, obstacles } = piazza(() => 240, false), { position } = object.children[0].geometry.attributes, faces = []
  for (let i = 0; i < position.count; i += 3) faces.push([0, 1, 2].map(k => [position.getX(i + k), position.getZ(i + k)]))
  const hits = p => faces.filter(f => inside(p, f)).length
  for (let x = -618.7; x < -584; x += 1.37) for (let z = -323.1; z < -308; z += 1.31) assert.equal(hits([x, z]), 1, `${x.toFixed(1)}, ${z.toFixed(1)}`)
  const beds = obstacles.filter(o => !o.tread)
  assert.equal(beds.length, 3)
  const steps = obstacles.filter(o => typeof o.tread === 'function')
  assert.deepEqual(steps.map(({ ring, tread }) => +(tread(...ring[0]) - 240).toFixed(2)), [.17, .34])
  for (const { top } of beds) assert.ok(top > 240.3 && top < 240.7)
})

test('A piedi si salgono i gradoni e ci si ferma contro aiuole, paraventi e chiosco', async () => {
  const place = (await placesOf('collegamento'))['piazza-riforma.place.ts'], { obstacles } = place.build(ground, [], false)
  const surface = walkingSurface({ area: city, ground, floor: ground, buildings: obstacles, barriers: [], bridges: [], furniture: [], trees: [] })
  const walk = (from, to) => {
    const heading = Math.atan2(to[0] - from[0], from[1] - to[1]) * 180 / Math.PI, p = { x: from[0], z: from[1], y: surface(...from) + eyeHeight, heading, pitch: 0 }, walker = new Walker(surface)
    let top = -Infinity
    for (let i = 0; i < 400 && Math.hypot(p.x - to[0], p.z - to[1]) > .3; i++) { walker.step(.03, { forward: 1, right: 0, turn: 0, tilt: 0 }, p); top = Math.max(top, p.y - eyeHeight - ground(p.x, p.z)) }
    return { rest: Math.hypot(p.x - to[0], p.z - to[1]), top }
  }
  const steps = walk([-606, -314], [-622, -313.2])
  assert.ok(steps.rest < .4 && Math.abs(steps.top - .34) < .02, JSON.stringify(steps))
  assert.ok(walk([-598, -311], [-598, -301]).rest > 3, 'aiuola sud')
  assert.ok(walk([-590, -309.4], [-584.4, -309.4]).rest < .4, 'varco fra i paraventi')
  assert.ok(walk([-590, -305], [-584.4, -305]).rest > 1, 'paraventi')
  assert.ok(walk([-646, -308], [-636, -308]).rest > 2, 'chiosco')
})
