import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Triangle } from 'three'
import { riverbanks } from '../src/banks.ts'

test('Da lontano gli argini seguono gli stessi muri con pochi triangoli, un riquadro alla volta',()=>{
  // A river with a bend, from the confluence upstream, walled on both sides.
  const river=Array.from({length:400},(_,i)=>({x:-300+1.4*i,z:-300+60*Math.sin(i/40),y:200,half:7,along:900-3*i,walls:[[8,204],[8,204+Math.sin(i/30)]]}))
  const scene=new Scene()
  riverbanks(scene,[Object.assign(river,{weirs:[]})],()=>200,true)
  const walls=scene.children.filter(o=>o.name==='Argini'), near=walls.filter(m=>m.userData.range), far=walls.filter(m=>m.userData.beyond)
  assert.ok(near.length>1)
  assert.equal(far.length,near.length)
  const area=({geometry:{attributes:{position}}})=>{
    const t=new Triangle()
    let sum=0
    for (let i=0;i<position.count;i+=3) sum+=t.setFromAttributeAndIndices(position,i,i+1,i+2).getArea()
    return sum
  }
  const box=mesh=>{ mesh.geometry.computeBoundingBox(); return mesh.geometry.boundingBox }
  near.forEach((full,k)=>{
    const rough=far[k], limit=box(full).clone().expandByScalar(.7)
    assert.equal(rough.userData.zone,full.userData.zone)
    assert.equal(rough.userData.beyond,full.userData.range)
    assert.ok(full.castShadow && !rough.castShadow)
    assert.ok(limit.containsBox(box(rough)) && box(rough).clone().expandByScalar(.7).containsBox(box(full)),'stesso ingombro')
    assert.ok(rough.geometry.attributes.position.count<full.geometry.attributes.position.count/6)
    assert.ok(Math.abs(area(rough)/area(full)-1)<.15,'superficie '+area(rough)/area(full))
  })
})

test('Un muro più alto di un ponte si ferma ai suoi lati e prosegue più basso sotto l’impalcato',()=>{
  const river=Array.from({length:60},(_,i)=>({x:-88.5+3*i,z:0,y:200,half:7,along:900-3*i,walls:[[8,206],[8,203]]}))
  const deck=x=>Math.abs(x)<3 ? 205.5 : -Infinity, high=[]
  for (const over of [undefined,deck]) {
    const scene=new Scene(), obstacles=riverbanks(scene,[Object.assign(river,{weirs:[]})],()=>200,false,undefined,over)
    const tall=({geometry:{attributes:{position:p}}})=>Array.from({length:p.count},(_,i)=>i).filter(i=>Math.abs(p.getX(i))<2.9 && p.getY(i)>205).length
    high.push(scene.children.filter(o=>o.name==='Argini').reduce((n,mesh)=>n+tall(mesh),0))
    assert.equal(obstacles.some(({ring,top})=>top>205.5 && ring.every(([x])=>Math.abs(x)<2.6)),!over)
  }
  assert.ok(high[0]>0)
  assert.equal(high[1],0)
})
