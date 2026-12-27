import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene, Vector3 } from 'three'
import { connectedWater } from '../src/acque.ts'
import { city } from '../src/areas.ts'
import { Flight, neutral } from '../src/flight.ts'
import { landscape, lattice, sampleGrid, westGround } from '../src/geo.ts'
import { rampGround } from '../src/westRoads.ts'
import { corsoVisits, westVisits } from '../src/map.ts'
import { sidewalks } from '../src/marciapiedi.ts'
import { walkAt, walkStops } from '../src/walk/route.ts'
import { walkingSurface } from '../src/walk/surface.ts'

// A rough 5 m terrain, so that the straight stretches need extra sections.
const area={x:0,z:0,width:100,depth:100}
const ground=sampleGrid(Float32Array.from({length:21**2},(_,i)=>10+((i%21)%2)*.3+(Math.floor(i/21)%3)*.04),lattice(area,5))

// Eastwards along the southern side of a road 9 m wide: 14 cm, then a 3 cm crossing.
const samples=Array.from({length:9},(_,i)=>[-20+5*i,4.5,-20+5*i,6.5,i<7?.14:.03])
function encode(list) {
  let last=[0,0,0,0,0]
  return list.flatMap(s=>{
    const cm=s.map(v=>Math.round(v*100)), delta=cm.map((v,i)=>v-last[i])
    last=cm
    return delta
  })
}
const scene=new Scene()
const {surface}=sidewalks(scene,{strips:[encode(samples)]},ground,false)

function triangles(meshes,visit) {
  const p=[new Vector3(),new Vector3(),new Vector3()], normal=new Vector3()
  let count=0
  for (const {geometry} of meshes) {
    const index=geometry.index.array, position=geometry.getAttribute('position')
    for (let i=0;i<index.length;i+=3) {
      count++
      if (!visit) continue
      p.forEach((v,j)=>v.fromBufferAttribute(position,index[i+j]))
      normal.subVectors(p[1],p[0]).cross(p[2].clone().sub(p[0]))
      visit(p,normal,geometry.getAttribute('normal'),index[i])
    }
  }
  return count
}

function clearance(list,walk,height) {
  for (let i=1;i<list.length;i++) for (const t of [0,.5,1]) {
    const [kx,kz,bx,bz,h]=list[i-1].map((v,j)=>v+(list[i][j]-v)*t)
    for (const s of [.01,.5,.99]) {
      const x=kx+(bx-kx)*s, z=kz+(bz-kz)*s, above=walk(x,z)-height(x,z)
      assert.ok(above>=Math.min(.05,h/2)-.006 && above<h+.3,`${x.toFixed(2)} ${z.toFixed(2)}: ${above}`)
    }
  }
}

test('Il piano dei marciapiedi resta sopra il terreno, anche a metà tratto',()=>{
  clearance(samples,surface,ground)
  assert.equal(surface(0,4.4),-Infinity)
  assert.equal(surface(0,6.6),-Infinity)
  assert.equal(surface(21,5),-Infinity)
})

test('Le facce guardano in alto e verso l\'esterno, la carreggiata compresa',()=>{
  const seen={top:0,road:0,houses:0,ends:0}
  triangles(scene.children,(p,n,normals,i)=>{
    n.normalize()
    assert.ok(n.dot(new Vector3(normals.getX(i),normals.getY(i),normals.getZ(i)))>.9)
    if (Math.abs(n.y)>.5) { assert.ok(n.y>0); seen.top++ }
    else if (p.every(v=>Math.abs(v.z-4.5)<.001)) { assert.ok(n.z<-.99); seen.road++ }
    else if (p.every(v=>Math.abs(v.z-6.5)<.001)) { assert.ok(n.z>.99); seen.houses++ }
    else { assert.ok(n.x*p[0].x>0); seen.ends++ }
  })
  assert.ok(seen.top && seen.road && seen.houses)
  assert.equal(seen.ends,8)
  assert.ok(scene.children.every(m=>m.name.startsWith('Marciapiedi') && m.receiveShadow && !m.castShadow && m.userData.range))
})

