import test from 'node:test'
import assert from 'node:assert/strict'
import { riservaSpigoli, verificaSpigoli } from '../scripts/serie/spigoli-controllo.mjs'

test('controlla sulle due verticali laterali tenute fuori dalla ricerca, solo con quote LiDAR', () => {
  const size = [1280, 960], focale = 480 / Math.tan(25 * Math.PI / 180)
  const citta = { ground: () => 0, edifici: [{ id: 'a', source: 'LiDAR', h: 11,
    ring: [[0, 0], [12, 0], [12, -6], [0, -6]] }] }
  const bordo = [0, 12].map(x => 640 + (x - 6) * focale / 18).map(x => [x, 50, x, 500])
  const centro = Array.from({ length: 10 }, (_, i) => [360 + i * 50, 180, 360 + i * 50, 380])
  const { calcolo, controllo } = riservaSpigoli([...centro, ...bordo], size)
  assert.deepEqual(calcolo, centro)
  assert.deepEqual(controllo, bordo)
  assert.deepEqual(riservaSpigoli(bordo, size).calcolo, bordo)
  const valuta = x => verificaSpigoli({ pose: [x, 3, 18, 0, 0], fov: 50 }, size, controllo, citta)
  assert.equal(valuta(6).stato, 'compatibile')
  assert.equal(valuta(6.4).stato, 'discordante')
  assert.ok(valuta(6.4).scarti.every(s => Math.abs(s.dx1280 - .4 * focale / 18) < .01))
  citta.edifici[0].source = 'stima'
  assert.equal(valuta(6.4).stato, 'insufficiente')
})
