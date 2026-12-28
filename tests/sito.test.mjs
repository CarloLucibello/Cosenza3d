import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { resolveConfig } from 'vite'
import { atlanteWeb } from '../scripts/atlante-web.mjs'
import { coperturaPubblica } from '../scripts/copertura-raccolta.mjs'
import { catalogo, copertura } from '../scripts/riferimenti.mjs'
import { griglia, settore } from '../scripts/settori.mjs'
import { city } from '../src/areas.ts'
import { coordinates, gpsText, readCoordinates } from '../src/site/gps.ts'
import { publicSite } from '../src/site/indirizzo.ts'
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

const text = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

// Union of the rectangles, in km², so that overlapping parts are not counted twice.
function areaKm2({ parts = [], ...whole }) {
  const rects = (parts.length ? parts : [whole]).map(r => [r.x - r.width / 2, r.x + r.width / 2, r.z - r.depth / 2, r.z + r.depth / 2])
  const xs = [...new Set(rects.flatMap(r => r.slice(0, 2)))].sort((a, b) => a - b)
  let total = 0
  for (let i = 1; i < xs.length; i++) {
    let covered = 0, end = -Infinity
    const strip = rects.filter(r => r[0] <= xs[i - 1] && r[1] >= xs[i]).sort((a, b) => a[2] - b[2])
    for (const r of strip) {
      covered += Math.max(0, r[3] - Math.max(r[2], end))
      end = Math.max(end, r[3])
    }
    total += covered * (xs[i] - xs[i - 1])
  }
  return total / 1e6
}

test('la home e il gioco dichiarano l’area esplorabile calcolata sui rettangoli della città', () => {
  const declared = (text('index.html') + text('src/hud.ts')).match(/(\d+,\d) km²/g)
  assert.equal(declared.length, 2)
  const expected = areaKm2(city).toFixed(1).replace('.', ',') + ' km²'
  assert.deepEqual(declared, [expected, expected])
})

test('le immagini della home sono leggere e, tranne la prima, si caricano solo quando servono', () => {
  const images = [...text('index.html').matchAll(/<img\b[^>]*>/g)].map(([tag]) => tag).filter(tag => !tag.includes('drone.svg'))
  assert.equal(images.length, 6)
  let bytes = 0
  for (const tag of images) {
    const src = tag.match(/src="([^"]+)"/)[1]
    bytes += statSync(new URL('..' + src, import.meta.url)).size
    assert.equal(/loading="lazy"/.test(tag), !tag.includes('fetchpriority="high"'), src)
  }
  assert.ok(bytes < 1e6, `Le immagini della home pesano ${(bytes / 1e6).toFixed(2)} MB`)
})

test('ogni pagina ha l’anteprima dei link con titolo e descrizione propri e un’immagine assoluta', async () => {
  const config = await resolveConfig({ logLevel: 'silent' }, 'build', 'production')
  const hook = config.plugins.find(plugin => plugin.name === 'anteprima-link').transformIndexHtml
  const pages = config.build.rollupOptions.input
  assert.ok(pages.includes('crediti.html'))
  for (const page of pages) {
    const source = text(page)
    const html = hook(source, { path: '/' + page })
    const tag = name => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1]
    assert.equal(tag('og:title'), source.match(/<title>([^<]+)<\/title>/)[1], page)
    assert.equal(tag('og:description'), source.match(/<meta\s+name="description"\s+content="([^"]+)"/)[1], page)
    assert.equal(tag('og:url'), publicSite + (page === 'index.html' ? '' : page), page)
    assert.equal(tag('og:image'), publicSite + 'anteprima.jpg', page)
    assert.deepEqual([tag('og:image:width'), tag('og:image:height')], ['1200', '630'], page)
    assert.ok(tag('og:image:alt'), page)
    assert.deepEqual([tag('og:type'), tag('og:site_name'), tag('og:locale'), tag('twitter:card')], ['website', 'Cosenza3d', 'it_IT', 'summary_large_image'], page)
    if (page !== 'crediti.html') assert.doesNotMatch(source, /data\/README\.txt/, page + ' rimanda alla pagina dei crediti')
  }
  assert.throws(() => hook('<html><head><title>Senza descrizione</title></head></html>', { path: '/x.html' }), /meta description/)
})

test('l’immagine dell’anteprima è un JPEG di 1200×630 sotto i 300 kB', () => {
  const file = readFileSync(new URL('../public/anteprima.jpg', import.meta.url))
  assert.ok(file.length < 300e3)
  let at = 2
  while (file[at + 1] !== 0xc0 && file[at + 1] !== 0xc2) at += 2 + file.readUInt16BE(at + 2)
  assert.deepEqual([file.readUInt16BE(at + 7), file.readUInt16BE(at + 5)], [1200, 630])
})

test('la pagina dei crediti elenca ogni fonte e ogni licenza del file tecnico dei dati', () => {
  const link = url => url.replace(/[.,]$/, '').replace(/\/$/, '')
  const urls = text('public/data/README.txt').match(/https?:\/\/[^\s;)]+/g).map(link)
  const credits = new Set(text('crediti.html').match(/https?:\/\/[^"\s<]+/g).map(link))
  assert.ok(urls.length > 20)
  assert.deepEqual(urls.filter(url => !credits.has(url)), [])
  assert.match(text('crediti.html'), /href="\.\/data\/README\.txt"/)
})
