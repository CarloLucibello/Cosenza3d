import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { concordanza, impostaRicerca } from '../scripts/posa/ritrova.mjs'

test('riesce ad affiancare i riscontri e respinge quelli discordi', () => {
  const [unico, concorde, discorde, assente] = concordanza([
    { foto: 'a', punti: [{ nome: 'unico', pixel: [2, 4] }, { nome: 'concorde', pixel: [10, 4] }, { nome: 'discorde', pixel: [2, 3] }] },
    { foto: 'b', punti: [{ nome: 'concorde', pixel: [24, 4] }, { nome: 'discorde', pixel: [23, 3] }, { nome: 'assente', motivo: 'punto fuori foto' }] },
  ], [2560, 1920])
  assert.deepEqual(unico.pixel, [2, 4])
  assert.equal(unico.scartoPx1280, null)
  assert.deepEqual(concorde.pixel, [17, 4])
  assert.equal(concorde.scartoPx1280, 7)
  assert.equal(discorde.pixel, undefined)
  assert.equal(discorde.motivo, 'foto discordi')
  assert.equal(assente.riscontri[0].motivo, 'punto fuori foto')
})

test('la ricerca riceve soltanto le foto e i punti di lavoro', () => {
  const caso = JSON.parse(readFileSync(new URL('../docs/verifica-fronti/isolati/piazza-bruzi.json', import.meta.url), 'utf8'))
  const [ricevente, , sorgente] = caso.foto
  const verifica = { nome: 'gronda di verifica aggiuntiva', uso: 'verifica', pixel: { [sorgente.id]: [15, 20] } }
  caso.punti.push(verifica)
  const gronda = caso.fronti.find(f => f.foto === sorgente.id && f.scala).scala.pixel
  const r = impostaRicerca(caso, ricevente.id, `${ricevente.id},${sorgente.id}`)
  assert.deepEqual(r.destinazione, { id: ricevente.id, sha256: ricevente.sha256, size: ricevente.size })
  assert.deepEqual(r.ignorate, [{ foto: ricevente.id, motivo: 'stesso scatto' }])
  assert.equal(r.riferimenti.length, 1)
  const [fonte] = r.riferimenti
  assert.equal(fonte.id, sorgente.id)
  assert(!fonte.punti.some(p => p.nome === verifica.nome))
  assert.deepEqual(fonte.esclusi, [[[15, 20], [15, 20]], gronda])
  assert.throws(() => impostaRicerca(caso, caso.controllo[0]), /Foto riservata/)
  assert.throws(() => impostaRicerca(caso, ricevente.id, caso.controllo[0]), /Foto riservata/)
  caso.controllo.push('castello-in-controluce')
  assert.throws(() => impostaRicerca(caso, 'ricognizione-spuntidiviaggio-castello-sul-colle'), /Foto riservata/)
})
