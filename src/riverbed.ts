import { clamp, mix, sampleGrid, smooth, type Grid } from './numeri.ts'
import type { Channel, Ground, Wall } from './geo.ts'

/** Height of the bed relative to the water at `d` metres beyond the edge of the channel (negative inside). */
export const bedAt = (d:number) => clamp(d*.52-.52,-1.2,4.2)

type Section = { from:number, side:0|1, y:number, half:number, wall?:Wall }

/** Cross-section of the river through a point close to its k-th point. */
function section(path:Channel, k:number, x:number, z:number):Section {
  let best=Infinity, found!:Section
  for (let j=Math.max(1,k-4);j<=Math.min(path.length-1,k+5);j++) {
    const a=path[j-1], b=path[j], tx=b.x-a.x, tz=b.z-a.z
    const t=clamp(((x-a.x)*tx+(z-a.z)*tz)/Math.max(.001,tx*tx+tz*tz)), dx=x-a.x-t*tx, dz=z-a.z-t*tz, from=Math.hypot(dx,dz)
    if (from>=best) continue
    best=from
    const side=dz*tx-dx*tz>0?1:0, inner=path.at(-1)!.along===0?1:0, along=mix(a.along,b.along,t)
    const fork=side===inner && along>-11 && along<40, u=a.walls?.[side], v=b.walls?.[side], shelf=u?.[2]!==undefined && v?.[2]!==undefined
    found={from,side,y:mix(a.y,b.y,t),half:mix(a.half,b.half,t),wall:!fork && u && v?[mix(u[0],v[0],t),mix(u[1],v[1],t),...shelf?[mix(u[2]!,v[2]!,t)]:[]] as Wall:undefined}
  }
  return found
}

/** The ground of a cell along the banks: the survey `h` dug to the bed, or raised to the wall behind. */
function bankHeight(h:number, paths:Map<Channel,number>, x:number, z:number) {
  const beds:number[]=[]
  for (const [path,k] of paths) {
    const {from,y,half,wall}=section(path,k,x,z), beyond=from-half
    // The terrain passes from the bed to the street under the body of the wall.
    const behind=wall?from-wall[0]-(wall[2]!==undefined?1.6:1.5):-1
    if (wall && behind>=0) h=Math.max(h,mix(wall[1]-.27,h,smooth((behind-1)/3)))
    // A bank with a shelf has it from close to the water up to the foot of the wall, whatever the survey says.
    else if (wall?.[2]!==undefined) return y+Math.max(-.5,Math.min(wall[2],(beyond+.3)*.9))
    else beds.push(wall?Math.min(h,y+bedAt(beyond)):mix(Math.min(h,y+bedAt(beyond)),h,smooth((beyond-3)/4)))
  }
  return Math.min(h,...beds)
}

/**
 * The survey on a grid: `heights` of the ground, `waterAbove` where the water stands over it, `banks` the cells where the grid is too coarse
 * for the edge of the water and the walls. For each point of the grid `owner` is 1 plus the index in `channels` of the river that is closest
 * to it, or 0, and `index` the point of that river.
 */
export type Lattice = Grid & {
  heights:Float32Array, waterAbove:Float32Array, banks:Uint8Array, channels:Channel[], owner:Uint8Array, index:Uint16Array
}

/** Ground and surface of the water of a lattice. Outside it the ground is `outside` and there is no water. */
export function riverGround(lattice:Lattice, outside:Ground, inside:(x:number,z:number)=>boolean) {
  const {x:left,z:north,cols,rows,step,heights,waterAbove,banks,channels,owner,index}=lattice
  const relief=sampleGrid(heights,lattice), surface=sampleGrid(waterAbove,lattice)
  const cell=(x:number,z:number)=>
    Math.min(rows-2,Math.floor((z-north)/step))*cols+Math.min(cols-2,Math.floor((x-left)/step))
  const bank=(x:number,z:number)=>banks[cell(x,z)]===1
  const ground:Ground=(x,z)=>{
    if (!inside(x,z)) return outside(x,z)
    const h=relief(x,z)
    if (!bank(x,z)) return h
    const paths=new Map<Channel,number>()
    const first=cell(x,z)
    for (const i of [first,first+1,first+cols,first+cols+1]) if (owner[i]) paths.set(channels[owner[i]-1],index[i])
    return bankHeight(h,paths,x,z)
  }
  const floor:Ground=(x,z)=>{
    if (!inside(x,z)) return -Infinity
    const above=surface(x,z)
    return above>0?relief(x,z)+above:-Infinity
  }
  return {ground,floor,bank}
}
