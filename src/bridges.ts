import * as THREE from 'three'
import { instances, sectors, type Spot } from './instances.ts'
import { weather } from './materials.ts'
import { type Ground, type Network, type Point, type Obstacle, random } from './geo.ts'
import { bridgePlan, campusBridge, castleFootbridge, line, makeDeckY, measuredBridge, type Path } from './impalcati.ts'
import { martireBridge } from './martire.ts'
import { accendi, sulPonte } from './lampade.ts'
import { fromBridge, stairLevel, stairs } from './lungofiume.ts'

type Vec = [number, number, number]
type Batch = { positions: number[], colors: number[], indices: number[] }
const makeBatch = (): Batch => ({ positions: [], colors: [], indices: [] })
function vertex(batch: Batch, p: Vec, color: THREE.Color) {
  const i = batch.positions.length / 3
  batch.positions.push(p[0], p[1], p[2])
  batch.colors.push(color.r, color.g, color.b)
  return i
}

function quad(batch: Batch, p: [Vec, Vec, Vec, Vec], color: THREE.Color) {
  const a = vertex(batch, p[0], color), b = vertex(batch, p[1], color)
  const c = vertex(batch, p[2], color), d = vertex(batch, p[3], color)
  batch.indices.push(a, b, d, b, c, d)
}

function beam(batch: Batch, a: Vec, b: Vec, width: number, depth: number, color: THREE.Color) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b)
  const axis = end.sub(start), length = axis.length()
  if (length < 0.001) return
  axis.normalize()
  let across = new THREE.Vector3(-axis.z, 0, axis.x)
  if (across.lengthSq() < 1e-8) across.set(0, 0, 1)
  across.normalize()
  const vertical = across.clone().cross(axis).normalize()
  const center = start.addScaledVector(axis, length * 0.5)
  const halfA = axis.multiplyScalar(length * 0.5)
  const halfB = vertical.multiplyScalar(depth * 0.5)
  const halfC = across.multiplyScalar(width * 0.5)
  const corners: Vec[] = []
  for (const [sa, sb, sc] of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]) {
    corners.push([
      center.x + sa*halfA.x + sb*halfB.x + sc*halfC.x,
      center.y + sa*halfA.y + sb*halfB.y + sc*halfC.y,
      center.z + sa*halfA.z + sb*halfB.z + sc*halfC.z,
    ])
  }
  const startIndex = batch.positions.length / 3
  for (const p of corners) vertex(batch, p, color)
  for (const face of [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]]) {
    const [a,b,c,d] = face.map(i => startIndex + i)
    batch.indices.push(a,b,d,b,c,d)
  }
}

function geometry(batch: Batch) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(batch.colors, 3))
  g.setIndex(batch.indices)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

function position(path: Path, s: number, offset: number, y: number): Vec {
  const p = path.at(s,offset)
  return [p.x,y,p.z]
}

/** The walking surface, in lanes of different colours: it samples the deck every metre, as whoever walks on it does. */
function deck(batch: Batch, path: Path, yAt: (s:number)=>number, lanes: [number,number,THREE.Color][]) {
  const n = Math.ceil(path.length)
  for (const [a,b,color] of lanes) for (let i=0;i<n;i++) {
    const s0 = path.length*i/n, s1 = path.length*(i+1)/n
    quad(batch,[position(path,s0,a,yAt(s0)),position(path,s0,b,yAt(s0)),position(path,s1,b,yAt(s1)),position(path,s1,a,yAt(s1))],color)
  }
}

function slab(batch: Batch, path: Path, yAt: (s:number)=>number, width: number, color: THREE.Color, thickness=0.68) {
  const n = Math.ceil(path.length/1)
  for (let i=0;i<n;i++) {
    const s0 = path.length*i/n, s1 = path.length*(i+1)/n
    const l0 = position(path,s0,-width/2,yAt(s0)), r0 = position(path,s0,width/2,yAt(s0))
    const l1 = position(path,s1,-width/2,yAt(s1)), r1 = position(path,s1,width/2,yAt(s1))
    const bl0:Vec=[l0[0],l0[1]-thickness,l0[2]], br0:Vec=[r0[0],r0[1]-thickness,r0[2]]
    const bl1:Vec=[l1[0],l1[1]-thickness,l1[2]], br1:Vec=[r1[0],r1[1]-thickness,r1[2]]
    quad(batch,[l0,r0,r1,l1],color)
    quad(batch,[l0,l1,bl1,bl0],color)
    quad(batch,[r1,r0,br0,br1],color)
    quad(batch,[bl0,bl1,br1,br0],color)
  }
  return yAt
}

function roundedPier(batch: Batch, path: Path, s: number, ground: Ground, top: number, along: number, across: number, color: THREE.Color, facets=16) {
  const center = path.at(s)
  const base: Vec[] = [], cap: Vec[] = []
  let baseMean = 0
  for (let i=0;i<facets;i++) {
    const a = 2*Math.PI*i/facets
    const offsetAlong = Math.cos(a)*along, offsetAcross = Math.sin(a)*across
    const x = center.x + center.tx*offsetAlong - center.tz*offsetAcross
    const z = center.z + center.tz*offsetAlong + center.tx*offsetAcross
    const y = ground(x,z)
    base.push([x,y,z]); cap.push([x,top,z]); baseMean += y
  }
  baseMean /= facets
  top=Math.max(top,...base.map(p=>p[1]))+0.12
  const baseCenter:Vec=[center.x,baseMean,center.z], capCenter:Vec=[center.x,top,center.z]
  const light = color.clone().multiplyScalar(1.055), shade = color.clone().multiplyScalar(0.9)
  for (let i=0;i<facets;i++) {
    const j=(i+1)%facets, tint=i%3===0?light:i%4===0?shade:color
    quad(batch,[base[i],base[j],cap[j],cap[i]],tint)
    const bi=vertex(batch,baseCenter,color), b0=vertex(batch,base[i],color), b1=vertex(batch,base[j],color)
    batch.indices.push(bi,b0,b1)
    const ci=vertex(batch,capCenter,light), c0=vertex(batch,cap[i],light), c1=vertex(batch,cap[j],light)
    batch.indices.push(ci,c1,c0)
  }
  return top
}

