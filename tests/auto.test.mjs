import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as THREE from 'three'
import { carShape, farShape, footprint, models, parked, randomCar, vehicles } from '../src/auto.ts'
import { Kind } from '../src/auto/forme.ts'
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
    assert.ok(carShape(spec,"mid").triangles<=450,spec.name+" mid")
  }
  assert.ok(farShape().triangles<=60 && farShape(true).triangles<=40)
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

test('the near models have window coordinates on all four sides and matching plate dimensions',()=>{
  for (const spec of models) for (const level of ['near','phone']) {
    const shape=carShape(spec,level)
    const plates=[[],[]], panes=new Set()
    for (let i=0;i<shape.count;i++) {
      const kind=shape.kind[2*i], detail=shape.kind[2*i+1]
      const [x,y,z]=shape.position.slice(3*i,3*i+3)
      if (kind===Kind.plate) {
        assert.ok(Math.abs(x)>spec.L/2 && shape.normal[3*i]*x>0)
        plates[+(x>0)].push([z,y,detail])
      }
      if (kind===Kind.glass && detail) {
        const [u,v]=shape.color.slice(3*i,3*i+2)
        assert.ok(u>=0 && u<=1 && v>=0 && v<=1)
        assert.ok(Math.abs(Math.abs(detail)-spec.belt)<.03)
        panes.add(detail<0?'side'+Math.sign(z):'end'+Math.sign(x))
      }
    }
    assert.equal(panes.size,4)
    for (const plate of plates) {
      const span=k=>Math.max(...plate.map(p=>p[k]))-Math.min(...plate.map(p=>p[k]))
      assert.ok(Math.abs(span(0)-.52)<1e-6 && Math.abs(span(1)-.11)<1e-6)
      assert.equal(span(2),1)
    }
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

// Six bytes a car, one column after the other: x and z in steps of 0.125 m from (-3120, -6700), the heading in 256 steps, body and paint.
const encode=cars=>{
  const n=cars.length, bytes=new Uint8Array(6*n), view=new DataView(bytes.buffer)
  cars.forEach(({x,z,heading=0,model=1,paint=0},i)=>{
    view.setUint16(2*i,Math.round((x+3120)*8),true)
    view.setUint16(2*n+2*i,Math.round((z+6700)*8),true)
    bytes[4*n+i]=Math.round(heading/360*256)%256
    bytes[5*n+i]=model|paint<<3
  })
  return {count:n,bytes}
}

test('the cars read on the orthophoto stand where the game has room for them',()=>{
  const flat=()=>100
  const open={ground:flat,obstacle:(x,z)=>x>10 && x<30 && z>-5 && z<5?120:-Infinity,sidewalk:(x,z)=>x<-20 && x>-30?100:-Infinity,
    walk:(x,z)=>Math.abs(z-40),excluded:(x,z)=>Math.hypot(x-50,z)<3}
  const {spots,dropped}=parked(encode([
    {x:0,z:0,heading:90},{x:12,z:0},{x:-19,z:0},{x:0,z:40},{x:50,z:0},{x:-100,z:0,paint:4},{x:60,z:60,model:4,paint:6},{x:-25,z:70}
  ]),open)
  // The car across the edge of a pavement that it cannot leave is dropped; the one wholly on the pavement stays.
  assert.deepEqual(spots.map(s=>s.matrix.elements[12]),[0,-100,60,-25])
  assert.deepEqual(dropped,{walk:1,building:1,steep:0,sidewalk:1,excluded:1})
  const [first]=spots, m=first.matrix.elements
  // Heading 90 degrees (a quarter of the 256 steps): the nose looks towards +z.
  assert.ok(Math.abs(m[2]-1)<.02 && Math.abs(m[0])<.02 && Math.abs(m[13]-100)<1e-9)
  assert.deepEqual(spots.map(s=>s.model),[1,1,4,1])
  // A car half on a pavement along the road slides off it, 0.3 m is enough here.
  const kerb=parked(encode([{x:100,z:0}]),{...open,sidewalk:(x,z)=>z>.5 && z<10?100:-Infinity})
  assert.equal(kerb.spots.length,1)
  assert.ok(kerb.spots[0].matrix.elements[14]<-.1 && kerb.spots[0].matrix.elements[14]>-1.25)
  const slope=parked(encode([{x:0,z:0},{x:100,z:0}]),{...open,ground:x=>100+.5*x})
  assert.equal(slope.spots.length,0)
})

test('the file of the cars is complete and the cars are in the area',()=>{
  const meta=JSON.parse(readFileSync(new URL('../public/data/auto.json',import.meta.url),'utf8')), bytes=readFileSync(new URL('../public/data/auto.bin',import.meta.url))
  assert.equal(bytes.length,6*meta.cars)
  assert.ok(meta.cars>20000 && meta.cars<40000)
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length), n=meta.cars
  for (let i=0;i<n;i+=97) {
    const x=-3120+view.getUint16(2*i,true)/8, z=-6700+view.getUint16(2*n+2*i,true)/8
    assert.ok(x>-3125 && x<1405 && z>-6705 && z<505)
    assert.ok((bytes[5*n+i]&7)<5 && (bytes[5*n+i]>>3)<13)
  }
  assert.equal(meta.counts.bodies.reduce((a,b)=>a+b,0),n)
})
