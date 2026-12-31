import * as THREE from 'three'
import { quad, up, type Batch, type Vec } from './buildings.ts'
import { city, contains } from './areas.ts'
import { dist, type Ground, type Network, type Obstacle, type Point } from './geo.ts'
import type { RoadKind } from './roadSurface.ts'

type Road=Network['roads'][number]
type Around={
  ground:Ground
  /** Walls the steps run up to. */
  solid:Ground
  /** Where something else already covers the ground, or the way is not a stair. */
  taken:(x:number,z:number)=>boolean
}
/** A step from its lower edge to its upper one, left and right going up. */
export type Gradino={low:[Point,Point],high:[Point,Point],top:number,foot:number}

const pace=.1, rise=.165, reach=2.6
const nosing=new THREE.Color('#a49e92'), tread=new THREE.Color('#857d6f'), riser=new THREE.Color('#79736a')

/** The runs of a profile that climb without a real descent in between, as pairs of indices from the foot to the top. */
export function salite(height:number[],least=.6,slack=.3):[number,number][] {
  const runs:[number,number][]=[]
  let low=0, high=0, way=0
  const close=(a:number,b:number)=>{ if (Math.abs(height[b]-height[a])>=least) runs.push(height[a]<height[b]?[a,b]:[b,a]) }
  for (let i=1;i<height.length;i++) {
    if (height[i]>height[high]) high=i
    if (height[i]<height[low]) low=i
    if (way>=0 && height[high]-height[i]>slack && high>=low) { close(low,high); low=i; way=-1 }
    else if (way<=0 && height[i]-height[low]>slack && low>=high) { close(high,low); high=i; way=1 }
  }
  close(Math.min(low,high),Math.max(low,high))
  return runs
}

/** Steps along one stepped lane: as high as those of the photographs, as deep as the slope asks, from wall to wall where walls are near. */
export function gradini([path,width]:Road,{ground,solid,taken}:Around):Gradino[] {
  const points:Point[]=[]
  for (let i=1;i<path.length;i++) {
    const [a,b]=[path[i-1],path[i]], n=Math.max(1,Math.round(dist(a,b)/pace))
    for (let k=i>1?1:0;k<=n;k++) points.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])
  }
  const at=(i:number)=>points[Math.max(0,Math.min(points.length-1,i))]
  const across=(i:number):Point=>{ const [a,b]=[at(i-6),at(i+6)], l=dist(a,b)||1; return [-(b[1]-a[1])/l,(b[0]-a[0])/l] }
  const wing=(i:number,side:number)=>{
    const [x,z]=at(i),[nx,nz]=across(i)
    for (let d=.4;d<=reach;d+=.1) if (solid(x+side*d*nx,z+side*d*nz)>-Infinity) return d+.05
    return width/2+.1
  }
  // A lane that meets another cover, or a house, is cut there.
  const pieces:[number,number][]=[]
  let start=-1
  for (let i=0;i<=points.length;i++) {
    const free=i<points.length && contains(city,...points[i]) && !taken(...points[i]) && solid(...points[i])===-Infinity
    if (free && start<0) start=i
    if (!free && start>=0) { if (i-start>8) pieces.push([start,i-1]); start=-1 }
  }
  const out:Gradino[]=[]
  for (const [first,last] of pieces) {
    const raw=Array.from({length:last-first+1},(_,k)=>{ const [x,z]=at(first+k),[nx,nz]=across(first+k); return Math.max(...[-.7,0,.7].map(d=>ground(x+d*nx,z+d*nz))) })
    const smooth=raw.map((_,k)=>{ const w=Math.min(6,k,raw.length-1-k); return raw.slice(k-w,k+w+1).reduce((s,v)=>s+v)/(2*w+1) })
    for (const [foot,head] of salite(smooth)) {
      const way=Math.sign(head-foot), total=smooth[head]-smooth[foot], n=Math.round(total/rise), step=total/n
      let from=foot, below=smooth[foot], done=0
      for (let k=1;k<=n;k++) {
        let to=from
        while (to!==head && smooth[to]<smooth[foot]+k*step-1e-6) to+=way
        // On a bank too steep for a stair two rises make one step, as long as a foot still climbs it.
        if (Math.abs(to-from)*pace<.24 && k<n && (k-done+1)*step<.33) continue
        const begin=way*Math.max(way*from,way*to-Math.round(2.2/pace)), top=Math.max(smooth[foot]+k*step,below+.04)+.03
        const edge=(i:number):[Point,Point]=>{
          const [x,z]=at(first+i),[nx,nz]=across(first+i)
          return [[x-way*nx*wing(first+i,-way),z-way*nz*wing(first+i,-way)],[x+way*nx*wing(first+i,way),z+way*nz*wing(first+i,way)]]
        }
        if (to!==from) out.push({low:edge(begin),high:edge(to),top,foot:Math.min(below,smooth[begin])})
        from=to
        below=top
        done=k
      }
    }
  }
  return out
}

export function scalinate(roads:Road[],kinds:Map<Road,RoadKind>,around:Around,sector:(x:number,z:number)=>Batch):Obstacle[] {
  const treads:Obstacle[]=[]
  for (const road of roads) if (kinds.get(road)==='steps') for (const {low:[a,b],high:[d,c],top,foot} of gradini(road,around)) {
    const out=sector(...a), lift=([x,z]:Point,y=top):Vec=>[x,y,z]
    const depth=(dist(a,d)+dist(b,c))/2, t=Math.min(.5,.3/depth), mix=(p:Point,q:Point):Point=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
    const e=mix(a,d), f=mix(b,c), down:Vec=[a[0]-d[0],0,a[1]-d[1]], left:Vec=[a[0]-b[0],0,a[1]-b[1]], right:Vec=[-left[0],0,-left[2]]
    quad(out,lift(a),lift(b),lift(f),lift(e),nosing,up)
    quad(out,lift(e),lift(f),lift(c),lift(d),tread,up)
    quad(out,lift(a),lift(b),lift(b,foot-.15),lift(a,foot-.15),riser,down)
    const side=(p:Point,q:Point,facing:Vec)=>quad(out,lift(p),lift(q),lift(q,Math.min(around.ground(...q),top)-.15),lift(p,Math.min(around.ground(...p),foot)-.15),riser,facing)
    side(a,d,left)
    side(b,c,right)
    treads.push({ring:[a,b,c,d],top,tread:true})
  }
  return treads
}
