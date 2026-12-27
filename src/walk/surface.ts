import { contains, type Area } from '../areas.ts'
import { footbridges } from '../bridges.ts'
import { spatialIndex } from '../flight.ts'
import type { Ground, Network, Obstacle } from '../geo.ts'
import type { Plant } from '../vegetation.ts'

type Terrain={
  area:Area, ground:Ground, floor:Ground, buildings:Obstacle[], barriers:Obstacle[],
  bridges:Network['bridges'], furniture:Obstacle[], trees:Plant[], sidewalk?:Ground
}

export function walkingSurface({area,ground,floor,buildings,barriers,bridges,furniture,trees,sidewalk=()=>-Infinity}:Terrain):Ground {
  const structures=spatialIndex([...buildings.filter(b=>!b.tread && !b.overhead),...furniture],.45)
  const steps=spatialIndex(buildings.filter(b=>b.tread).map(b=>({...b,top:typeof b.tread==='function'?b.tread:b.top})),0)
  const banks=spatialIndex(barriers,.35)
  const deck=footbridges(bridges,ground)
  const trunks=new Map<number,Plant[]>()
  const key=(x:number,z:number)=>Math.floor(x/8)+Math.floor(z/8)*1024
  for(const p of trees) {
    const [x,,z]=p
    if(!contains(area,x,z,1)) continue
    const id=key(x,z)
    if(!trunks.has(id)) trunks.set(id,[])
    trunks.get(id)!.push(p)
  }
  return (x,z)=>{
    if(!contains(area,x,z) || structures(x,z)>-Infinity) return -Infinity
    const h=deck(x,z)
    if(h>-Infinity) return h
    const y=floor(x,z)
    if(banks(x,z)>-Infinity || y>ground(x,z)+.01) return -Infinity
    const cell=key(x,z)
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
      const bucket=trunks.get(cell+i+1024*j)
      if(bucket) for(const [u,,v,,height] of bucket) {
        if((x-u)**2+(z-v)**2<(.29+.024*height)**2) return -Infinity
      }
    }
    // Whoever stands on a step does not feel the slope of the ground under it.
    const tread=steps(x,z)
    if(tread<=y && Math.hypot(floor(x+.2,z)-y,floor(x,z+.2)-y)>.16) return -Infinity
    return Math.max(y,tread,sidewalk(x,z))
  }
}
