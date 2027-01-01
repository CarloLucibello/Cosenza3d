import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { city, extensions } from '../src/areas.ts'
import { lattice, sampleGrid } from '../src/geo.ts'
import { frame } from '../src/places/kit.ts'
import { castello as asse } from '../src/places/estensioni/rende-borgo/borgo.ts'
import castello from '../src/places/estensioni/rende-borgo/castello.place.ts'
import piazza from '../src/places/estensioni/rende-borgo/piazza-eroi.place.ts'
import rosario from '../src/places/estensioni/rende-borgo/rosario.place.ts'
import { forest, trunks } from '../src/vegetation.ts'
import { walkingSurface } from '../src/walk/surface.ts'

const { tile } = extensions.find(z => z.id === 'rende-borgo')
const dati = readFileSync(new URL('../public/data/rende-borgo.bin', import.meta.url))
const ground = sampleGrid(Float32Array.from(new Int16Array(dati.buffer, dati.byteOffset, dati.length / 2), h => h / 10), lattice(tile, 5))
const { buildings } = JSON.parse(readFileSync(new URL('../public/data/rende-borgo.json', import.meta.url)))
const luoghi = [castello, piazza, rosario].map(luogo => luogo.build(ground, buildings, false))
const ostacoli = luoghi.flatMap(p => p.obstacles)
const trees = trunks(forest([], ground, false, () => -Infinity))
const suolo = walkingSurface({ area: city, ground, floor: ground, buildings: ostacoli, barriers: [], bridges: [], furniture: [], trees })

test('Rende · a piedi dalla chiesa al portale del castello e sul lato opposto', () => {
  const chiesa = frame(...asse.p2(30.44,-.28),48.14)
  const punti = [chiesa.p2(0,.66), asse.p2(32,15.7), asse.p2(0,15.7), asse.p2(0,.85),
    asse.p2(0,11), asse.p2(-18.5,11)]
  for (let i = 1; i < punti.length; i++) {
    const [x,z] = punti[i-1], [u,v] = punti[i]
    const n = Math.ceil(10 * Math.hypot(u-x,v-z))
    let prima = suolo(x,z)
    for (let j = 1; j <= n; j++) {
      const quota = suolo(x + (u-x)*j/n, z + (v-z)*j/n)
      assert.ok(Math.abs(quota-prima) <= .22, `Tratto ${i}, campione ${j}/${n}. Da ${prima} a ${quota} m`)
      prima = quota
    }
  }
  for (const [i,quota] of [[0,486.45], [2,496.02], [3,497.28]])
    assert.ok(Math.abs(suolo(...punti[i])-quota) < .01)
  assert.equal(suolo(...asse.p2(0,-1)), -Infinity)
  assert.equal(suolo(...chiesa.p2(0,-1)), -Infinity)
  assert.equal(suolo(...asse.p2(0,-16)), 498.25)
})

test('Rende · la torre e il tiburio superano le falde e conservano le collisioni sul telefono', () => {
  for (const [i,luogo,min,max] of [[0,castello,517,518],[2,rosario,504,506]]) {
    const { obstacles, object } = luoghi[i]
    const cima = Math.max(...obstacles.map(o => o.top))
    assert.ok(cima >= min && cima <= max)
    let tetto = 0
    object.traverse(o => {
      if (!o.isMesh) return
      o.geometry.computeBoundingBox()
      tetto = Math.max(tetto, o.geometry.boundingBox.max.y)
    })
    assert.ok(Math.abs(cima - tetto) < .02)
    assert.deepEqual(luogo.build(ground,buildings,true).obstacles, obstacles)
  }
})
