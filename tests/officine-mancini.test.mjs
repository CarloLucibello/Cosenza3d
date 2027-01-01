import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import buildings from '../public/data/buildings.json' with { type: 'json' }
import { city } from '../src/areas.ts'
import { shapeOf } from '../src/buildings.ts'
import { grid, mix, sampleGrid } from '../src/geo.ts'
import place from '../src/places/officine-mancini.place.ts'
import { walkingSurface } from '../src/walk/surface.ts'

const raw = readFileSync(new URL('../public/data/terrain.bin', import.meta.url))
const ground = sampleGrid(Float32Array.from(new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2), v => v / 10), grid)
const { object, obstacles } = place.build(ground, buildings, true)
const walk = walkingSurface({ area: city, ground, floor: ground, buildings: obstacles, bridges: [], barriers: [], trees: [], furniture: [] })

test('Le officine mantengono le falde e lasciano libero il cortile fino alla vetrata', () => {
  const parts = buildings.filter(b => place.replace.some(id => b.id === id || b.id.startsWith(id + ':')))
  for (const b of parts) {
    const solid = obstacles.find(o => o.ring === b.ring)
    assert.equal(solid?.top, shapeOf(b, ground).top, b.id)
  }
  for (let z = -1399; z <= -1317; z += .5) assert.equal(walk(-227, z), ground(-227, z), 'z = ' + z)
})

test('Si sale dal piazzale a entrambe le porte sulle pedate del modello', () => {
  const scala = (points, h) => {
    let y = ground(...points[0])
    for (let i = 1; i < points.length; i++) {
      const [x0, z0] = points[i - 1], [x1, z1] = points[i]
      const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .12)
      for (let j = 0; j <= steps; j++) {
        const x = mix(x0, x1, j / steps), z = mix(z0, z1, j / steps), next = walk(x, z)
        assert.ok(Math.abs(next - y) < .3, 'gradino fuori quota a ' + [x, z])
        y = next
      }
    }
    assert.ok(Math.abs(y - ground(...points[0]) - h) < .1)
  }
  scala([[-236.07, -1345], [-236.69, -1349.1], [-238, -1348.91], [-237.34, -1344.43]], 3.6)
  scala([[-207.14, -1374.86], [-203.61, -1370.07], [-203.18, -1369.11]], 3.38)
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, .35)
  for (const { ring, top } of obstacles.filter(o => o.tread)) {
    const [x, z] = [0, 1].map(i => ring.reduce((s, p) => s + p[i], 0) / ring.length)
    ray.ray.origin.set(x, top + .2, z)
    assert.ok(ray.intersectObject(object, true).some(hit => Math.abs(hit.point.y - top) < .001))
  }
})
