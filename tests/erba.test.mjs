import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PerspectiveCamera, Scene, Texture } from 'three'
import { classGrid } from '../src/classi.ts'
import { cell, columns as cellColumns, north as cellNorth, rows as cellRows, west as cellWest } from '../src/roadShader.ts'
import { classReader, grass, kindOf, nearWall, packClasses, plantChunk, roadReader, tufts } from '../src/erba.ts'

// A raster of grass with an asphalt road 6 m wide, a wall strip beside it, and one square of concrete.
const {columns, rows, step, west, north} = classGrid
const bytes = new Uint8Array(columns * rows).fill(6)
const column = x => Math.floor((x - west) / step)
const row = z => Math.floor((z - north) / step)
for (let j = 0; j < rows; j++) for (let x = 100; x < 106; x += step) bytes[column(x) + columns * j] = 1
for (let j = 0; j < rows; j++) bytes[column(106) + columns * j] = 6 | (6 << 3)
const classes = classReader(packClasses(bytes))
const flat = () => 200

test('la griglia compatta restituisce la classe e la vicinanza a un muro', () => {
  assert.equal(kindOf(classes.read(50, 50)), 'erba')
  assert.equal(kindOf(classes.read(103, 50)), 'asfalto')
  assert.ok(nearWall(classes.read(106.5, 50)) && !nearWall(classes.read(50, 50)))
  assert.equal(classes.read(1e6, 0), 0)
})

test('nel sottobosco crescono gruppi radi al posto del prato', () => {
  const forest = bytes.slice()
  for (let z = -2; z < 10; z += step) for (let x = -2; x < 10; x += step) forest[column(x) + columns * row(z)] = 6 | (12 << 3)
  const wooded = classReader(packClasses(forest))
  const value = wooded.read(0, 0)
  assert.equal(kindOf(value), 'incolto')
  assert.ok(!nearWall(value))
  const tuftsInWood = plantChunk(0, 0, wooded, flat, .3)
  const tuftsInLawn = plantChunk(0, 0, classes, flat, .3)
  assert.ok(tuftsInWood.length > 0 && tuftsInWood.length < tuftsInLawn.length * .65)
  for (let i = 3; i < tuftsInWood.length; i += 10) assert.notEqual(tuftsInWood[i], tufts.lawn)
})

test('i ciuffi non crescono sull’asfalto né oltre ciò che il gioco blocca, e sono sempre gli stessi', () => {
  const chunks = [], all = []
  for (let i = 8; i <= 14; i++) for (let j = -3; j <= 3; j++) {
    const list = plantChunk(i, j, classes, flat, .3, (x, z) => x > 108 && x < 110)
    assert.deepEqual(list, plantChunk(i, j, classes, flat, .3, (x, z) => x > 108 && x < 110))
    for (let k = 0; k < list.length; k += 10) all.push(list.slice(k, k + 10))
  }
  assert.ok(all.length > 6000, 'ciuffi: ' + all.length)
  for (const [x, , z, kind] of all) {
    assert.ok(x < 100 || x > 106, 'sull’asfalto a ' + x)
    assert.ok(!(x > 108 && x < 110))
    assert.ok(kind >= 0 && kind <= 5)
  }
  // Most of the lawn is lawn; weeds and flowers are a few.
  const share = k => all.filter(t => t[3] === k).length / all.length
  assert.ok(share(tufts.lawn) > .5 && share(tufts.flower) < .1)
  assert.ok(all.every(t => t[1] === 200 - .01 && t[4] > .03 && t[4] < .5 && t.slice(7).every(c => c > 0 && c < 3)))
})

test('il lettore delle strade trova l’asse di una via nelle tavole', () => {
  // A single road from (0,-50) to (0,50), half width 3, in the squares it crosses.
  const col = Math.floor((0 - cellWest) / cell), buckets = cellColumns * cellRows
  const offsets = new Float32Array(buckets + 1 + 64), segments = new Float32Array(8 * 4)
  segments.set([0, -50, 0, 1, 100, 3, 2, 0])
  let cursor = buckets + 1
  const crossed = new Set()
  for (let z = -50; z <= 50; z += 4) crossed.add(Math.floor((z - cellNorth) / cell))
  for (let b = 0; b < buckets; b++) {
    offsets[b] = cursor
    if (Math.floor(b / cellColumns) < Math.max(...crossed) + 1 && Math.floor(b / cellColumns) >= Math.min(...crossed) && b % cellColumns === col) { offsets[cursor++] = 0 }
  }
  offsets[buckets] = cursor
  const onRoad = roadReader({ offsets, segments })
  assert.ok(onRoad(0, 10, 0) && onRoad(2.5, 10, 0) && onRoad(3.5, 10, .9))
  assert.ok(!onRoad(5, 10, .9) && !onRoad(0, 60, .9))
})

test('l’arrivo di un settore corregge i ciuffi già piantati', async () => {
  const scene = new Scene(), camera = new PerspectiveCamera(), renderer = { shadowMap: { needsUpdate: false } }
  camera.position.set(12, 202, 12)
  const inSector = (x, z) => x >= 0 && x < 8 && z >= 0 && z < 8
  let paved = false
  const lawn = grass(scene, flat, (x, z) => paved && inSector(x, z), true, Promise.resolve(classes), Promise.resolve(new Texture()))
  await lawn.ready
  const mesh = scene.getObjectByName('Erba'), positions = mesh.geometry.getAttribute('offset')
  const render = () => {
    for (let frame = 0; frame < 100; frame++) {
      scene.onBeforeRender(renderer, scene, camera)
      if (!mesh.userData.pending) return
    }
    assert.fail('L’erba vicino alla camera non è pronta')
  }
  const sectorTufts = () => {
    let count = 0
    for (let i = 0; i < mesh.geometry.instanceCount; i++) if (inSector(positions.getX(i), positions.getZ(i))) count++
    return count
  }
  render()
  assert.ok(sectorTufts() > 0)
  paved = true
  lawn.invalidate(0, 0, 8)
  render()
  assert.equal(sectorTufts(), 0)
  assert.ok(mesh.geometry.instanceCount > 0)
})
