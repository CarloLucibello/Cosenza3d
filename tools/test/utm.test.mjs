import { test } from 'node:test'
import assert from 'node:assert/strict'
import { utmNorth } from '@city3d/tools/geo/utm'

test('Due sistemi locali possono essere usati insieme in fusi diversi', () => {
  const torino = utmNorth({ epsg: 32632, east: 396275, north: 4991360 })
  const cosenza = utmNorth({ epsg: 32633, east: 608550, north: 4349660 })
  // Independent reference points from pyproj.
  for (const [grid, lat, lon, x, z] of [
    [torino, 45.06810079990, 7.68238649963, 0, 0],
    [cosenza, 39.3022419984, 16.2522336867, -578, -1405],
    [torino, 45.06581426422, 7.67926342576, -250, 250],
    [torino, 45.06886481805, 7.68419273060, 143.57, -82.56],
  ]) {
    const p = grid.localAt(lat, lon), gps = grid.gpsAt(x, z)
    assert.ok(Math.hypot(p.x - x, p.z - z) < .01)
    assert.ok(Math.hypot(gps.latitude - lat, gps.longitude - lon) < 1e-7)
  }
  assert.equal(cosenza.localAt(45.0681, 7.6824), null)
  assert.equal(torino.localAt(NaN, 7.6824), null)
  assert.equal(torino.localAt(null, 7.6824), null)
  assert.equal(torino.localAt(45.0681, '7.6824'), null)
})

test('Un riferimento non supportato si riconosce prima di proiettare i dati', () => {
  assert.throws(() => utmNorth({ epsg: 4326, east: 0, north: 0 }), /EPSG/)
  assert.throws(() => utmNorth({ epsg: 32632, north: 4991360 }), /Origine/)
})
