import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { Scene } from 'three'
import { streetFurniture } from '../src/arredo-strada.ts'
import { roadReader } from '../src/erba.ts'
import { roadSurface } from '../src/roadSurface.ts'

const flat=()=>0, clear=()=>true
test('Le 97 file di stalli descrivono 354 posti con misure valide',()=>{
  const stalls=JSON.parse(readFileSync(new URL('../public/data/stalli.json',import.meta.url),'utf8'))
  assert.equal(stalls.length,97)
  let spaces=0
  for (const {x,z,dx,dz,length,half,pitch} of stalls) {
    assert.ok([x,z,dx,dz,length,half,pitch].every(Number.isFinite))
    assert.ok(Math.abs(Math.hypot(dx,dz)-1)<1e-6)
    assert.ok(half>0 && pitch>0)
    const count=Math.round(length/pitch)
    assert.ok(count>=3 && Math.abs(length/pitch-count)<1e-6)
    spaces+=count
  }
  assert.equal(spaces,354)
})

test('Le tabelle distinguono le file di stalli dalle corsie di manovra',()=>{
  const lane=[[[5,-10],[5,10]],3.7]
  const streets=roadSurface([lane],{styles:['aisle'],crossings:[]})
  const free=(x,z)=>streets.clear(undefined,[x,z],.35)
  streets.addParking([{x:13.7,z:0,dx:1,dz:0,length:10.4,half:2.4,pitch:2.6}])
  const tables=streets.tables
  assert.equal(tables.segments[14],-1)
  assert.ok(free(16,0))
  assert.ok(!streets.clear(lane,[16,0],.4,true))
  const road=roadReader(tables)
  assert.ok(road(5,0,.2))
  assert.ok(!road(16,0,.2))
})

test('Un marciapiede stretto lascia il passaggio libero e non sposta i cassonetti delle altre strade',()=>{
  const roads=[0,50].map(z=>[[[0,z],[500,z]],6])
  const streets=roadSurface(roads,{styles:['street','street'],crossings:[]})
  const bins=width=>{
    const scene=new Scene(), positions=[]
    const sidewalk=(x,z)=>Math.abs(z)<3+width || Math.abs(z-50)<6 ? .14 : -Infinity
    streetFurniture(scene,{roads,streets,crossings:[],ground:flat,sidewalk,solid:()=>-Infinity,mobile:false,
      free:clear,walkway:()=>false,town:clear})
    scene.traverse(o=>{
      if (!['Arredo · container','Arredo · wheelie'].includes(o.name)) return
      for (let i=0;i<o.count;i++) positions.push([o.name,o.instanceMatrix.array[i*16+12],o.instanceMatrix.array[i*16+14]])
    })
    return positions
  }
  const wide=bins(3), narrow=bins(1.5)
  assert.ok(wide.length>narrow.length && narrow.length>0)
  assert.deepEqual(narrow,wide.filter(p=>p[2]>25))
})

test('i cavi raggiungono le traverse anche sul telefono e non rimangono pali isolati',()=>{
  const roads=[[[[0,50],[500,50]],5]], streets=roadSurface(roads,{styles:['street'],crossings:[]})
  const build=(free,ground=x=>x*.06,poleSite=clear)=>{
    const scene=new Scene()
    streetFurniture(scene,{roads,streets,crossings:[],ground,poleSite,solid:()=>-Infinity,sidewalk:()=>-Infinity,
      mobile:true,free,town:()=>false,walkway:()=>false})
    return scene.children
  }
  const items=build(clear), anchors=[]
  for (const mesh of items) if (mesh.name==='Cavi') {
    const p=mesh.geometry.attributes.position
    for (let i=0;i<p.count;i++) if (Math.abs(p.getY(i)-p.getX(i)*.06-8.15)<.001) anchors.push([p.getX(i),p.getZ(i)])
  }
  assert.ok(anchors.length>3)
  const poles=items.filter(o=>o.name==='Arredo · pole')
  assert.ok(poles.length)
  for (const mesh of poles) for (let i=0;i<mesh.count;i++) {
    const m=mesh.instanceMatrix.array,x=m[i*16+12],z=m[i*16+14]
    for (const d of [-.7,0,.7]) assert.ok(anchors.some(([a,b])=>Math.hypot(a-x,b-z-d)<.001))
  }
  assert.equal(build(x=>x<35).length,0)
  assert.equal(build(clear,flat).length,0)
  assert.equal(build(clear,undefined,()=>false).length,0)
})
