import { clamp, cross, dot, filleted, Kind, lerp, scale, Shape, smooth, step, sub, unit, type V3 } from './forme.ts'
import type { Spec } from './modelli.ts'

/** How much of the body a level of detail keeps. */
export type Detail={
  /** Samples of the wheel arch, from its edge to its top, as shares of its radius. */
  arch:number[]
  /** Samples of the rounded plan at the ends, from 0 (where it starts) to 1 (the tip). */
  ends:number[]
  /** Which of the ten points of a half section stay. */
  keep:boolean[]
  /** Metres of turn of the profile that a station may span, in radians. */
  bend:number
  /** Whether the arches are cut in the side, and the gaps between the doors drawn. */
  arches:boolean
  gaps:boolean
}

const keep=(...list:number[])=>Array.from({length:10},(_,i)=>list.includes(i))
export const detailNear:Detail={arch:[.95,.7,.38,0],ends:[0,.5,.8,.95,1],keep:keep(0,1,2,3,4,5,6,7,9),bend:.4,arches:true,gaps:true}
export const detailPhone:Detail={arch:[.5,0],ends:[0,.7,1],keep:keep(1,3,4,5,7,9),bend:.6,arches:true,gaps:false}
export const detailMid:Detail={arch:[],ends:[0,1],keep:keep(1,4,5,7,9),bend:1.1,arches:false,gaps:false}

/** Everything about a body that depends on where along it we look: the half sections, which the loft lines up. */
export class Body {
  readonly top:(x:number)=>number
  readonly axles:number[]
  readonly arch:number
  readonly xw:[number,number]
  readonly xr:[number,number]
  readonly spots:number[]

  readonly s:Spec

  constructor(spec:Spec) {
    const s=spec
    this.s=spec
    const points=s.line.map(([xf,y]):[number,number]=>[s.L/2-xf,y]).reverse()
    this.top=filleted(points,[...s.radii].reverse())
    const front=s.L/2-s.front
    this.axles=[front,front-s.wheelbase]
    this.arch=s.r+.042
    // Cowl and top of the windscreen; end of the roof and foot of the rear window.
    this.xw=[points[points.length-3][0],points[points.length-4][0]]
    this.xr=[points[2][0],points[1][0]]
    this.spots=[]
  }

  /** Width of the plan, as a share of the full width: rounded at the nose and at the tail. */
  plan(x:number) {
    const {L,nose,tail}=this.s, p=3.2
    const a=L/2-nose, b=-L/2+tail
    const u=x>a?(x-a)/nose:x<b?(b-x)/tail:0
    return u>=1?0:Math.pow(1-Math.pow(u,p),1/p)
  }

  flank(x:number,y:number,z:number):V3 {
    const {L,nose,tail,floor}=this.s, reach=x>0?nose:tail
    const t=clamp(1-(L/2-Math.abs(x))/reach)
    const turn=Math.sign(x)*this.s.W/2/reach*Math.pow(t/Math.max(.001,this.plan(x)),2.2)
    const height=y-Math.min(this.beltAt(x),this.top(x)-.03)
    return [turn,.44*(height+.24)+.52*step(-.1,0,height)-.48*step(.33,floor,y),Math.sign(z)]
  }

  /** Whether the arches are cut; the lofts of the far levels leave them out. */
  arches=true

  /** The height of the arch at x, or the floor outside it. */
  cut(x:number) {
    let y=this.s.floor
    if (!this.arches) return y
    for (const a of this.axles) {
      const d=Math.abs(x-a)
      if (d<this.arch) y=Math.max(y,this.s.r+Math.sqrt(this.arch**2-d**2))
    }
    return y
  }

  beltAt(x:number) { return this.s.belt+.035*(1-(x+this.s.L/2)/this.s.L)-.02 }

  inside(x:number) { return this.s.windows.some(([a,b])=>x>=this.s.L/2-b-1e-6 && x<=this.s.L/2-a+1e-6) }

