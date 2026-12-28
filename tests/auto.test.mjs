import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { carShape, farShape, footprint, models, randomCar, vehicles } from '../src/auto.ts'
import { random } from '../src/geo.ts'

const box=shape=>{
  const b=new THREE.Box3()
  for (let i=0;i<shape.count;i++) b.expandByPoint(new THREE.Vector3(shape.position[3*i],shape.position[3*i+1],shape.position[3*i+2]))
  return b.getSize(new THREE.Vector3()).toArray().concat(b.min.y,b.max.y)
}

test('the levels of detail stay in their triangle budget',()=>{
  for (const spec of models) {
    assert.ok(carShape(spec,"near").triangles<=3500,spec.name+' near')
    assert.ok(carShape(spec,'phone').triangles<=1400,spec.name+' phone')
    assert.ok(carShape(spec,'mid').triangles<=700,spec.name+' mid')
  }
  assert.ok(farShape().triangles<=60)
})

test('the bodies have the size of the cars they stand for, and touch the ground',()=>{
  for (const spec of models) {
    const [length,height,width,low,high]=box(carShape(spec,'near'))
    assert.ok(Math.abs(length-spec.L)<.04,`${spec.name}: ${length}`)
    // The mirrors add some centimetres on each side.
    assert.ok(width>spec.W && width<spec.W+.36,`${spec.name}: ${width}`)
    assert.ok(Math.abs(high-spec.H)<.06,`${spec.name}: ${high}`)
    assert.ok(low>-.002 && low<.01)
    assert.ok(height>1.3)
  }
})

test('every vertex has a unit normal and a known kind, and every triangle an area',()=>{
  const shape=carShape(models[1],'near')
  for (let i=0;i<shape.count;i++) {
    assert.ok(Math.abs(Math.hypot(shape.normal[3*i],shape.normal[3*i+1],shape.normal[3*i+2])-1)<1e-4)
    assert.ok(shape.kind[2*i]>=0 && shape.kind[2*i]<=10)
  }
  const p=i=>new THREE.Vector3(shape.position[3*i],shape.position[3*i+1],shape.position[3*i+2])
  for (let t=0;t<shape.triangles;t++) {
    const [a,b,c]=[0,1,2].map(k=>p(shape.index[3*t+k]))
    assert.ok(new THREE.Vector3().subVectors(b,a).cross(new THREE.Vector3().subVectors(c,a)).length()>0,'triangolo degenere')
  }
})

test('the paint follows the traffic: about a third white, a sixth black, a tenth blue',()=>{
  const rng=random(5), count={white:0,black:0,blue:0,red:0,grey:0,other:0}, n=20000
  for (let i=0;i<n;i++) {
    const {paint}=randomCar(rng), r=(paint>>16)&255, g=(paint>>8)&255, b=paint&255
    const high=Math.max(r,g,b), low=Math.min(r,g,b)
    const kind=low>205?'white':high<66?'black':b>r+28&&b>g?'blue':r>g+55&&r>b+45?'red':high-low<34?'grey':'other'
    count[kind]++
  }
  const share=k=>count[k]/n
  assert.ok(share('white')>.26 && share('white')<.36,String(share('white')))
  assert.ok(share('black')>.13 && share('black')<.21,String(share('black')))
  assert.ok(share('blue')>.06 && share('blue')<.13,String(share('blue')))
  assert.ok(share('grey')>.2 && share('grey')<.34,String(share('grey')))
})

test('a car sits in a cell of its own, at every level, with the same bounds',()=>{
  const rng=random(9), cars=[]
  for (let i=0;i<200;i++) {
    const matrix=new THREE.Matrix4().makeRotationY(rng()*6).setPosition(-300+600*rng(),100,-300+600*rng())
    cars.push({matrix,...randomCar(rng)})
  }
  const scene=new THREE.Scene()
  vehicles(scene,cars,false)
  const counts={near:0,mid:0,far:0}
  scene.traverse(o=>{
    if (!(o instanceof THREE.InstancedMesh)) return
    if (o.name==='Auto lontane') { counts.far+=o.count; assert.ok(o.castShadow) } else if (o.name.endsWith('distanza')) counts.mid+=o.count
    else if (o.name.startsWith('Auto ')) counts.near+=o.count
    if (o.name.startsWith('Auto ')) assert.ok(!o.castShadow || o.name==='Auto lontane')
  })
  assert.deepEqual(counts,{near:200,mid:200,far:200})
  scene.traverse(o=>{
    if (o.type==='Group' && o.userData.zone) assert.ok(o.userData.range!==undefined || o.userData.beyond!==undefined)
  })
})

test('the footprint of a car is the size of its body',()=>{
  const {a,b,height}=footprint({matrix:new THREE.Matrix4(),model:0})
  assert.ok(Math.abs(a-models[0].L/2)<1e-9 && Math.abs(b-models[0].W/2)<1e-9 && Math.abs(height-models[0].H)<1e-9)
})
