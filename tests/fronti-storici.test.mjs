import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Scene } from 'three'
import { citta, sagome } from '../scripts/facciate/citta.mjs'
import { addBuildings } from '../src/buildings.ts'
import { gaetano } from '../src/places/fronti/san-gaetano.ts'
import { valdesi } from '../src/places/fronti/valdesi.ts'
import { vergini } from '../src/places/fronti/vergini.ts'

test('Le facciate storiche conservano le falde e gli stessi ingombri su telefono e computer', () => {
  const { ground, edifici } = citta()
  const obstacles = [false, true].map(mobile => {
    const solids = []
    const fronts = { ...valdesi(ground, edifici, solids, mobile), ...gaetano(ground, edifici, solids, mobile), ...vergini(ground, edifici, solids, mobile) }
    const ids = Object.keys(fronts), buildings = sagome(ids)
    assert.equal(buildings.length, ids.length)
    const scene = new Scene(), original = new Scene()
    addBuildings(original, buildings, ground, mobile)
    addBuildings(scene, buildings, ground, mobile, undefined, undefined, fronts)
    const roofs = root => root.children.filter(v => v.name === 'Tetti').map(v => v.geometry.attributes.position.array)
    assert.ok(roofs(scene).length > 0)
    assert.deepEqual(roofs(scene), roofs(original))
    for (const name of ['San Gaetano', 'Palazzo Valdesi', 'Santa Maria delle Vergini']) {
      const group = scene.getObjectByName(name)
      assert.ok(group, name)
      group.traverse(o => {
        if (o.isMesh) assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
      })
    }
    const stairs = solids.filter(o => o.tread)
    assert.equal(stairs.length, 12)
    for (const [i, step] of stairs.entries()) {
      assert.ok(Math.abs(stairs[0].top - step.top - .17 * i) < .001)
      const mid = step.ring.reduce(([x,z], [u,v]) => [x + u / 4, z + v / 4], [0,0])
      assert.ok(step.top > ground(...mid), 'gradino ' + i)
    }
    return solids
  })
  assert.deepEqual(...obstacles)
})
