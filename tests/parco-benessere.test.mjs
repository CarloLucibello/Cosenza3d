import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { citta, sagome } from '../scripts/facciate/citta.mjs'
import { city } from '../src/areas.ts'
import { facciata, FacadeKit } from '../src/places/facciata.ts'
import park from '../src/places/parco-benessere.place.ts'
import { walkingSurface } from '../src/walk/surface.ts'

const { ground } = citta()
const parts = sagome(park.replace)
const ring = id => parts.find(b => b.id === id).ring
const { object, obstacles } = park.build(ground, parts, true)
const down = new Vector3(0, -1, 0)
const roof = ([x, z]) => new Raycaster(new Vector3(x, 300, z), down).intersectObject(object, true)[0]?.point.y

test('La carrozzeria ha quattro colmi e un corpo basso davanti alle serrande', () => {
  const a = ring('c5f4c687eef74738-0:14')[1], b = ring('c5f4c687eef74738-0:17')[1]
  const f = facciata(new FacadeKit(true), a, b, 0)
  const y = ground(...a), span = f.width / 4
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * span
    const ridge = roof(f.at(x, -.1))
    assert.ok(ridge > y + 6 && ridge < y + 6.4)
    assert.ok(roof(f.at(x - .46 * span, -.1)) < ridge - 1.35)
    assert.ok(Math.abs(roof(f.at(x, 2)) - y - 3.14) < .01)
  }
})

test('La vetrata si allarga in alto e lascia il passaggio a piedi davanti all’ingresso', () => {
  const r = ring('15631668e3cd47be-0:2'), f = facciata(new FacadeKit(true), r[0], r.at(-1), 0)
  const [x, z] = f.at(.31, 14), [u, v] = f.out
  const depth = y => new Raycaster(new Vector3(x, y, z), new Vector3(-u, 0, -v)).intersectObject(object, true)[0].distance
  assert.ok(depth(231) - depth(237) > 1.3)
  const walk = walkingSurface({ area: city, ground, floor: ground, buildings: obstacles, bridges: [], barriers: [], trees: [], furniture: [] })
  const path = f.at(0, 9.84)
  assert.ok(roof(path) > 237)
  assert.equal(walk(...path), ground(...path))
  assert.equal(walk(...f.at(0, 7.8)), -Infinity)
})
