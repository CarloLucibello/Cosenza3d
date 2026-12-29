import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { catalogo, copertura, indice, mappa, scarica, verifica } from '../scripts/riferimenti.mjs'
import { griglia, settore } from '../scripts/settori.mjs'
import { render } from '../scripts/galleria.mjs'
import { aggiorna, leggiCoppie, markdown, seleziona } from '../scripts/confronti.mjs'

test('il catalogo usa sagome del gioco e genera indice e atlante pubblicati', () => {
  const zones = catalogo()
  for (const [file, generate] of [['indice.md', indice], ['atlante/README.md', mappa]]) {
    const path = new URL('../docs/riferimenti/' + file, import.meta.url)
    assert.equal(generate(zones), readFileSync(path, 'utf8'), 'Esegui npm run riferimenti')
  }
  for (const z of zones) {
    for (const place of copertura(z)) assert.ok(place.shots.length, place.id)
  }
})

test('le schermate Street View non sono nel catalogo né nei confronti attivi', () => {
  const vietate = new Set([
    'qc-286057',
    'torri-negozi', 'torri-incrocio', 'torri-viale', 'torri-logge', 'torri-retro', 'torri-podio', 'torri-cantiere',
    'ricognizione-torri-stadi-01-orig', 'ricognizione-torri-stadi-02-orig',
  ])
  const ids = catalogo().flatMap(z => z.foto.map(f => f.id))
  assert.deepEqual(ids.filter(id => vietate.has(id)), [])
  const manifest = JSON.parse(readFileSync(new URL('../docs/riferimenti/confronti/issue-61.json', import.meta.url), 'utf8'))
  assert.deepEqual(manifest.filter(c => ['riforma-fronte', 'torri-stadi'].includes(c.id)), [])
  const scheda = JSON.parse(readFileSync(new URL('../docs/riferimenti/facciate/riforma-est.json', import.meta.url), 'utf8'))
  assert.ok(scheda.aperture.every(a => !a.foto.includes('qc-286057')))
})

test('si aggiorna una coppia fotografica dal manifesto senza riscrivere il resto dell’issue', () => {
  const coppie = leggiCoppie()
  const selected = seleziona(coppie, ['duomo-portale', 'casali-stazione'])
  const [duomo] = selected
  const base = 'https://github.com/esempio/cosenza/blob/prima/docs/volo'
  const nuovo = base.replace('/prima/', '/dopo/')
  const text = 'Introduzione\n\n' + markdown(selected, base) + '\nNota finale\n'
  const revised = aggiorna(text, [duomo], nuovo)
  assert.equal(revised, text.replace(`${base}/duomo-portale.jpg`, `${nuovo}/duomo-portale.jpg`))
  assert.match(revised, /casali-stazione\.jpg\?raw=true/)
  assert.throws(() => seleziona(coppie, ['inesistente']), /sconosciuta/)
  assert.throws(() => aggiorna(markdown([duomo], base), selected, nuovo), /casali-stazione/)
})

test('la griglia copre i bordi della città e conta le foto una volta per settore', () => {
  assert.equal(settore([-3120, -2760]), 'a1')
  assert.equal(settore([500, 500]), 'h7')
  assert.equal(settore([500, -2760]), 'h1')
  assert.equal(settore([-3120, 500]), 'a7')
  assert.equal(settore([500, 501]), null)
  // The north, the east and Rende have grids of their own: the first 56 sectors never move.
  assert.equal(settore([-2000, -4300]), 'i1')
  assert.equal(settore([500, -2761]), 'n4')
  assert.equal(settore([-2001, -3000]), null)
  assert.equal(settore([501, -1100]), 'o1')
  assert.equal(settore([1400, 500]), 'p4')
  assert.equal(settore([501, -1101]), null)
  assert.equal(settore([-2400, -6700]), 'q1')
  assert.equal(settore([99, -4301]), 'v6')
  assert.equal(settore([101, -4301]), null)
  const shots = [
    { id: 'fronte', kind: 'frontale' }, { id: 'lato', kind: 'scorcio' },
    { id: 'tetto', kind: 'alto' }, { id: 'porta', kind: 'dettaglio' },
    { id: 'ieri', kind: 'frontale', storica: true },
  ]
  const cells = griglia([
    { punto: [-3110, -2700], shots }, { punto: [-3000, -2690], shots },
    { punto: [500, 500], shots: shots.slice(1) }, { shots },
    { punto: [-3110, -2350], puntoIndicativo: true, shots: [{ id: 'via', kind: 'frontale' }] },
  ])
  assert.equal(cells.length, 124)
  for (const c of cells) assert.equal(settore([c.x, c.z]), c.key)
  assert.equal(cells[0].places.length, 3)
  assert.deepEqual([...cells[0].ground], ['fronte', 'lato'])
  assert.deepEqual([...cells[55].ground], ['lato'])
  assert.equal(cells.flatMap(c => c.places).length, 4)
})

