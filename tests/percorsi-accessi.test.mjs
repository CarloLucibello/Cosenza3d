import test from 'node:test'
import assert from 'node:assert/strict'
import { route, threshold } from '../scripts/percorsi-accessi.mjs'

const door={width:1.9,level:0},at=(t,s=0)=>[t,s]
const street=(_,t,end)=>end>=3?{to:Math.max(t,3),tipo:'strada'}:undefined
const find=(footway,destination=street)=>route(door,{approach:()=>at,footway,destination},4,1.5)

test('Alla soglia si distingue un ostacolo dal salto e si lascia spazio agli stipiti',()=>{
  assert.equal(find(()=>-Infinity).status,'ostacolo')
  assert.equal(find(()=>.37).status,'soglia-alta')
  const foot=(x,z)=>Math.abs(z)<.49?-Infinity:0
  const entry=threshold(door,at,foot)
  assert.equal(entry.center,false)
  assert.deepEqual(entry.open.map(s=>Math.round(s*100)),[50,-50])
  assert.ok(Math.abs(find(foot).deviazione-.5)<1e-8)
  assert.equal(threshold({width:.8,level:0},at,()=>0).open.length,1)
})

test('Un percorso può aggirare un veicolo ma non oltrepassare una barriera',()=>{
  const obstacle=width=>(t,s)=>t>1.2 && t<2.4 && Math.abs(s)<width?-Infinity:0
  const walk=find(obstacle(.72))
  assert.equal(walk.status,'percorribile')
  assert.ok(walk.deviazione>=.72 && walk.metri>2.45)
  assert.equal(find(obstacle(2)).status,'nessun-percorso')
})

test('Un nodo resta raggiungibile da un altro lato dopo un passo troppo alto',()=>{
  const foot=(t,s)=>{
    const row=Math.round((t-.55)/.12),column=Math.round(s/.12)
    if (row===0 && column===1) return .1
    if (row===1 && column===0) return .5
    if (row===1 && column===1) return .2
    return 0
  }
  const walk=find(foot,(_,t,end,s)=>t>=.67 && Math.abs(s)<.01?{to:t,tipo:'strada'}:undefined)
  assert.equal(walk.status,'percorribile')
  assert.ok(walk.deviazione>0)
})
