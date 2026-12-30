import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { city, contains } from '../src/areas.ts'
import { gpsAt, gpsLabel } from '../src/coordinate.ts'
import { cityPosition } from '../src/geo.ts'
import { addressBook } from '../src/indirizzi.ts'

const json = name => JSON.parse(readFileSync(new URL('../public/data/' + name, import.meta.url), 'utf8'))

test('Le coordinate GPS di un punto del gioco coincidono con quelle di pyproj', () => {
  // EPSG:32633 → EPSG:4326, gli stessi punti di tests/posizione.test.mjs e i due estremi dell’area esplorabile.
  for (const [latitude, longitude, x, z] of [
    [39.2895124602, 16.2587089836, 0, 0],
    [39.3022419984, 16.2522336867, -578, -1405],
    [39.3100249776, 16.2308844512, -2430.62, -2243.5],
    [39.3184811492, 16.2593672449, 12, -3215.8],
    [39.2942087798, 16.2742738149, 1335, -540],
  ]) {
    const found = gpsAt(x, z)
    assert.ok(Math.hypot((found.latitude - latitude) * 111e3, (found.longitude - longitude) * 86e3) < .01, `${x}, ${z}`)
  }
  assert.equal(gpsLabel(0, 0), '39.28951, 16.25871')
})

test('Andata e ritorno fra metri e gradi tornano allo stesso punto in tutta la città', () => {
  for (let x = -3100; x < 1400; x += 250) for (let z = -6690; z < 500; z += 310) {
    if (!contains(city, x, z, -1)) continue
    const { latitude, longitude } = gpsAt(x, z), back = cityPosition(latitude, longitude)
    assert.ok(Math.hypot(back.x - x, back.z - z) < .001, `${x}, ${z}`)
  }
})

test('L’indirizzo preferisce i civici della via più vicina, poi un civico accanto, poi la sola via', () => {
  const at = addressBook(
    [{ nome: 'Via Lunga', tratti: [[[0, 0], [400, 0]]] }, { nome: 'Via Corta', tratti: [[[0, 40], [0, 90]]] }],
    [{ via: 'Via Lunga', numeri: '1 3/A', passi: [10, -8, 60, 0] }, { via: 'Vico Interno', comune: 'Rende', numeri: '7', passi: [12, 12] }])
  assert.equal(at(11, 3), 'Via Lunga 1')
  assert.equal(at(65, 2), 'Via Lunga 3/A')
  assert.equal(at(12, 30), 'Vico Interno 7, Rende')
  assert.equal(at(300, 20), 'Via Lunga')
  assert.equal(at(300, 200), undefined)
})

test('I civici ufficiali si ritrovano nei loro punti', () => {
  const doors = json('civici.json'), at = addressBook(json('vie.json'), doors)
  let count = 0, right = 0
  for (const { via, comune, numeri, passi } of doors) {
    const numbers = numeri.split(' ')
    assert.equal(passi.length, 2 * numbers.length, via)
    let x = 0, z = 0
    numbers.forEach((number, i) => {
      x += passi[2 * i]
      z += passi[2 * i + 1]
      assert.ok(contains(city, x, z, 1), via)
      if (count++ % 20 === 0 && at(x, z)?.startsWith(via + ' ')) right++
      assert.match(number, /^\d+(\/\w+)?$/)
    })
    assert.ok(comune === undefined || comune === 'Rende')
  }
  assert.ok(count > 19000)
  assert.ok(right > .75 * count / 20, `${right} su ${Math.round(count / 20)}`)
  const { x, z } = cityPosition(39.3018105, 16.2526331)
  assert.equal(at(x, z), 'Corso Giuseppe Mazzini 292')
})
