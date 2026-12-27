import * as THREE from 'three'
import { instances, sectors, type Spot } from './instances.ts'
import { weather } from './materials.ts'
import { type Ground, type Network, type Point, type Obstacle, dist } from './geo.ts'

type Vec = [number, number, number]
type Batch = { positions: number[], colors: number[], indices: number[] }
type Path = {
  length: number
  at: (s: number, offset?: number) => { x: number, z: number, tx: number, tz: number }
}

const makeBatch = (): Batch => ({ positions: [], colors: [], indices: [] })
const castleFootbridge = 1271724653 // The entrance and walking surface are in castle.ts.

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

function line(points: Point[]): Path {
  const cumulative = [0]
  for (let i=1;i<points.length;i++) cumulative.push(cumulative[i-1] + dist(points[i-1],points[i]))
  const length = cumulative.at(-1) ?? 0
  return {
    length,
    at(s, offset=0) {
      s = Math.max(0, Math.min(length, s))
      let i = 1
      while (i < cumulative.length - 1 && cumulative[i] < s) i++
      const segment = Math.max(1, i)
      const a = points[segment-1], b = points[segment]
      const span = Math.max(0.001, cumulative[segment]-cumulative[segment-1])
      const t = (s-cumulative[segment-1])/span
      const tx = (b[0]-a[0])/span, tz = (b[1]-a[1])/span
      return { x: a[0]+(b[0]-a[0])*t-tz*offset, z: a[1]+(b[1]-a[1])*t+tx*offset, tx, tz }
    },
  }
}

/** Deck height along a bridge, from the LiDAR when measured and otherwise from the ground under it. */
function makeDeckY(path: Path, ground: Ground, points: Point[], width=0, measured?: Point[]) {
  if (measured?.length) return deckProfile(measured)
  const acrossSamples = Array.from({length:21},(_,i)=>i/20-0.5)
  const groundHeight = (s:number) => Math.max(...acrossSamples.map(t=>{
    const p=path.at(s,t*width)
    return ground(p.x,p.z)
  }))
  const start = groundHeight(0)+0.3, end = groundHeight(path.length)+0.3
  return (s: number) => Math.max(start+(end-start)*s/path.length,groundHeight(s)+0.3)
}

function deckProfile(y: Point[]) {
  return (s: number) => {
    if (s <= y[0][0]) return y[0][1]
    for (let i=1;i<y.length;i++) {
      if (s > y[i][0]) continue
      const [s0,h0] = y[i-1], [s1,h1] = y[i]
      return h0+(h1-h0)*(s-s0)/(s1-s0)
    }
    return y[y.length-1][1]
  }
}

function position(path: Path, s: number, offset: number, y: number): Vec {
  const p = path.at(s,offset)
  return [p.x,y,p.z]
}