function footprint(path: Path, halfWidth: number, from=0) {
  const span = path.length-from, count = Math.max(2,Math.ceil(span/5))
  const a:Point[] = [], b:Point[] = []
  for (let i=0;i<=count;i++) {
    const p=path.at(from+span*i/count,-halfWidth); a.push([p.x,p.z])
    const q=path.at(from+span*i/count,halfWidth); b.push([q.x,q.z])
  }
  return [...a,...b.reverse()]
}

function customCollision(path:Path, yAt:(s:number)=>number, footprintWidth:number, extra:number, from=0):Obstacle {
  let top=-Infinity
  const steps=Math.ceil(path.length/0.5)
  for(let i=0;i<=steps;i++) top=Math.max(top,yAt(from+(path.length-from)*i/steps))
  return {ring:footprint(path,footprintWidth/2+0.65,from),top:top+extra}
}

function railwayBridge(batch:Batch, points:Point[], width:number, ground:Ground, measured?:Point[]) {
  const path=line(points), w=Math.max(4.1,width+1.0), yAt=makeDeckY(path,ground,points,w,measured)
  slab(batch,path,yAt,w,new THREE.Color('#66584b'))
  const paint=new THREE.Color('#b5b0a6'), rust=new THREE.Color('#7b5442'), bars=[new THREE.Color('#8d7263'),new THREE.Color('#a09283'),new THREE.Color('#774f3e')]
  const sleeper=new THREE.Color('#645142'), rail=new THREE.Color('#3f4444'), stone=new THREE.Color('#aaa69a')
  const half=w/2-0.18, top=path.length
  for(let s=0;s<top;s+=0.72) {
    const y=yAt(s)+0.13
    beam(batch,position(path,s,-half,y),position(path,s,half,y),0.14,0.12,sleeper)
  }
  for(const t of [-0.71,0.71]) {
    beam(batch,position(path,0,t,yAt(0)+0.23),position(path,top,t,yAt(top)+0.23),0.12,0.22,rail)
  }
  // A low girder with a dense lattice: pale paint above, rust below.
  const panels=Math.round(top/1.7), panel=top/panels, side=2.2, lower=-0.62, upper=1.72
  for(const t of [-side,side]) for(let i=0;i<=panels;i++) {
    const s=i*panel, e=s+panel, y0=yAt(s), y1=yAt(e)
    if(i%5===0 || i===panels) beam(batch,position(path,s,t,y0+lower),position(path,s,t,y0+upper),0.2,0.3,paint)
    if(i===panels) continue
    beam(batch,position(path,s,t,y0+lower),position(path,e,t,y1+lower),0.32,0.26,rust)
    beam(batch,position(path,s,t,y0+upper),position(path,e,t,y1+upper),0.34,0.36,paint)
    beam(batch,position(path,s,t,y0+lower),position(path,e,t,y1+upper),0.08,0.15,bars[i%3])
    beam(batch,position(path,s,t,y0+upper),position(path,e,t,y1+lower),0.08,0.15,bars[(i+1)%3])
  }

  for(const s of [path.length/3,2*path.length/3]) {
    const topY=yAt(s)-0.58
    roundedPier(batch,path,s,ground,topY,3.0,2.25,stone,20)
    beam(batch,position(path,s,-2.35,topY+0.03),position(path,s,2.35,topY+0.03),4.8,0.32,new THREE.Color('#969187'))
  }
  return customCollision(path,yAt,w,upper+0.4)
}

/** A strip that follows the deck: its outer and inner faces, its top and, where it hangs, its underside. */
function strip(batch:Batch, path:Path, yAt:(s:number)=>number, s0:number, s1:number, t:number, h0:number, h1:number, width:number, color:THREE.Color, step=6, underside=true) {
  const n=Math.max(1,Math.ceil((s1-s0)/step)), a=t-width/2, b=t+width/2
  const p=(s:number,t:number,h:number)=>position(path,s,t,yAt(s)+h)
  for(let i=0;i<n;i++) {
    const s=s0+(s1-s0)*i/n, e=s0+(s1-s0)*(i+1)/n
    quad(batch,[p(s,a,h1),p(s,b,h1),p(e,b,h1),p(e,a,h1)],color)
    for(const t of [a,b]) quad(batch,[p(s,t,h0),p(e,t,h0),p(e,t,h1),p(s,t,h1)],color)
    if(underside) quad(batch,[p(s,a,h0),p(s,b,h0),p(e,b,h0),p(e,a,h0)],color)
  }
}

/** A block between two heights above the deck, or above sea level when `yAt` is zero. */
function block(batch:Batch, path:Path, yAt:(s:number)=>number, s0:number, s1:number, t:number, h0:number, h1:number, width:number, color:THREE.Color) {
  strip(batch,path,yAt,s0,s1,t,h0,h1,width,color,Infinity)
  for(const s of [s0,s1]) quad(batch,[position(path,s,t-width/2,yAt(s)+h0),position(path,s,t+width/2,yAt(s)+h0),position(path,s,t+width/2,yAt(s)+h1),position(path,s,t-width/2,yAt(s)+h1)],color)
}

/** A flat face of a bridge, t metres from its axis, drawn by distance and height. */
function face(batch:Batch, path:Path, t:number, ring:Point[], holes:Point[][], color:THREE.Color) {
  const flat=(r:Point[])=>r.map(p=>new THREE.Vector2(...p)), first=batch.positions.length/3
  for(const [s,y] of [...ring,...holes.flat()]) vertex(batch,position(path,s,t,y),color)
  for(const f of THREE.ShapeUtils.triangulateShape(flat(ring),holes.map(flat))) batch.indices.push(...f.map(i=>first+i))
}

/** An arc from (a, spring) to (b, spring) through the crown, moved outwards by `out`. */
function arc(a:number, b:number, spring:number, crown:number, out=0, n=16):Point[] {
  const half=(b-a)/2, rise=crown-spring, r=(half*half+rise*rise)/(2*rise), end=Math.asin(Math.min(1,half/r))*(rise>half?-1:1)+(rise>half?Math.PI:0)
  return Array.from({length:n+1},(_,i)=>{ const w=-end+2*end*i/n; return [(a+b)/2+(r+out)*Math.sin(w),crown-r+(r+out)*Math.cos(w)] })
}

