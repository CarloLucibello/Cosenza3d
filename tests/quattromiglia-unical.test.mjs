import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene } from 'three'
import { crossings } from '../src/bridges.ts'
import { deckPlans } from '../src/impalcati.ts'
import { buildingObstacle } from '../src/buildings.ts'
import { sampleGrid } from '../src/numeri.ts'
import { walkingSurface } from '../src/walk/surface.ts'

const read = extension => readFileSync(new URL(`../public/data/quattromiglia-unical.${extension}`, import.meta.url))
const { buildings, network } = JSON.parse(read('json'))
const bytes = read('bin')
const heights = Float32Array.from(new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2), height => height / 10)
const grid = { x: -4950, z: -9200, cols: 1061, rows: 551, step: 5 }
const ground = sampleGrid(heights, grid)
const area = { x: -3625, z: -7900, width: 2150, depth: 2000 }
const spans = network.bridges.filter(bridge => bridge.name === 'Ponte Pietro Bucci')

test('Sul Ponte Bucci il percorso a piedi segue le quote degli impalcati', () => {
  assert.equal(heights.length, grid.cols * grid.rows)
  assert.equal(spans.length, 3)
  const scene = new Scene()
  const barriers = crossings(scene, spans, ground)
  assert.ok(scene.children.length > 0)
  assert.ok(barriers.length > 30 && barriers.every(b => Number.isFinite(b.top)))
  const adjacent = buildings.filter(b => b.ring.some(([x,z]) => x >= -3100 && x <= -2700 && z >= -8640 && z <= -7300))
  const walk = walkingSurface({area, ground, floor: ground, buildings: adjacent.map(b => buildingObstacle(b, ground)),
    barriers, bridges: spans, furniture: [], trees: []})
  for (const [i, deck] of deckPlans(spans, ground).entries()) {
    assert.deepEqual(deck.axis, spans[i].p)
    assert.ok(spans[i].y?.every(pair => pair.every(Number.isFinite)))
    assert.ok(spans[i].grating?.length && spans[i].grating.every(([from,to]) => from >= 0 && to > from && to < deck.length + .01))
    let distance = 0
    for (let j = 1; j < deck.axis.length; j++) {
      const [x, z] = deck.axis[j-1], [u, v] = deck.axis[j]
      const span = Math.hypot(u-x, v-z)
      assert.ok(Math.abs(walk((x+u)/2, (z+v)/2)-deck.profile(distance+span/2)) < .03)
      distance += span
    }
  }
})
