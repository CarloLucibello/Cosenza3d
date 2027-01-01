import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
import { openSite } from '../scripts/cantiere.mjs'

// The city is built once, as the site does; the file of the collisions is written from it and opened as the game does.
const site=await openSite(false)
after(()=>site.close())
const {solids}=await site.city()
const [{packSolids},{openSolids},{Flight,neutral,tourPose,duration},{spatialIndex},{walkingSurface},{city,contains,extensions},{promenade,walkAt,walkLength},map]=await Promise.all([
  '/src/blocchi/impacchetta.ts','/src/blocchi/collisioni.ts','/src/flight.ts','/src/ostacoli.ts','/src/walk/surface.ts','/src/areas.ts','/src/walk/route.ts','/src/map.ts'
].map(path=>site.load(path)))
const written=performance.now(), bytes=packSolids(solids), packing=performance.now()-written
const opening=performance.now(), packed=openSolids(bytes), opened=performance.now()-opening

const original={
  ground:solids.ground, floor:solids.floor,
  obstacle:spatialIndex([...solids.structures,...solids.barriers]),
  footway:walkingSurface({area:city,ground:solids.ground,floor:solids.floor,buildings:solids.structures,barriers:solids.barriers,
    bridges:solids.bridges,furniture:solids.furniture,trees:solids.trunks,sidewalk:solids.sidewalk})
}

const random=seed=>()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296 }
const rects=city.parts
const areas=rects.map(p=>p.width*p.depth), total=areas.reduce((a,b)=>a+b,0)
function inCity(rand) {
  let pick=rand()*total, k=0
  while (pick>areas[k]) pick-=areas[k++]
  const p=rects[k]
  return [p.x+(rand()-.5)*p.width,p.z+(rand()-.5)*p.depth]
}

// A 1 cm probe can skip a tread where the drone's clearance circles of two consecutive steps overlap.
const tolerance=.01, reach=[.005,.01,.02,.04,.065]
const outlines=[...solids.structures,...solids.barriers,...solids.furniture].map(({ring,top})=>({ring,top,
  box:[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))]}))
const within=({ring,box},x,z,r)=>x>=box[0]-r && x<=box[2]+r && z>=box[1]-r && z<=box[3]+r && ring.some((p,i)=>{
  const q=ring[(i+1)%ring.length], dx=q[0]-p[0], dz=q[1]-p[1], t=Math.min(1,Math.max(0,((x-p[0])*dx+(z-p[1])*dz)/(dx*dx+dz*dz||1)))
  return Math.hypot(x-p[0]-t*dx,z-p[1]-t*dz)<=r
})
/** Whether a point is within `r` metres of the outline of an obstacle: neighbours that are cut at the centimetre leave hairline cracks there. */
const onOutline=(x,z,r)=>outlines.some(o=>within(o,x,z,r))
/**
 * Where two obstacles reach the margin of the drone within millimetres of each other, rounding may let in only the lower one, which no point
 * nearby does: `top` must be that of an obstacle at the margin, with none higher well inside it.
 */
const surely=spatialIndex([...solids.structures,...solids.barriers],1.29)
const atMargin=(x,z,top)=>surely(x,z)<=top+tolerance && outlines.some(o=>Math.abs(o.top-top)<=tolerance && within(o,x,z,1.31))
/**
 * Compares a function of the file with the original at some points. A height must agree within a centimetre. Where it does not, or where
 * only one of the two is -Infinity, the packed value must be that of the original at a point a few centimetres away, or the point must be
 * within 2 cm of the outline of an obstacle, or at the margin of two: an edge has moved.
 */
function compare(name,points) {
  const before=original[name], after=packed[name]
  const stats={name,points:points.length,agree:0,edges:reach.map(()=>0),outline:0,lost:0,worst:0}
  for (const [x,z] of points) {
    const u=before(x,z), v=after(x,z)
    if (u===v || Number.isFinite(u) && Number.isFinite(v) && Math.abs(u-v)<=tolerance) {
      stats.agree++
      if (u!==v) stats.worst=Math.max(stats.worst,Math.abs(u-v))
      continue
    }
    const near=reach.findIndex(r=>Array.from({length:8},(_,i)=>{
      const w=before(x+r*Math.cos(i*Math.PI/4),z+r*Math.sin(i*Math.PI/4))
      return w===v || Number.isFinite(w) && Number.isFinite(v) && Math.abs(w-v)<=tolerance
    }).some(Boolean))
    if (near>=0) stats.edges[near]++
    else if (onOutline(x,z,.02) || name==='obstacle' && atMargin(x,z,v)) stats.outline++
    else { stats.lost++; if (stats.lost<4) console.log('Disaccordo',name,x,z,u,v) }
  }
  return stats
}
const report=stats=>console.log(`${stats.name}: ${stats.points} punti, ${stats.points-stats.agree} vicino a un bordo (${stats.edges.join('/')} a ${reach.map(r=>r*100).join('/')} cm, `+
  `${stats.outline} fessure lungo i contorni), ${stats.lost} senza giustificazione, scarto massimo ${(stats.worst*1000).toFixed(1)} mm`)