test('una galleria parziale collega fra loro solo i luoghi e i settori scaricati', () => {
  const shots = [{ ...photo, kind: 'frontale', path: 'a.jpg', date: '2024' }]
  const house = { ...place, punto: [100, 100], id: 'corso_casa', shots }
  const block = { ...house, id: 'atlante_h7', key: 'h7', nome: 'H7', shots: [{ ...shots[0], kind: 'alto' }] }
  const subjects = { id: 'corso', name: 'Corso', places: [house] }
  const atlas = { id: 'atlante', name: 'Atlante', places: [block] }
  assert.doesNotMatch(render([subjects], 1), /#atlante_/)
  const html = render([subjects, atlas], 2)
  assert.match(html, /href="#atlante_h7"/)
  assert.match(html, /Nel settore<\/h3><a href="#corso_casa"/)
  assert.doesNotMatch(html, /#atlante_a1/)
})

test('una foto può mostrare due isolati, le viste storiche e dall’alto non completano la coppia', () => {
  const zone = {
    luoghi: { a: {}, b: {} },
    foto: [
      { viste: { a: 'frontale', b: 'scorcio' } },
      { viste: { a: 'scorcio', b: 'alto' } },
      { viste: { b: 'frontale' }, storica: true },
      { viste: { b: 'dettaglio' } },
    ],
  }
  const [a, b] = copertura(zone)
  assert.equal(a.completo, true)
  assert.equal(b.completo, false)
  assert.deepEqual(b.views.alto, [zone.foto[1]])
  assert.equal(b.views.frontale.length, 0)
})

const shape = 'abc-0'
const place = { nome: 'Palazzo', tipo: 'isolato', sagome: [shape], gioco: [-100, 240, -100, 150, 5], sopralluogo: 'Verificare il retro.' }
const photo = {
  id: 'fronte', viste: { casa: 'frontale' }, direzione: 'Verso sud.', data: '2024-02-29', tipoData: 'scatto',
  autore: null, licenza: null, fonte: 'Archivio', url: 'https://example.org/', immagine: 'https://example.org/1.jpg',
  sha256: createHash('sha256').update('foto').digest('hex'), nota: 'Si vede il tetto.',
}
const zone = { id: 'corso', zona: 'Corso', scheda: 'corso-nord', verifica: '2026-01-01', luoghi: { casa: place }, foto: [photo] }

test('controlli su date, riferimenti, duplicati e percorsi', () => {
  const check = changes => verifica([{ ...zone, ...changes }], new Set([shape]))
  check({})
  check({ foto: [{ ...photo, data: null, tipoData: 'ignota' }] })
  assert.throws(() => check({ foto: [{ ...photo, data: '2025-02-29' }] }), /data/)
  assert.throws(() => check({ foto: [{ ...photo, viste: { ignoto: 'alto' } }] }), /ignoto/)
  assert.throws(() => check({ foto: [photo, { ...photo, id: 'copia', immagine: 'https://example.org/2.jpg' }] }), /sha256/)
  assert.throws(() => check({ foto: [{ ...photo, sha256: '7111c0df9c87c031eaa02b846b4e599f5865d5eb21c8c14a87fbc60161555214' }] }), /Street View/)
  assert.throws(() => check({ foto: [{ ...photo, id: '../altro' }] }), /altro/)
  assert.throws(() => check({ luoghi: { casa: { ...place, sagome: ['assente'] } } }), /sagoma/)
  const part = { ...place, sagome: [shape + ':1'] }
  for (const luoghi of [{ casa: place, ala: part }, { ala: part, casa: place }])
    assert.throws(() => verifica([{ ...zone, luoghi }], new Set([shape, shape + ':1'])), /già conteggiata/)
  assert.throws(() => check({ luoghi: { casa: { ...place, gioco: [1401, 240, 0, 0, 0] } } }), /gioco/)
  assert.throws(() => check({ luoghi: { casa: { ...place, punto: [0, -6800] } } }), /punto/)
  assert.throws(() => check({ luoghi: { casa: { ...place, tipo: 'luogo', puntoIndicativo: true } } }), /punto indicativo/)
  check({ foto: [{ ...photo, scatto: { punto: [100, 100] } }] })
  assert.throws(() => check({ foto: [{ ...photo, scatto: { punto: [0, -6800] } }] }), /punto di scatto/)
  assert.throws(() => check({ foto: [{ ...photo, scatto: { punto: [100, 100], azimut: 360 } }] }), /azimut di scatto/)
})

test('lo scaricamento verifica il contenuto e preserva le copie locali', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'cosenza3d-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, zone.id, photo.id + '.jpg')
  const located = { ...zone, luoghi: { casa: { ...place, punto: [100, 100] } } }
  const download = () => scarica([located], photo.id, dir)
  const request = t.mock.method(globalThis, 'fetch', async () => new Response('foto'))
  request.mock.mockImplementationOnce(async () => new Response('errore'))
  await assert.rejects(download, /contenuto diverso/)
  assert.equal(existsSync(file), false)
  await assert.rejects(scarica([located], 'A1', dir), /Nessuna foto/)
  await scarica([located], 'H7', dir)
  await download()
  assert.equal(request.mock.callCount(), 2)
  writeFileSync(file, 'diversa')
  await assert.rejects(download, /contenuto diverso/)
  assert.equal(readFileSync(file, 'utf8'), 'diversa')
})
