import assert from 'node:assert/strict'
import test from 'node:test'
import { alberiPersi, chiudi, insieme, LAVORO, lavori, muriSvuotati } from '../scripts/raccolta/giro.mjs'

const nota = (testo, punto, ordine = 1, muro = null) => ({ codice: 'C3D-00000000', ordine, muro, nota: testo, punto })

test('Il giro parte da ciò che si vede di più e unisce le note dello stesso posto', () => {
  const lista = lavori([
    nota('insegne: una targa', [0, 0]), nota('volumi: una torre', [300, 0]), nota('volumi: un muro', [10, 5]), nota('suolo: lastre', [12, 0]),
    nota('volumi: un muro', [14, 5], 2), nota('arredo: un vaso', [900, 0]),
  ])
  assert.deepEqual(lista.map(l => l.cose.map(c => c.nota)), [['volumi: un muro', 'suolo: lastre', 'insegne: una targa'], ['volumi: una torre']])
  assert.equal(lista[0].cose[0].voci.length, 2)
  // A place with small things only waits.
  assert.ok(!lista.some(l => l.cose.some(c => c.nota.includes('vaso'))))
})

test('Un lavoro resta piccolo e due lavori insieme stanno in posti diversi', () => {
  const lista = lavori(Array.from({ length: 25 }, (_, i) => nota(`volumi: casa ${i}`, [i, 0], i + 1)))
  assert.ok(lista.length > 2 && lista.every(l => l.cose.length <= LAVORO.cose))
  assert.equal(insieme(lista, 3).length, 1)
  const lontani = lavori([nota('volumi: a', [0, 0]), nota('volumi: b', [LAVORO.distanti + 1, 0]), nota('volumi: c', [60, 0])])
  assert.deepEqual(insieme(lontani, 3).map(l => l.cose[0].nota), ['volumi: a', 'volumi: b'])
})

test('La prova trova gli alberi spariti e i muri che hanno perso aperture', () => {
  assert.deepEqual(alberiPersi([[0, 0, 8], [10, 0, 8]], [[.5, .5, 8]]), [[10, 0, 8]])
  const prima = { a: { 0: { ground: 'PG', rows: ['WB', 'WW'] }, 1: { rows: ['WW'] } } }
  assert.deepEqual(muriSvuotati(prima, { a: { 0: { ground: '..', rows: ['WB', 'W.'] }, 1: { rows: ['WWW'] } } }), ['a/0: da 6 a 3 aperture'])
  assert.deepEqual(muriSvuotati(prima, {}), [])
})

test('Gli esiti chiudono le note nel registro e le cose aperte restano', () => {
  const codice = 'C3D-00000000', letture = { [codice]: { 1: { 'x/0': 'manca: due balconi', altro: ['suolo: lastre', 'luci: una lampada'] }, 2: { altro: ['suolo: lastre'] } } }
  const cose = lavori([nota('due balconi', [0, 0], 1, 'x/0'), nota('suolo: lastre', [0, 0]), nota('suolo: lastre', [1, 0], 2), nota('luci: una lampada', [0, 1])])[0].cose
  assert.throws(() => chiudi(structuredClone(letture), cose, { 1: 'fatto', 2: 'fatto' }), /Cosa 3/)
  assert.throws(() => chiudi(structuredClone(letture), cose, { 1: 'fatto', 2: 'fatto', 3: 'aperta' }), /motivo/)
  const esiti = Object.fromEntries(cose.map((c, i) => [i + 1, c.nota.startsWith('luci') ? 'aperta: non si vede il muro' : 'fatto']))
  assert.deepEqual(chiudi(letture, cose, esiti), { fatto: 2, aperta: 1 })
  assert.deepEqual(letture, { [codice]: { 1: { 'x/0': 'letto', altro: ['luci: una lampada'] }, 2: { foto: 'concorda' } } })
  assert.throws(() => chiudi(letture, cose, esiti), /non è più nel registro/)
})
