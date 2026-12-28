import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Scene } from 'three'
import { streetFurniture } from '../src/arredo-strada.ts'
import { roadReader } from '../src/erba.ts'
import { roadSurface } from '../src/roadSurface.ts'
import { stalls } from '../src/stalli.ts'

const flat=()=>0, clear=()=>true
const car=(x,z=0,turn=Math.PI/2)=>({matrix:new Matrix4().makeRotationY(turn).setPosition(x,0,z),model:1})
const row=[car(0),car(2.6,.15,-Math.PI/2),car(7.8)]

test('Gli stalli seguono le auto in entrambi i versi e colmano un solo vuoto',()=>{
  const [r]=stalls(row,flat,clear)
  assert.ok(Math.abs(r.pitch-2.6)<1e-6)
  assert.equal(Math.round(r.length/r.pitch),4)
  assert.ok(Math.abs(r.x+1.3)<1e-6)
  assert.equal(stalls([car(0),car(2.6)],flat,clear).length,0)
  assert.equal(stalls([...row,car(2.6)],flat,clear).length,0)
  assert.equal(stalls([car(0),car(2.6),car(10.4)],flat,clear).length,0)
  assert.equal(stalls([car(0),car(2.6,0,0),car(5.2)],flat,clear).length,0)
  assert.equal(stalls([...row,car(5.2,0,0)],flat,clear).length,0)
  const adjacent=[0,3,6,8.52,10.9,13.3].map(x=>car(x))
  assert.equal(stalls(adjacent,flat,clear).length,1)
})

test('Le file si fermano davanti a ostacoli, scarpate e corsie',()=>{
  assert.equal(stalls(row,(x,z)=>.2*z,clear).length,0)
  assert.equal(stalls(row,flat,(x,z)=>x<5 || x>6 || z>1).length,0)
  const lane=[[[5,-10],[5,10]],3.7]
  const streets=roadSurface([lane],{styles:['aisle'],crossings:[]})
  const free=(x,z)=>streets.clear(undefined,[x,z],.35)
  assert.equal(stalls(row,flat,free).length,0)
  const moved=row.map(({matrix})=>({matrix:matrix.clone().setPosition(matrix.elements[12]+15,0,0)}))
  streets.addParking(stalls(moved,flat,free))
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
