import test from 'node:test'
import assert from 'node:assert/strict'
import { mappaFoto, vieSullaMappa } from '../scripts/mappa-foto.mjs'
import { coperturaPubblica } from '../scripts/copertura-raccolta.mjs'
import { catalogo, copertura } from '../scripts/riferimenti.mjs'
import { quality } from '../src/site/fotocamera.ts'
import { collectionCounts, photoCatalogue } from '../src/site/catalogo-foto.ts'
import { missingText, photoCoverage, refersToOneBuilding, whereIs } from '../src/site/luogo.ts'
import { bytes, cameraAngles, groupGallery, nextShot, regroup, shotMetadata, streetStep } from '../src/site/serie.ts'

const gps = { latitude: 39.30224, longitude: 16.25223 }
const near = { ...gps, latitude: gps.latitude + .000027 }
const far = { ...gps, latitude: gps.latitude + .003 }
const shot = id => ({ id, fingerprint: id })
const photo = (time, point = null, date = '2026-03-08') => ({
  original: { size: 2 }, review: { size: 1 }, date: time ? date : '',
  localTime: time && date + 'T' + time, gps: point, direction: null, north: '', width: 640, height: 480,
})

test('la galleria separa ora, luogo e scatti senza data mantenendo l’ordine fra questi ultimi', () => {
  const photos = new Map([
    ['b', photo('10:07:08', near)], ['e', photo('')], ['a', photo('10:07:04', gps)],
    ['d', photo('10:11:17', far)], ['c', photo('10:11:16', gps)], ['f', photo('')],
  ])
  const groups = groupGallery([...photos.keys()].map(shot), photos)
  assert.deepEqual(groups.map(g => g.shots.map(s => s.id)), [['a', 'b'], ['c'], ['d'], ['e', 'f']])
  const meta = shotMetadata(groups[3], photos)
  assert.equal(meta[0].scattata_il, undefined)
  assert.equal(meta[0].latitudine, undefined)
  assert.equal(meta[0].istante, undefined)
  assert.equal(shotMetadata(groups[0], photos)[0].gps_origine, 'foto')
})

test('dieci foto senza GPS a un minuto l’una dall’altra restano una serie, il giorno o gli spostamenti la dividono', () => {
  const minute = i => '10:' + String(i).padStart(2, '0') + ':00'
  const photos = new Map(Array.from({ length: 10 }, (_, i) => [String(i), photo(minute(i))]))
  assert.equal(groupGallery([...photos.keys()].map(shot), photos).length, 1)
  photos.set('next', photo(minute(11), null, '2026-03-09'))
  photos.set('late', photo('14:00:00'))
  assert.deepEqual(groupGallery([...photos.keys()].map(shot), photos).map(g => g.shots.length), [10, 1, 1])
})

test('un file solo vale una volta nel limite del volume', () => {
  const file = { size: 5 }
  assert.equal(bytes({ original: file, review: file }), 5)
  assert.equal(bytes({ original: file, review: { size: 2 } }), 7)
})

