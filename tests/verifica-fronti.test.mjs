import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { Mason, palazzi } from '../src/corso/palazzo.ts'

const leggi = async path => JSON.parse(await readFile(path, 'utf8'))

test('le due schede manuali ripetibili producono le aperture lette dalle foto su computer e telefono', async t => {
  const modelli = await leggi('docs/verifica-fronti/manuale.json')
  const campione = await leggi('docs/verifica-fronti/fronti.json')
  const attese = { 'lungocrati-seta': 'BBBBBBBBB', 'citta-2000-angolo': 'SWBBWBB' }
  const vetri = t.mock.method(Mason.prototype, 'pane')
  for (const { id } of campione) {
    const { larghezza: w, lato, ground, floor } = modelli[id]
    const p = {
      name: id, ring: [[0, 0], [w, 0], [w, -6], [0, -6]], ground, floor, floors: lato.rows.length,
      look: { wall: lato.wall }, roof: { kind: 'flat', equipment: false },
      sides: { 0: lato, 1: { blank: true }, 2: { blank: true }, 3: { blank: true } },
    }
    for (const mobile of [false, true]) {
      vetri.mock.resetCalls()
      palazzi([{ replace: [], palazzi: [p] }], () => 0, mobile)
      assert.equal(vetri.mock.calls.map(call => call.arguments[1].kind).join(''), attese[id])
    }
  }
})
