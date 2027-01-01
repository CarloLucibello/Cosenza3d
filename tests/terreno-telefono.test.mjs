import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Texture } from 'three'
import { daylight } from '../src/daylight.ts'
import { valleyTile } from '../src/areas.ts'
import { terrain } from '../src/landscape.ts'
import { bank, ground } from './citta.mjs'

const meshesOf=scene=>{ const out=[]; scene.traverse(o=>{ if (o.isMesh) out.push(o) }); return out }
const corners=meshes=>meshes.flatMap(({geometry:{index,attributes:{position:p}}})=>
  Array.from(index.array,i=>[p.getX(i),p.getY(i),p.getZ(i)]))
const projectedArea=points=>{
  let total=0
  for (let i=0;i<points.length;i+=3) {
    const [a,b,c]=points.slice(i,i+3)
    total+=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))/2
  }
  return total
}
// Edges used by one triangle only that lie along a side of the box: where a piece of ground meets its neighbours.
const outline=(points,box)=>{
  const edges=new Set()
  for (let i=0;i<points.length;i+=3) for (let k=0;k<3;k++) {
    const a=String(points[i+k]), b=String(points[i+(k+1)%3])
    if (!edges.delete(b+' '+a)) edges.add(a+' '+b)
  }
  const along=e=>{
    const [a,b]=e.split(' ').map(p=>p.split(',').map(Number))
    return [[0,box.min.x],[0,box.max.x],[2,box.min.z],[2,box.max.z]].some(([axis,side])=>a[axis]===side && b[axis]===side)
  }
  return [...edges].filter(along).map(e=>e.split(' ').map(p=>p.split(',').map(Number)))
}
// Whether every end of the edges of one outline lies on an edge of the other, and the other way round.
const meet=(one,other)=>{
  const on=([a,b],p)=>{
    const t=Math.max(0,Math.min(1,(0+(p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1])+(p[2]-a[2])*(b[2]-a[2]))/Math.max(1e-9,(b[0]-a[0])**2+(b[1]-a[1])**2+(b[2]-a[2])**2)))
    return Math.hypot(...[0,1,2].map(k=>a[k]+t*(b[k]-a[k])-p[k]))<1e-4
  }
  const lies=(edges,against)=>edges.every(e=>e.every(p=>against.some(f=>on(f,p))))
  return lies(one,other) && lies(other,one)
}

// The river bends through it, so that bank cells of every kind lie along the sides of the pieces.
const sheet={x:0,z:-300,width:900,depth:900}
const scene=new Scene()
await terrain(scene,ground,[{photo:'city',area:sheet}],'valley',bank,true)
const shaded=meshesOf(scene).filter(m=>m.userData.beyond===Infinity)
const all=meshesOf(scene).filter(m=>!shaded.includes(m)), full=all.filter(m=>m.userData.range===200), coarse=all.filter(m=>m.userData.beyond!==undefined)
const far=all.filter(m=>!m.userData.zone)

