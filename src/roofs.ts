import { ShapeUtils, Vector2 } from 'three'
import type { Point } from './geo.ts'

// Height above the eaves is a·x + b·z + c. A roof is the lowest of its planes.
export type Plane = [number,number,number]
export type RoofKind = 'gable'|'hip'|'mono'|'flat'

const at=([a,b,c]:Plane,[x,z]:Point)=>a*x+b*z+c
export const lift=(planes:Plane[],p:Point)=>Math.min(...planes.map(plane=>at(plane,p)))

type Frame = { u:Point, v:Point, u0:number, u1:number, v0:number, v1:number }
const dot=(a:Point,b:Point)=>a[0]*b[0]+a[1]*b[1]

function smallestFrame(ring:Point[]) {
  let best:Frame|undefined, area=Infinity
  ring.forEach((a,i)=>{
    const b=ring[(i+1)%ring.length], length=Math.hypot(b[0]-a[0],b[1]-a[1])
    if (length<.8) return
    const u:Point=[(b[0]-a[0])/length,(b[1]-a[1])/length], v:Point=[-u[1],u[0]]
    const us=ring.map(p=>dot(p,u)), vs=ring.map(p=>dot(p,v))
    const frame={u,v,u0:Math.min(...us),u1:Math.max(...us),v0:Math.min(...vs),v1:Math.max(...vs)}
    const size=(frame.u1-frame.u0)*(frame.v1-frame.v0)
    if (size<area-.01) { area=size; best=frame }
  })
  return best!
}

export function roofPlanes(ring:Point[],kind:RoofKind,slope:number,rand:()=>number):{planes:Plane[],rise:number} {
  if (kind==='flat') return {planes:[[0,0,0]],rise:0}
  let {u,v,u0,u1,v0,v1}=smallestFrame(ring)
  if ((v1-v0)>(u1-u0)*(rand()<.5?1:1.25)) [u,v,u0,u1,v0,v1]=[v,u,v0,v1,u0,u1]
  const width=v1-v0, up=(axis:Point,start:number,t:number):Plane=>[axis[0]*t,axis[1]*t,-start*t]
  const down=(axis:Point,end:number,t:number):Plane=>[-axis[0]*t,-axis[1]*t,end*t]
  if (kind==='mono') {
    const t=Math.min(slope*.8,2.6/width)
    return {planes:[rand()<.5?up(v,v0,t):down(v,v1,t)],rise:t*width}
  }
  const t=Math.min(slope,3.6/(width/2)), planes=[up(v,v0,t),down(v,v1,t)]
  if (kind==='hip') planes.push(up(u,u0,t*1.15),down(u,u1,t*1.15))
  return {planes,rise:t*width/2}
}

function clip(poly:Point[],inside:(p:Point)=>number) {
  const result:Point[]=[]
  poly.forEach((a,i)=>{
    const b=poly[(i+1)%poly.length], da=inside(a), db=inside(b)
    if (da>=0) result.push(a)
    if (da*db<0) {
      const t=da/(da-db)
      result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
    }
  })
  return result
}

const convex=(ring:Point[])=>{
  let turn=0
  return ring.every((a,i)=>{
    const b=ring[(i+1)%ring.length], c=ring[(i+2)%ring.length], cross=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])
    if (Math.abs(cross)<1e-9) return true
    if (!turn) turn=Math.sign(cross)
    return cross*turn>0
  })
}

// The outline cut into as few convex pieces as a greedy merge of the triangles of its triangulation finds.
function pieces(ring:Point[],holes:Point[][],merge:boolean):Point[][] {
  const contour=ring.map(p=>new Vector2(...p)), inner=holes.map(h=>h.map(p=>new Vector2(...p)))
  const points=[...contour,...inner.flat()].map(p=>[p.x,p.y] as Point)
  const list=ShapeUtils.triangulateShape(contour,inner).map(t=>t.slice())
  if (merge) for (let i=0;i<list.length;i++) {
    for (let j=i+1;j<list.length;j++) {
      const a=list[i], b=list[j]
      for (let k=0;k<a.length;k++) {
        const u=a[k], v=a[(k+1)%a.length], at=b.findIndex((w,m)=>w===v && b[(m+1)%b.length]===u)
        if (at<0) continue
        // From v round `a` to u, then along `b` from u back to v, without repeating them.
        const joined=[...a.slice(k+1),...a.slice(0,k+1),...Array.from({length:b.length-2},(_,t)=>b[(at+2+t)%b.length])]
        if (!convex(joined.map(n=>points[n]))) continue
        list[i]=joined
        list.splice(j,1)
        // The larger piece may now touch one it did not before.
        j=i
        break
      }
    }
  }
  return list.map(piece=>piece.map(n=>points[n]))
}

// Polygons in plan, as few as the planes and the shape of the outline allow, each lying on a single plane.
export function roofTriangles(ring:Point[],holes:Point[][],planes:Plane[]):{plane:Plane,triangle:Point[]}[] {
  // One plane leaves nothing to clip: any triangulation has the same number of triangles.
  const whole=!holes.length && convex(ring)
  return (whole?[ring]:pieces(ring,holes,planes.length>1)).flatMap(piece=>planes.flatMap(plane=>{
    let part=piece
    for (const other of planes) if (other!==plane && part.length) part=clip(part,p=>at(other,p)-at(plane,p))
    return Array.from({length:Math.max(0,part.length-2)},(_,i)=>({plane,triangle:[part[0],part[i+1],part[i+2]]}))
  }))
}

// Positions along a side, from 0 to 1, where the roof changes plane.
export function roofBreaks(a:Point,b:Point,planes:Plane[]) {
  const cuts=[0,1]
  planes.forEach((p,i)=>planes.slice(i+1).forEach(q=>{
    const da=at(p,a)-at(q,a), db=at(p,b)-at(q,b)
    if (da*db>=0) return
    const t=da/(da-db), point:Point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
    if (at(p,point)<lift(planes,point)+.001) cuts.push(t)
  }))
  return cuts.sort((x,y)=>x-y)
}

export const planeAt=(planes:Plane[],p:Point)=>planes.reduce((best,plane)=>at(plane,p)<at(best,p)?plane:best)
export { at as planeHeight }
