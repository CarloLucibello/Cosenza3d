import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readClasses } from '../scripts/suolo-leggi.mjs'
import { extensions } from '../src/areas.ts'
import { extraByte, gridOf, groundReader, isWoodland } from '../src/classi.ts'
import { classReader, kindOf } from '../src/erba.ts'
import { roadKindBits } from '../src/roadShader.ts'
import { roadSurface } from '../src/roadSurface.ts'

test('La costruzione e i ciuffi leggono il riquadro visibile, da nord a sud, anche dopo un salto',()=>{
  const tile={x:1500,z:-2000,width:4,depth:4}
  const sheets=[{tile,classes:new Uint8Array([5,6,7,1])},{tile}]
  const read=groundReader(new Uint8Array(),sheets), grass=classReader(new Uint8Array(),sheets)
  assert.equal(read(1499,-2001),'terra')
  assert.equal(kindOf(grass.read(1501,-1999)),'asfalto')
  const before=grass.loaded
  sheets[1].classes=new Uint8Array([3,5,1,6 | 12<<3])
  assert.notEqual(grass.loaded,before)
  assert.equal(read(1499,-2001),'cemento')
  assert.equal(read(1502,-1998),'erba')
  assert.ok(isWoodland(extraByte(sheets,1501,-1999)))
  assert.equal(kindOf(grass.read(1501,-1999)),'incolto')
  sheets[1].classes=undefined
  assert.equal(grass.loaded,before)
  assert.equal(read(1501,-1999),'asfalto')
  assert.equal(extraByte([{tile:{...tile,x:0,z:0},classes:sheets[0].classes}],0,0),undefined)
})

test('Le classi dei fogli seguono gli assi stradali e le impronte delle case',async()=>{
  for (const {id,tile} of extensions) {
    const classes=await readClasses('suolo-'+id,gridOf(tile))
    const {network,buildings}=JSON.parse(readFileSync(new URL('../public/data/'+id+'.json',import.meta.url)))
    const sheets=[{tile,classes}]
    let roads=0, paved=0, houses=0, inside=0
    for (const [path,width] of network.roads) if (width>=6) for (let i=1;i<path.length;i++) {
      const [x,z]=path[i-1], [u,v]=path[i], value=extraByte(sheets,(x+u)/2,(z+v)/2)
      if (value===undefined) continue
      roads++
      if ((value&7)>=1 && (value&7)<=3) paved++
    }
    for (const {ring} of buildings) {
      const [x,z]=ring.reduce(([u,v],[a,b])=>[u+a/ring.length,v+b/ring.length],[0,0])
      const value=extraByte(sheets,x,z)
      if (value===undefined) continue
      houses++
      if ((value&7)===0) inside++
    }
    assert.ok(paved>.95*roads,id+' · assi pavimentati '+paved+'/'+roads)
    // The mean of the corners of a concave house can be outdoors.
    assert.ok(inside>.9*houses,id+' · centri delle case '+inside+'/'+houses)
    const read=groundReader(new Uint8Array(),sheets)
    if (id==='castrolibero') assert.equal(read(-3519,-1948),'cemento','Accesso alle vetrine di Andreotta')
    if (id==='quattromiglia-unical') {
      assert.equal(read(-4199,-7584),'cemento','Accesso alle vetrine di Arcavacata')
      assert.equal(read(-4199,-7579),'erba','Fascia erbosa verso la strada')
    }
  }
})

test('Solo il ciglio sulla scarpata arretra, con la stessa misura sui due tratti contigui',()=>{
  const road=[[[0,900],[8,900],[16,900]],8]
  const ground=(x,z)=>250+.18*x+Math.max(0,z-902)
  const {tables:{segments}}=roadSurface([road],{styles:['street'],crossings:[]},{ground,sidewalk:()=>-Infinity})
  const at=i=>(segments[i*8+6]>>roadKindBits)-16
  assert.ok(at(0)>=0 && at(1)>=0)
  const left=segments[at(0)+2], right=segments[at(1)]
  assert.equal(left,right)
  assert.equal((left>>4)&63,0)
  assert.ok((left>>10)>=15 && (left>>10)<=25)
})