/** At most `share` of the points may be near an edge, and none anywhere else. */
const settle=(stats,share=.002)=>{
  report(stats)
  assert.equal(stats.lost,0)
  assert.ok(stats.points-stats.agree<=stats.points*share,stats.name)
}

test('Il lato del gioco non importa costruttori, dati del rilievo né three',async()=>{
  const {metafile}=await build({entryPoints:[new URL('../src/blocchi/collisioni.ts',import.meta.url).pathname],bundle:true,write:false,metafile:true,
    format:'esm',platform:'browser',logLevel:'error'})
  const inputs=Object.keys(metafile.inputs)
  assert.ok(inputs.every(path=>path.startsWith('src/')),inputs.join())
  for (const banned of ['three','geo.ts','bridges.ts','piazza.ts','flight.ts','areas.ts']) assert.ok(!inputs.some(path=>path.includes(banned)),banned)
})

test('Il file è piccolo e si apre in un attimo',()=>{
  const gz=gzipSync(bytes).length
  const openLimit=process.env.GITHUB_ACTIONS==='true'?1000:400
  console.log(`Collisioni: ${bytes.length} byte, ${gz} compressi; scrittura ${packing.toFixed(0)} ms, apertura ${opened.toFixed(0)} ms`)
  assert.ok(gz<2200e3)
  assert.ok(opened<openLimit,`Apertura ${opened.toFixed(0)} ms, limite ${openLimit} ms`)
})

test('Terreno e acqua coincidono nei punti a caso dell’area, ai margini compresi',()=>{
  const rand=random(11), points=Array.from({length:60000},()=>inCity(rand))
  for (const name of ['ground','floor']) {
    const stats=compare(name,points)
    report(stats)
    assert.equal(stats.points-stats.agree,0)
    assert.ok(stats.worst<.001)
  }
  // The area's edge: the floor is read at the height of the camera right up to it.
  const edge=[]
  for (const {x,z,width,depth} of rects) for (let t=-.5;t<=.5;t+=1/600) edge.push([x+t*width,z-depth/2],[x+t*width,z+depth/2],[x-width/2,z+t*depth],[x+width/2,z+t*depth])
  assert.equal(compare('floor',edge).lost,0)
})

test('Ostacoli del volo e passi a piedi coincidono nei punti a caso dell’area',()=>{
  const rand=random(7), points=Array.from({length:200000},()=>inCity(rand))
  settle(compare('obstacle',points))
  settle(compare('footway',points))
})

test('Lungo i bordi degli ostacoli, dove i margini fanno la differenza, i bordi stanno entro pochi centimetri',()=>{
  const rand=random(3), lists=[solids.structures,solids.barriers,solids.furniture], points=[]
  for (let i=0;i<30000;i++) {
    const list=lists[Math.floor(rand()*3)], o=list[Math.floor(rand()*list.length)], k=Math.floor(rand()*o.ring.length)
    const [a,b]=[o.ring[k],o.ring[(k+1)%o.ring.length]], t=rand(), d=(rand()-.5)*3.2
    const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz)||1, x=a[0]+t*dx-d*dz/length, z=a[1]+t*dz+d*dx/length
    if (contains(city,x,z)) points.push([x,z])
  }
  points.push([526.882,-990.884]) // 1.303 and 1.304 m from two barriers of different heights
  settle(compare('obstacle',points))
  settle(compare('footway',points))
})

test('Intorno a ogni scala e gradinata le pedate si trovano entro pochi centimetri',()=>{
  const rand=random(5), points=[]
  for (const o of solids.structures) {
    if (!o.tread) continue
    const xs=o.ring.map(p=>p[0]), zs=o.ring.map(p=>p[1])
    const x0=Math.min(...xs)-.5, x1=Math.max(...xs)+.5, z0=Math.min(...zs)-.5, z1=Math.max(...zs)+.5
    const n=Math.min(800,Math.ceil((x1-x0)*(z1-z0)/.0025))
    for (let i=0;i<n;i++) points.push([x0+rand()*(x1-x0),z0+rand()*(z1-z0)])
  }
  assert.ok(points.length>40000)
  settle(compare('footway',points),.01)
})