  /** The right half of the section at x: ten points of (z, y), from the floor edge to the centre of the roof. */
  half(x:number,window:boolean):[number,number][] {
    const s=this.s, f=this.plan(x), W=s.W/2
    const yTop=this.top(x), crown=.028
    const yG=yTop-crown
    const yBelt=Math.min(this.beltAt(x),yG)
    const lip=s.cladding?.075:.05
    const yA=this.cut(x)
    const y4=yA+lip, y5=Math.max(y4+.03,yBelt-.1)
    const zS=W-.042+.024*step(s.floor,.36,yA), zL=W-.01, zBelt=W-.045
    const h=yG-yBelt
    const cab=smooth(h/.12)
    const roofHalf=W*s.roof
    const tc=clamp(h/Math.max(.2,s.H-s.belt))
    const zG=lerp(zBelt,roofHalf,Math.pow(tc,.7))
    const yS8=yBelt+.024*cab, zS8=zBelt-.045*cab
    // The pillars are the whole wall; a window leaves a rail of a few centimetres.
    const slanted=x<this.xw[0]+.05 && x>this.xw[1]-.05 || x<this.xr[0]+.05 && x>this.xr[1]-.05
    const rail=window?.04+(slanted?.07:0):Infinity
    const q=clamp(rail/Math.max(h,.01),0,1)
    const zM=zG+(zS8-zG)*q, yM=yG+(yS8-yG)*q
    const half:[number,number][]=[
      [zS-.1,s.floor],[zS,yA],[zL,y4],[W,y5],[zBelt,yBelt],[zS8,yS8],[zM,Math.max(yM,yS8)],[zG,yG],
      [zG*.45,yG+crown*.8],[0,yTop]
    ]
    return half.map(([z,y])=>[z*f,y])
  }

  /** The z of the side of the body at height y, for placing things on it. */
  side(x:number,y:number) {
    const p=this.half(x,this.inside(x))
    const column=[p[1],p[2],p[3],p[4]]
    if (y<=column[0][1]) return column[0][0]
    for (let i=1;i<column.length;i++) if (y<=column[i][1]) {
      const [z0,y0]=column[i-1], [z1,y1]=column[i]
      return y1===y0?z1:z0+(z1-z0)*(y-y0)/(y1-y0)
    }
    return column.at(-1)![0]
  }

  /** The x of the front or the tail (`end` ±1) at a height and a width, where the plan has rounded the corner. */
  face(end:number,z:number,y:number) {
    const L=this.s.L/2, run=end>0?this.s.nose:this.s.tail
    const start=end*(L-run), tip=end*L
    const wide=(x:number)=>this.side(x,y)-Math.abs(z)
    if (wide(start)<=0) return start
    let a=start, b=tip
    for (let i=0;i<24;i++) {
      const m=(a+b)/2
      if (wide(m)>0) a=m
      else b=m
    }
    return (a+b)/2
  }
}

const palette:Record<number,number>={[Kind.glass]:0x10161b,[Kind.trim]:0x1a1b1d,[Kind.under]:0x0d0d0e,[Kind.paint]:0xffffff}

type Station={x:number,window:boolean}

