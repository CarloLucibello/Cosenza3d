import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { city, contains } from '../src/areas.ts'
import { leggiCoppie } from '../scripts/confronti.mjs'
import { sorteggia } from '../scripts/metro.mjs'
import { confronta, disegno } from '../scripts/ripetizioni.mjs'
import { riepilogo } from '../scripts/giudizi.mjs'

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
  assert.notDeepEqual(cases,sorteggia(ids,193,4))
  assert.throws(()=>sorteggia(ids,92,ids.length+1),/controlli/)
  assert.equal(cases.length,64)
  assert.equal(cases.filter(c=>c.A===c.B).length,4)
  const first=cases.filter(c=>c.A!==c.B && c.A==='prima').length
  assert.ok(first>18 && first<42,String(first))
})

test('La chiave riordina voti e difetti di ogni revisore e tiene separati i controlli',()=>{
  const key=[{caso:'01',id:'piedi-test',A:'dopo',B:'prima'},{caso:'02',id:'piedi-test',A:'prima',B:'prima'}]
  const row={caso:'01',A:7,B:6,preferita:'A',difettiA:['auto','suolo','vetri'],difettiB:['suolo','auto','luce']}
  const control={...row,caso:'02',A:6,preferita:'pari'}
  const votes=[[control,row],[{...row,A:6,preferita:'pari'},{...control,A:5}]]
  const report=riepilogo(key,votes)
  assert.deepEqual(report.viste.piedi,{viste:1,voti:2,prima:6,dopo:6.5,nuova:1,vecchia:0,pari:1})
  assert.deepEqual(report.difetti.piedi.suolo,{primoPrima:2,primoDopo:0,trePrima:2,treDopo:2})
  assert.deepEqual(report.controlli,{voti:2,pari:2,scartoMedio:.5})
  assert.throws(()=>riepilogo(key,[[row,row]]),/mancanti o ripetute/)
  assert.throws(()=>riepilogo(key,[[control,{...row,A:11}]]),/caso 01/)
})

test('Il disegno segue il verso visto dalla strada e le eccezioni dei piani visibili',()=>{
  const a={ground:'P',column:'C',exceptions:[1,2],top:'W',floors:4,width:3.231}
  const b={ground:'W',floors:0,width:2.99}
  const front=disegno([a,b])
  assert.deepEqual(front,{aperture:'PC.DW|W',ritmo:'32|30'})
  assert.deepEqual(disegno([{...b,flip:true},{...a,flip:true,seed:42}]),front)
})

test('I 100 m seguono gli archi anche alla svolta, escludono scorciatoie e parti dello stesso edificio',()=>{
  const roads=[[[[0,0],[60,0]],6],[[[60,60],[60,0]],7],[[[0,0],[60,60]],2]]
  const front=(id,edificio,road,at,ritmo='30')=>({id,edificio,road,segment:0,at,aperture:'PW',ritmo})
  const a=front('a:1','E000001',0,[5,0]), b=front('a:2','E000002',1,[60,45]), c=front('c','E000003',1,[60,46])
  const same=front('d','E000001',0,[4,0]), other=front('e','E000004',0,[3,0],'32')
  const result=confronta(roads,[a,b,c,same,other])
  assert.equal(result.pairs,4)
  assert.equal(result.similar,4)
  assert.deepEqual(result.repeats,[{a,b,metri:100},{a:b,b:c,metri:1}])
})
