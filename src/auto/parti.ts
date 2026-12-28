import * as THREE from 'three'
import type { Body } from './carrozzeria.ts'
import { clamp, cross, Kind, lerp, Shape, smooth, sub, unit, type V3 } from './forme.ts'

const mix=(a:number,b:number,t:number)=>{
  const c=(h:number,s:number)=>(h>>s)&255
  t=clamp(t)
  return [16,8,0].reduce((hex,s)=>hex|Math.round(c(a,s)+(c(b,s)-c(a,s))*t)<<s,0)
}

type Outline=(u:number)=>[number,number]
type Triangle={a:number,b:number,c:number}

/** The triangles that look towards the nose (`end` 1) or the tail (-1) and lie beyond `from`: not those of a wheel arch, which look both ways. */
function facing(shape:Shape,end:number,from:number):Triangle[] {
  const out:Triangle[]=[]
  const p=(i:number):V3=>[shape.position[3*i],shape.position[3*i+1],shape.position[3*i+2]]
  for (let t=0;t<shape.triangles;t++) {
    const [a,b,c]=[shape.index[3*t],shape.index[3*t+1],shape.index[3*t+2]]
    const n=unit(cross(sub(p(b),p(a)),sub(p(c),p(a))))
    if (end*n[0]>.15 && [a,b,c].every(i=>end*shape.position[3*i]>=from)) out.push({a,b,c})
  }
  return out
}

/** Sutherland-Hodgman: the part of a polygon inside a convex one, both counter-clockwise in (z, y). */
function clip(subject:[number,number][],window:[number,number][]) {
  let poly=subject
  for (let i=0;i<window.length && poly.length;i++) {
    const [ax,ay]=window[i], [bx,by]=window[(i+1)%window.length]
    const inside=([x,y]:[number,number])=>(bx-ax)*(y-ay)-(by-ay)*(x-ax)>=-1e-9
    const cut=([px,py]:[number,number],[qx,qy]:[number,number]):[number,number]=>{
      const d1=(bx-ax)*(py-ay)-(by-ay)*(px-ax), d2=(bx-ax)*(qy-ay)-(by-ay)*(qx-ax), t=d1/(d1-d2)
      return [px+(qx-px)*t,py+(qy-py)*t]
    }
    const next:[number,number][]=[]
    poly.forEach((cur,k)=>{
      const prev=poly[(k+poly.length-1)%poly.length]
      if (inside(cur)) { if (!inside(prev)) next.push(cut(prev,cur)); next.push(cur) }
      else if (inside(prev)) next.push(cut(prev,cur))
    })
    poly=next
  }
  return poly
}

/**
 * A patch of paint of another kind laid on the nose or the tail: the part of the triangles of the body that falls inside a convex outline
 * given between two widths, copied a few millimetres out of the surface. It follows the triangles that are drawn, so it neither sinks in
 * nor floats, however coarse they are. Colours belong to the vertices.
 */
function patch(shape:Shape,faces:Triangle[],end:number,z:[number,number],outline:Outline,lift:number,kind:number,color:(u:number,v:number)=>number,steps=8) {
  const along=Array.from({length:steps+1},(_,i)=>smooth(i/steps))
  const low=along.map(u=>[lerp(z[0],z[1],u),outline(u)[0]] as [number,number]), high=along.map(u=>[lerp(z[0],z[1],u),outline(u)[1]] as [number,number])
  const window=[...low,...high.reverse()].filter(([z0,y0],i,list)=>i===0 || Math.hypot(z0-list[i-1][0],y0-list[i-1][1])>1e-5)
  const shade=(zz:number,yy:number):[number,number]=>{
    const u=clamp((zz-z[0])/(z[1]-z[0])), [lo,hi]=outline(u)
    return [u,clamp((yy-lo)/Math.max(hi-lo,1e-6))]
  }
  const at=(i:number)=>[shape.position[3*i],shape.position[3*i+1],shape.position[3*i+2]] as V3
  const normal=(i:number)=>[shape.normal[3*i],shape.normal[3*i+1],shape.normal[3*i+2]] as V3
  for (const {a,b,c} of faces) {
    const [pa,pb,pc]=[at(a),at(b),at(c)]
    const inside=clip([[pa[2],pa[1]],[pb[2],pb[1]],[pc[2],pc[1]]],window)
    if (inside.length<3) continue
    const d=(pb[1]-pc[1])*(pa[2]-pc[2])+(pc[2]-pb[2])*(pa[1]-pc[1])
    if (Math.abs(d)<1e-12) continue
    const ids=inside.map(([zz,yy])=>{
      const u=((pb[1]-pc[1])*(zz-pc[2])+(pc[2]-pb[2])*(yy-pc[1]))/d, v=((pc[1]-pa[1])*(zz-pc[2])+(pa[2]-pc[2])*(yy-pc[1]))/d, w=1-u-v
      const [na,nb,nc]=[normal(a),normal(b),normal(c)]
      const n=unit([0,1,2].map(k=>u*na[k]+v*nb[k]+w*nc[k]) as V3)
      const x=u*pa[0]+v*pb[0]+w*pc[0]
      const uv=shade(zz,yy)
      const xyz:V3=[x+n[0]*lift,yy+n[1]*lift,zz+n[2]*lift]
      if (kind===Kind.lamp || kind===Kind.tail) return shape.panel(xyz,n,kind,zz<0?1-uv[0]:uv[0],uv[1])
      return shape.vertex(xyz,n,kind,color(...uv),uv[1])
    })
    for (let k=1;k<ids.length-1;k++) shape.triangle(ids[0],ids[k],ids[k+1])
  }
}

