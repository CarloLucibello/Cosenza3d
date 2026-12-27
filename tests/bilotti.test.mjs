import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Texture } from 'three'
import place from '../src/places/piazza-bilotti.place.ts'
import { eastParapet, fenceObstacles, inside, plane } from '../src/corso/bilotti.ts'
import { city } from '../src/areas.ts'
import { vegetation } from '../src/vegetation.ts'
import { walkingSurface } from '../src/walk/surface.ts'

const ground = (x, z) => 237.4 - 0.0015 * x + 0.0007 * z

test('le tre isole hanno sedute senza sovrapposizioni e piante istanziate anche su mobile', () => {
  const { object, obstacles } = place.build(ground, [], true)
  const names = object.children.map(o => o.name)
  assert.ok(names.includes('seat-joint'))
  assert.ok(names.includes('soil'))
  const deck = plane(ground)
  const islands = [[-566.2, -1417, 0.02], [-564.9, -1407, -0.015], [-563.7, -1397, 0.02]]
  for (const [x, z, turn] of islands) {
    const c = Math.cos(turn), s = Math.sin(turn)
    const at = (u, v) => [x + u * c - v * s, z + u * s + v * c]
    const tree = at(2.08, -1.2), shrubs = at(2.08, 1.58)
    assert.ok(obstacles.some(o => o.overhead && inside(tree, o.ring) && o.top > ground(...tree) + 4), `albero senza ingombro vicino a ${tree}`)
    assert.ok(obstacles.some(o => inside(tree, o.ring) && o.top < ground(...tree) + 1), `vasca dell'albero mancante vicino a ${tree}`)
    assert.ok(obstacles.some(o => inside(shrubs, o.ring) && o.top > ground(...shrubs) + 1), `vasca degli arbusti mancante vicino a ${shrubs}`)
    const seatPoint = at(-1.75, 0)
    const seat = obstacles.filter(o => o.ring.length === 8 && inside(seatPoint, o.ring) && Math.abs(o.top - deck(x, z) - 0.47) < 0.03)
    assert.equal(seat.length, 1, `seduta sovrapposta o mancante vicino a ${[x, z]}`)
  }
  const expectedRail = fenceObstacles(eastParapet, plane(ground))
  assert.ok(expectedRail.length > eastParapet.length - 1)
  for (const expected of expectedRail) assert.ok(obstacles.some(actual =>
    actual.top === expected.top && actual.ring.every((p, i) => p[0] === expected.ring[i][0] && p[1] === expected.ring[i][1])), 'collisione del parapetto non segue il gomito')
  assert.ok(obstacles.every(o => o.ring.length >= 3 && Number.isFinite(o.top)))
  const trees = vegetation(new Scene(), [], ground, true, new Texture(), () => -Infinity)
  assert.equal(trees.length, 3, 'le chiome devono essere inviate al sistema di vegetazione anche su mobile')
  const footway = walkingSurface({area:city, ground, floor:ground, buildings:obstacles, barriers:[], bridges:[], furniture:[], trees})
  for (let z=-1424;z<=-1395;z+=.5) {
    assert.ok(Math.abs(footway(-573.8,z)-deck(-573.8,z))<.01,`passaggio lungo le isole interrotto a ${z}`)
  }
  for (const [x,,z] of trees) assert.ok(Number.isFinite(footway(x+1.5,z)),'si cammina accanto alla vasca')
})
