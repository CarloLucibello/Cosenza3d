import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Scene } from 'three'
import { citta, sagome } from '../scripts/facciate/citta.mjs'
import { addBuildings } from '../src/buildings.ts'
import { gaetano } from '../src/places/fronti/san-gaetano.ts'
import sanGaetano from '../src/places/san-gaetano.place.ts'
import { churchGround } from '../src/sagrato.ts'
import { valdesi } from '../src/places/fronti/valdesi.ts'
import { vergini } from '../src/places/fronti/vergini.ts'

test('Le facciate storiche conservano le falde e gli stessi ingombri su telefono e computer', () => {
  const { ground, edifici } = citta()
  const obstacles = [false, true].map(mobile => {
    const solids = []
    const fronts = { ...valdesi(ground, edifici, solids, mobile), ...gaetano(ground, mobile), ...vergini(ground, edifici, solids, mobile) }
    const ids = Object.keys(fronts), buildings = sagome(ids).map(b => sanGaetano.reshape[b.id] ? { ...b, ring: sanGaetano.reshape[b.id] } : b)
    assert.equal(buildings.length, ids.length)
    const scene = new Scene(), original = new Scene()
    addBuildings(original, buildings, ground, mobile)
    addBuildings(scene, buildings, ground, mobile, undefined, undefined, fronts)
    const roofs = root => root.children.filter(v => v.name === 'Tetti').map(v => v.geometry.attributes.position.array)
    assert.ok(roofs(scene).length > 0)
    assert.deepEqual(roofs(scene), roofs(original))
    for (const name of ['San Gaetano, casa bianca', 'San Gaetano, casa accanto alla chiesa', 'Convento di San Gaetano', 'Palazzo Valdesi', 'Santa Maria delle Vergini']) {
      const group = scene.getObjectByName(name)
      assert.ok(group, name)
      group.traverse(o => {
        if (o.isMesh) assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
      })
    }
    return solids
  })
  assert.deepEqual(...obstacles)
})

test('La scala di San Gaetano sale dal terreno alla soglia, con le stesse collisioni su telefono e computer', () => {
  const { ground } = citta(), sotto = (x, z) => churchGround(x, z, ground(x, z))
  const [telefono, computer] = [true, false].map(mobile => sanGaetano.build(sotto, [], mobile))
  assert.deepEqual(telefono.obstacles, computer.obstacles)
  const gradini = computer.obstacles.filter(o => o.tread && o.ring.length === 4 && o.top !== 242.05)
  assert.equal(gradini.length, 16)
  for (const [i, { ring, top }] of gradini.entries()) {
    assert.ok(Math.abs(top - (243.86 - .1525 * (i + 1))) < .001)
    const mezzo = ring.reduce(([x, z], [u, v]) => [x + u / 4, z + v / 4], [0, 0])
    assert.ok(top > sotto(...mezzo), 'gradino ' + (i + 1) + ' sotto il terreno')
    // Without the table of the small square the coarse terrain covers the steps on the left.
    if (i === 0) assert.ok(ground(...ring[3]) > top)
  }
  for (const { object } of [telefono, computer]) object.traverse(o => { if (o.isMesh) assert.ok(o.geometry.attributes.position.array.every(Number.isFinite), o.name) })
})
