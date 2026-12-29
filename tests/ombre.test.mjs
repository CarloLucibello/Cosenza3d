import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture, Vector3 } from 'three'
import { daylight } from '../src/daylight.ts'

test('Le mappe delle ombre si spostano di pixel interi anche cambiando quota',()=>{
  const point=new Vector3(-428,238,-968)
  const sample=map=>point.clone().applyMatrix4(map.matrix).multiplyScalar(map.mapSize.x)
  const aligned=(before,after)=>{
    const shift=after.sub(before)
    assert.ok(Math.hypot(shift.x,shift.y)>1)
    for (const n of [shift.x,shift.y]) assert.ok(Math.abs(n-Math.round(n))<1e-8)
  }
  for (const mobile of [false,true]) {
    const {light,shade:{wide,close,follow}}=daylight(new Scene(),mobile,new Texture(),9)
    light(point.x,point.z,{},0)
    const a=sample(wide)
    light(point.x+140,point.z-83,{},10)
    aligned(a,sample(wide))
    assert.ok(follow(point,3,true))
    const b=sample(close)
    assert.ok(follow(new Vector3(-415,240,-980),5,false))
    aligned(b,sample(close))
  }
})

test('Sul telefono la mappa vicina si spegne solo al termine della dissolvenza e si ridisegna al rientro',()=>{
  const {shade:{close,follow}}=daylight(new Scene(),true,new Texture(),9)
  const eye=new Vector3(0,240,0)
  follow(eye,3,true)
  assert.equal(close.intensity,1)
  assert.equal(follow(eye,6,false),false)
  assert.equal(close.intensity,.5)
  assert.equal(follow(eye,9,true),false)
  assert.equal(close.intensity,0)
  assert.equal(follow(eye,8,false),true)
  assert.ok(close.intensity>0 && close.intensity<.5)
})