test('ogni ottava foto è riservata dopo il riordino, con precisione e inclinazione dello scatto', () => {
  const shots = Array.from({ length: 17 }, (_, i) => ({ ...shot(String(i)), accuracy: 3, pitch: 10 }))
  const photos = new Map(shots.map(s => [s.id, photo('10:00:00', gps)]))
  const output = shotMetadata({ mode: 'strada', shots }, photos)
  assert.deepEqual(output.filter(s => s.ruolo === 'verifica').map(s => s.id), ['7', '15'])
  assert.ok(shotMetadata({ mode: 'strada', checkOnly: true, shots }, photos).every(s => s.ruolo === 'verifica'))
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

const atlas = mappaFoto()
const catalog = catalogo()
const accepted = id => Object.keys(coperturaPubblica({ [id]: 1 }, catalog)).length === 1

test('riferimenti e settori della mappa sono quelli accettati dalla raccolta', () => {
  assert.ok(atlas.places.length > 200 && atlas.sectors.length === 124)
  for (const { id } of atlas.places) assert.ok(/^[a-z0-9_-]{1,140}$/.test(id) && accepted(id), id)
  for (const { key } of atlas.sectors) assert.ok(accepted('settore-' + key), key)
})

test('una via richiesta ha tracciato e limiti, un nome sconosciuto si ignora', () => {
  const vie = vieSullaMappa(['Via Popilia', 'Via Inesistente'])
  assert.deepEqual(vie.map(v => v.nome), ['Via Popilia'])
  const [{ path, bounds: [x0, z0, x1, z1] }] = vie
  assert.match(path, /^M-?[\d.]+,-?[\d.]+L/)
  assert.ok(x0 < x1 && z1 - z0 > 500)
})

test('la mappa distingue le viste del catalogo, la posizione indicativa e la copertura da censire', () => {
  const entries = catalog.filter(z => z.id !== 'atlante').flatMap(copertura)
  const byId = new Map(entries.map(p => [p.id, p]))
  const levels = new Set([photoCoverage()])
  for (const place of atlas.places) {
    const p = byId.get(place.id)
    const views = Number(p.views.frontale.length > 0) + Number(p.views.scorcio.length > 0)
    const coverage = p.puntoIndicativo ? 'indicativa' : views === 0 ? 'nessuna'
      : p.tipo === 'isolato' && views === 1 ? 'parziale' : 'base'
    assert.equal(photoCoverage(place), coverage, place.id)
    levels.add(coverage)
  }
  assert.deepEqual([...levels].sort(), ['base', 'ignota', 'indicativa', 'nessuna', 'parziale'])
  assert.ok(refersToOneBuilding({ edificio: 'E000001', sagome: ['p:1', 'q'] }))
  assert.ok(!refersToOneBuilding({ sagome: ['p:1', 'p:2'] }))
  assert.ok(!refersToOneBuilding({ edificio: 'E000001', sagome: ['p'], puntoIndicativo: true }))
  assert.match(missingText({ tipo: 'isolato', manca: 'scorcio' }), /scorcio/)
})

test('il catalogo completa le viste per soggetto senza attribuire la foto ai vicini o raddoppiare i conteggi', () => {
  const place = (id, sagome, manca = 'entrambe') => ({ id, tipo: 'isolato', punto: [0, 0], sagome, manca, fotoApprovate: 50 })
  const dati = {
    buildings: ['a:1', 'a:2', 'b', 'c', 'd'].map(id => [id, '', -1, -1, 1, 1]),
    sectors: [{ key: 'd1', x: 0, z: 0, width: 10, depth: 10, visteDaTerra: 1, fotoApprovate: 50 }],
    places: [{ ...place('via_a', ['a'], 'scorcio'), edificio: 'E000001' }, place('via_bc', ['b', 'c']), { ...place('via_chiesa', []), tipo: 'luogo' },
      { ...place('via_incerta', ['d']), puntoIndicativo: true }],
  }
  const conteggi = { 'edificio-a:2': { scorcio: 1 }, via_a: { frontale: 2 }, 'edificio-b': { scorcio: 2, dettaglio: 1 },
    via_chiesa: { scorcio: 1 }, via_incerta: { frontale: 2, scorcio: 1 }, 'settore-d1': { alto: 4, frontale: 1, incerta: 1 },
    'edificio-inesistente': { scorcio: 1 }, privato: { frontale: 2 } }
  const { byBuilding, places, sectors: [s] } = photoCatalogue(dati, collectionCounts(conteggi))
  assert.equal(photoCoverage(byBuilding.get('a:1')), 'base')
  assert.equal(byBuilding.get('a:2').fotoApprovate, 3)
  assert.deepEqual(byBuilding.get('a:2').visteApprovate, { scorcio: 1, frontale: 2 })
  assert.equal(byBuilding.get('b').manca, 'frontale')
  assert.equal(photoCoverage(byBuilding.get('c')), 'ignota')
  assert.equal(photoCoverage(byBuilding.get('d')), 'ignota')
  assert.deepEqual(places.map(photoCoverage), ['base', 'nessuna', 'base', 'indicativa', 'parziale'])
  assert.equal(whereIs({ places, sectors: [s] }, { building: 'b' }).riferimento, 'via_bc')
  assert.deepEqual([s.fotoApprovate, s.visteDaTerra], [13, 8])
  assert.deepEqual([dati.places[0].manca, dati.sectors[0].fotoApprovate], ['scorcio', 50])
  assert.equal(photoCatalogue(dati, {}).sectors[0].fotoApprovate, 0)
  assert.equal(photoCatalogue(dati, null).sectors[0].fotoApprovate, 50)
  for (const bad of [null, [], { via_a: 1 }, { via_a: { gps: 1 } }, { a: { frontale: -1 } }, { a: { incerta: 1.5 } }])
    assert.equal(collectionCounts(bad), null)
})

test('i vecchi conteggi senza classificazione restano distinti dalle viste e le fonti pubbliche conservano i crediti', () => {
  const id = 'citta-2000_negozi-g22', snapshot = { [id]: 2, 'settore-d1': 1, 'soggetto-privato': 9 }
  const { places, sectors, scatti } = mappaFoto(snapshot)
  const g22 = places.find(p => p.id === id)
  assert.equal(g22.fotoApprovate, 2)
  assert.equal(photoCoverage(g22), 'nessuna')
  assert.equal(sectors.find(s => s.key === 'd1').fotoApprovate, 3)
  assert.ok(!places.some(p => p.id === 'soggetto-privato'))
  assert.throws(() => coperturaPubblica({ [id]: { gps: [39, 16] } }, catalog), /conteggi/)
  const photos = catalog.filter(z => z.id !== 'atlante').flatMap(z => z.foto)
  for (const p of photos.filter(p => p.scatto)) assert.deepEqual(scatti[p.id], p.scatto.punto)
  assert.ok(g22.fonti.some(p => p.kind === 'alto'))
  for (const { fonti } of places) for (const source of fonti) {
    assert.equal(new URL(source.url).protocol, 'https:')
    assert.ok('licenza' in source && 'autore' in source && !('path' in source) && !('sha256' in source))
  }
})

test('la serie ha il luogo che contiene l’edificio, altrimenti il settore, e il testo non nomina l’edificio', () => {
  const place = (id, sagome, punto = null) => ({ id, nome: 'Luogo ' + id, tipo: 'isolato', punto, sagome, manca: null, nota: '' })
  const places = [place('grande', ['x1', 'x2', 'x3']), place('piccolo', ['x1']), place('indirizzo', ['x1:2', 'x4']), place('senza', [], [100, 100])]
  const sectors = [{ key: 'f5', nome: 'F5 · Via Roma', x: 0, z: 0, width: 400, depth: 400 }]
  const atlante = { places, sectors }
  assert.equal(whereIs(atlante, { building: 'x1:1' }).riferimento, 'piccolo')
  assert.equal(whereIs(atlante, { building: 'x1:2' }).riferimento, 'piccolo')
  assert.equal(whereIs(atlante, { building: 'x1:2', hint: 'indirizzo' }).riferimento, 'indirizzo')
  assert.equal(whereIs(atlante, { building: 'x9', point: { x: 90, z: 90 }, hint: 'indirizzo' }).riferimento, 'settore-f5')
  assert.deepEqual(whereIs(atlante, { point: { x: 110, z: 100 }, hint: 'senza' }), { riferimento: 'senza', luogo: 'Luogo senza' })
  assert.deepEqual(whereIs(atlante, { point: { x: 150, z: 100 }, hint: 'senza' }), { riferimento: 'settore-f5', luogo: 'Via Roma' })
  assert.deepEqual(whereIs(atlante, { point: { x: 900, z: 0 } }), { riferimento: undefined, luogo: 'Cosenza' })
  assert.equal(whereIs({ places: [place('lungo', ['x1'])].map(p => ({ ...p, nome: 'N'.repeat(200) })), sectors }, { building: 'x1' }).luogo.length, 160)
  for (const p of atlas.places.filter(p => p.sagome.length)) {
    const found = whereIs(atlas, { building: p.sagome[0], hint: p.id })
    assert.equal(found.riferimento, p.id)
    assert.equal(found.luogo, p.nome.slice(0, 160))
    assert.ok(accepted(found.riferimento))
  }
  for (const s of atlas.sectors) {
    const found = whereIs(atlas, { point: { x: s.x, z: s.z } })
    assert.equal(found.riferimento, 'settore-' + s.key)
    assert.ok(accepted(found.riferimento) && !found.luogo.startsWith(s.key.toUpperCase()))
  }
})

test('una foto che spezza una serie non ne raddoppia l’identificativo', () => {
  const photos = new Map([['a', photo('10:00:00', gps)], ['b', photo('10:02:00', gps)], ['c', photo('10:01:00', far)]])
  const previous = [{ id: 'serie', mode: 'galleria', building: 'palazzo', shots: [shot('a'), shot('b')] }]
  const groups = regroup(previous, shot('c'), photos)
  assert.deepEqual(groups.map(g => g.shots.map(s => s.id)), [['a'], ['c'], ['b']])
  assert.equal(new Set(groups.map(g => g.id)).size, 3)
  assert.deepEqual(groups.map(g => g.building), ['palazzo', undefined, 'palazzo'])
})
