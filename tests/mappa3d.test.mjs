import { test } from 'node:test'
import assert from 'node:assert/strict'
import { city, contains } from '../src/areas.ts'
import { closest, closeUp, farthest, groundAt, initial, move, overview } from '../src/vistaMappa.ts'

const frame={width:390,height:844,fov:59}
const floor=()=>245, centre={x:195,y:422}
const near=(a,b)=>assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.06)

test('Mappa 3D · il terreno resta sotto il dito quando si trascina e si ingrandisce',()=>{
  const from={x:108,y:270}, to={x:240,y:410}
  const before=overview(initial,floor)
  near(groundAt(before,frame,centre,floor),initial)
  const point=groundAt(before,frame,from,floor)
  assert.ok(point.x<initial.x && point.z<initial.z)
  const after=move(initial,frame,from,to,.62)
  near(groundAt(overview(after,floor),frame,to,floor),point)
  assert.equal(overview(after,floor).heading,0)
  assert.equal(move(initial,frame,centre,centre,.001).distance,closest)
  assert.equal(move(initial,frame,centre,centre,100).distance,farthest)
  const edge=move(initial,frame,centre,{x:5000,y:475})
  assert.ok(contains(city,edge.x,edge.z))
})

test('Mappa 3D · il punto toccato sul pendio è al centro anche nella vista ravvicinata',()=>{
  const slope=(x,z)=>250+.18*x-.12*z
  const p=groundAt(overview(initial,slope),frame,centre,slope)
  near(p,initial)
  const close=closeUp(p,{floor:slope,obstacle:()=>350})
  assert.ok(close.y>350)
  assert.ok(Math.abs(close.y+(close.z-p.z)*Math.tan(close.pitch*Math.PI/180)-slope(p.x,p.z))<.001)
})