function deck(batch: Batch, path: Path, yAt: (s:number)=>number, width: number, color: THREE.Color, thickness=0.68) {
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

function footprint(path: Path, halfWidth: number) {
  const count = Math.max(2,Math.ceil(path.length/5))
  const a:Point[] = [], b:Point[] = []
  for (let i=0;i<=count;i++) {
    const p=path.at(path.length*i/count,-halfWidth); a.push([p.x,p.z])
    const q=path.at(path.length*i/count,halfWidth); b.push([q.x,q.z])
  }
  return [...a,...b.reverse()]
}

function customCollision(path:Path, yAt:(s:number)=>number, footprintWidth:number, extra:number):Obstacle {
  let top=-Infinity
  const steps=Math.ceil(path.length/0.5)
  for(let i=0;i<=steps;i++) top=Math.max(top,yAt(path.length*i/steps))
  return {ring:footprint(path,footprintWidth/2+0.65),top:top+extra}
}

function railwayBridge(batch:Batch, points:Point[], width:number, ground:Ground, measured?:Point[]) {
  const path=line(points), w=Math.max(4.1,width+1.0), yAt=makeDeckY(path,ground,points,w,measured)
  deck(batch,path,yAt,w,new THREE.Color('#66584b'))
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

function archedBridge(batch:Batch, points:Point[], width:number, ground:Ground, spans:number, measured?:Point[]) {
  const path=line(points), yAt=makeDeckY(path,ground,points,width,measured)
  deck(batch,path,yAt,width,new THREE.Color('#9c988e'))
  const stone=new THREE.Color('#b9b1a2'), stoneLight=new THREE.Color('#cec4b3'), stoneShade=new THREE.Color('#918a7f')
  const deckUnder=0.68, halfSide=width*0.48, spring:number[]=[]
  // The arches spring below the crown by their rise, which grows with the span when the deck stands high above the river.
  const rise0=Math.min(6.5,Math.max(1,path.length/spans*0.2))
  for(let i=0;i<=spans;i++) {
    const s=path.length*i/spans, level=yAt(s)-2.15-rise0
    if(i===0||i===spans) spring.push(Math.min(level,yAt(s)-0.78))
    else {
      const top=roundedPier(batch,path,s,ground,level+0.82,Math.min(3.1,path.length/spans*0.13),width*0.38+0.25,stone,18)
      spring.push(top-0.82)
    }
  }

  for(let span=0;span<spans;span++) {
    const s0=path.length*span/spans, s1=path.length*(span+1)/spans
    const count=Math.ceil((s1-s0)/1.9)
    const t0=spring[span], t1=spring[span+1]
    let rise=rise0
    for(const f of [0.2,0.35,0.5,0.65,0.8]) {
      const s=s0+(s1-s0)*f, base=t0+(t1-t0)*f, sine=Math.sin(Math.PI*f)
      rise=Math.min(rise,(yAt(s)-1.15-base)/sine)
    }
    rise=Math.max(0.35,rise)
    const inner=(s:number)=>t0+(t1-t0)*(s-s0)/(s1-s0)+rise*Math.sin(Math.PI*(s-s0)/(s1-s0))
    const outer=(s:number)=>inner(s)+1.0
    for(let j=0;j<count;j++) {
      const a=s0+(s1-s0)*j/count, b=s0+(s1-s0)*(j+1)/count
      for(const side of [-1,1]) {
        const t=side*halfSide
        const i0=position(path,a,t,inner(a)), i1=position(path,b,t,inner(b))
        const o0=position(path,a,t,outer(a)), o1=position(path,b,t,outer(b))
        const u0=position(path,a,t,yAt(a)-deckUnder), u1=position(path,b,t,yAt(b)-deckUnder)
        quad(batch,[i0,i1,o1,o0],j%4===0?stoneLight:stone)
        if(yAt(a)-deckUnder>outer(a)+0.03 && yAt(b)-deckUnder>outer(b)+0.03) quad(batch,[o0,o1,u1,u0],j%3===0?stoneShade:stone)
      }
      const oNear0=position(path,a,-halfSide,outer(a)), oFar0=position(path,a,halfSide,outer(a))
      const oNear1=position(path,b,-halfSide,outer(b)), oFar1=position(path,b,halfSide,outer(b))
      const iNear0=position(path,a,-halfSide,inner(a)), iFar0=position(path,a,halfSide,inner(a))
      const iNear1=position(path,b,-halfSide,inner(b)), iFar1=position(path,b,halfSide,inner(b))
      quad(batch,[oNear0,oFar0,oFar1,oNear1],stoneLight)
      quad(batch,[iNear1,iFar1,iFar0,iNear0],stoneShade)
    }
  }

  for(const side of [-1,1]) {
    const t=side*(width/2-0.22), railY=(s:number)=>yAt(s)+0.72
    beam(batch,position(path,0,t,yAt(0)+0.24),position(path,path.length,t,yAt(path.length)+0.24),0.45,0.42,stoneShade)
    beam(batch,position(path,0,t,railY(0)),position(path,path.length,t,railY(path.length)),0.34,0.32,stoneLight)
    for(let s=0;s<=path.length;s+=3.8) {
      const y=yAt(s)
      beam(batch,position(path,s,t,y+0.32),position(path,s,t,y+0.72),0.3,0.55,stone)
    }
  }
  return customCollision(path,yAt,width,1.35)
}

function bridgePlan(p:Point[],w:number,kind:string,ground:Ground,measured?:Point[]) {
  const a=p[0], b=p[p.length-1], chord=dist(a,b)
  if(chord<3) return
  const bend=Math.max(...p.map(([x,z])=>Math.abs((x-a[0])*(b[1]-a[1])-(z-a[1])*(b[0]-a[0]))/chord))
  // Long bends are followed, the small kinks of the data are not.
  const curved=bend>4, axis=curved?p:[a,b], path=line(axis), {length}=path
  // Beyond the ends the axis goes on straight.
  const point=(s:number,t:number):Point=>{
    const {x,z,tx,tz}=path.at(s), beyond=s<0?s:Math.max(0,s-length)
    return [x+beyond*tx-t*tz,z+beyond*tz+t*tx]
  }
  const motorway=kind==='motorway'
  const level=measured?.length?deckProfile(measured):undefined
  let deck=Math.max(ground(...a),ground(...b))+.35
  if(!level) {
    for(let s=1;s<length;s+=1.8) for(const t of [-1,0,1]) deck=Math.max(deck,ground(...point(s,t*w*.5))+.28)
    if (motorway) deck=Math.max(deck,ground(...point(length/2,0))+7)
  }
  // Height of the deck at distance s along the axis.
  const at=level??(()=>deck)
  const approach=(end:Point,s:number)=>Math.min(28,Math.max(3,(at(s)-ground(...end))*2.3))
  return {a,b,axis,length,point,at,motorway,approach,curved}
}

/** Distances of a point along a line, which goes on straight beyond its ends, and to its right. */
function along(axis:Point[],x:number,z:number) {
  let start=0, best=Infinity, s=0, t=0
  for(let i=1;i<axis.length;i++) {
    const a=axis[i-1], length=dist(a,axis[i]), dx=(axis[i][0]-a[0])/length, dz=(axis[i][1]-a[1])/length
    const u=(x-a[0])*dx+(z-a[1])*dz, v=(z-a[1])*dx-(x-a[0])*dz
    const over=Math.max(i>1?-u:0,i<axis.length-1?u-length:0,0), off=Math.hypot(v,over)
    if(off<best) { best=off; s=start+Math.max(i>1?0:u,Math.min(i<axis.length-1?length:u,u)); t=v }
    start+=length
  }
  return {s,t}
}

function legacyBridge(shapes:[THREE.Matrix4,number][], obstacles:Obstacle[], p:Point[], w:number, kind:string, id:number, ground:Ground, measured?:Point[]) {
  const plan=bridgePlan(p,w,kind,ground,measured)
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
    const n=Math.max(1,Math.ceil((s2-s1)/(curved?12:30))), joint=curved && n>1?.2:0
    for(let k=0;k<n;k++) beamLegacy(pos(s1+(s2-s1)*k/n-joint,t,h),pos(s1+(s2-s1)*(k+1)/n+joint,t,h),width,depth,tint)
  }
  const pillar=(s:number,t:number,y1:number,y2:number,width:number,thickness:number,tint:number)=>strip(s-thickness/2,s+thickness/2,t,(y1+y2)/2,width,y2-y1,tint)
  const block=0x9c9081,stone=0xc4b49d,steel=0x504a42,rust=0x884b31
  strip(0,length,0,-.55,w,1.05,railway?steel:block)
  strip(0,length,0,0,w-.2,.09,railway?0x604e40:0x817e79)
  for(let i=0;i<=spans;i++) {
    const s=i*segment
    const bottom=Math.min(ground(...point(s,0)),ground(...point(s,-w*.5)),ground(...point(s,w*.5)))-at(s)-3
    pillar(s,0,bottom,-.9,w*.87,2,block)
    pillar(s,0,-1.7,-.85,w+1,3.3,stone)
    if(i===spans||railway||motorway||segment<13)continue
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
      strip(0,length,side*w*.47,.49,.11,.15,rust)
    } else {
      const t=side*(w/2-.16),sidewalk=w>6?1.18:.43
      strip(0,length,side*(w-sidewalk)/2,.115,sidewalk,.23,stone)
      strip(0,length,side*w/2,-.55,.25,.49,stone)
      for(const h of [.65,1.21])strip(0,length,t,h,.10,.10,steel)
      for(let s=0;s<length;s+=2.2)pillar(s,t,.2,1.26,.105,.115,steel)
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
  for(const side of [-1,1]) {
    const s=side<0?0:length,approach=ramp(side<0?a:b,s)
    const [x,z]=point(s+side*approach,0),h=ground(x,z)-at(s)
    beamLegacy(pos(s,0,-.37),pos(s+side*approach,0,h-.33),w,.76,railway?steel:0x918b82)
    obstacles.push({ring:[point(s,-w/2),point(s,w/2),point(s+side*approach,w/2),point(s+side*approach,-w/2)],top:at(s)+Math.max(0,h)})
  }
  const parts=curved?Math.ceil(length/14):1
  for(let i=0;i<parts;i++) {
    const s0=length*i/parts, s1=length*(i+1)/parts
    const peak=Math.max(...Array.from({length:Math.ceil((s1-s0)/2)+1},(_,k)=>at(Math.min(s1,s0+k*2))))
    obstacles.push({ring:[point(s0,-w/2-.5),point(s0,w/2+.5),point(s1,w/2+.5),point(s1,-w/2-.5)],top:peak+1.28})
  }
}

export function crossings(scene:THREE.Object3D, bridges:Network['bridges'], ground:Ground, mobile=false):Obstacle[] {
  const shapes:[THREE.Matrix4,number][]=[]
  const obstacles:Obstacle[]=[]
  const detailed=makeBatch()
  for(const {p,w,kind,id,name,y} of bridges) {
    if(id===castleFootbridge)continue
    if(p.length<2 || name==='Ponte San Francesco da Paola')continue // modelled in src/corso/calatrava.ts
    if(id===112628063) {
      const path=line(p)
      if(path.length<3)continue
      obstacles.push(railwayBridge(detailed,p,w,ground,y))
    } else if(id===36913600) {
      const path=line(p)
      if(path.length<3)continue
      obstacles.push(archedBridge(detailed,p,w,ground,4,y))
    } else if(id===120661967) {
      const path=line(p)
      if(path.length<3)continue
      obstacles.push(archedBridge(detailed,p,w,ground,2,y))
    } else legacyBridge(shapes,obstacles,p,w,kind,id,ground,y)
  }
  if(detailed.indices.length) {
    const mesh=new THREE.Mesh(geometry(detailed),weather(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),'plaster'))
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
  }
  if(shapes.length) {
    const box=new THREE.BoxGeometry(), look=new THREE.MeshLambertMaterial()
    const spots=shapes.map(([matrix,paint]):Spot=>({matrix,paint}))
    // Railings, lamp posts and road markings, too thin to be seen from afar.
    const thin=({matrix}:Spot)=>new THREE.Vector3().setFromMatrixScale(matrix).toArray().sort((a,b)=>a-b)[1]<.2
    const structure=spots.filter(s=>!thin(s))
    if (structure.length) instances(scene,'Ponti',box,look,structure).castShadow=true
    for (const group of sectors(spots.filter(thin))) {
      const mesh=instances(scene,'Ringhiere dei ponti',box,look,group)
      mesh.castShadow=true
      Object.assign(mesh.userData,{zone:mesh.boundingBox,range:mobile?450:1500})
    }
  }
  return obstacles
}

export function footbridges(bridges:Network['bridges'], ground:Ground):Ground {
  const decks=bridges.flatMap(({p,w,kind,id,y})=>{
    if(p.length<2 || id===castleFootbridge || kind==='narrow_gauge' || kind==='rail' || kind==='motorway') return []
    const plan=bridgePlan(p,w,kind,ground,y)
    if(!plan) return []
    const {a,b,axis,length,at,point,approach}=plan
    const arch=id===36913600 || id===120661967
    const profile=arch?makeDeckY(line(p),ground,p,w,y):at
    const start=arch?3:approach(a,0)+.5, end=arch?3:approach(b,length)+.5
    const ya=profile(0), yb=profile(length)
    const ha=ground(...point(-start,0)), hb=ground(...point(length+end,0))
    return [(x:number,z:number)=>{
      const {s,t}=along(axis,x,z)
      if(s < -start || s>length+end || Math.abs(t)>w/2-.45) return -Infinity
      if(s<0) return ya+(ha-ya)*(-s/start)
      if(s>length) return yb+(hb-yb)*((s-length)/end)
      return profile(s)
    }]
  })
  return (x,z)=>{
    let top=-Infinity
    for(const deck of decks) top=Math.max(top,deck(x,z))
    return top
  }
}
