// Usage: node --experimental-strip-types scripts/heights.mjs [output folder]
// Rasterises the top of every solid of the central area on a 1 m grid. scripts/heights.py compares it with the LiDAR.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Group, Scene, Vector3 } from 'three'
import { centerTile } from '../src/areas.ts'
import { crossings } from '../src/bridges.ts'
import { addBuildings } from '../src/buildings.ts'
import { landscape } from '../src/geo.ts'
import { addLandmarks } from '../src/landmarks.ts'
import { addPlaces } from '../src/places.ts'

const [out='.cache/lidar/gioco']=process.argv.slice(2)
const raw=name=>readFileSync(new URL('../public/data/'+name,import.meta.url))
const dem=name=>{
  const buf=raw(name)
  return new Int16Array(buf.buffer,buf.byteOffset,buf.byteLength/2)
}
const network=JSON.parse(raw('network.json')), buildings=JSON.parse(raw('buildings.json'))
const {ground}=landscape(dem('terrain.bin'),dem('valley.bin'),network.rivers,dem('collegamento.bin'))
const west=centerTile.x-centerTile.width/2, north=centerTile.z-centerTile.depth/2
const cols=centerTile.width+1, rows=centerTile.depth+1

function top(object) {
  const heights=new Float32Array(cols*rows).fill(NaN), p=[new Vector3(),new Vector3(),new Vector3()]
  object.updateMatrixWorld(true)
  object.traverse(mesh=>{
    if (!mesh.isMesh) return
    const position=mesh.geometry.getAttribute('position'), index=mesh.geometry.index, count=index?.count??position.count
    for (let i=0;i<count;i+=3) {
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
const modules={}
for (const name of readdirSync(new URL('../src/places/',import.meta.url))) {
  if (name.endsWith('.place.ts')) modules[name]=(await import('../src/places/'+name)).default
}
const [places,extra]=layer(scene=>addPlaces(scene,buildings,ground,modules))
const objects=[...places.children]
const [landmarks]=layer(scene=>addLandmarks(scene,ground))
const [houses]=layer(scene=>addBuildings(scene,extra.buildings,ground))
const [bridges]=layer(scene=>crossings(scene,network.bridges,ground))
objects.push(...landmarks.children)
const names=objects.map((object,i)=>{
  const holder=new Group()
  holder.add(object)
  const file='luogo-'+i
  save(file,top(holder))
  return [file,object.name || 'monumento '+i]
})
save('case',top(houses))
save('ponti',top(bridges))
save('suolo',Float32Array.from({length:cols*rows},(_,i)=>ground(west+i%cols,north+Math.floor(i/cols))))
writeFileSync(join(out,'indice.json'),JSON.stringify({west,north,cols,rows,names}))
console.log(names.length+' luoghi, case, ponti e suolo in '+out)
