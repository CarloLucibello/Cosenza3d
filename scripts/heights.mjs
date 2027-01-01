// Usage: node --experimental-strip-types scripts/heights.mjs [output folder] [district name]
// Rasterises the top of every solid of the central area, or of the district with that name, on a 1 m grid.
// scripts/heights.py compares it with the LiDAR.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Group, Matrix4, Scene, Vector3 } from 'three'
import { centerTile, city, contains, east, extensions, north as northArea, rende, south, west as westArea } from '../src/areas.ts'
import { crossings } from '../src/bridges.ts'
import { addBuildings, signedArea } from '../src/buildings.ts'
import { landscape, westGround } from '../src/geo.ts'
import { addLandmarks } from '../src/landmarks.ts'
import { addPlaces } from '../src/places.ts'
import { rampGround, westRoads } from '../src/westRoads.ts'
import { streetTerrain } from '../src/sedeStradale.ts'

const areas={collegamento:south,ovest:westArea,nord:northArea,est:east,rende,...Object.fromEntries(extensions.map(({id,area})=>[id,area]))}
const args=process.argv.slice(2), zone=args.find(a=>a in areas), ovest=zone==='ovest'
const [out='.cache/lidar/gioco'+(zone?'-'+zone:'')]=args.filter(a=>a!==zone)
const raw=name=>readFileSync(new URL('../public/data/'+name,import.meta.url))
const dem=name=>{
  const buf=raw(name)
  return new Int16Array(buf.buffer,buf.byteOffset,buf.byteLength/2)
}
const json=name=>JSON.parse(raw(name+'.json'))
const centre=json('network'), districts=Object.fromEntries(Object.keys(areas).map(name=>[name,json(name)]))
const area=areas[zone] ?? centerTile, inside=p=>contains(area,...p)
// The first corner decides which district draws houses on the overlapping sheets (src/district.ts).
const shared=zone==='rende' ? districts.nord : zone==='nord' || zone==='est' ? districts.collegamento : {buildings:[],network:{bridges:[]}}
const assigned=zone==='collegamento' ? [northArea,east] : zone==='nord' ? [rende] : []
const network=districts[zone]?.network ?? centre
const buildings=zone ? [
  ...shared.buildings.filter(b=>inside(b.ring[0])),
  ...districts[zone].buildings.filter(b=>!assigned.some(a=>contains(a,...b.ring[0]))),
] : json('buildings')
const sheets=extensions.map(({id,tile})=>({tile,heights:dem(id+'.bin')}))
const historic=landscape(dem('terrain.bin'),dem('valley.bin'),centre.rivers,dem('collegamento.bin'),dem('nord.bin'),dem('est.bin'),dem('rende.bin'),sheets)
const outer=Object.values(districts).map(d=>d.network)
const styles=[...json('marciapiedi').styles,...extensions.flatMap(({id})=>districts[id].styles)]
const water=streetTerrain(westGround(dem('ovest.bin'),historic.ground),[centre,...outer],styles)
const base=rampGround(water.ground)
const roads=ovest ? westRoads(network,base) : null
// The terrain that is drawn: the western ramp lowers it under the underpass.
const ground=roads ? roads.ramp.terrain : base
const west=area.x-area.width/2, north=area.z-area.depth/2
const cols=area.width+1, rows=area.depth+1

