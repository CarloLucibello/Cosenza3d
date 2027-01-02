import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cityPosition } from '../src/coordinate.ts'

test('La posizione sul terreno coincide con il rilievo in tutte le zone',()=>{
  // pyproj, EPSG:32633 → EPSG:4326, a partire dai punti di partenza della mappa.
  for (const [lat,lon,x,z] of [
    [39.2895124602,16.2587089836,0,0],
    [39.3022419984,16.2522336867,-578,-1405],
    [39.3100249776,16.2308844512,-2430.62,-2243.5],
    [39.3184811492,16.2593672449,12,-3215.8],
    [39.2942087798,16.2742738149,1335,-540],
  ]) {
    const position=cityPosition(lat,lon)
    assert.ok(Math.hypot(position.x-x,position.z-z)<.01)
  }
})

test('La posizione deve essere nella città giocabile, anche vicino al confine',()=>{
  assert.equal(cityPosition(39.3029625646,16.2647602387),null) // x=501, z=-1500
  assert.equal(cityPosition(39.320390827,16.2360498954),null) // x=-2001, z=-3400
  assert.equal(cityPosition(39.2851238326,16.2470358455),null) // x=-1000, z=501
  assert.equal(cityPosition(41.9,12.5),null)
  assert.equal(cityPosition(39.30,NaN),null)
})