/** A rectangle with rounded ends, `height` high, its middle at height y. */
const rounded=(y:number,height:number,power=6):Outline=>u=>{
  const half=height/2*Math.pow(1-Math.pow(Math.abs(2*u-1),power),1/power)
  return [y-half,y+half]
}

/** Head lamps, grille and plate on the nose; tail lamps and plate on the tail. */
export function fascia(shape:Shape,body:Body,rich:boolean) {
  const {s}=body, W=s.W/2, nose=s.line[0][1]
  const front=facing(shape,1,s.L/2-s.nose-.03), back=facing(shape,-1,s.L/2-s.tail-.03), steps=rich?8:4
  const [gw,gh,gy]=s.grille, [iw,ih,iy]=s.intake, [dw,dh,dy]=s.diffuser
  for (const sgn of [-1,1]) {
    // Head lamp, from the grille to the fender: tall at the inner end, thin and rounded at the outer, in a dark bezel.
    const top=nose-.061, bottom=top-.135, inner=gw+.056, outer=W-.055
    const lamp:Outline=u=>{
      const end=Math.sqrt(1-Math.pow(clamp((u-.84)/.16),2)), start=Math.sqrt(1-Math.pow(clamp((.05-u)/.05),2))
      const hi=top-.05*u*u, lo=bottom+.045*smooth((u-.35)/.65)+.02*(1-u)
      const half=(hi-lo)/2*end*start
      return [(lo+hi)/2-half,(lo+hi)/2+half]
    }
    // The width runs from the grille outwards; on the left side the patch is walked from the fender to the grille.
    const toward=(u:number)=>sgn>0?u:1-u
    const zs:[number,number]=sgn>0?[inner,outer]:[-outer,-inner]
    const shaped:Outline=u=>lamp(toward(u))
    if (rich) patch(shape,front,1,[zs[0]-.012,zs[1]+.012],u=>{ const [lo,hi]=shaped(clamp(u)); return [lo-.012,hi+.012] },.004,Kind.trim,()=>0x111214,steps)
    patch(shape,front,1,zs,shaped,.008,Kind.lamp,()=>0,steps)
    // Tail lamp: a red lens in a dark bezel, a white reversing light low and inside.
    const [low,high]=s.lamp, [near,far]=s.tailZ
    const tail:Outline=u=>{
      const end=Math.sqrt(1-Math.pow(clamp((u-.88)/.12),2)), start=Math.sqrt(1-Math.pow(clamp((.08-u)/.08),2))
      const hi=high-(high-low>.2?.03:.05)*(1-u), lo=low+.02*u
      const half=(hi-lo)/2*end*start
      return [(lo+hi)/2-half,(lo+hi)/2+half]
    }
    const zt:[number,number]=sgn>0?[near,far]:[-far,-near]
    const lit:Outline=u=>tail(toward(u))
    if (rich) patch(shape,back,-1,[zt[0]-.01,zt[1]+.01],u=>{ const [lo,hi]=lit(clamp(u)); return [lo-.01,hi+.01] },.004,Kind.trim,()=>0x14100f,steps)
    patch(shape,back,-1,zt,lit,.008,Kind.tail,()=>0,steps)
  }
  const dark=(_:number,v:number)=>mix(0x101112,0x1d1f21,v*.8)
  patch(shape,front,1,[-gw-.04,gw+.04],rounded(gy-.02,gh+.05,5),.006,Kind.trim,dark,steps)
  if (rich) patch(shape,front,1,[-gw,gw],rounded(gy+gh/2-.022,.014,8),.01,Kind.chrome,()=>0x9fa3a6,4)
  patch(shape,front,1,[-iw-.11,iw+.11],rounded(iy+.045,ih+.10,4),.006,Kind.trim,dark,steps)
  patch(shape,back,-1,[-dw-.18,dw+.18],rounded(dy-.04,dh+.064,4),.006,Kind.trim,dark,steps)
  const hatch=Math.max(dy+dh/2+.03,s.lamp[0]-.12)
  patch(shape,back,-1,[-.17,.17],rounded(hatch+.155,.026),.008,Kind.trim,dark,4)
  const plateAt=(end:number,y:number)=>{
    const x=end*(s.L/2+.011), a=shape.count
    for (const [z,v] of [[-.26,0],[.26,0],[.26,1],[-.26,1]]) {
      shape.vertex([x,y+.11*v,z],[end,0,0],Kind.plate,0xf4f4ee,v)
    }
    shape.quad(a,a+1,a+2,a+3)
  }
  plateAt(1,iy+ih/2+.02)
  plateAt(-1,hatch)
}

