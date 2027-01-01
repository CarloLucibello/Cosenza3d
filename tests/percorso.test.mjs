import { test } from 'node:test'
import assert from 'node:assert/strict'
import { legacyAtlasHref, legacyPhotoHref, photoHref, readReference } from '../src/site/links.ts'
import { readLegacyReport } from '../src/site/bozza.ts'

const view = [75.6, 242.19, -36.5, -20, 58]

test('Fotografa si apre sul luogo e sulla vista, con percorsi relativi', () => {
  assert.equal(photoHref(), './fotografa.html')
  assert.equal(photoHref({ reference: 'citta-2000_negozi-g22' }), './fotografa.html?riferimento=citta-2000_negozi-g22')
  const target = new URL(photoHref({ reference: 'settore-d1', view }), 'https://example.org/cosenza/')
  assert.equal(target.pathname, '/cosenza/fotografa.html')
  assert.equal(target.searchParams.get('riferimento'), 'settore-d1')
  assert.equal(target.searchParams.get('view'), view.join(','))
})

test('i vecchi link ad atlante, settore e punto di scatto atterrano sulla mappa di Fotografa', () => {
  assert.equal(legacyAtlasHref('?luogo=duomo_facciata&settore=c4'), './fotografa.html?riferimento=duomo_facciata')
  assert.equal(legacyAtlasHref('?settore=f3&scatto=bilotti-da-sud'), './fotografa.html?riferimento=settore-f3&scatto=bilotti-da-sud')
  assert.equal(legacyAtlasHref('?luogo=NON%20VALIDO&settore=d1'), './fotografa.html?riferimento=settore-d1')
  assert.equal(legacyAtlasHref('?scatto=https%3A%2F%2Fexample.org&settore=ignoto'), './fotografa.html')
})

test('gli indirizzi di Segnala per le foto rimandano a Fotografa e tengono solo riferimento e vista validi', () => {
  const kept = new URL(legacyPhotoHref('?tipo=foto&luogo=Altro&piedi&riferimento=duomo_facciata&view=' + view.join(',')), 'https://example.org/')
  assert.deepEqual([...kept.searchParams.keys()].sort(), ['riferimento', 'view'])
  assert.equal(legacyPhotoHref('?rilievo&riferimento=settore-d1'), './fotografa.html?riferimento=settore-d1')
  assert.equal(legacyPhotoHref('?rilievo&riferimento=NON%20VALIDO&view=1,2,3'), './fotografa.html')
  assert.equal(legacyPhotoHref('?tipo=foto&view=99999,0,0,0,0'), './fotografa.html')
  assert.equal(legacyPhotoHref('?tipo=tecnico&luogo=Altro'), null)
  assert.equal(legacyPhotoHref(''), null)
  assert.equal(readReference(new URLSearchParams({ riferimento: 'a'.repeat(141) })), null)
})

test('la bozza di testo del vecchio modulo resta scaricabile dalla sessione', () => {
  const store = new Map()
  globalThis.sessionStorage = { getItem: key => store.get(key) ?? null }
  try {
    assert.equal(readLegacyReport(), null)
    const draft = { query: 'tipo=tecnico', place: 'Via', description: 'Testo', source: 'https://example.org/' }
    store.set('cosenza3d-bozza', JSON.stringify(draft))
    assert.equal(readLegacyReport(), 'Via\n\nTesto\n\nhttps://example.org/')
    assert.ok(store.has('cosenza3d-bozza'))
    store.set('cosenza3d-bozza', 'non json')
    assert.equal(readLegacyReport(), null)
  } finally {
    delete globalThis.sessionStorage
  }
})
