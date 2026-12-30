import assert from 'node:assert/strict'
import test from 'node:test'
import { BoxGeometry, Mesh, Scene, Texture, Vector3 } from 'three'
import { daylight } from '../src/daylight.ts'
import { shadows } from '../src/ombre.ts'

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

// What of the renderer the maps need: it notes the casters of each draw and moves the matrix as WebGLShadowMap does.
function stub() {
  const drawn=[]
  let target=null
  return {drawn,shadowMap:{needsUpdate:false},clear(){},initRenderTarget(){},getRenderTarget:()=>target,setRenderTarget(t){ target=t },
    render(stage) {
      const [light,...casters]=stage.children
      light.shadow.updateMatrices(light)
      light.shadow.needsUpdate=this.shadowMap.needsUpdate=false
      drawn.push({casters:casters.length,into:light.shadow.map,fresh:this.clear.toString().includes('=>{}')===false})
    }}
}

test('In volo il telefono prepara la mappa larga in più fotogrammi e la scambia solo quando è completa',()=>{
  const scene=new Scene(), {light,shade}=daylight(scene,true,new Texture(),9), renderer=stub(), cast=shadows(renderer,true)
  const casters=Array.from({length:100},()=>Object.assign(new Mesh(new BoxGeometry()),{castShadow:true}))
  scene.add(...casters)
  const levels={cast:()=>casters,touched:()=>false,seen(){}}, eye=new Vector3(0,300,0), frame=()=>cast(scene,levels,shade,eye,60)
  const about={}
  light(0,0,about,0)
  assert.ok(about.needsUpdate,'all’inizio subito')
  renderer.shadowMap.needsUpdate=true
  frame()
  assert.deepEqual(renderer.drawn.map(d=>d.casters),[100])
  assert.equal(shade.busy,false)
  const map=shade.wide.map, matrix=shade.wide.matrix.clone()

  // 160 m farther on: the old map and its matrix stay until the last piece of the new one.
  eye.x=160
  const later={}
  light(160,0,later,1000)
  assert.ok(!later.needsUpdate && shade.due)
  renderer.drawn.length=0
  frame()
  for (let k=0;shade.busy;k++) {
    assert.ok(k<20)
    assert.equal(shade.wide.map.texture,map.texture)
    assert.ok(shade.wide.matrix.equals(matrix))
    // The light waits, or the pieces would not fit together.
    light(400,0,{},2000+k)
    frame()
  }
  assert.ok(renderer.drawn.length>=4 && renderer.drawn.every(d=>d.casters<=32))
  assert.equal(renderer.drawn.reduce((n,d)=>n+d.casters,0),100)
  assert.equal(new Set(renderer.drawn.map(d=>d.into)).size,1)
  assert.deepEqual(renderer.drawn.map(d=>d.fresh),renderer.drawn.map((_,i)=>i===0),'solo il primo pezzo cancella la mappa')
  assert.notEqual(shade.wide.map.texture,map.texture)
  assert.ok(!shade.wide.matrix.equals(matrix))
})