test('Lungo la passeggiata guidata e alle partenze a piedi i passi coincidono',()=>{
  const points=[]
  for (let s=0;s<=walkLength;s+=.05) {
    const {x,z,heading}=walkAt(s), a=heading*Math.PI/180
    for (const v of [-1,0,.4]) points.push([x+v*Math.cos(a),z+v*Math.sin(a)])
  }
  const visits=[...map.corsoVisits,...map.westVisits,...map.northVisits,...map.eastVisits,...map.rendeVisits,
    ...extensions.flatMap(e=>e.luoghi.filter(p=>p.walk).map(p=>({walk:p})))]
  for (const {walk} of visits) for (let dx=-2;dx<=2;dx+=.1) for (let dz=-2;dz<=2;dz+=.1) points.push([walk.x+dx,walk.z+dz])
  settle(compare('footway',points))
  for (const {walk} of visits) {
    assert.ok(Number.isFinite(packed.footway(walk.x,walk.z)),`${walk.x}, ${walk.z}`)
    assert.ok(Math.abs(packed.footway(walk.x,walk.z)-original.footway(walk.x,walk.z))<tolerance)
  }
})

test('Lungo i due voli guidati il drone resta alla stessa quota',()=>{
  const points=[]
  for (const route of ['centro','corso']) for (let t=0;t<=duration;t+=.02) {
    const {x,z}=tourPose(t,route)
    points.push([x,z])
  }
  settle(compare('obstacle',points))
  settle(compare('floor',points),0)
  for (const route of ['centro','corso']) {
    const [before,after]=[original,packed].map(airspace=>{
      const flight=new Flight(airspace.floor,[],city)
      flight.airspace={area:city,...airspace}
      flight.reset(0,route)
      flight.elapsed=0
      const poses=[]
      for (let i=0;i<duration*10;i++) { flight.step(.1,neutral()); poses.push({...flight.pose}) }
      return poses
    })
    for (const [i,p] of before.entries()) assert.ok(Math.abs(p.y-after[i].y)<tolerance,`${route} ${i/10} s`)
  }
})

function walker(airspace) {
  const person=new Flight(airspace.floor,[],city)
  person.airspace={area:city,...airspace}
  return person
}

test('Il file aperto si percorre a piedi lungo tutta la passeggiata guidata',()=>{
  const person=walker(packed)
  assert.ok(person.land(walkAt(0)))
  person.walker.guided=0
  for (let i=0;i<5000 && person.walker.guided!==null;i++) {
    person.step(.1,neutral())
    const {x,y,z}=person.pose
    assert.equal(y,packed.footway(x,z)+1.7)
    assert.ok(Math.abs(y-original.footway(x,z)-1.7)<tolerance)
  }
  assert.equal(person.walker.guided,null)
  assert.equal(person.walker.distance,walkLength)
  assert.deepEqual([person.pose.x,person.pose.z],[274,318])
  const keys={...neutral(),forward:1,boost:true}, other=walker(packed)
  assert.ok(other.land(walkAt(0)))
  for (const [x,z] of promenade.slice(1)) {
    const dx=x-other.pose.x, dz=z-other.pose.z
    other.pose.heading=Math.atan2(dx,-dz)*180/Math.PI
    const seconds=Math.hypot(dx,dz)/(30/3.6), count=Math.ceil(seconds/.1)
    for (let i=0;i<count;i++) other.step(seconds/count,keys)
    assert.ok(Math.hypot(x-other.pose.x,z-other.pose.z)<.001)
  }
})

test('Il file aperto si sale la scalinata dei Leoni da entrambi i lati della vasca',()=>{
  const foot=[-653.6,-603.3], top=[-686.7,-591.3], length=Math.hypot(top[0]-foot[0],top[1]-foot[1])
  const [u,v]=[(top[0]-foot[0])/length,(top[1]-foot[1])/length], heading=Math.atan2(u,-v)*180/Math.PI
  for (const side of [2,10.8]) {
    const person=walker(packed), along=()=>(person.pose.x-foot[0])*u+(person.pose.z-foot[1])*v
    assert.ok(person.land({x:foot[0]-4*u+side*v,z:foot[1]-4*v-side*u,heading,pitch:0}))
    for (let i=0;i<400 && along()<40;i++) person.step(.1,{...neutral(),forward:1})
    assert.ok(along()>=40,`corsia a ${side} m: fermo dopo ${along().toFixed(1)} m`)
    assert.ok(Math.abs(person.pose.y-1.7-250)<.6)
  }
})
