import { connectedWater } from './acque.ts'
import { contains, city } from './areas.ts'
import { near as besideDuomo } from './duomo/piazza.ts'
import { clamp, sampleGrid, type Ground, type Network } from './geo.ts'
import { levelTrack } from './places/ovest/pista.ts'
import type { Lattice } from './riverbed.ts'
import { roadSpans, type RoadKind } from './roadSurface.ts'
import { cos, sin, length, x0, z0 } from './westRamp.ts'

export const motorRoad=(kind:RoadKind)=>kind==='street' || kind==='avenue' || kind==='single' || kind==='service'

// Keep the order of the road indices in marciapiedi.json and the historical order of the waterways.
export function streetTerrain(base:Ground,[center,link,west,...outer]:Network[],styles?:RoadKind[]) {
  const roads=[center,link,west,...outer].flatMap(n=>n.roads)
  const rivers=[center,west,link,...outer].flatMap(n=>n.rivers)
  const terrain=connectedWater(rivers,base)
  if (styles) gradeRoads(terrain.survey,roads,styles)
  levelTrack(terrain.survey)
  return {...terrain,roads,rivers}
}

function protectedAt(x:number,z:number) {
  const u=(x-x0)*sin-(z-z0)*cos, v=(x-x0)*cos+(z-z0)*sin
  return u>=-15 && u<=length+22 && Math.abs(v)<30 ||
    [-5,5].some(a=>[-5,5].some(b=>besideDuomo(x+a,z+b)))
}

/** Repair road grades on the survey grid itself, before drawing the ground or placing anything on it. */
export function gradeRoads(grid:Lattice,roads:Network['roads'],styles:RoadKind[]) {
  if (roads.length!==styles.length) throw new Error('Dati stradali incompleti')
  const {step,x:left,z:north,cols,heights,owner}=grid
  const ground=sampleGrid(heights,grid), original=heights.slice()
  const sum=new Float32Array(heights.length), count=new Uint16Array(heights.length)
  const weights=new Map<number,number>()
  // The same triangles as sampleGrid. A vertex shared by the two ends influences their difference only once.
  function endpoint(x:number,z:number,sign:number) {
    const u=(x-left)/step,v=(z-north)/step,i=Math.floor(u),j=Math.floor(v)
    const t=u-i,s=v-j,k=i+j*cols
    const add=(id:number,w:number)=>weights.set(id,(weights.get(id)??0)+w*sign)
    if (t+s<=1) {
      add(k,1-t-s)
      add(k+1,t)
      add(k+cols,s)
    } else {
      add(k+cols+1,t+s-1)
      add(k+1,1-s)
      add(k+cols,1-t)
    }
  }
  function limitGrade(x:number,z:number,dx:number,dz:number,limit:number,curvature=false) {
    const a=ground(x+dx,z+dz), b=ground(x-dx,z-dz)
    const rise=curvature?a+b-2*ground(x,z):a-b
    if (Math.abs(rise)<=limit+.05) return
    weights.clear()
    endpoint(x+dx,z+dz,1)
    endpoint(x-dx,z-dz,curvature?1:-1)
    if (curvature) endpoint(x,z,-2)
    let norm=0
    for (const w of weights.values()) norm+=w*w
    const change=(clamp(rise,-limit,limit)-rise)/Math.max(.25,norm)
    for (const [k,w] of weights) {
      if (!w || owner[k] || protectedAt(left+k%cols*step,north+Math.floor(k/cols)*step)) continue
      sum[k]+=change*w
      count[k]++
    }
  }
  // Apply competing corrections together at junctions. Finish along the axis so the shoulders cannot introduce a ramp.
  for (let pass=0;pass<9;pass++) {
    for (const [i,road] of roads.entries()) {
      if (!motorRoad(styles[i])) continue
      const half=road[1]/2
      for (const {x,z,dx,dz,length} of roadSpans(road)) {
        const n=Math.max(1,Math.ceil(length/2))
        for (let j=0;j<n;j++) {
          const s=(j+.5)*length/n, a=x+dx*s,b=z+dz*s
          if (!contains(city,a,b)) continue
          if (pass<4) limitGrade(a,b,-dz*half,dx*half,.14*road[1])
          limitGrade(a,b,dx*2,dz*2,.8)
          // On diagonals the grid can leave a series of humps even when the average grade is small.
          if (pass>=4 && s>=3.5 && s+3.5<=length) limitGrade(a,b,dx*3.5,dz*3.5,.1,true)
        }
      }
    }
    for (let k=0;k<count.length;k++) {
      if (!count[k]) continue
      const delta=heights[k]-original[k]+sum[k]/count[k]
      heights[k]=original[k]+clamp(delta,-1.6,1.6)
      sum[k]=count[k]=0
    }
  }
  for (let k=0;k<heights.length;k++) {
    if (heights[k]===original[k]) continue
    // Use the same millimetres as the collision file. One Float32 bit can flip a slope exactly at the walking limit.
    const change=Math.round((heights[k]-original[k])*10)
    heights[k]=(Math.round(original[k]*1000)+100*change)/1000
  }
}
