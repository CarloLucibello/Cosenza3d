import { Kind, Shape, unit, type V3 } from './forme.ts'
import type { Spec } from './modelli.ts'

export type WheelDetail={sectors:number,rim:'spokes'|'flat'|'disc'|'none',barrel:boolean,simple?:boolean}

type P2=[number,number]
const dot2=(a:P2,b:P2)=>a[0]*b[0]+a[1]*b[1]
const avg=(a:P2,b:P2):P2=>{
  const x=a[0]+b[0], y=a[1]+b[1], l=Math.hypot(x,y)||1
  return [x/l,y/l]
}

/**
 * A wheel with its axis along z, outer face towards +z. The tyre is a surface of revolution with a rounded section; the rim has a
 * bright lip, a barrel, a dark dish behind five spokes, and a hub.
 */
export function wheel(s:Spec,d:WheelDetail) {
  const shape=new Shape()
  const R=s.r, hw=s.tyre/2, side=s.tyre*.6, rr=R-side, n=d.sectors
  const turn=(i:number)=>[Math.cos(2*Math.PI*i/n),Math.sin(2*Math.PI*i/n)] as P2
  // Radius and axial position of a surface of revolution, with the normal in the same plane.
  const at=(i:number,r:number,z:number):V3=>{ const [c,t]=turn(i); return [r*c,r*t,z] }
  const out=(i:number,m:P2):V3=>{ const [c,t]=turn(i); return [m[0]*c,m[0]*t,m[1]] }

  // Section of the tyre, outer bead to inner bead.
  const profile:P2[]=d.simple?[[rr+.02,hw*.9],[R-.01,hw*.7],[R,hw*.5],[R,-hw*.5]]
    :[[rr+.004,hw*.78],[rr+side*.55,hw],[R-.016,hw*.86],[R,hw*.5],[R,-hw*.5]]
  const normals=profile.slice(1).map(([r1,z1],i):P2=>{
    const m=unit([z1-profile[i][1],-(r1-profile[i][0]),0])
    return [m[0],m[1]]
  })
  // The section runs from the outer bead inwards: flip so that the normals point away from the tyre.
  const sign=normals[1][0]<0?-1:1
  normals.forEach((m,i)=>{ normals[i]=[m[0]*sign,m[1]*sign] })
  for (let k=0;k<normals.length;k++) {
    const a=profile[k], b=profile[k+1]
    // The bulge of the sidewall blends into the shoulder; the edges of the tread stay sharp.
    const edge=d.simple?2:3
    const m0=k>0 && k!==edge && dot2(normals[k-1],normals[k])>.8?avg(normals[k-1],normals[k]):normals[k]
    const m1=k<normals.length-1 && k!==edge-1 && k!==edge && dot2(normals[k],normals[k+1])>.8?avg(normals[k],normals[k+1]):normals[k]
    for (let i=0;i<n;i++) {
      const j=(i+1)%n
      const ids=[[i,a,m0],[j,a,m0],[j,b,m1],[i,b,m1]].map(([q,p,m])=>
        shape.vertex(at(q as number,...(p as P2)),out(q as number,m as P2),Kind.tyre,0x151515))
      shape.quad(ids[0],ids[1],ids[2],ids[3])
    }
  }
  if (d.rim==='none') return shape

  const lip=hw*.78, dish=hw*.12
  const disc=(radius:number,z:number,kind:number,hex:number)=>{
    const centre=shape.vertex([0,0,z],[0,0,1],kind,hex)
    const ids=Array.from({length:n},(_,i)=>shape.vertex(at(i,radius,z),[0,0,1],kind,hex))
    for (let i=0;i<n;i++) shape.triangle(centre,ids[i],ids[(i+1)%n])
  }
  // A cone from (r0, z0) to (r1, z1) whose normal leans towards `want`, in (radius, axial).
  const cone=(r0:number,z0:number,r1:number,z1:number,want:P2,kind:number,hex:number)=>{
    let m:P2=[z1-z0,-(r1-r0)]
    const l=Math.hypot(...m)
    m=[m[0]/l,m[1]/l]
    if (dot2(m,want)<0) m=[-m[0],-m[1]]
    for (let i=0;i<n;i++) {
      const j=(i+1)%n
      const ids=[[i,r0,z0],[j,r0,z0],[j,r1,z1],[i,r1,z1]].map(([q,r,z])=>shape.vertex(at(q,r,z),out(q,m),kind,hex))
      shape.quad(ids[0],ids[1],ids[2],ids[3])
    }
  }
  if (!d.simple) cone(rr+.004,lip,rr-.012,lip-.004,[0,1],Kind.rim,0xb9bcbd)
  if (d.barrel) cone(rr-.012,lip-.004,rr-.016,dish,[-1,0],Kind.rim,0x6d7071)
  disc(rr-.014,dish,Kind.under,0x101011)
  if (d.rim==='disc') { disc(rr*.6,dish+.03,Kind.rim,0x9ea1a2); return shape }
  const flat=d.rim==='flat'

  const z0=hw*.5, z1=z0+.026
  for (let k=0;k<s.spokes;k++) {
    const t=2*Math.PI*k/s.spokes, c=Math.cos(t), sn=Math.sin(t)
    const p=(r:number,w:number,z:number):V3=>[r*c-w*sn,r*sn+w*c,z]
    const inner=.05, outer=rr-.012, w0=.024, w1=.017
    shape.flat([p(inner,-w0,z1),p(outer,-w1,z1),p(outer,w1,z1),p(inner,w0,z1)],[0,0,1],Kind.rim,0xa9acad)
    if (flat) continue
    for (const g of [-1,1]) shape.flat([p(inner,g*w0,z0),p(outer,g*w1,z0),p(outer,g*w1,z1),p(inner,g*w0,z1)],[-sn*g,c*g,0],Kind.rim,0x7d8081)
    shape.flat([p(outer,-w1,z0),p(outer,w1,z0),p(outer,w1,z1),p(outer,-w1,z1)],[c,sn,0],Kind.rim,0x7d8081)
  }
  disc(.052,z1+.004,Kind.rim,0x8c8f90)
  if (!flat) cone(.052,z1+.004,.058,z0,[1,0],Kind.rim,0x6d7071)
  return shape
}
