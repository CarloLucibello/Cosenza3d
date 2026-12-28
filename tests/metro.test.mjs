import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { city, contains } from '../src/areas.ts'
import { leggiCoppie } from '../scripts/confronti.mjs'
import { sorteggia } from '../scripts/metro.mjs'

const metro=JSON.parse(readFileSync(new URL('../docs/strati/metro.json',import.meta.url),'utf8'))

test('Le viste del metro restano 40 pose dentro la città e 24 coppie del manifesto', () => {
  assert.equal(metro.viste.length,40)
  assert.equal(new Set(metro.viste.map(v=>v.id)).size,40)
  for (const {id,posa} of metro.viste) {
    const n=posa.replace('walk:','').split(',').map(Number)
    assert.ok(n.every(Number.isFinite) && contains(city,n[0],posa.startsWith('walk:')?n[1]:n[2]),id)
  }
  const pairs=new Set(leggiCoppie().map(c=>c.id))
  assert.equal(metro.coppie.length,24)
  for (const id of metro.coppie) assert.ok(pairs.has(id),id)
})

test('La prova alla cieca è ripetibile, bilanciata e contiene i casi identici richiesti', () => {
  const ids=Array.from({length:60},(_,i)=>'v'+i), cases=sorteggia(ids,92,4)
  assert.deepEqual(cases,sorteggia(ids,92,4))
  assert.equal(cases.length,64)
  assert.equal(cases.filter(c=>c.A===c.B).length,4)
  const first=cases.filter(c=>c.A!==c.B && c.A==='prima').length
  assert.ok(first>18 && first<42,String(first))
})
