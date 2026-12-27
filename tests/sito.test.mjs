import { test } from 'node:test'
import assert from 'node:assert/strict'
import { atlanteWeb } from '../scripts/atlante-web.mjs'
import { coperturaPubblica } from '../scripts/copertura-raccolta.mjs'
import { catalogo, copertura } from '../scripts/riferimenti.mjs'
import { griglia, settore } from '../scripts/settori.mjs'
import { coordinates, gpsText, readCoordinates } from '../src/site/gps.ts'
import { gameHref, poseView, readView, reportHref } from '../src/site/links.ts'

test('l’atlante del sito usa la copertura del catalogo, le sagome e i riferimenti pubblici', () => {
  const data = atlanteWeb({ 'citta-2000_negozi-g22': 2, 'settore-d1': 1, 'soggetto-privato': 9 })
  const catalog = catalogo()
  const places = catalog.filter(z => z.id !== 'atlante').flatMap(copertura)
  const cells = griglia(places)
  assert.equal(Object.keys(data.photos).length, catalog.flatMap(z => z.foto).length)
  assert.deepEqual(data.cells.map(c => [c.key, c.ground, c.places]), cells.map(c => [c.key, c.ground.size, c.places.map(p => p.id)]))
  const shots = data.cells.flatMap(cell => cell.scatti)
  assert.deepEqual(shots.map(shot => shot.id).sort(), catalog.flatMap(z => z.foto.filter(p => p.scatto).map(p => p.id)).sort())
  for (const cell of data.cells) for (const shot of cell.scatti) assert.equal(settore(shot.punto), cell.key)
  const castleShot = shots.find(shot => shot.id === 'calatrava-castello')
  assert.equal(settore(castleShot.punto), 'g7')
  assert.equal(castleShot.azimut, null)
  const bridgeSubjects = data.cells.find(c => c.key === 'h4').places.map(id => data.places.find(p => p.id === id))
  assert.ok(bridgeSubjects.some(p => p.shots.some(s => s.id === castleShot.id)))
  assert.equal(data.places.filter(p => p.tipo === 'isolato' && p.outline).length, places.filter(p => p.tipo === 'isolato').length)
  const g22 = data.places.find(p => p.id === 'citta-2000_negozi-g22')
  assert.ok(g22.punto && g22.outline && data.cells.some(c => c.places.includes(g22.id)))
  assert.equal(g22.counts.frontale + g22.counts.scorcio, 0)
  assert.equal(g22.fotoApprovate, 2)
  assert.equal(data.cells.find(c => c.key === 'd1').fotoApprovate, 3)
  assert.doesNotMatch(JSON.stringify(data), /soggetto-privato/)
  assert.throws(() => coperturaPubblica({ 'citta-2000_negozi-g22': { gps: [39, 16] } }, catalog), /conteggi/)
  assert.ok(g22.counts.alto > 0)
  assert.ok(data.places.some(p => p.punto === null && p.shots.length))
  for (const p of data.places) for (const ref of p.shots) assert.ok(data.photos[ref.id])
  for (const p of Object.values(data.photos)) {
    assert.equal(new URL(p.url).protocol, 'https:')
    assert.equal(new URL(p.immagine).protocol, 'https:')
    assert.ok(!('sha256' in p) && !('path' in p))
  }
})

test('una segnalazione porta con sé la vista e la modalità, con percorsi relativi', () => {
  const view = poseView({ x: 75.6, y: 242.19, z: -36.5, heading: -20, pitch: 58 })
  const report = new URL(reportHref({ name: 'Piazza Duomo', view, walking: true, reference: 'duomo_facciata' }), 'https://example.org/cosenza/')
  assert.equal(report.pathname, '/cosenza/segnala.html')
  assert.equal(report.searchParams.get('luogo'), 'Piazza Duomo')
  assert.equal(report.searchParams.get('riferimento'), 'duomo_facciata')
  assert.ok(report.searchParams.has('piedi'))
  assert.deepEqual(readView(report.searchParams), view)
  assert.equal(new URL(gameHref(view, true), report).pathname, '/cosenza/gioca.html')
  for (const input of ['', '1,2,3,4', '0,240,0,,0', 'NaN,240,0,180,0', '1401,240,0,180,0'])
    assert.equal(readView(new URLSearchParams({ view: input })), null)
})

test('le coordinate di una foto si leggono in gradi decimali e senza GPS restano vuote', () => {
  const position = { latitude: 39.2931, longitude: 16.2562 }
  for (const input of ['39.2931, 16.2562', ' 39.2931 16.2562 ', '39.2931;16.2562', gpsText(position)])
    assert.deepEqual(readCoordinates(input), position)
  for (const input of ['', '39.2931', '39,2931, 16,2562', '91, 16', '39, 181', '0, 0', 'Piazza Bilotti'])
    assert.equal(readCoordinates(input), null)
  assert.equal(coordinates(undefined, 16.25), null)
  assert.equal(coordinates(NaN, 16.25), null)
})
