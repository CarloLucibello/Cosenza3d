// Usage: node --experimental-strip-types scripts/heights.mjs [output folder] [ovest]
// Rasterises the top of every solid of the central area (or, with `ovest`, of the western district) on a 1 m grid.
// scripts/heights.py compares it with the LiDAR.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Group, Scene, Vector3 } from 'three'
import { centerTile, west as westArea } from '../src/areas.ts'
import { connectedWater } from '../src/acque.ts'
import { crossings } from '../src/bridges.ts'
import { addBuildings } from '../src/buildings.ts'
import { landscape, westGround } from '../src/geo.ts'
import { addLandmarks } from '../src/landmarks.ts'
import { addPlaces } from '../src/places.ts'
import { rampGround, westRoads } from '../src/westRoads.ts'

const args=process.argv.slice(2), ovest=args.includes('ovest')
const [out=ovest?'.cache/lidar/gioco-ovest':'.cache/lidar/gioco']=args.filter(a=>a!=='ovest')
const raw=name=>readFileSync(new URL('../public/data/'+name,import.meta.url))
const dem=name=>{
  const buf=raw(name)
  return new Int16Array(buf.buffer,buf.byteOffset,buf.byteLength/2)
}
const district=ovest ? JSON.parse(raw('ovest.json')) : null
const network=district?.network ?? JSON.parse(raw('network.json')), buildings=district?.buildings ?? JSON.parse(raw('buildings.json'))
const centre=JSON.parse(raw('network.json'))
const historic=landscape(dem('terrain.bin'),dem('valley.bin'),centre.rivers,dem('collegamento.bin'),dem('nord.bin'))
const base=ovest ? rampGround(connectedWater([...centre.rivers,...district.network.rivers,...JSON.parse(raw('collegamento.json')).network.rivers,
  ...JSON.parse(raw('nord.json')).network.rivers],
  westGround(dem('ovest.bin'),historic.ground)).ground) : historic.ground
const roads=ovest ? westRoads(network,base) : null
// The terrain that is drawn: the western ramp lowers it under the underpass.
const ground=roads ? roads.ramp.terrain : base
const area=ovest ? westArea : centerTile
const west=area.x-area.width/2, north=area.z-area.depth/2
const cols=area.width+1, rows=area.depth+1

function top(object) {
  const heights=new Float32Array(cols*rows).fill(NaN), p=[new Vector3(),new Vector3(),new Vector3()]
  object.updateMatrixWorld(true)
  object.traverse(mesh=>{
    if (!mesh.isMesh) return
    const position=mesh.geometry.getAttribute('position'), index=mesh.geometry.index, drawn=mesh.geometry.drawRange
    const end=Math.min(index?.count??position.count,drawn.start+drawn.count)
    for (let i=drawn.start;i<end;i+=3) {
      p.forEach((v,k)=>v.fromBufferAttribute(position,index?index.getX(i+k):i+k).applyMatrix4(mesh.matrixWorld))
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
const folder=ovest ? 'places/ovest/' : 'places/'
const modules={}
for (const name of readdirSync(new URL('../src/'+folder,import.meta.url))) {
  if (name.endsWith('.place.ts')) modules[name]=(await import('../src/'+folder+name)).default
}
const [places,extra]=layer(scene=>addPlaces(scene,buildings,base,modules))
const objects=[...places.children]
// In the west the buildings that the LiDAR does not show (built later) are listed apart.
const seen=b=>!ovest || b.source==='LiDAR'
const [houses]=layer(scene=>addBuildings(scene,extra.buildings.filter(seen),base,false,ovest?westArea:undefined))
if (ovest) {
  const [later]=layer(scene=>addBuildings(scene,extra.buildings.filter(b=>!seen(b)),base,false,westArea))
  later.name='Case senza LiDAR (costruite dopo il rilievo)'
  objects.push(later)
}
const [bridges]=layer(scene=>{
  crossings(scene,network.bridges,base)
  if (roads) scene.add(roads.object)
})
if (!ovest) objects.push(...layer(scene=>addLandmarks(scene,base))[0].children)
const names=objects.map((object,i)=>{
  const holder=new Group()
  holder.add(object)
  const file='luogo-'+i
  save(file,top(holder))
  return [file,object.name || 'monumento '+i]
})
// Balconies and chimneys are no volumes: the western ones would widen every outline.
if (ovest) houses.remove(...houses.children.filter(m=>m.name==='Dettagli'))
save('case',top(houses))
save('ponti',top(bridges))
save('suolo',Float32Array.from({length:cols*rows},(_,i)=>ground(west+i%cols,north+Math.floor(i/cols))))
writeFileSync(join(out,'indice.json'),JSON.stringify({west,north,cols,rows,names}))
console.log(names.length+' luoghi, case, ponti e suolo in '+out)
