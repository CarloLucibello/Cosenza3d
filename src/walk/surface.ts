import { contains, type Area } from '../areas.ts'
import { footbridges } from '../impalcati.ts'
import { spatialIndex } from '../ostacoli.ts'
import type { Ground, Network, Obstacle } from '../geo.ts'
import type { Plant } from '../vegetation.ts'
import { footway, treadMargin } from './footway.ts'

type Terrain={
  area:Area, ground:Ground, floor:Ground, buildings:Obstacle[], barriers:Obstacle[],
  bridges:Network['bridges'], furniture:Obstacle[], trees:Plant[], sidewalk?:Ground
}

export function walkingSurface({area,ground,floor,buildings,barriers,bridges,furniture,trees,sidewalk=()=>-Infinity}:Terrain):Ground {
  const blocked=spatialIndex([...buildings.filter(b=>!b.tread && !b.overhead),...furniture],.45)
  const steps=spatialIndex(buildings.filter(b=>b.tread).map(b=>({...b,top:typeof b.tread==='function'?b.tread:b.top})),treadMargin)
  const banks=spatialIndex(barriers,.35)
  const deck=footbridges(bridges,ground)
  const trunk=trunkIndex(area,trees)
  return footway({inside:(x,z)=>contains(area,x,z),blocked,deck,floor,ground,banks,trunk,steps,sidewalk})
}

export function trunkIndex(area:Area,trees:Plant[]) {
  const trunks=new Map<number,Plant[]>()
  const key=(x:number,z:number)=>Math.floor(x/8)+Math.floor(z/8)*1024
  for(const p of trees) {
    const [x,,z]=p
    if(!contains(area,x,z,1)) continue
    const id=key(x,z)
    if(!trunks.has(id)) trunks.set(id,[])
    trunks.get(id)!.push(p)
  }
  return (x:number,z:number,crown=false)=>{
    const cell=key(x,z)
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
      const bucket=trunks.get(cell+i+1024*j)
      if(bucket) for(const [u,,v,,height,radius] of bucket) {
        const clearance=crown ? Math.max(.8,radius??0) : .29+.024*height
        if((x-u)**2+(z-v)**2<clearance**2) return true
      }
    }
    return false
  }
}