/** The surface between two lines drawn on the two sides of the bridge. */
function vault(batch:Batch, path:Path, line:Point[], t0:number, t1:number, color:THREE.Color) {
  for(let i=1;i<line.length;i++) {
    const [[a,ya],[b,yb]]=[line[i-1],line[i]]
    quad(batch,[position(path,a,t0,ya),position(path,b,t0,yb),position(path,b,t1,yb),position(path,a,t1,ya)],color)
  }
}

/** A lathe of `n` sides around a vertical axis, through the given radii and heights. */
function turned(batch:Batch, [x,,z]:Vec, profile:Point[], color:THREE.Color, n=6) {
  const rings=profile.map(([r,y])=>Array.from({length:n},(_,i):Vec=>[x+r*Math.cos(2*Math.PI*i/n),y,z+r*Math.sin(2*Math.PI*i/n)]))
  for(let k=1;k<rings.length;k++) for(let i=0;i<n;i++) quad(batch,[rings[k-1][i],rings[k-1][(i+1)%n],rings[k][(i+1)%n],rings[k][i]],color)
}

const castIron=new THREE.Color('#3d4644')

/** A slender post `high` metres tall with a lantern hanging from a scrolled bracket on the side of the road, as on the Ponte Alarico. */
function hangingLamp(batch:Batch, path:Path, yAt:(s:number)=>number, s:number, side:number, t:number, high:number, foot:number) {
  const y=yAt(s)+foot, p=(out:number,h:number)=>position(path,s,side*(t-out),y+h), glass=new THREE.Color('#aebbb0')
  turned(batch,p(0,0),[[.2,y],[.16,y+.35],[.09,y+.5],[.08,y+2.6],[.11,y+2.7],[.06,y+2.8],[.045,y+high-.35],[.08,y+high-.28],[.035,y+high-.2],[.05,y+high-.1],[0,y+high]],castIron)
  const arm:Point[]=[[0,high-1.25],[.25,high-.98],[.6,high-.86],[.95,high-.98],[1.2,high-1.28],[1.38,high-1.5]]
  for(let i=1;i<arm.length;i++) beam(batch,p(...arm[i-1]),p(...arm[i]),.045,.055,castIron)
  const curl=Array.from({length:6},(_,i):Point=>[.34+.2*Math.cos(i*1.05),high-1.2+.2*Math.sin(i*1.05)])
  for(let i=1;i<6;i++) beam(batch,p(...curl[i-1]),p(...curl[i]),.03,.035,castIron)
  const at=p(1.38,0), h=y+high-1.5
  accendi('street',[at[0],h-.7,at[2]],{radius:0})
  sulPonte(p(2,0),14)
  turned(batch,at,[[.03,h],[.05,h-.12],[.14,h-.2],[.33,h-.4]],castIron)
  turned(batch,at,[[.3,h-.4],[.15,h-.95]],glass)
  turned(batch,at,[[.17,h-.93],[.08,h-1.03],[0,h-1.12]],castIron)
}

/** The lamp on the parapet of the Ponte dei Pignatari: a turned post and, on two curved arms, a flat lantern. */
function standingLamp(batch:Batch, path:Path, yAt:(s:number)=>number, s:number, t:number, foot:number) {
  const y=yAt(s)+foot, p=(along:number,h:number)=>position(path,s+along,t,y+h)
  turned(batch,p(0,0),[[.17,y],[.15,y+.1],[.08,y+.2],[.085,y+.55],[.05,y+.68],[.042,y+1.95],[.08,y+2.02],[.03,y+2.1],[.05,y+2.2],[.02,y+2.26]],castIron)
  accendi('globe',p(0,2.6),{radius:0})
  sulPonte(p(0,0),9)
  const arm:Point[]=[[0,2.22],[.13,2.3],[.19,2.46],[.21,2.7]]
  for(const side of [-1,1]) for(let i=1;i<arm.length;i++) beam(batch,p(side*arm[i-1][0],arm[i-1][1]),p(side*arm[i][0],arm[i][1]),.03,.035,castIron)
  turned(batch,p(0,0),[[.19,y+2.64],[.25,y+2.7],[.19,y+2.86],[.07,y+2.93],[.04,y+3],[0,y+3.06]],castIron,8)
  turned(batch,p(0,0),[[0,y+2.62],[.19,y+2.64]],new THREE.Color('#d6d3c6'),8)
}

/** Slabs in rows across the deck, with staggered joints. The rows follow the measured levels. */
function slabs(batch:Batch, path:Path, yAt:(s:number)=>number, t0:number, t1:number, raised:number, size:number, color:THREE.Color, end=path.length) {
  const rand=random(Math.round((t0+20)*100)), rows=Math.round(end/.5), n=Math.max(1,Math.round((t1-t0)/size)), wide=(t1-t0)/n, joint=.008, tint=new THREE.Color()
  const flat=(s0:number,s1:number,a:number,b:number,h:number,c:THREE.Color)=>quad(batch,[position(path,s0,a,yAt(s0)+h),position(path,s0,b,yAt(s0)+h),position(path,s1,b,yAt(s1)+h),position(path,s1,a,yAt(s1)+h)],c)
  const under=color.clone().multiplyScalar(.45)
  for(let s=0;s<Math.ceil(end);s++) flat(s*end/Math.ceil(end),(s+1)*end/Math.ceil(end),t0,t1,raised-.014,under)
  for(let k=0;k<rows;k++) {
    const s0=end*k/rows+joint, s1=end*(k+1)/rows-joint, shift=k%2?wide/2:0
    for(let i=0;i<=n;i++) {
      const a=Math.max(t0,t0+i*wide-shift+joint), b=Math.min(t1,t0+(i+1)*wide-shift-joint)
      if(b-a>.05) flat(s0,s1,a,b,raised,tint.copy(color).multiplyScalar(.9+.2*rand()))
    }
  }
}

const level=()=>0

/**
 * Three arches of 28 m with round openings over the piers, and a small one at the western end. Distances from the eastern end and
 * heights were read on the photographs of 2024 and 2013, with the deck of the LiDAR as reference: see docs/ponti.md.
 */