function stations(b:Body,d:Detail):Station[] {
  const {s}=b, L=s.L/2
  const xs=new Set<number>([-L,L])
  b.arches=d.arches
  for (const u of d.ends) {
    xs.add(L-s.nose+s.nose*u)
    xs.add(-L+s.tail-s.tail*u)
  }
  if (d.arches) for (const a of b.axles) {
    xs.add(a+b.arch+.0005)
    xs.add(a+b.arch-.0005)
    xs.add(a-b.arch+.0005)
    xs.add(a-b.arch-.0005)
    for (const t of d.arch) { xs.add(a+t*b.arch); xs.add(a-t*b.arch) }
  }
  // The profile: a station wherever it has turned by `bend` since the last one.
  let last=-L, turned=0, before=Math.atan2(b.top(-L+.02)-b.top(-L),.02)
  for (let x=-L+.03;x<L;x+=.03) {
    const slope=Math.atan2(b.top(x+.015)-b.top(x-.015),.03)
    turned+=Math.abs(slope-before)
    before=slope
    if (turned>d.bend || x-last>.9) { xs.add(x); last=x; turned=0 }
  }
  for (const x of [b.xw[0],b.xw[1],b.xr[0],b.xr[1],b.xw[0]-.03,b.xr[1]+.02]) xs.add(x)
  if (d.arches) for (const g of d.gaps?s.gaps:s.gaps.slice(1,2)) { xs.add(L-g-.004); xs.add(L-g+.004) }
  const boundaries:{x:number,enter:boolean}[]=[]
  for (const [a,c] of s.windows) boundaries.push({x:L-c,enter:true},{x:L-a,enter:false})
  const list:Station[]=[]
  const sorted=[...xs].sort((p,q)=>p-q)
  for (const x of sorted) {
    const here=boundaries.filter(e=>Math.abs(e.x-x)<1e-6)
    if (here.length) continue
    list.push({x,window:b.inside(x)})
  }
  // Both sides of the edge of a window, so that its jamb is a face of its own.
  for (const e of boundaries) list.push({x:e.x,window:!e.enter},{x:e.x,window:e.enter})
  // The windows are listed from the front, in the order of x. A stable sort keeps each pair in its order.
  return list.map((st,i)=>({st,i})).sort((p,q)=>p.st.x-q.st.x || p.i-q.i).map(({st})=>st)
}