function top(object) {
  const heights=new Float32Array(cols*rows).fill(NaN), p=[new Vector3(),new Vector3(),new Vector3()]
  object.updateMatrixWorld(true)
  object.traverse(mesh=>{
    if (!mesh.isMesh) return
    // At zero distance a far mesh (or an entire group of them) cannot cover the measured roof.
    for (let o=mesh;o;o=o.parent) if (o.userData.beyond>0) return
    const position=mesh.geometry.getAttribute('position'), index=mesh.geometry.index, drawn=mesh.geometry.drawRange
    const end=Math.min(index?.count??position.count,drawn.start+drawn.count)
    const copies=mesh.isInstancedMesh?Array.from({length:mesh.count},(_,i)=>{ const m=new Matrix4(); mesh.getMatrixAt(i,m); return m.premultiply(mesh.matrixWorld) }):[mesh.matrixWorld]
    for (const matrix of copies) for (let i=drawn.start;i<end;i+=3) {
      p.forEach((v,k)=>v.fromBufferAttribute(position,index?index.getX(i+k):i+k).applyMatrix4(matrix))
      const [a,b,c]=p, area=(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
      if (Math.abs(area)<1e-9) continue
      const xs=p.map(v=>v.x-west), zs=p.map(v=>v.z-north)
      for (let row=Math.max(0,Math.ceil(Math.min(...zs)));row<=Math.min(rows-1,Math.max(...zs));row++) {
        for (let col=Math.max(0,Math.ceil(Math.min(...xs)));col<=Math.min(cols-1,Math.max(...xs));col++) {
          const x=col+west, z=row+north
          const u=((x-a.x)*(c.z-a.z)-(z-a.z)*(c.x-a.x))/area, v=((b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x))/area
          if (u<0 || v<0 || u+v>1) continue
          const y=a.y+u*(b.y-a.y)+v*(c.y-a.y), i=row*cols+col
          if (!(heights[i]>=y)) heights[i]=y
        }
      }
    }
  })
  return heights
}

mkdirSync(out,{recursive:true})
const save=(name,data)=>writeFileSync(join(out,name+'.f32'),data)
const layer=build=>{ const scene=new Scene(); const result=build(scene); return [scene,result] }
const folder=zone ? 'places/'+(extensions.some(e=>e.id===zone)?'estensioni/':'')+zone+'/' : 'places/'
const modules={}
const models=new URL('../src/'+folder,import.meta.url)
for (const name of existsSync(models)?readdirSync(models):[]) {
  if (name.endsWith('.place.ts')) modules[name]=(await import('../src/'+folder+name)).default
}
const [places,extra]=layer(scene=>addPlaces(scene,buildings,base,modules))
const objects=[...places.children]
// Keep later construction and estimated heights separate, including in the centre.
const seen=b=>b.source==='LiDAR'
const district=zone==='collegamento' ? city : areas[zone]
const [houses]=layer(scene=>addBuildings(scene,extra.buildings.filter(seen),base,false,district))
const footprints=extra.buildings.filter(b=>seen(b) && b.roof && Math.abs(signedArea(b.ring))>=3)
  .map(({id,ring,holes,roof})=>({id,ring,holes,roof}))
writeFileSync(join(out,'sagome.json'),JSON.stringify(footprints))
const estimates=extra.buildings.filter(b=>!seen(b))
if (estimates.length) {
  const [later]=layer(scene=>addBuildings(scene,estimates,base,false,district))
  later.name='Case senza LiDAR (altezza stimata o da altra fonte)'
  objects.push(later)
}
const [bridges]=layer(scene=>{
  crossings(scene,[...network.bridges,...shared.network.bridges.filter(b=>b.p.some(inside))],base)
  if (roads) scene.add(roads.object)
})
if (!zone) objects.push(...layer(scene=>addLandmarks(scene,base))[0].children)
const names=objects.map((object,i)=>{
  const holder=new Group()
  holder.add(object)
  const file='luogo-'+i
  save(file,top(holder))
  return [file,object.name || 'monumento '+i]
})
// Balconies and chimneys are no volumes: those of the modern districts would widen every outline.
if (zone) houses.remove(...houses.children.filter(m=>m.name==='Dettagli'))
save('case',top(houses))
save('ponti',top(bridges))
save('suolo',Float32Array.from({length:cols*rows},(_,i)=>ground(west+i%cols,north+Math.floor(i/cols))))
writeFileSync(join(out,'indice.json'),JSON.stringify({west,north,cols,rows,names}))
console.log(names.length+' luoghi, case, ponti e suolo in '+out)