function alarico(batch:Batch, metal:Batch, points:Point[], width:number, ground:Ground, measured?:Point[]):Obstacle[] {
  const path=line(points), yAt=makeDeckY(path,ground,points,width,measured), end=path.length
  const stone=new THREE.Color('#c1a682'), grey=new THREE.Color('#a19a8e'), dark=new THREE.Color('#544f47'), old=new THREE.Color('#7f786d')
  const worn=new THREE.Color('#7f7462'), granite=new THREE.Color('#aaa59a'), iron=new THREE.Color('#71817d'), slabs=new THREE.Color('#8c8a85'), kerb=new THREE.Color('#c2beb3')
  const o=6.05, low=226.5, spring=229.5, crown=236.5, pitch=32.95, spans=[0,1,2].map(i=>[5.95+i*pitch,34.1+i*pitch]), piers=[36.5,69.5]
  const small:Point=[107.9,116.3], road=o-1.5
  deck(batch,path,yAt,[[-o,-road,slabs],[-road,-road+.3,kerb],[-road+.3,road-.3,new THREE.Color('#6d6c69')],[road-.3,road,kerb],[road,o,slabs]])

  const arches=spans.map(([a,b])=>arc(a,b,spring,crown)), minor=arc(...small,232.7,236.9,0,10)
  const jambs:Point[][]=[[[small[0],low],minor[0]],[minor.at(-1)!,[small[1],low]],[[spans[0][0],low],arches[0][0]],[arches[2].at(-1)!,[spans[2][1],low]]]
  for(const curve of [...arches,minor]) vault(batch,path,curve,-o,o,dark)
  for(const jamb of jambs) vault(batch,path,jamb,-o,o,grey)
  for(const s of [0,end]) quad(batch,[position(path,s,-o,low),position(path,s,o,low),position(path,s,o,yAt(s)),position(path,s,-o,yAt(s))],stone)
  const circle=(s:number,r:number):Point[]=>Array.from({length:18},(_,i)=>[s+r*Math.cos(i*Math.PI/9),234.3+r*Math.sin(i*Math.PI/9)])
  for(const s of piers) { const ring=circle(s,1.55); vault(batch,path,[...ring,ring[0]],-o,o,dark) }

  const top=Array.from({length:22},(_,i):Point=>[end*i/21,yAt(end*i/21)-.35])
  const profile:Point[]=[...top,[end,low],[small[1],low],...minor.slice().reverse(),[small[0],low],[spans[2][1],low],...arches.slice().reverse().flatMap(a=>a.slice().reverse()),[spans[0][0],low],[0,low]]
  for(const side of [-1,1]) {
    face(batch,path,side*o,profile,piers.map(s=>circle(s,1.55)),stone)
    const proud=side*(o+.07)
    for(const [i,[a,b]] of spans.entries()) face(batch,path,proud,[...arches[i],...arc(a,b,spring,crown,1.2).reverse()],[],grey)
    face(batch,path,proud,[...minor,...arc(...small,232.7,236.9,.45,10).reverse()],[],grey)
    for(const s of piers) face(batch,path,proud,circle(s,1.95),[circle(s,1.55)],grey)
    strip(batch,path,yAt,0,end,side*(o+.12),-.42,-.05,.5,old)
    // Parapet of ashlar blocks, joined by a low wall with two tubes, all under a granite coping.
    const t=side*(o-.02)
    strip(batch,path,yAt,0,100.8,t,-.05,.52,.36,worn,6,false)
    strip(batch,path,yAt,0,100.8,t,.52,.62,.44,granite,6,false)
    for(const [a,b] of [...Array.from({length:15},(_,k)=>[1.1+6.68*k,4.45+6.68*k]),[100.8,end]]) {
      block(batch,path,yAt,a,b,t,a>100?-.05:.55,1.24,.42,worn)
      block(batch,path,yAt,a-.04,Math.min(end,b+.04),t,1.24,1.36,.5,granite)
    }
    for(const h of [.8,1.1]) strip(metal,path,yAt,1.1,100.8,t,h,h+.1,.1,iron,12,false)
    for(let k=0;k<15;k++) for(const s of [5.56,6.67]) block(metal,path,yAt,s+6.68*k-.03,s+6.68*k+.03,t,.6,1.15,.06,iron)
    for(const s of [2,36.5,69.5,104]) hangingLamp(metal,path,yAt,s,side,o-.02,8.6,1.36)
  }

  const obstacles=[customCollision(path,yAt,width,1.45)]
  for(const s of piers) {
    // Piers with pointed noses, a cornice and half a pyramid leaning on the wall above.
    const plan=(grow:number):Point[]=>[[s-2.95-grow,-o],[s,-8.9-grow*1.4],[s+2.95+grow,-o],[s+2.95+grow,o],[s,8.9+grow*1.4],[s-2.95-grow,o]]
    const ring=(grow:number,y:number)=>plan(grow).map(([s,t])=>position(path,s,t,y))
    const bed=Math.min(...ring(.3,0).map(([x,,z])=>ground(x,z)))-.6
    const rings=[ring(.3,bed),ring(0,spring-.4),ring(.18,spring-.4),ring(.18,spring)]
    for(let k=1;k<4;k++) for(let i=0;i<6;i++) quad(batch,[rings[k-1][i],rings[k-1][(i+1)%6],rings[k][(i+1)%6],rings[k][i]],grey)
    const cap=rings[3], first=batch.positions.length/3
    for(const p of cap) vertex(batch,p,grey)
    for(let i=1;i<5;i++) batch.indices.push(first,first+i,first+i+1)
    for(const [side,i] of [[-1,0],[1,3]]) for(const k of [i,i+1]) {
      const v=[ring(0,spring)[k],ring(0,spring)[k+1],position(path,s,side*o,230.95)].map(p=>vertex(batch,p,grey))
      batch.indices.push(...v)
    }
    obstacles.push({ring:plan(.3).map(([s,t])=>{ const {x,z}=path.at(s,t); return [x,z] }),top:230.95})
  }
  return obstacles
}

/**
 * Concrete arch, probably of 1914, with columns on its back, between a span towards the wall of the right bank and one over the street of the
 * left bank. The posts of the parapet mark a module of 2.25 m, on which everything else falls: see docs/ponti.md.
 */
