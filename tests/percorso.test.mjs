import { test } from 'node:test'
import assert from 'node:assert/strict'
import { legacyPhotoHref, photoHref, readReference, reportHref } from '../src/site/links.ts'
import { hasDraft, saveDraft, takeDraft } from '../src/site/bozza.ts'

const view = [75.6, 242.19, -36.5, -20, 58]

test('Fotografa si apre sul luogo e sulla vista, con percorsi relativi', () => {
  assert.equal(photoHref(), './fotografa.html')
  assert.equal(photoHref({ reference: 'citta-2000_negozi-g22' }), './fotografa.html?riferimento=citta-2000_negozi-g22')
  const target = new URL(photoHref({ reference: 'settore-d1', view }), 'https://example.org/cosenza/')
  assert.equal(target.pathname, '/cosenza/fotografa.html')
  assert.equal(target.searchParams.get('riferimento'), 'settore-d1')
  assert.equal(target.searchParams.get('view'), view.join(','))
  assert.equal(new URL(reportHref({ name: 'G22', reference: 'g22' }), target).searchParams.get('tipo'), 'ricostruzione')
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

test('la bozza di testo vive nella sessione e si ritira una volta sola', () => {
  const store = new Map()
  globalThis.sessionStorage = {
    getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: key => store.delete(key),
  }
  assert.equal(hasDraft(), false)
  const draft = { query: 'tipo=tecnico', kind: 'tecnico', place: 'Via', description: 'Testo', source: '', attempt: { id: 'x', user: null, payload: '{}' } }
  saveDraft(draft)
  assert.equal(hasDraft(), true)
  assert.deepEqual(takeDraft(), draft)
  assert.equal(hasDraft(), false)
  assert.equal(takeDraft(), null)
  store.set('cosenza3d-bozza', 'non json')
  assert.equal(takeDraft(), null)
  assert.equal(hasDraft(), false)
  delete globalThis.sessionStorage
})
