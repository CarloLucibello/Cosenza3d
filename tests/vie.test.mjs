import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'))
const vie = json('public/data/vie.json'), correzioni = json('scripts/vie_correzioni.json'), nomi = new Set(vie.map(v => v.nome))

test('I nomi delle vie sono unici e ogni tratto ha almeno due punti', () => {
  assert.equal(nomi.size, vie.length)
  for (const { nome, tratti } of vie) assert.ok(tratti.length && tratti.every(t => t.length > 1 && t.flat().every(Number.isFinite)), nome)
})

test('Le correzioni ai nomi sono applicate a vie.json', () => {
  for (const [osm, { nome, motivo }] of Object.entries(correzioni)) {
    assert.ok(motivo && (osm !== nome || motivo === 'targa'), osm)
    assert.ok(nomi.has(nome), nome)
    if (osm !== nome) assert.ok(!nomi.has(osm), osm)
  }
})

test('Le piazze disegnate come aree sono fra le vie', () => {
  for (const nome of ['Piazza Arenella', 'Piazza dei Valdesi', 'Piazza Tommaso Ortale']) assert.ok(nomi.has(nome), nome)
})
