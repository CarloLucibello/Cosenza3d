import { test } from 'node:test'
import assert from 'node:assert/strict'
import { city, contains } from '../src/areas.ts'
import { closest, closeUp, farthest, pointAt, initial, move, overview } from '../src/vistaMappa.ts'

const frame={width:390,height:844,fov:59}
const floor=()=>245, centre={x:195,y:422}
const near=(a,b)=>assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.06)

test('Mappa 3D · il terreno resta sotto il dito quando si trascina e si ingrandisce',()=>{
  const from={x:108,y:270}, to={x:240,y:410}
  const before=overview(initial,floor)
  near(pointAt(before,frame,centre,floor),initial)
  const point=pointAt(before,frame,from,floor)
  assert.ok(point.x<initial.x && point.z<initial.z)
  const after=move(initial,frame,from,to,.62)
  near(pointAt(overview(after,floor),frame,to,floor),point)
  assert.equal(overview(after,floor).heading,0)
  assert.equal(move(initial,frame,centre,centre,.001).distance,closest)
  assert.equal(move(initial,frame,centre,centre,100).distance,farthest)
  const edge=move(initial,frame,centre,{x:5000,y:475})
  assert.ok(contains(city,edge.x,edge.z))
})

test('Mappa 3D · il punto toccato sul pendio è al centro anche nella vista ravvicinata',()=>{
  const slope=(x,z)=>250+.18*x-.12*z
  const p=pointAt(overview(initial,slope),frame,centre,slope)
  near(p,initial)
  const close=closeUp(p,{floor:slope,obstacle:()=>350})
  assert.ok(close.y>350)
  assert.ok(Math.abs(close.y+(close.z-p.z)*Math.tan(close.pitch*Math.PI/180)-slope(p.x,p.z))<.001)
})

test('Mappa 3D · toccando una casa si sceglie la casa e non il terreno dietro',()=>{
  const house=(x,z)=>Math.abs(x-20)<8 && Math.abs(z+300)<8
  const city=(x,z)=>floor()+(house(x,z)?20:0), eye=overview(initial,floor)
  const tops=[]
  for (let y=40;y<800;y+=1) {
    const p=pointAt(eye,frame,{x:195,y},city), behind=pointAt(eye,frame,{x:195,y},floor)
    if (p.z-behind.z>1) tops.push(p)
  }
  assert.ok(tops.length>5)
  for (const {x,z} of tops) assert.ok(Math.abs(x-20)<.1 && Math.abs(z+300)<8.1)
})