function pignatari(batch:Batch, bollards:THREE.Vector3[], points:Point[], width:number, ground:Ground, measured?:Point[]):Obstacle[] {
  const path=line(points), yAt=makeDeckY(path,ground,points,width,measured), end=path.length
  const pale=new THREE.Color('#b8b4aa'), shade=new THREE.Color('#9f9b92'), dark=new THREE.Color('#77746c'), iron=new THREE.Color('#4b4f4e')
  const module=2.25, first=20.5, at=(i:number)=>first+module*i, start=at(-3), o=width/2+.05, spring=232.25, thick=.72
  // Dark slabs, and beside them two pavements 12 cm higher behind a pale kerb. Whoever walks is halfway between the two.
  const road=1.55, kerb=.28, step=.06, lane=new THREE.Color('#6f6e70'), walk=new THREE.Color('#858489'), stone=new THREE.Color('#b9b4a8')
  slabs(batch,path,yAt,-road,road,-step,.9,lane)
  for(const side of [-1,1]) {
    const [a,b]=[road+kerb,o-.1].map(t=>t*side).sort((a,b)=>a-b)
    slabs(batch,path,yAt,a,b,step,.8,walk)
    strip(batch,path,yAt,0,end,side*(road+kerb/2),-step-.02,step+.01,kerb,stone,1,false)
    for(let i=-6;i<26;i++) { const s=at(0)+module/2*(i+.5); if(s>.6 && s<end-.6) bollards.push(new THREE.Vector3(...position(path,s,side*(road+kerb+.12),yAt(s)+step))) }
  }
  strip(batch,path,yAt,start,end,0,-.75,-.7,width,dark)
  // Threshold between the end of the deck and the street, over the step of the ground.
  const sill=[[end,-o],[end,o],[end+1.8,o],[end+1.8,-o]].map(([s,w]):Vec=>{ const [x,z]=fromBridge(s,w); return [x,s>end?Math.max(ground(x,z)+.02,yAt(end)-.3):yAt(end)-step,z] }) as [Vec,Vec,Vec,Vec]
  quad(batch,sill,lane)

  const a=at(0)+.78, b=at(10)-.88, crown=yAt(at(5))-1.55, under=arc(a,b,spring,crown), back=arc(a,b,spring,crown,thick)
  vault(batch,path,under,-o+.05,o-.05,dark)
  vault(batch,path,back,-o+.05,o-.05,shade)
  const backAt=(s:number)=>{ const i=Math.max(1,back.findIndex(p=>p[0]>=s)), [p,q]=[back[i-1],back[i]]; return p[1]+(q[1]-p[1])*(s-p[0])/(q[0]-p[0]) }
  for(const side of [-1,1]) {
    face(batch,path,side*(o-.05),[...under,...back.slice().reverse()],[],pale)
    face(batch,path,side*(o-.02),[...arc(a,b,spring,crown,.5),...back.slice().reverse()],[],pale)
    strip(batch,path,yAt,start,end,side*(o-.2),-1.22,-.3,.4,pale)
    strip(batch,path,yAt,start,end,side*(o+.05),-.34,.14,.46,pale)
    for(const i of [1,2,3,8,9]) {
      const s=at(i), y=(h:number)=>yAt(s)+h
      block(batch,path,level,s-.24,s+.24,side*(o-.26),backAt(s)-.3,y(-1.2),.44,pale)
      if(i!==3) block(batch,path,level,s-.31,s+.31,side*(o-.26),y(-1.42),y(-1.2),.56,pale)
    }
    for(const s of [at(0)+.15,at(10)+.05]) {
      const y=yAt(s)-1.2
      block(batch,path,level,s-.52,s+.52,side*(o-.45),231.9,y,1,pale)
      for(const [h0,h1,grow] of [[y-.5,y,.12],[y-1.1,y-.95,.07],[230.7,232,.14]]) block(batch,path,level,s-.52-grow,s+.52+grow,side*(o-.45),h0,h1,1+2*grow,pale)
    }
    // Parapet: a post every module, a thick handrail and thin bars.
    const t=side*(o+.02)
    strip(batch,path,yAt,start,end,t,.86,1.06,.3,pale)
    for(let i=-3;i<=13;i++) { const w=i%2?.14:.21, s=Math.min(end-w,Math.max(start+w,at(i))); block(batch,path,yAt,s-w,s+w,t,.1,i%2?1.08:1.2,i%2?.34:.44,pale) }
    for(const h of [.3,.48,.66]) strip(batch,path,yAt,start,end,t,h,h+.04,.05,iron,Infinity,false)
    for(const i of [0,10]) standingLamp(batch,path,yAt,at(i),t,1.2)
  }
  // Shield over the crown.
  for(const side of [-1,1]) for(const [w,h0,h1,out] of [[.42,-1.75,-.62,.16],[1.5,-1.5,-1.12,.09]]) block(batch,path,yAt,at(5)-w,at(5)+w,side*(o+out/2),h0,h1,out,shade)

  const grey=new THREE.Color('#8b867a')
  const foot=(s:number)=>Math.min(...[-o,0,o].map(t=>{ const {x,z}=path.at(s,t); return ground(x,z) }))-.6
  for(const [s0,s1,top] of [[at(0)-.6,at(0)+.95,231.3],[at(10)-.8,at(10)+.75,231.6]]) block(batch,path,level,s0,s1,0,Math.min(foot(s0),foot(s1)),top,2*o+.1,grey)
  for(const s of [at(0)+.1,at(10)+.05]) block(batch,path,level,s-.18,s+.18,0,231,yAt(s)-.75,2*o-1.6,dark)
  for(const [s0,s1] of [[start-.5,start+.1],[stairs.near,end]]) block(batch,path,level,s0,s1,0,Math.min(foot(s0),foot(s1)),yAt(s1)-.4,2*o+.1,grey)
  return [customCollision(path,yAt,width,1.3,start-.5),...stairway(batch)]
}

