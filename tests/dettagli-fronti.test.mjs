import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { Scene } from 'three'
import { citta, sagome } from '../scripts/facciate/citta.mjs'
import { addBuildings } from '../src/buildings.ts'
import { Mason } from '../src/corso/palazzo.ts'
import { drawDetails } from '../src/places/fronti/dettagli.ts'
import { lungocrati, riformaSud } from '../src/places/fronti/prospetti.ts'
import corner from '../src/places/ovest/citta2000.place.ts'

function signature(group) {
  const hash = createHash('sha256')
  group.traverse(mesh => {
    if (!mesh.isMesh) return
    const { attributes, drawRange } = mesh.geometry
    hash.update(JSON.stringify([
      mesh.name, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder, drawRange, mesh.userData,
      mesh.material.type, mesh.material.side, mesh.material.shadowSide, mesh.material.map?.name
    ]))
    for (const [name, { array, itemSize }] of Object.entries(attributes)) {
      hash.update(JSON.stringify([name, itemSize, array.length]))
      hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength))
    }
  })
  return hash.digest('hex')
}

function selectedFront(makeFront, ground, mobile) {
  const fronts = makeFront(ground, mobile)
  const scene = new Scene()
  addBuildings(scene, sagome(Object.keys(fronts)), ground, mobile, undefined, undefined, fronts)
  return scene.children.find(object => object.isGroup)
}

test('I dettagli dei tre fronti conservano geometria, ombre e distanze della #105', () => {
  const previous = globalThis.document
  globalThis.document = { createElement: () => createCanvas(1, 1) }
  try {
    const { ground } = citta()
    const expected = {
      'sud-computer': '4dc9044dbd51192ae186d87245245fcb6af27ef23622452234e733fd7661cc7a',
      'seta-computer': '12634b9a5aaffea5a482434eeba2ee9cf9ea915e3d4e5588b22972bc44cc03c5',
      'angolo-computer': '19e13a4d63612d6aa99a3d012a3cefd2ecdec44c3912a0ceed7e5ea24e69e2cc',
      'sud-telefono': 'c2e3048c5e6f8254fbf7e349133f3922274e37624732e94fd10085897afda98a',
      'seta-telefono': '5d71c28f47e19651231b53dc07e61b072fedef8ae7f332c3f1cb0c36383e99f9',
      'angolo-telefono': '3c2defed34ca3c4f63bb86e8e306bf0ec33a89eea6ad7bbac033b2da12ff34a3',
    }
    for (const mobile of [false, true]) {
      const mode = mobile ? 'telefono' : 'computer'
      const fronts = {
        sud: selectedFront(riformaSud, ground, mobile),
        seta: selectedFront(lungocrati, ground, mobile),
        angolo: corner.build(ground, sagome(corner.replace), mobile).object.getObjectByName('walls').parent,
      }
      for (const [name, front] of Object.entries(fronts)) {
        const key = name + '-' + mode
        assert.equal(signature(front), expected[key], key)
      }
    }
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
})


test('La fioriera segue il centro della campata e il bordo della soletta del suo piano', () => {
  const component = {kind: 'planter', s: {bay: 1, offset: .25}, floor: 1, offset: .35, inset: .15, width: .9, leaves: .4}
  function base(bayWidths, first, floor, balconyOut, length = bayWidths.reduce((sum, width) => sum + width, 0)) {
    const side = {wall: '#b8aa96', bayWidths, balconyOut: 1.7, storeys: [{}, {balconyOut}]}
    const front = {points: [[0, 0], [length, 0]], normals: [[0, 1]], at: [0, length], length, side, look: side}
    const mason = new Mason(false)
    drawDetails(mason, front, {street: 100, foot: 99, roof: 120, first, floor, floors: 2}, [component])
    const box = mason.skin.details.positions.slice(0, 30 * 3)
    const x = box.filter((_, i) => i % 3 === 0)
    const y = box.filter((_, i) => i % 3 === 1)
    const z = box.filter((_, i) => i % 3 === 2)
    return [(Math.min(...x) + Math.max(...x)) / 2, Math.min(...y), (Math.min(...z) + Math.max(...z)) / 2]
  }
  for (const [origin, expected] of [
    [base([2, 4], 106, 4, 1.2), [4.25, 110.35, 1.05]],
    [base([3, 5], 108, 5, .8), [5.75, 113.35, .65]],
    [base([2, 4], 106, 4, 1.2, 9), [6.25, 110.35, 1.05]],
  ]) origin.forEach((value, i) => assert.ok(Math.abs(value - expected[i]) < 1e-10))
})
