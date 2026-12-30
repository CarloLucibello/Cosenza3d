import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { awakeAt } from '../src/crepuscolo.ts'
import { lampKinds, openLamp, packLamp, tints } from '../src/lampada.ts'
import { accendi, lampList } from '../src/lampade.ts'
import { moments, phaseAt } from '../src/sun.ts'

const words=list=>Array.from({length:list.length/4},(_,i)=>openLamp(list,i)).map(lamp=>({...lamp,kind:lampKinds[lamp.kind]}))

test('Una lampada si scrive in quattro numeri e si rilegge al decimetro',()=>{
  const lamp=openLamp(packLamp({kind:'flood',at:[-3120.04,412.26,-6700],radius:12.25,strength:1.5,tint:'red'}),0)
  assert.deepEqual(lamp,{x:-3120,y:412.3,z:-6700,kind:lampKinds.indexOf('flood'),radius:12.25,strength:1.5,tint:tints.indexOf('red')})
})

test('Le vie hanno una luce ogni trenta metri circa, fuori dalle case, dove c’è chi abita e dove non c’è già un lampione',()=>{
  const scene=new THREE.Scene(), post=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),1)
  post.name='Lampioni'
  post.setMatrixAt(0,new THREE.Matrix4().setPosition(50,200,3))
  scene.add(post)
  const street=[[[0,0],[300,0]],7], lane=[[[0,900],[300,900]],7], motorway=[[[0,60],[300,60]],11], roads=[street,lane,motorway]
  const houses=Array.from({length:10},(_,i)=>({ring:[[30*i,8],[30*i+20,8],[30*i+20,20],[30*i,20]],top:210}))
  const solid=(x,z)=>houses.some(({ring:[[a,b],,[c,d]]})=>x>=a && x<=c && z>=b && z<=d)?210:-Infinity
  accendi('beacon',[10,300,10],{tint:'red'})
  const town={scene,roads,kinds:new Map([[street,'street'],[lane,'street'],[motorway,'motorway']]),ground:()=>200,solid,houses,area:{x:0,z:0,width:4000,depth:4000},onFoot:()=>false,around:[3000,-3000]}
  const lamps=words(lampList(town)), own=lamps.filter(l=>l.kind==='hung')
  assert.deepEqual(lamps.filter(l=>l.kind!=='hung').map(l=>l.kind).sort(),['beacon','far','street'])
  assert.ok(own.length>=7 && own.length<=11,own.length+' luci in 300 m')
  for (const {x,y,z} of own) {
    assert.ok(Math.abs(z)<5 && y>205 && solid(x,z)===-Infinity)
    assert.ok(Math.hypot(x-51.1,z-3)>19,'Lontana dal lampione')
  }
  assert.equal(words(lampList({...town,scene:new THREE.Scene(),around:[]})).filter(l=>l.kind!=='hung').length,0,'Le luci dei modelli si prendono una volta sola')
})

test('Le finestre si spengono con la notte e i momenti del cursore cadono dove dicono',()=>{
  assert.ok(awakeAt(21)[0]>.35 && awakeAt(3)[0]<.06 && awakeAt(3)[0]>0)
  assert.ok(Math.abs(awakeAt(24)[0]-awakeAt(0)[0])<1e-9 && Math.abs(awakeAt(24)[1]-awakeAt(0)[1])<1e-9)
  for (const day of [undefined,'2026-06-21','2026-12-21']) for (const {name,hour} of moments(day)) assert.equal(phaseAt(hour,day),name)
})