/** The stairs from the end of the Ponte dei Pignatari to the street along the river: 29 steps between the houses and a solid parapet. */
function stairway(batch:Batch):Obstacle[] {
  const {from,to,top,foot,near,far}=stairs, n=29, tread=(to-from)/n, rise=(top-foot)/n, p=(s:number,w:number,y:number):Vec=>{ const [x,z]=fromBridge(s,w); return [x,y,z] }
  const stone=new THREE.Color('#8f8b83'), worn=new THREE.Color('#7b776f'), plaster=new THREE.Color('#a39b8c'), cope=new THREE.Color('#b3ab9c')
  for(let k=0;k<n;k++) {
    const a=k?from+tread*(k-1):3.5, b=from+tread*k, y=top-rise*k, [c,d]=[far(a)+.1,far(b)+.1]
    quad(batch,[p(near,a,y),p(c,a,y),p(d,b,y),p(near,b,y)],k%5===2?worn:stone)
    quad(batch,[p(near,b,y),p(d,b,y),p(d,b,y-rise),p(near,b,y-rise)],worn)
  }
  const [i,j]=[near-.12,near+.14], [a,b]=[3.6,to+.1], at=(w:number)=>stairLevel(w)+.95, bends=[a,from,b]
  for(let k=1;k<3;k++) {
    const [u,v]=[bends[k-1],bends[k]]
    for(const s of [i,j]) quad(batch,[p(s,u,foot-.5),p(s,v,foot-.5),p(s,v,at(v)),p(s,u,at(u))],plaster)
    quad(batch,[p(i-.05,u,at(u)),p(j+.05,u,at(u)),p(j+.05,v,at(v)),p(i-.05,v,at(v))],cope)
    for(const s of [i-.05,j+.05]) quad(batch,[p(s,u,at(u)-.14),p(s,v,at(v)-.14),p(s,v,at(v)),p(s,u,at(u))],cope)
  }
  quad(batch,[p(i,b,foot-.5),p(j,b,foot-.5),p(j,b,at(b)),p(i,b,at(b))],plaster)
  return [0,1,2].map(k=>{ const [u,v]=[a+(b-a)*k/3,a+(b-a)*(k+1)/3]; return {ring:[[i,u],[j,u],[j,v],[i,v]].map(([s,w]):Point=>[...fromBridge(s,w)]),top:at(u)} })
}

type Martire = { plaster: Batch, paved: Batch, bricks: Batch }

/**
 * The Ponte Mario Martire, on the photographs of 2 January 2027 (C3D-E014CA93, 3 and 4): pavements of herringbone bricks 3 m wide behind a pale
 * kerb, and a concrete parapet of 45 cm square posts every 2 m with four horizontal slabs between them, a coping and, at each end, a post of red
 * brick. Widths and the axis are read on the LiDAR and the orthophoto; heights (1.06 m of parapet over the pavement, slabs of 12 cm, posts every
 * 2.05 m) are estimated from the photographs. See docs/ponti.md.
 */
function martire({plaster,paved,bricks}:Martire, path:Path, yAt:(s:number)=>number, w:number) {
  const concrete=new THREE.Color('#c9c6bd'), kerbTint=new THREE.Color('#bab6ac'), brick=new THREE.Color('#8b6353'), pole=new THREE.Color('#b9b7ad'), panel=new THREE.Color('#5e6e82')
  const length=path.length, half=w/2, road=3.05, kerb=.2, walk=.18, inner=half-.45, pier=1.3, top=1.1, coping=top+.15
  // Runs are cut every 2 m, to follow the swell of the deck.
  const cuts=(s0:number,s1:number,f:(a:number,b:number)=>void)=>{ const n=Math.max(1,Math.ceil((s1-s0)/2)); for(let i=0;i<n;i++) f(s0+(s1-s0)*i/n,s0+(s1-s0)*(i+1)/n) }
  const flat=(to:Batch,s0:number,s1:number,a:number,b:number,h:number,color:THREE.Color)=>cuts(s0,s1,(u,v)=>quad(to,[position(path,u,a,yAt(u)+h),position(path,u,b,yAt(u)+h),position(path,v,b,yAt(v)+h),position(path,v,a,yAt(v)+h)],color))
  for(const side of [-1,1]) {
    const [a,b]=[road+kerb,inner].map(t=>t*side).sort((x,y)=>x-y), t=side*(half-.225)
    cuts(0,length,(u,v)=>strip(plaster,path,yAt,u,v,side*(road+kerb/2),0,walk,kerb,kerbTint,Infinity,false))
    flat(paved,0,length,a,b,walk+.004,new THREE.Color('#8a6a58'))
    for(const s of [0,length]) quad(plaster,[position(path,s,a,yAt(s)),position(path,s,b,yAt(s)),position(path,s,b,yAt(s)+walk),position(path,s,a,yAt(s)+walk)],concrete)
    cuts(0,length,(u,v)=>{ block(plaster,path,yAt,u,v,t,walk,walk+.15,.45,concrete); block(plaster,path,yAt,u,v,t,top,coping,.6,concrete) })
    const run=length-2*pier, bays=Math.max(1,Math.round((run-.42)/2.05)), gap=(run-.42)/bays
    for(let i=0;i<=bays;i++) {
      const s=pier+.21+gap*i
      block(plaster,path,yAt,s-.21,s+.21,t,walk,top,.45,concrete)
      if(i<bays) for(let k=0;k<4;k++) block(plaster,path,yAt,s+.21,s+gap-.21,t,.36+.2*k,.48+.2*k,.26,concrete)
    }
    for(const s0 of [0,length-pier]) {
      block(bricks,path,yAt,s0,s0+pier,t,walk,1.3,.5,brick)
      block(plaster,path,yAt,s0-.04,s0+pier+.04,t,1.3,1.38,.6,concrete)
    }
  }
  // Beyond each end the pavements and the kerbs go down to the street over 3 m, between the wing walls of the bank: see places/ponte-martire.place.ts.
  const tip=[path.at(0),path.at(length)]
  const out=(end:0|1,d:number,t:number,y:number):Vec=>{ const e=tip[end], k=end?1:-1; return [e.x+e.tx*k*d-e.tz*t,y,e.z+e.tz*k*d+e.tx*t] }
  for(const end of [0,1] as const) for(const side of [-1,1]) {
    const y=yAt(end?length:0), low=y+.004
    for(const [a,b,high,to,color] of [[road+kerb,half-.1,walk,paved,new THREE.Color('#8a6a58')],[road,road+kerb,walk,plaster,kerbTint]] as const) {
      const [t0,t1]=[a,b].map(t=>t*side)
      quad(to,[out(end,0,t0,y+high+.004),out(end,0,t1,y+high+.004),out(end,3,t1,low),out(end,3,t0,low)],color)
      for(const t of [t0,t1]) quad(plaster,[out(end,0,t,y),out(end,0,t,y+high),out(end,3,t,low),out(end,3,t,y)],concrete)
    }
  }
  // A lamp post on each corner: the one at the north west also carries two solar panels and a camera.
  const at=(s:number,t:number,h:number):Vec=>position(path,s,t,yAt(s)+h)
  for(const [s,side] of [[.35,1],[.35,-1],[length-.35,1],[length-.35,-1]] as const) {
    const t=side*(half-.35), high=9.2
    beam(plaster,at(s,t,walk),at(s,t,high),.17,.17,pole)
    const [x,,z]=at(s,t-side*1.3,high-.15)
    beam(plaster,at(s,t,high-.2),[x,at(s,0,0)[1]+high-.15,z],.08,.08,pole)
    beam(plaster,[x-.4,at(s,0,0)[1]+high-.2,z-.2],[x+.4,at(s,0,0)[1]+high-.2,z+.2],.4,.14,new THREE.Color('#d9d6c8'))
    accendi('street',[x,at(s,0,0)[1]+high-.6,z],{radius:0})
    sulPonte(at(s,t-side*2.4,0),14)
    if(s<1 && side===1) {
      for(const [h0,h1,lean] of [[4.9,5.9,.35],[6.15,7.25,.4]] as const) beam(plaster,at(s+.5,t+.15,h0),at(s+.5,t+.15+lean,h1),.55,.04,panel)
      beam(plaster,at(s-.2,t-.1,6.8),at(s-.2,t-.1,7.4),.09,.09,pole)
    }
  }
}

