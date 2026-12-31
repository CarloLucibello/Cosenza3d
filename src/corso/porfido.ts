import * as THREE from 'three'
import { random, type Ground, type Obstacle, type Point } from '../geo.ts'
import type { Front, Mason, Opening } from './palazzo.ts'

/**
 * The palazzo with the portico on the east side of Piazza dei Bruzi: porphyry parapets, sky-blue panels above every window, cream pilasters every
 * four windows, granite piers. Heights and distances are measured on the photographs of 2009 and 2024: docs/places/piazza-dei-bruzi.md
 */
const tone=(value:string)=>new THREE.Color(value)
const cream=tone('#d3c7ae'), porphyry=tone('#a58a82'), blue=tone('#acc9ca'), course=tone('#a9ac9f'), sill=tone('#c9c2b2'), beam=tone('#a3978a'), slab=tone('#6b7173')
const granite=[tone('#3d3e45'),tone('#43444b'),tone('#383940'),tone('#47464c')], soffit=tone('#a79a87'), dark=tone('#3b322e')
const depth=4, pier=.8, thick=.65, head=4.5

export function porfidoWall(m:Mason,f:Front,openings:Opening[],low:number,high:number,storey:number) {
  const {details}=m.skin, attic=storey===3, floorLine=(from:number,to:number)=>m.slab(f,from,to,low-.27,low,.05,course,false)
  for (let i=0;i<openings.length;i++) {
    const o=openings[i], next=openings[i+1]
    if (!attic) m.panel(details,f,o.from-.03,o.to+.03,o.high+.02,high-.3,.03,blue)
    // Two windows share a parapet that also crosses the pier between them. In the attic it fills the space between the small windows.
    if (o.kind==='W' && next?.kind==='W' && (attic?next.from-o.to>2:next.from-o.to<1)) {
      const [a,b]=attic?[o.to+.12,next.from-.12]:[o.from-.1,next.to+.1], top=attic?high-.42:o.low-.07
      m.panel(details,f,a,b,low,top,.06,porphyry)
      if (!attic) m.slab(f,a,b,top,top+.07,.12,sill)
      if (m.detail) for (const [s,sign] of [[a,-1],[b,1]] as const) m.cheek(f,s,low,top,0,.06,porphyry,sign)
    }
    if (o.kind==='D' && m.detail) m.slab(f,o.from-.04,o.to+.04,o.low-.04,o.low+.05,.1,course)
  }
  floorLine(0,f.length)
  const periods=openings.filter(o=>o.kind===(attic?'W':'D')).length/2, step=f.length/periods
  for (let i=0;i<=periods;i++) {
    const s=i*step, a=Math.max(0,s-.36), b=Math.min(f.length,s+.36)
    m.panel(details,f,a,b,low-(storey?0:.04),high,.12,cream)
    if (m.detail) for (const [e,sign] of [[a,-1],[b,1]] as const) if (e>0 && e<f.length) m.cheek(f,e,low,high,0,.12,cream,sign)
  }
}

/** Free-standing piers, a passage four metres deep and the shops behind it. `corner` is the end where the passage turns onto the next front. */
export function porfidoArcade(m:Mason,f:Front,level:number,high:number,ground:Ground,corner:'left'|'right') {
  const {details,glass}=m.skin, L=f.length, bays=Math.round((L-pier)/3.85), step=(L-pier)/bays, top=level+head, r=random(Math.round(L*37))
  const y=(s:number,out:number)=>{ const [x,,z]=m.point(f,s,0,out); return ground(x,z) }
  for (let i=0;i<=bays;i++) {
    const a=i*step, b=a+pier, base=Math.min(y(a,0),y(b,0))-.15, courses=m.detail?5:1
    for (let k=0;k<courses;k++) {
      const [p,q]=[k,k+1].map(t=>t?base+(top-base)*t/courses:base), stone=granite[Math.floor(r()*granite.length)]
      m.panel(details,f,a,b,p,q,0,stone)
      m.panel(details,f,a,b,p,q,-thick,stone)
      m.cheek(f,a,p,q,-thick,0,stone,-1); m.cheek(f,b,p,q,-thick,0,stone,1)
    }
  }
  const [from,to]=corner==='left'?[depth,L]:[0,L-depth]
  m.panel(details,f,0,L,top,high-.4,0,beam)
  m.slab(f,-.28,L+.28,high-.4,high,.28,slab)
  m.panel(details,f,0,L,top,top+.3,-thick,beam)
  m.shelf(f,0,L,top,-thick,0,beam,[0,-1,0])
  m.shelf(f,0,L,top+.3,-depth,-thick,soffit,[0,-1,0])
  if (m.detail) for (let i=1;i<bays;i++) {
    const s=i*step+pier/2
    m.panel(details,f,s-.15,s+.15,top,top+.3,-thick-.01,beam)
    for (const e of [-1,1]) m.cheek(f,s+e*.15,top,top+.3,-depth,-thick,beam,e)
    m.shelf(f,s-.15,s+.15,top,-depth,-thick,beam,[0,-1,0])
  }
  // Shops: granite jambs, a pale fascia, roller shutters or glass.
  const n=Math.round((to-from)/step), bay=(to-from)/n
  for (let i=0;i<n;i++) {
    const a=from+i*bay, b=a+bay, base=y((a+b)/2,-depth)+.04, kind=r(), door=base+3.05
    m.panel(details,f,a,b,base-.2,top+.3,-depth,dark)
    const fascia=kind<.3?tone('#7f9f9c'):kind<.6?tone('#b8b2a6'):tone('#5f6a70')
    m.panel(details,f,a+.4,b-.4,door+.08,door+.72,-depth+.08,fascia)
    if (kind<.55) {
      const gate=tone(kind<.25?'#a9a9a4':'#8b8f90')
      m.panel(details,f,a+.4,b-.4,base,door,-depth+.02,gate)
      if (m.detail) for (let h=base+.22;h<door-.1;h+=.22) m.panel(details,f,a+.4,b-.4,h,h+.03,-depth+.03,gate.clone().multiplyScalar(.75))
    } else for (const [u,v] of [[a+.4,a+bay*.5-.05],[a+bay*.5+.05,b-.4]]) m.panel(glass,f,u,v,base+.12,door,-depth+.03,tone('#33424a'))
  }
  const end=corner==='left'?[L,-1]:[0,1]
  m.cheek(f,end[0],level-.3,top+.3,-depth,-thick,dark,end[1])
}

/** What stops a walker under the portico: the piers. */
export function porfidoPiers(points:Point[],top:number):Obstacle[] {
  const [a,b]=points, L=Math.hypot(b[0]-a[0],b[1]-a[1]), u:Point=[(b[0]-a[0])/L,(b[1]-a[1])/L], out:Point=[-u[1],u[0]], bays=Math.round((L-pier)/3.85), step=(L-pier)/bays
  const at=(s:number,d:number):Point=>[a[0]+u[0]*s+out[0]*d,a[1]+u[1]*s+out[1]*d]
  return Array.from({length:bays+1},(_,i)=>({ring:[at(i*step,0),at(i*step+pier,0),at(i*step+pier,-thick),at(i*step,-thick)],top}))
}
