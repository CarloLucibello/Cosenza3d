import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gradini, salite } from '../src/scalinate.ts'
import sanTommaso from '../src/places/san-tommaso.place.ts'
import { terraceStair } from '../src/sanTommaso.ts'
import { ground, json, network } from './citta.mjs'

const libero={solid:()=>-Infinity,taken:()=>false}, centro=([[ax,az],[bx,bz]])=>[(ax+bx)/2,(az+bz)/2]

test('Via San Tommaso ha una sola rampa fino al piano della terrazza e le serrande restano scoperte',()=>{
  const {obstacles}=sanTommaso.build(ground,[],false)
  const [deck,...treads]=obstacles.filter(s=>s.tread===true), landing=treads.pop()
  assert.ok(treads.length>=25 && treads.length<=33)
  assert.equal(landing.top,deck.top)
  for (const [i,{ring,top}] of treads.entries()) {
    const p=centro([ring[0],ring[2]])
    assert.ok(terraceStair(...p))
    assert.ok(ground(...p)<top)
    if (i) assert.ok(top>treads[i-1].top && top-treads[i-1].top<.18)
  }
  const [a,,,b]=deck.ring
  for (const t of [.1,.32,.54,.76,.93]) {
    const p=a.map((v,k)=>v+(b[k]-v)*t)
    assert.ok(deck.top-ground(...p)>4.5)
  }
  const [left,right]=json('buildings').find(b=>b.id==='ee4e04b3f5dc4d81-0:2').ring
  for (const p of [left,centro([left,right]),right]) {
    assert.ok(Math.abs(ground(...p)-240)<.3,'La piazzetta arriva ai due ingressi a fianco delle serrande')
  }
})

test('Le salite di un profilo ignorano le gobbe e si dividono a una vera discesa',()=>{
  assert.deepEqual(salite([0,.2,.5,.9,1.4,1.3,1.5,2]),[[0,7]])
  assert.deepEqual(salite([2,1.5,1,0,.1,1,2,3]),[[3,0],[3,7]])
  assert.deepEqual(salite([0,.1,.2,.1,0]),[])
})

test('Una rampa regolare diventa una scala regolare, da muro a muro dove i muri sono vicini',()=>{
  const slope={...libero,ground:(x,z)=>100-.3*z,solid:x=>x>2?110:-Infinity}, list=gradini([[[0,0],[0,-20]],2],slope)
  assert.ok(Math.abs(list.length-6/.165)<2,`${list.length} gradini`)
  for (const [i,{low,high,top}] of list.entries()) {
    if (i) assert.ok(Math.abs(top-list[i-1].top-.165)<.03,`alzata ${i}`)
    for (const edge of [low,high]) assert.ok(edge.every(([x,z])=>top>slope.ground(x,z)-.01),'il terreno non spunta dal gradino')
    const xs=low.map(p=>p[0]).sort((a,b)=>a-b)
    assert.ok(Math.abs(xs[0]+1.1)<.05 && xs[1]>1.95 && xs[1]<2.2,`larghezza ${xs}`)
  }
})

test('Un gradino non sporge dove il terreno cade di lato e non resta isolato sul piano',()=>{
  const bank={...libero,ground:(x,z)=>100-.3*z-(x>.8?2:0)}
  for (const {low,high} of gradini([[[0,0],[0,-10]],2],bank)) assert.ok([...low,...high].every(([x])=>x<1))
  assert.deepEqual(gradini([[[0,0],[0,-30]],2],{...libero,ground:(x,z)=>100-.03*z}),[])
  assert.deepEqual(gradini([[[0,0],[0,-10]],2],{...libero,ground:(x,z)=>100-.3*z+.7*x}),[])
})

test('Nel centro storico ogni gradino si sale a piedi e poggia sul terreno',()=>{
  const {styles}=json('marciapiedi')
  let count=0
  for (const [i,road] of network.roads.entries()) if (styles[i]==='steps') {
    let last
    for (const step of gradini(road,{ground,...libero})) {
      const [x,z]=centro(step.high)
      count++
      assert.ok(step.top>ground(x,z)-.35 && step.top<ground(x,z)+1,`strada ${i}, gradino a ${(step.top-ground(x,z)).toFixed(2)} m dal suolo`)
      if (last && Math.hypot(...centro(step.low).map((v,k)=>v-centro(last.high)[k]))<.15) assert.ok(step.top-last.top<=.36,`strada ${i}, alzata di ${(step.top-last.top).toFixed(2)} m`)
      last=step
    }
  }
  assert.ok(count>900,`${count} gradini`)
})
