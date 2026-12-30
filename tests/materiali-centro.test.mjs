import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Builder, materials } from '../src/duomo/build.ts'
import { addFacade } from '../src/duomo/facade.ts'
import rendano from '../src/places/rendano.place.ts'
import { onPhone, setPhone } from '../src/telefono.ts'

function centro(mobile) {
  const previous = onPhone()
  try {
    setPhone(mobile)
    const facade = new Builder()
    addFacade(facade)
    const { object, obstacles } = rendano.build(() => 265, [], mobile)
    const pages = new Map()
    for (const model of [facade.meshes(materials()), object]) model.traverse(mesh => {
      const map = mesh.material?.map
      if (map?.userData.local) pages.set(map.name, mesh.geometry.attributes)
    })
    return { pages, obstacles }
  } finally { setPhone(previous) }
}

test('I dettagli del Duomo e del Rendano si caricano solo su computer', () => {
  const desktop = centro(false), phone = centro(true)
  assert.deepEqual(desktop.obstacles, phone.obstacles)
  for (const name of ['duomo-conci', 'duomo-legno', 'rendano-fregi']) {
    assert.equal(phone.pages.has(name), false)
    const { position, uv } = desktop.pages.get(name)
    assert.equal(uv.count, position.count)
    assert.ok(uv.count > 0 && uv.array.every(Number.isFinite))
  }
  const { uv } = desktop.pages.get('rendano-fregi'), tiles = new Set()
  for (let i = 0; i < uv.count; i += 3) {
    const tile = j => Math.floor(uv.getX(j) * 2) + 2 * Math.floor(uv.getY(j) * 2)
    assert.equal(tile(i), tile(i + 1))
    assert.equal(tile(i), tile(i + 2))
    tiles.add(tile(i))
  }
  assert.deepEqual(tiles, new Set([0, 1, 2, 3]))
})