function legacyBridge(shapes:[THREE.Matrix4,number][], obstacles:Obstacle[], p:Point[], w:number, kind:string, name:string, ground:Ground, measured?:Point[],grating:Point[]=[],details?:Martire,brickArches=false) {
  const campus=name===campusBridge, plan=bridgePlan(p,w,kind,ground,measured,campus)
  if(!plan) return
  const {a,b,axis,length,point,at,motorway,approach:ramp,curved}=plan
  const railway=kind==='narrow_gauge'||kind==='rail'
  const spans=motorway?1:Math.max(1,Math.round(length/29)), segment=length/spans
  const pos=(s:number,t:number,h:number):Vec=>{const [x,z]=point(s,t);return [x,at(s)+h,z]}
  function beamLegacy(a:Vec,b:Vec,width:number,depth:number,tint:number) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),u=end.clone().sub(start),len=u.length()
    if(len<.001)return
    u.normalize()
    const wv=Math.abs(u.y)>.999?new THREE.Vector3(0,0,1):u.clone().cross(new THREE.Vector3(0,1,0)).normalize()
    const v=wv.clone().cross(u)
    const m=new THREE.Matrix4().makeBasis(u.multiplyScalar(len),v.multiplyScalar(depth),wv.multiplyScalar(width))
    m.setPosition(start.lerp(end,.5));shapes.push([m,tint])
  }
  const strip=(s1:number,s2:number,t:number,h:number,width:number,depth:number,tint:number)=>{
    const n=Math.max(1,Math.ceil((s2-s1)/(details?6:curved?12:30))), joint=curved || details ? n>1?.2:0 : 0
    for(let k=0;k<n;k++) beamLegacy(pos(s1+(s2-s1)*k/n-joint,t,h),pos(s1+(s2-s1)*(k+1)/n+joint,t,h),width,depth,tint)
  }
  const pillar=(s:number,t:number,y1:number,y2:number,width:number,thickness:number,tint:number)=>strip(s-thickness/2,s+thickness/2,t,(y1+y2)/2,width,y2-y1,tint)
  const block=campus?0xa9a59a:details?0xa8a49a:brickArches?0x7e6454:0x9c9081,stone=details?0xb9b5aa:brickArches?0x8a7160:0xc4b49d,steel=campus?0x626963:0x504a42,rust=0x884b31
  strip(0,length,0,-.55,w,1.05,(railway && !brickArches) || campus?steel:block)
  strip(0,length,0,0,w-.2,.09,railway?0x604e40:campus?0x737875:details?0x747377:0x817e79)
  for (const [a,b] of grating) {
    for (const offset of [-w*.33,-w*.16,w*.16,w*.33]) strip(a,b,offset,.049,.048,.01,0x939892)
    for (let s=a+.8;s<b-.1;s+=1.55) strip(s-.034,s+.034,0,.053,w-.24,.014,0xa9ada7)
  }
  for(let i=0;i<=spans;i++) {
    const s=i*segment
    const bottom=Math.min(ground(...point(s,0)),ground(...point(s,-w*.5)),ground(...point(s,w*.5)))-at(s)-3
    pillar(s,0,bottom,-.9,w*.87,2,block)
    pillar(s,0,-1.7,-.85,w+1,3.3,stone)
    if(i===spans||railway&&!brickArches||motorway||campus||segment<13)continue
    for(const side of [-1,1]) {
      // The chords stay within 5 cm of the arch.
      for(let j=0;j<8;j++) {
        const arc=(k:number)=>pos(s+segment*k/8,side*w*.385,-1.15-3*(2*k/8-1)**2)
        beamLegacy(arc(j),arc(j+1),1.1,.94,stone)
      }
    }
  }
  for(const side of [-1,1]) {
    if(railway) {
      strip(0,length,side*.475,.17,.1,.17,0x302a26)
      if(brickArches) {
        // Railing of thin posts and two rails, as on C3D-FB247B65 foto 2.
        const t=side*w*.47
        for(const h of [.55,1.08])strip(0,length,t,h,.04,.04,steel)
        for(let s=0;s<=length+.01;s+=2)pillar(Math.min(s,length),t,.1,1.1,.06,.06,steel)
      } else strip(0,length,side*w*.47,.49,.11,.15,rust)
    } else if(details) {
      strip(0,length,side*w/2,-.55,.25,.49,stone)
    } else {
      const t=side*(w/2-.16),sidewalk=w>6?1.18:.43
      if (!campus) strip(0,length,side*(w-sidewalk)/2,.115,sidewalk,.23,stone)
      strip(0,length,side*w/2,-.55,.25,.49,campus?steel:stone)
      for(const h of campus?[.33,.68,1.17]:[.65,1.21])strip(0,length,t,h,campus?.065:.10,campus?.065:.10,steel)
      for(let s=0;s<length;s+=2.2)pillar(s,t,.2,campus?1.20:1.26,campus?.085:.105,campus?.10:.115,steel)
      if(w>7 && !motorway)for(let s=6;s<length-3;s+=20) {
        pillar(s,t,.18,4.8,.135,.145,steel)
        pillar(s,t,.19,1.14,.28,.28,steel)
        beamLegacy(pos(s,t,4.74),pos(s,t-side*.8,5.15),.13,.14,steel)
        pillar(s,t-side*.81,4.93,5.19,.51,.5,0xf7e4b7)
        pillar(s,t-side*.81,5.19,5.28,.6,.55,steel)
      }
    }
  }
  if(railway) for(let s=.5;s<length;s+=.9)beamLegacy(pos(s,-.9,.09),pos(s,.9,.09),.2,.11,0x9c7d5f)
  else if(w>=7)for(let s=2;s<length-3;s+=6)strip(s,s+3,0,.056,.14,.026,0xe7d8b8)
  if(details) martire(details,line(plan.axis),at,w)
  else for(const side of [-1,1]) {
    const s=side<0?0:length,approach=ramp(side<0?a:b,s)
    const [x,z]=point(s+side*approach,0),h=ground(x,z)-at(s)
    beamLegacy(pos(s,0,-.37),pos(s+side*approach,0,h-.33),w,.76,railway?steel:0x918b82)
    obstacles.push({ring:[point(s,-w/2),point(s,w/2),point(s+side*approach,w/2),point(s+side*approach,-w/2)],top:at(s)+Math.max(0,h)})
  }
  const parts=curved?Math.ceil(length/14):1
  for(let i=0;i<parts;i++) {
    const s0=length*i/parts, s1=length*(i+1)/parts
    const peak=Math.max(...Array.from({length:Math.ceil((s1-s0)/2)+1},(_,k)=>at(Math.min(s1,s0+k*2))))
    const out=details?.05:.5
    obstacles.push({ring:[point(s0,-w/2-out),point(s0,w/2+out),point(s1,w/2+out),point(s1,-w/2-out)],top:peak+(details?1.25:1.28)})
  }
}

