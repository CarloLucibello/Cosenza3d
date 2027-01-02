import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { resolveConfig } from 'vite'
import { city } from '../src/areas.ts'
import { coordinates, gpsText, readCoordinates } from '../src/site/gps.ts'
import { publicSite } from '../src/site/indirizzo.ts'
import { gameHref, photoHref, poseView, readView } from '../src/site/links.ts'

test('Fotografa e il gioco conservano la vista con percorsi relativi', () => {
  const view = poseView({ x: 75.6, y: 242.19, z: -36.5, heading: -20, pitch: 58 })
  const photo = new URL(photoHref({ reference: 'duomo_facciata', view }), 'https://example.org/cosenza/')
  assert.equal(photo.pathname, '/cosenza/fotografa.html')
  assert.equal(photo.searchParams.get('riferimento'), 'duomo_facciata')
  assert.deepEqual(readView(photo.searchParams), view)
  const game = new URL(gameHref(view, true), photo)
  assert.equal(game.pathname, '/cosenza/gioca.html')
  assert.ok(game.searchParams.has('piedi'))
  for (const input of ['', '1,2,3,4', '0,240,0,,0', 'NaN,240,0,180,0', '12000,240,0,180,0'])
    assert.equal(readView(new URLSearchParams({ view: input })), null)
})

test('dalla Mappa 3D Fotografa si apre sul luogo guardato e riporta alla camera di prima', () => {
  const camera = '-18,416,436,326,-16', luogo = '-77,416,346,326,-16'
  const foto = new URLSearchParams({ mappa3d: camera, etichette: '0', view: luogo })
  const mappa = new URL(gameHref(readView(foto), false, foto), 'https://example.org/cosenza/')
  assert.equal(mappa.pathname, '/cosenza/gioca.html')
  assert.deepEqual(Object.fromEntries(mappa.searchParams), { mappa3d: camera, etichette: '0' })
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
  assert.equal(images.length, 7)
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
