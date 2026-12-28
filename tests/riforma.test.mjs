import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ShapeUtils, Vector2 } from 'three'
import { blocco } from '../src/riforma/casa.ts'
import { piazza } from '../src/riforma/piazza.ts'

const { buildings } = JSON.parse(readFileSync(new URL('../public/data/collegamento.json', import.meta.url)))
const area = r => Math.abs(ShapeUtils.area(r.map(p => new Vector2(...p))))
const inside = ([x, z], r) => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit }

test('La casa e il chiosco coprono le sagome che sostituiscono', () => {
  const old = blocco.replace.flatMap(id => buildings.filter(b => b.id === id || b.id.startsWith(id + ':')))
  assert.equal(old.length, 5)
  const before = old.reduce((s, b) => s + area(b.ring), 0), after = blocco.palazzi.reduce((s, p) => s + area(p.ring), 0)
  assert.ok(Math.abs(after - before) < .02 * before, `${after.toFixed(0)} m² invece di ${before.toFixed(0)}`)
})

test('Il pavimento della piazza non ha buchi né sovrapposizioni', () => {
  const { object, obstacles } = piazza(() => 240, false), { position } = object.children[0].geometry.attributes, faces = []
  for (let i = 0; i < position.count; i += 3) faces.push([0, 1, 2].map(k => [position.getX(i + k), position.getZ(i + k)]))
  const hits = p => faces.filter(f => inside(p, f)).length
  for (let x = -618.7; x < -584; x += 1.37) for (let z = -323.1; z < -308; z += 1.31) assert.equal(hits([x, z]), 1, `${x.toFixed(1)}, ${z.toFixed(1)}`)
  const beds = obstacles.filter(o => !o.tread)
  assert.equal(beds.length, 2)
  for (const { top } of beds) assert.ok(top > 240.3 && top < 240.7)
})