/** A mirror: a rounded shell, nose along +x, with a dark face at the back. */
function shell(rich:boolean) {
  const shape=new Shape(), sectors=rich?6:4
  // Stations along the axis, and the share of the radius at each.
  const rings:[number,number][]=rich?[[.5,0],[.32,.78],[0,1],[-.3,.94],[-.5,.72]]:[[.5,0],[0,1],[-.5,.72]]
  const at=(x:number,r:number,i:number):V3=>[x,r*Math.cos(2*Math.PI*i/sectors),r*Math.sin(2*Math.PI*i/sectors)]
  for (let k=0;k<rings.length-1;k++) for (let i=0;i<sectors;i++) {
    const j=(i+1)%sectors, [x0,r0]=rings[k], [x1,r1]=rings[k+1]
    const ids=[at(x0,Math.max(r0,.02),i),at(x0,Math.max(r0,.02),j),at(x1,r1,j),at(x1,r1,i)].map(p=>shape.vertex(p,unit([p[0]*1.3,p[1],p[2]]),Kind.paint))
    shape.quad(ids[0],ids[1],ids[2],ids[3])
  }
  const [x,r]=rings.at(-1)!
  shape.flat(Array.from({length:sectors},(_,i)=>at(x-.002,r*.88,i)),[-1,0,0],Kind.glass,0x10161b)
  return shape
}

/** Mirrors, door handles, roof rails: small things that stick out of the sides. */
export function furniture(shape:Shape,body:Body,rich:boolean) {
  const {s}=body, housing=shell(rich)
  for (const sgn of [-1,1]) {
    const mx=s.L/2-s.mirror, my=s.belt+.08, edge=body.side(mx,s.belt), reach=edge+.1
    shape.merge(housing,new THREE.Matrix4().makeScale(.16,.069,.112).setPosition(mx-.04,my,sgn*reach))
    // Stalk, in black, from the door to the shell.
    const [z0,z1]=sgn>0?[edge-.02,reach-.03]:[-(reach-.03),-(edge-.02)]
    shape.box([mx-.03,my-.05,z0],[mx+.035,my-.025,z1],Kind.trim,0x16181a,'+y-y+x-x')
    if (rich) for (const g of s.handles) {
      const x=s.L/2-g, y=s.belt-.1, z=sgn*(body.side(x,y)+.001)
      shape.box([x-.075,y-.013,Math.min(z,z+sgn*.022)],[x+.075,y+.013,Math.max(z,z+sgn*.022)],Kind.chrome,0x7d8081)
    }
  }
  if (s.cladding || s.name==='familiare') {
    // Roof rails.
    const front=body.xw[1]-.1, back=body.xr[0]+.05, z=s.W/2*s.roof*.86, pieces=rich?3:2
    for (const sgn of [-1,1]) for (let i=0;i<pieces;i++) {
      const x0=back+(front-back)*i/pieces, x1=back+(front-back)*(i+1)/pieces
      const h=(x:number)=>body.top(x)-.028
      shape.flat([[x0,h(x0)+.03,sgn*z-.014],[x1,h(x1)+.03,sgn*z-.014],[x1,h(x1)+.03,sgn*z+.014],[x0,h(x0)+.03,sgn*z+.014]],[0,1,0],Kind.trim,0x2a2c2f)
      for (const g of [-1,1]) shape.flat([[x0,h(x0),sgn*z+g*.014],[x1,h(x1),sgn*z+g*.014],[x1,h(x1)+.03,sgn*z+g*.014],[x0,h(x0)+.03,sgn*z+g*.014]],[0,0,g],Kind.trim,0x2a2c2f)
    }
  }
}