export function crossings(scene:THREE.Object3D, bridges:Network['bridges'], ground:Ground, mobile=false):Obstacle[] {
  const shapes:[THREE.Matrix4,number][]=[]
  const obstacles:Obstacle[]=[]
  const detailed=makeBatch(), masonry=makeBatch(), bollards:THREE.Vector3[]=[]
  // Phones draw the bricks of the Ponte Martire with the plaster, in their colour: two calls fewer.
  const paved=mobile?detailed:makeBatch(), bricks=mobile?detailed:makeBatch()
  for(const {p,w,kind,id,name,y,grating} of bridges.map(measuredBridge)) {
    if(id===castleFootbridge)continue
    if(p.length<2 || name==='Ponte San Francesco da Paola')continue // modelled in src/corso/calatrava.ts
    if(id===112628063) {
      const path=line(p)
      if(path.length<3)continue
      obstacles.push(railwayBridge(detailed,p,w,ground,y))
    } else if(id===36913600) {
      const path=line(p)
      if(path.length<3)continue
      obstacles.push(...alarico(masonry,detailed,p,w,ground,y))
    } else if(id===120661967) {
      const path=line(p)
      if(path.length<3)continue
      obstacles.push(...pignatari(detailed,bollards,p,w,ground,y))
    } else legacyBridge(shapes,obstacles,p,w,kind,name,ground,y,grating,id===martireBridge?{plaster:detailed,paved,bricks}:undefined,id===112627732)
  }
  for(const [batch,look] of [[detailed,'plaster'],[masonry,'conci'],...mobile?[]:[[paved,'spina'],[bricks,'brick']] as const] as const) if(batch.indices.length) {
    const mesh=new THREE.Mesh(geometry(batch),weather(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),look))
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
  }
  if(bollards.length) {
    const steel=new THREE.CylinderGeometry(.05,.05,.92,8,1).translate(0,.46,0)
    const mesh=instances(scene,'Dissuasori',steel,new THREE.MeshLambertMaterial({color:'#a3a7aa'}),bollards.map(p=>({matrix:new THREE.Matrix4().setPosition(p)})))
    mesh.castShadow=true
    Object.assign(mesh.userData,{zone:mesh.boundingBox,range:mobile?120:350})
  }
  if(shapes.length) {
    const box=new THREE.BoxGeometry(), look=new THREE.MeshLambertMaterial()
    const spots=shapes.map(([matrix,paint]):Spot=>({matrix,paint}))
    // Railings, lamp posts and road markings, too thin to be seen from afar.
    const thin=({matrix}:Spot)=>new THREE.Vector3().setFromMatrixScale(matrix).toArray().sort((a,b)=>a-b)[1]<.2
    const structure=spots.filter(s=>!thin(s))
    if (!mobile && structure.length) instances(scene,'Ponti',box,look,structure).castShadow=true
    if (mobile) {
      // Decks and large piers always, in one draw. The rest is lost in the pixel from afar.
      const massive=({matrix}:Spot)=>{ const [length,width]=new THREE.Vector3().setFromMatrixScale(matrix).toArray().sort((a,b)=>b-a); return width>1.5 && length>5 }
      const large=structure.filter(massive)
      if (large.length) instances(scene,'Ponti',box,look,large).castShadow=true
      for (const group of sectors(structure.filter(s=>!massive(s)))) {
        const mesh=instances(scene,'Ponti',box,look,group)
        mesh.castShadow=true
        Object.assign(mesh.userData,{zone:mesh.boundingBox,range:450})
      }
    }
    for (const group of sectors(spots.filter(thin))) {
      const mesh=instances(scene,'Ringhiere dei ponti',box,look,group)
      mesh.castShadow=true
      Object.assign(mesh.userData,{zone:mesh.boundingBox,range:mobile?450:1500})
    }
  }
  return obstacles
}
