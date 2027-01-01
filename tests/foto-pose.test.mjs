import test from 'node:test'
import assert from 'node:assert/strict'
import { muriVisti } from '../scripts/serie/viste.mjs'

test('un muro coperto da un’altra ala dello stesso edificio non ha celle', () => {
  const camera = { pose: [-12, 1.7, 6, 43, 0], fov: 60, size: [2000, 1500] }
  const muroDiProva = ({ ring, h }, i) => ({ da: ring[(i + 1) % ring.length], a: ring[i], basso: 0, alto: h })
  const celle = ring => muriVisti(camera, { edifici: [{ id: 'casa', h: 8, ring }], ground: () => 0, muroDi: muroDiProva })
    .find(m => m.lato === 2)?.celle.length
  assert.equal(celle([[-4, -20], [10, -20], [10, -10], [-4, -10]]), 60)
  assert.equal(celle([[-10, -20], [10, -20], [10, -10], [-4, -10], [-4, 0], [-10, 0]]), undefined)
})
