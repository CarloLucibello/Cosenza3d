import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'))
const vie = json('public/data/vie.json'), correzioni = json('scripts/vie_correzioni.json')
const aggiunte = json('scripts/vie_aggiunte.json'), nomi = new Set(vie.map(v => v.nome))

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

test('Le vie aggiunte dallo stradario hanno un tracciato e sono in vie.json', () => {
  const punto = p => p.length === 2 && p.every(Number.isFinite)
  for (const [nome, { osm = [], tratti = [] }] of Object.entries(aggiunte)) {
    assert.ok(osm.length + tratti.length, nome)
    for (const strada of osm) {
      const [id, ...estremi] = [strada].flat()
      assert.ok(Number.isInteger(id) && (!estremi.length || estremi.length === 2 && estremi.every(punto)), nome)
    }
    assert.ok(tratti.every(t => t.length > 1 && t.every(punto)), nome)
    assert.ok(nomi.has(nome) && !correzioni[nome], nome)
  }
})

test('Le piazze disegnate come aree sono fra le vie', () => {
  for (const nome of ['Piazza Arenella', 'Piazza dei Valdesi', 'Piazza Tommaso Ortale']) assert.ok(nomi.has(nome), nome)
})
