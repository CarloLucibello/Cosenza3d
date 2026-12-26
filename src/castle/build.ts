import * as THREE from 'three'
import type { Point } from '../geo.ts'
import { Batch, type Key, type Vec } from './batch.ts'

export type Num = number|((p:Point)=>number)
export type Frame = { a:Point, d:Point, n:Point }
export type UV = [number,number]

export const area=(r:Point[])=>r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2
export const rect=(x0:number,x1:number,z0:number,z1:number):Point[]=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]
export const lerp=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const val=(v:Num,p:Point)=>typeof v==='number'?v:v(p)

// u runs along d = (n.z, -n.x), so (d, up, n) is right-handed and extruded slabs keep their winding.
export const frame=(a:Point,n:Point):Frame=>({a,n,d:[n[1],-n[0]]})
export const at=(F:Frame,u:number,y:number,o=0):Vec=>[F.a[0]+F.d[0]*u+F.n[0]*o,y,F.a[1]+F.d[1]*u+F.n[1]*o]
export const along=(F:Frame,x:number,z:number)=>(x-F.a[0])*F.d[0]+(z-F.a[1])*F.d[1]

export function offset(ring:Point[],d:number):Point[] {
  const s=Math.sign(area(ring)), n=ring.length
  const normal=(a:Point,b:Point):Point=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[1]-a[1])/l*s,-(b[0]-a[0])/l*s]}
  return ring.map((p,i)=>{
    const a=normal(ring[(i+n-1)%n],p), c=normal(p,ring[(i+1)%n])
    const k=d/Math.max(.35,1+a[0]*c[0]+a[1]*c[1])
    return [p[0]+(a[0]+c[0])*k,p[1]+(a[1]+c[1])*k]
  })
}

/** Outline of an arched opening as [u,v] points from the left foot to the right foot. */
export function arch(u:number,y:number,w:number,h:number,pointed=false,steps=7):UV[] {
  if (h<=0) return [[u-w/2,y],[u+w/2,y]]
  if (!pointed) {
    const spring=y+h-w/2, pts:UV[]=[[u-w/2,y],[u-w/2,spring]]
    for (let k=1;k<steps;k++) { const t=Math.PI*(1-k/steps); pts.push([u+Math.cos(t)*w/2,spring+Math.sin(t)*w/2]) }
    return [...pts,[u+w/2,spring],[u+w/2,y]]
  }
  const spring=y+h-w*.866, pts:UV[]=[[u-w/2,y],[u-w/2,spring]]
  const sweep=Math.PI/3
  for (let k=1;k<=steps;k++) { const t=Math.PI-sweep*k/steps; pts.push([u+w/2+Math.cos(t)*w,spring+Math.sin(t)*w]) }
  for (let k=1;k<steps;k++) { const t=sweep*(1-k/steps); pts.push([u-w/2+Math.cos(t)*w,spring+Math.sin(t)*w]) }
  return [...pts,[u+w/2,spring],[u+w/2,y]]
}

export function tools(b:Batch) {
  const walls=(key:Key,color:number,ring:Point[],y0:Num,y1:Num)=>{
    const s=Math.sign(area(ring))
    ring.forEach((p,i)=>{
      const q=ring[(i+1)%ring.length]
      b.face(key,color,[(q[1]-p[1])*s,0,-(q[0]-p[0])*s],[p[0],val(y0,p),p[1]],[q[0],val(y0,q),q[1]],[q[0],val(y1,q),q[1]],[p[0],val(y1,p),p[1]])
    })
  }
  const cap=(key:Key,color:number|((p:Point)=>number),ring:Point[],y:number,holes:Point[][]=[])=>{
    const v=(r:Point[])=>r.map(p=>new THREE.Vector2(...p)), all=[...ring,...holes.flat()]
    for (const t of THREE.ShapeUtils.triangulateShape(v(ring),holes.map(v))) {
      const p=t.map(i=>all[i])
      b.face(key,typeof color==='number'?color:p.map(color),[0,1,0],...p.map((q):Vec=>[q[0],y,q[1]]))
    }
  }
  const prism=(key:Key,color:number,ring:Point[],y0:Num,y1:number,top?:{key?:Key,color?:number})=>{
    walls(key,color,ring,y0,y1)
    cap(top?.key??key,top?.color??color,ring,y1)
  }
  const box=(key:Key,color:number,x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,top?:{key?:Key,color?:number})=>prism(key,color,rect(x0,x1,z0,z1),y0,y1,top)
  /** Box in a wall frame: u0..u1 along the wall, o0..o1 out of it. */
  const fbox=(F:Frame,key:Key,color:number,u0:number,u1:number,y0:number,y1:number,o0:number,o1:number)=>{
    const P=(u:number,y:number,o:number)=>at(F,u,y,o), n:Vec=[F.n[0],0,F.n[1]], d:Vec=[F.d[0],0,F.d[1]]
    b.face(key,color,n,P(u0,y0,o1),P(u1,y0,o1),P(u1,y1,o1),P(u0,y1,o1))
    b.face(key,color,[-d[0],0,-d[2]],P(u0,y0,o0),P(u0,y0,o1),P(u0,y1,o1),P(u0,y1,o0))
    b.face(key,color,d,P(u1,y0,o0),P(u1,y0,o1),P(u1,y1,o1),P(u1,y1,o0))
    b.face(key,color,[0,1,0],P(u0,y1,o0),P(u1,y1,o0),P(u1,y1,o1),P(u0,y1,o1))
  }
  /** Flat polygon given as [u,v] points, set `o` out of the wall. */
  const flat=(F:Frame,key:Key,color:number,pts:UV[],o:number)=>b.face(key,color,[F.n[0],0,F.n[1]],...pts.map(([u,v])=>at(F,u,v,o)))
  /** Extruded outline with holes: the outer face lies on the frame plane, the slab runs `depth` into the wall. */
  const slab=(key:Key,color:number,F:Frame,outline:UV[],holes:UV[][],depth:number)=>{
    const sh=new THREE.Shape(outline.map(([u,v])=>new THREE.Vector2(u,v)))
    for (const h of holes) sh.holes.push(new THREE.Path(h.map(([u,v])=>new THREE.Vector2(u,v))))
    const g=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:false,curveSegments:1})
    const m=new THREE.Matrix4().makeBasis(new THREE.Vector3(F.d[0],0,F.d[1]),new THREE.Vector3(0,1,0),new THREE.Vector3(F.n[0],0,F.n[1]))
    m.setPosition(F.a[0]-F.n[0]*depth,0,F.a[1]-F.n[1]*depth)
    g.applyMatrix4(m)
    b.mesh(key,color,g)
  }
  return {walls,cap,prism,box,fbox,flat,slab}
}