test('Un pedone sale dalla carreggiata, percorre il marciapiede e scende',()=>{
  const footway=walkingSurface({area,ground,floor:ground,buildings:[],barriers:[],bridges:[],furniture:[],trees:[],sidewalk:surface})
  const person=new Flight(ground,[],area)
  person.airspace={...person.airspace,footway}
  assert.ok(person.land({x:-10,z:2,heading:180,pitch:0}))
  function walk(heading,seconds) {
    person.pose.heading=heading
    for (let i=0;i<seconds*10;i++) person.step(.1,{...neutral(),forward:1})
    const {x,y,z}=person.pose
    assert.ok(Math.abs(y-1.7-Math.max(ground(x,z),surface(x,z)))<1e-6)
    return person.pose
  }
  assert.ok(walk(180,.6).z>5)
  assert.ok(surface(person.pose.x,person.pose.z)>ground(person.pose.x,person.pose.z))
  assert.ok(walk(90,3).x>5)
  assert.ok(walk(0,.6).z<3)
  assert.equal(surface(person.pose.x,person.pose.z),-Infinity)
})

const raw=name=>new URL('../public/data/'+name,import.meta.url)
test('I marciapiedi della città stanno nel budget e lasciano libere le partenze a piedi',t=>{
  const json=name=>JSON.parse(readFileSync(raw(name+'.json')))
  const dem=name=>{
    const buf=readFileSync(raw(name+'.bin'))
    return new Int16Array(buf.buffer,buf.byteOffset,buf.byteLength/2)
  }
  const network=json('network'), link=json('collegamento'), district=json('ovest'), uptown=json('nord'), data=json('marciapiedi')
  const historic=landscape(dem('terrain'),dem('valley'),network.rivers,dem('collegamento'),dem('nord'))
  const rivers=[...network.rivers,...district.network.rivers,...link.network.rivers,...uptown.network.rivers]
  const {ground:survey,floor,bank}=connectedWater(rivers,westGround(dem('ovest'),historic.ground))
  const ground=rampGround(survey)
  const town=new Scene()
  const walk=sidewalks(town,data,ground,false,bank).surface
  const count=triangles(town.children)
  t.diagnostic(`${data.strips.length} strisce, ${count} triangoli, ${town.children.length} mesh`)
  assert.ok(count>0 && count<=350000)

  // Every strip decodes into sane sections, with the walking surface neither under the ground nor hanging over it.
  let checked=0, low=0, high=0
  for (const flat of data.strips) {
    const sum=[0,0,0,0,0]
    let last
    for (let i=0;i<flat.length;i+=5) {
      const [kx,kz,bx,bz,h]=sum.map((_,j)=>(sum[j]+=flat[i+j])/100)
      const width=Math.hypot(bx-kx,bz-kz)
      assert.ok(width>.65 && width<3.6 && h>.02 && h<.2)
      const x=(kx+bx)/2, z=(kz+bz)/2
      checked++
      if (!(walk(x,z)>=ground(x,z)+Math.min(.05,h/2)-.02)) low++
      if (last) {
        const mx=(x+last[0])/2, mz=(z+last[1])/2
        if (walk(mx,mz)-ground(mx,mz)>.3) high++
      }
      last=[x,z]
    }
  }
  assert.ok(low<=checked*.001,`${low} campioni su ${checked} sotto il terreno`)
  assert.ok(high<=checked*.001,`${high} campioni su ${checked} sospesi sul terreno`)

  const height=(x,z)=>Math.max(floor(x,z),ground(x,z))
  const footway=walkingSurface({area:city,ground,floor:height,buildings:[],barriers:[],bridges:[],furniture:[],trees:[],sidewalk:walk})
  const person=new Flight(height,[],city)
  person.airspace={...person.airspace,footway}
  for (const view of [...corsoVisits.map(v=>v.walk),...westVisits.map(v=>v.walk),...walkStops.map(s=>walkAt(s.at))]) {
    assert.ok(person.land(view))
    for (let i=0;i<15;i++) person.step(.1,{...neutral(),forward:1})
    assert.ok(person.walker.distance>2.5,`${view.x} ${view.z}`)
  }
})
