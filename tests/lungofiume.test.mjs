import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { crossings } from '../src/bridges.ts'
import { fromBridge, stairs } from '../src/lungofiume.ts'
import { walkingSurface } from '../src/walk/surface.ts'
import { city } from '../src/areas.ts'
import { floor, ground, network } from './citta.mjs'

const bridges=network.bridges.filter(b=>b.id===120661967)

test('Sotto il ponte dei Pignatari la strada lungo il fiume passa in piano',()=>{
  for (let w=-13;w<=13;w+=.5) for (const s of [44,45.5,47]) assert.ok(Math.abs(ground(...fromBridge(s,w))-232.4)<.15,s+', '+w)
  assert.ok(ground(...fromBridge(51.5,0))>236.8,'la via alta arriva alla fine del ponte')
})

test('La scala scende dal ponte alla strada senza salti, dietro il parapetto',()=>{
  const barriers=crossings(new Scene(),bridges,ground)
  const walk=walkingSurface({area:city,ground,floor,buildings:[],barriers,bridges,furniture:[],trees:[]})
  let before=walk(...fromBridge(49,3.2))
  for (let w=3.2;w<=14.4;w+=.1) {
    const y=walk(...fromBridge(49,w))
    assert.ok(Math.abs(y-before)<.2,'salto a '+w.toFixed(1)+': '+before+' → '+y)
    before=y
  }
  assert.ok(Math.abs(before-232.4)<.2)
  assert.equal(walk(...fromBridge(stairs.near,8)),-Infinity)
})
