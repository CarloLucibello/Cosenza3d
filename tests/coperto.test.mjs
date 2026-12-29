import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { coveredGround, coverReader, openViews } from '../src/coperto.ts'

test('Copre il suolo solo un pavimento fatto a mano vicino al terreno', () => {
  const scene=new THREE.Scene(), slab=(name,x,y)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(10,.1,10))
    mesh.position.set(x,y,0)
    mesh.name=name
    scene.add(mesh)
    return mesh
  }
  slab('pista',0,100)
  slab('tetto a sbalzo',50,106)
  slab('Marciapiedi 1,1',100,100)
  slab('percorso',150,100).userData.extraPaving=true
  const later=[], at=coverReader(coveredGround(scene,()=>100,later))
  assert.ok(at(0,0) && at(4.4,-4.4))
  assert.ok(!at(7,0) && !at(50,0) && !at(100,0) && !at(1e5,0))
  assert.ok(!at(150,0))
  for (const cover of later) cover()
  assert.ok(at(150,0))
})

test('Davanti a chi ha fotografato da terra il campo è libero, dietro e da un drone no', () => {
  const lens={size:[1500,1000],fov:50}, open=openViews([{pose:[0,101.6,0,90,0],...lens},{pose:[500,140,0,90,0],...lens}],()=>100)
  assert.ok(open(8,0,11,3.5) && open(8,5,11,3.5) && open(-2,0,11,3.5))
  assert.ok(!open(8,9,11,3.5) && !open(-6,0,11,3.5) && !open(13,0,11,3.5) && !open(505,0,11,3.5))
  const check=openViews([{pose:[0,101.6,0,90,0],...lens,soloConfronto:true}],()=>100)
  assert.ok(!check(8,0,11,3.5))
})
