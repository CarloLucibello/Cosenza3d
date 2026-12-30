import test from 'node:test'
import assert from 'node:assert/strict'
import { muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { ottica, sulMuro } from '../scripts/facciate/geometria.mjs'
import { catalogo } from '../scripts/riferimenti.mjs'
import { muriVisti, poseMisurate } from '../scripts/serie/pose.mjs'

test('un muro coperto da un’altra ala dello stesso edificio non ha celle', () => {
  const camera = { pose: [-12, 1.7, 6, 43, 0], fov: 60, size: [2000, 1500] }
  const muroDiProva = ({ ring, h }, i) => ({ da: ring[(i + 1) % ring.length], a: ring[i], basso: 0, alto: h })
  const celle = ring => muriVisti(camera, { edifici: [{ id: 'casa', h: 8, ring }], ground: () => 0, muroDi: muroDiProva })
    .find(m => m.lato === 2)?.celle.length
  assert.equal(celle([[-4, -20], [10, -20], [10, -10], [-4, -10]]), 60)
  assert.equal(celle([[-10, -20], [10, -20], [10, -10], [-4, -10], [-4, 0], [-10, 0]]), undefined)
})

const pose = poseMisurate(catalogo())

test('una camera confermata su un muro resta da verificare dove le guide la smentiscono', () => {
  assert.ok(pose.get('bilotti-da-sud').incerti.includes('6c28a8c7e1444938-0:4/0'))
  assert.ok(pose.get('kennedy-asse').incerti.includes('6eeea179a2484540-0:3/1'))
  assert.ok(!pose.has('kennedy-torre') && !pose.has('seta-fronti'))
})

// Muri senza guide: lo stesso dettaglio nelle due foto, in pixel.
const dettagli = [
  ['fcc7662e4a8c46dd-0:1', 2, 'chiesa-di-san-gaetano-cosenza', [[222, 723, 133, 443], [245, 899, 154, 523], [379, 830, 251, 489], [197, 977, 120, 560], [344, 1045, 231, 587]]],
  ['fcc7662e4a8c46dd-2:5', 0, 'chiesa-di-san-gaetano-cosenza', [[1142, 660, 527, 390], [1232, 639, 556, 378], [1043, 1030, 494, 559], [1238, 967, 556, 525]]],
  ['1e59338205cb419e-0:1', 2, 'palazzo-valdesi-cosenza', [[305, 318.2, 327.1, 807], [409.2, 317.4, 457.4, 806.5], [309.3, 664.4, 337.5, 1234.7], [387.6, 664.7, 435.7, 1235.7]]],
]

test('due foto con posa misurata mettono lo stesso dettaglio nello stesso punto del muro, entro 20 cm', () => {
  for (const [sagoma, lato, serie, punti] of dettagli) {
    const muro = muroDi(sagome([sagoma]).find(b => b.id === sagoma), lato)
    const [prima, seconda] = ['-01', '-02'].map(n => pose.get(serie + n)).map(c => ottica(c, c.size))
    for (const [u, v, x, y] of punti) {
      const p = sulMuro(prima, muro, [u, v]), q = sulMuro(seconda, muro, [x, y])
      assert.ok(Math.hypot(p.s - q.s, p.y - q.y) < .2, sagoma + ' ' + [u, v])
    }
  }
})
