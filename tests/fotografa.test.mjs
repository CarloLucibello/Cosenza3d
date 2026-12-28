import test from 'node:test'
import assert from 'node:assert/strict'
import { cameraAngles, groupGallery, nextShot, shotMetadata, streetStep } from '../src/site/serie.ts'
import { quality } from '../src/site/fotocamera.ts'

const gps = { latitude: 39.30224, longitude: 16.25223 }
const near = { ...gps, latitude: gps.latitude + .000027 }
const far = { ...gps, latitude: gps.latitude + .003 }
const shot = id => ({ id, fingerprint: id })
const photo = (time, point = null) => ({
  original: { size: 2 }, review: { size: 1 }, date: time ? '2026-03-08' : '',
  localTime: time && '2026-03-08T' + time, gps: point, direction: null, north: '', width: 640, height: 480,
})

test('la galleria separa ora, luogo e scatti senza data mantenendo l’ordine fra questi ultimi', () => {
  const photos = new Map([
    ['b', photo('10:07:08', near)], ['e', photo('')], ['a', photo('10:07:04', gps)],
    ['d', photo('10:08:17', far)], ['c', photo('10:08:16', gps)], ['f', photo('')],
  ])
  const groups = groupGallery([...photos.keys()].map(shot), photos)
  assert.deepEqual(groups.map(g => g.shots.map(s => s.id)), [['a', 'b'], ['c'], ['d'], ['e', 'f']])
  const meta = shotMetadata(groups[3], photos)
  assert.equal(meta[0].scattata_il, undefined)
  assert.equal(meta[0].latitudine, undefined)
  assert.equal(meta[0].istante, undefined)
  assert.equal(shotMetadata(groups[0], photos)[0].gps_origine, 'foto')
})

test('ogni ottava foto è riservata dopo il riordino, con precisione e inclinazione dello scatto', () => {
  const shots = Array.from({ length: 17 }, (_, i) => ({ ...shot(String(i)), accuracy: 3, pitch: 10 }))
  const photos = new Map(shots.map(s => [s.id, photo('10:00:00', gps)]))
  const output = shotMetadata({ mode: 'strada', shots }, photos)
  assert.deepEqual(output.filter(s => s.ruolo === 'verifica').map(s => s.id), ['7', '15'])
  assert.equal(output[0].gps_origine, 'attuale')
  assert.equal(output[0].gps_precisione, 3)
  assert.equal(output[0].inclinazione, 10)
})

test('il sensore relativo non inventa il nord e la fotocamera posteriore distingue alto e basso', () => {
  assert.equal(cameraAngles(120, 90, 0, false).direction, null)
  assert.equal(cameraAngles(0, 90, 0, true).direction, 0)
  assert.equal(cameraAngles(270, 90, 0, true).direction, 90)
  assert.equal(cameraAngles(null, 70, 0, false, 200).pitch, -20)
  assert.equal(cameraAngles(null, 100, 0, false, 200).direction, 200)
  assert.equal(cameraAngles(0, 0, 0, true).direction, null)
})

test('la guida tiene conto del passo, del tempo, della sosta e di un GPS poco preciso', () => {
  const last = { ...gps, accuracy: 4, speed: 1, timestamp: 7000 }
  const fix = { ...near, accuracy: 4, speed: 1, timestamp: 10000 }
  assert.equal(nextShot('strada', last, { ...fix, timestamp: 7000 }, 3000, 2.5), 'wait')
  assert.equal(nextShot('strada', last, { ...fix, timestamp: 7800 }, 9000, 2.5), 'fast')
  assert.equal(nextShot('strada', last, { ...fix, speed: 0 }, 3000, 2.5), 'wait')
  assert.equal(nextShot('strada', last, fix, 1000, 2.5), 'wait')
  assert.equal(nextShot('strada', last, fix, 3000, 2.5), 'capture')
  assert.equal(nextShot('strada', last, { ...fix, speed: 3 }, 3000, 2.5), 'fast')
  assert.equal(nextShot('strada', last, { ...fix, accuracy: 25 }, 3000, 2.5), 'manual')
  assert.equal(nextShot('palazzo', last, fix, 3000, 2.5), 'wait')
  assert.equal(nextShot('palazzo', last, { ...fix, speed: 0 }, 3000, 2.5), 'capture')
  assert.equal(nextShot('libera', last, fix, 3000, 2.5), 'manual')
  assert.deepEqual([streetStep(4), streetStep(8), streetStep(18)], [2, 2.72, 3])
  assert.match(quality(new Uint8Array(64), 8), /scura/)
  assert.match(quality(new Uint8Array(64).fill(100), 8), /dettagli/)
  assert.equal(quality(Uint8Array.from({ length: 64 }, (_, i) => i % 2 * 255), 8), undefined)
})
