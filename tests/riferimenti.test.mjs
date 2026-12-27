import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { catalogo, copertura, indice, scarica, verifica } from '../scripts/riferimenti.mjs'

test('il catalogo usa sagome del gioco e genera l’indice pubblicato', () => {
  const path = new URL('../docs/riferimenti/indice.md', import.meta.url)
  assert.equal(indice(catalogo()), readFileSync(path, 'utf8'), 'Esegui npm run riferimenti')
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
  assert.throws(() => check({ foto: [{ ...photo, id: '../altro' }] }), /altro/)
  assert.throws(() => check({ luoghi: { casa: { ...place, sagome: ['assente'] } } }), /sagoma/)
  const part = { ...place, sagome: [shape + ':1'] }
  for (const luoghi of [{ casa: place, ala: part }, { ala: part, casa: place }])
    assert.throws(() => verifica([{ ...zone, luoghi }], new Set([shape, shape + ':1'])), /già conteggiata/)
  assert.throws(() => check({ luoghi: { casa: { ...place, gioco: [501, 240, 0, 0, 0] } } }), /gioco/)
})

test('lo scaricamento verifica il contenuto e preserva le copie locali', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'cosenza3d-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, zone.id, photo.id + '.jpg')
  const download = () => scarica([zone], photo.id, dir)
  const request = t.mock.method(globalThis, 'fetch', async () => new Response('foto'))
  request.mock.mockImplementationOnce(async () => new Response('errore'))
  await assert.rejects(download, /contenuto diverso/)
  assert.equal(existsSync(file), false)
  await download()
  await download()
  assert.equal(request.mock.callCount(), 2)
  writeFileSync(file, 'diversa')
  await assert.rejects(download, /contenuto diverso/)
  assert.equal(readFileSync(file, 'utf8'), 'diversa')
})