/** The outer skin of the body, lofted along its length. */
export function loft(b:Body,d:Detail) {
  const {s}=b
  const sts=stations(b,d)
  const kept=d.keep.map((k,i)=>k?i:-1).filter(i=>i>=0)
  const ring=(x:number,window:boolean)=>{
    const half=b.half(x,window), pts=kept.map(i=>half[i])
    const right:V3[]=pts.map(([z,y])=>[x,y,z])
    const left:V3[]=pts.slice(0,-1).reverse().map(([z,y])=>[x,y,-z])
    return [...right,...left]
  }
  const rings=sts.map(({x,window})=>ring(x,window))
  const N=rings[0].length, K=kept.length
  // Quad j runs from point j to j+1; the last one closes the floor.
  const segment=(j:number)=>j>=2*K-2?-1:j<K-1?kept[j]:kept[2*K-3-j]
  const area=(i:number,j:number)=>{
    const p00=rings[i][j], p10=rings[i+1][j], p11=rings[i+1][(j+1)%N], p01=rings[i][(j+1)%N]
    return cross(sub(p11,p00),sub(p01,p10))
  }
  const S=sts.length
  const normal:(V3|null)[][]=Array.from({length:S-1},(_,i)=>Array.from({length:N},(_,j)=>{
    const n=area(i,j), l=Math.hypot(...n)
    return l>1e-7?unit(n):null
  }))
  // Outward normals are those with a positive volume.
  let volume=0
  for (let i=0;i<S-1;i++) for (let j=0;j<N;j++) {
    if (!normal[i][j]) continue
    const p00=rings[i][j], p10=rings[i+1][j], p11=rings[i+1][(j+1)%N], p01=rings[i][(j+1)%N]
    volume+=dot(p00,cross(p10,p11))+dot(p00,cross(p11,p01))
  }
  const sign=volume<0?-1:1
  const cosine=Math.cos(62*Math.PI/180)
  const at=(i:number,j:number)=>i>=0 && i<S-1?normal[i][((j%N)+N)%N]:null
  const smoothed=(qi:number,qj:number,ni:number,nj:number)=>{
    const around=[[-1,-1],[0,-1],[-1,0],[0,0]].map(([di,dj])=>[ni+di,nj+dj])
    const known=new Map<string,V3>()
    for (const [i,j] of around) { const n=at(i,j); if (n) known.set(i+','+(((j%N)+N)%N),n) }
    const key=(i:number,j:number)=>i+','+(((j%N)+N)%N)
    const seen=new Set([key(qi,qj)]), queue=[[qi,qj]]
    let sum:V3=[0,0,0]
    while (queue.length) {
      const [i,j]=queue.pop()!, n=known.get(key(i,j))!
      sum=[sum[0]+n[0],sum[1]+n[1],sum[2]+n[2]]
      for (const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const ci=i+di, cj=j+dj
        if (!around.some(([a,c])=>a===ci && (((c%N)+N)%N)===(((cj%N)+N)%N)) || seen.has(key(ci,cj))) continue
        const m=known.get(key(ci,cj))
        if (m && dot(m,n)>cosine) { seen.add(key(ci,cj)); queue.push([ci,cj]) }
      }
    }
    const r=unit(sum)
    // The two halves of the nose meet on the axis.
    return Math.abs(rings[Math.min(ni,S-1)][((nj%N)+N)%N][2])<1e-6?unit([r[0],r[1],0]):r
  }

  const shape=new Shape()
  const xr=b.xr, xw=b.xw
  const gap=(x:number)=>s.gaps.some(g=>Math.abs(x-(s.L/2-g))<.006)
  const glassTop=(x:number)=>x>xw[1] && x<xw[0]-.03 || x>xr[1]+.02 && x<xr[0]
  const pillar=(x:number)=>s.windows.length>1 && s.windows.slice(0,-1).some(([,e],i)=>{
    const from=s.L/2-s.windows[i+1][0], to=s.L/2-e
    return x>from-1e-6 && x<to+1e-6
  })
  const kindOf=(seg:number,xa:number,xb:number,wa:boolean,wb:boolean):number=>{
    const x=(xa+xb)/2
    if (seg<0 || seg===0) return Kind.under
    if (seg<=3) return (seg===1 && s.cladding || Math.abs(xb-xa)<.013 && gap(x))?Kind.trim:Kind.paint
    const w=wa && wb
    if (seg===4) return w || pillar(x)?Kind.trim:Kind.paint
    if (seg===5) return w?Kind.glass:pillar(x)?Kind.trim:Kind.paint
    if (seg===6) return pillar(x)?Kind.trim:Kind.paint
    if (glassTop(x)) return Kind.glass
    return x<xw[0] && x>xw[0]-.075?Kind.trim:Kind.paint
  }
  for (let i=0;i<S-1;i++) {
    const xa=sts[i].x, xb=sts[i+1].x
    for (let j=0;j<N;j++) {
      const n=normal[i][j]
      if (!n) continue
      const seg=segment(j)
      let kind=kindOf(seg,xa,xb,sts[i].window,sts[i+1].window)
      // A jamb (a face across the car) of a window is its frame.
      if (Math.abs(xb-xa)<1e-6 && kind===Kind.glass) kind=Kind.trim
      const corners:[number,number][]=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]]
      const ids=corners.map(([ci,cj])=>{
        const p=rings[ci][cj%N], [x,y,z]=p
        if (kind===Kind.glass) {
          const waist=b.beltAt(x)
          if (seg===5) {
            const fromNose=s.L/2-(xa+xb)/2, [a,c]=s.windows.find(([a,c])=>fromNose>=a && fromNose<=c)!
            const u=(s.L/2-x-a)/(c-a), v=kept[Math.min(cj%N,N-1-cj%N)]===5?0:1
            return shape.panel(p,[.08*(x+.3),.12+.32*(y-waist),Math.sign(z)],kind,u,v,-waist)
          }
          const dh=(b.top(x+.06)-b.top(x-.06))/.12, u=z/(s.W*s.roof)+.5
          const v=x>0?(xw[0]-.03-x)/(xw[0]-.03-xw[1]):(x-xr[1]-.02)/(xr[0]-xr[1]-.02)
          return shape.panel(p,[-dh,1,.19*z],kind,u,v,waist)
        }
        // The doors follow one stamped curve. The cut of the arch must not twist the highlights above it.
        const out=d.arches && seg>=1 && seg<=3?b.flank(x,y,z):scale(smoothed(i,j,ci,cj),sign)
        const hatch=kind===Kind.paint && d.arches && seg<=4?Math.max(0,.19-s.L/2-x):0
        return shape.vertex(p,out,kind,palette[kind]??0xffffff,hatch)
      })
      if (sign>0) { shape.triangle(ids[0],ids[1],ids[2]); shape.triangle(ids[0],ids[2],ids[3]) }
      else { shape.triangle(ids[0],ids[2],ids[1]); shape.triangle(ids[0],ids[3],ids[2]) }
    }
  }
  return shape
}