test('Su telefono il terreno vicino ha sei versioni, con gli stessi bordi',()=>{
  assert.deepEqual([...new Set(coarse.map(m=>m.userData.beyond))].sort((a,b)=>a-b),[200,330,450,800,2000])
  assert.ok(full.every(m=>m.castShadow && m.userData.shadow==='sharp') && coarse.every(m=>!m.castShadow))
  const settori=Map.groupBy(full,m=>m.userData.zone), medi=coarse.filter(m=>m.userData.beyond===200)
  assert.equal(medi.length,settori.size)
  // A sector and its coarse version have the same nodes along their sides: they can stand side by side at any level.
  let fine=0, rough=0
  for (const mesh of medi) {
    const nodes=corners(settori.get(mesh.userData.zone)), points=corners([mesh])
    assert.ok(meet(outline(points,mesh.userData.zone),outline(nodes,mesh.userData.zone)))
    assert.ok(Math.abs(projectedArea(points)-projectedArea(nodes))<.01)
    fine+=nodes.length/3
    rough+=points.length/3
  }
  assert.ok(rough<fine/2,rough+" su "+fine)
  const lattice=new Map(corners(full).filter(([x,,z])=>x%5===0 && z%5===0).map(([x,y,z])=>[x+','+z,y]))
  const groups=[]
  scene.traverse(o=>{ if (o.isGroup) groups.push(o) })
  for (const tile of coarse.filter(m=>m.userData.beyond>=330)) {
    const group=groups.find(o=>o.userData.zone===tile.userData.zone && o.userData.range===tile.userData.beyond)
    const sectors=full.filter(m=>{ for (let o=m.parent;o;o=o.parent) if (o===group) return true })
    assert.ok(sectors.length>0)
    assert.ok(meet(outline(corners([tile]),tile.userData.zone),outline(corners(sectors),tile.userData.zone)))
  }
  // Their surface lies within the error of the full one: 1 m for the sectors, 4.5 m for the tiles.
  for (const [limit,meshes] of [[1,medi],[2.2,coarse.filter(m=>m.userData.beyond===330)],[4.5,coarse.filter(m=>m.userData.beyond===450 || m.userData.beyond===800)],[7,coarse.filter(m=>m.userData.beyond===2000)]]) {
    const points=corners(meshes)
    for (let i=0;i<points.length;i+=3) {
      const [a,b,c]=points.slice(i,i+3), area=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2])
      for (let x=Math.ceil(Math.min(a[0],b[0],c[0])/5)*5;x<=Math.max(a[0],b[0],c[0]);x+=5)
        for (let z=Math.ceil(Math.min(a[2],b[2],c[2])/5)*5;z<=Math.max(a[2],b[2],c[2]);z+=5) {
          const u=((x-a[0])*(c[2]-a[2])-(c[0]-a[0])*(z-a[2]))/area, v=((b[0]-a[0])*(z-a[2])-(x-a[0])*(b[2]-a[2]))/area
          if (u<0 || v<0 || u+v>1 || !lattice.has(x+','+z)) continue
          assert.ok(Math.abs(a[1]+u*(b[1]-a[1])+v*(c[1]-a[1])-lattice.get(x+','+z))<limit+.001,x+', '+z)
        }
    }
  }
})

test('Il terreno della mappa larga delle ombre ha pochi triangoli e non fa ombra su quello che si vede',()=>{
  assert.ok(shaded.length && shaded.every(m=>m.castShadow && m.userData.shadow==='wide'))
  const points=shaded.flatMap(mesh=>corners([mesh]).map(([x,y,z])=>[x,y+mesh.position.y,z]))
  assert.ok(points.length<corners(full).length/12,points.length/3+' triangoli')
  const lattice=new Map(corners(full).map(([x,y,z])=>[x+','+z,y]))
  let checked=0
  for (const [x,y,z] of points) {
    const ground=lattice.get(x+','+z)
    if (ground===undefined) continue
    checked++
    assert.ok(y<ground+.251 && y>ground-4,x+', '+z+': '+(y-ground))
  }
  assert.ok(checked>100)
})

test('Il terreno lontano copre il resto della valle con pochi triangoli e si incontra con il foglio al bordo',()=>{
  const near=all.filter(m=>m.userData.range===200)
  assert.ok(Math.abs(projectedArea(corners([...far,...near]))-valleyTile.width*valleyTile.depth)<1)
  const triangles=far.reduce((sum,m)=>sum+m.geometry.index.count/3,0)
  // The old far ground had 121,000 triangles.
  assert.ok(triangles<30000,String(triangles))
  assert.ok(far.length<=4)
  const edge=sheet.x-sheet.width/2
  const rim=meshes=>new Map(corners(meshes).filter(([x,,z])=>x===edge && Math.abs(z-sheet.z)<sheet.depth/2).map(([,y,z])=>[z,y]))
  const inner=rim(near), distant=rim(far)
  assert.ok(distant.size>10)
  // Each node of the far ground on the edge is a node of the sheet, at the same height.
  for (const [z,y] of distant) assert.ok(Math.abs(inner.get(z)-y)<1e-4,z)
})

test('Ogni vertice del terreno ha una normale rivolta verso l’alto',()=>{
  for (const {geometry:{attributes:{normal}},userData} of all) for (let i=0;i<normal.count;i++) {
    assert.ok(normal.getY(i)>0 && Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-5,'livello '+userData.beyond)
  }
})

test('Il cielo ha al più 3.000 triangoli e arriva 20 gradi sotto l’orizzonte',()=>{
  const {sky}=daylight(new Scene(),true,new Texture())
  assert.ok(sky.geometry.index.count/3<=3000)
  const p=sky.geometry.attributes.position
  let low=Infinity
  for (let i=0;i<p.count;i++) low=Math.min(low,p.getY(i)/9400)
  assert.ok(Math.abs(Math.asin(low)*180/Math.PI+20)<.01)
})
