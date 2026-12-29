import * as THREE from 'three'
import { instances, sectors, type Spot } from './instances.ts'
import { random, type Ground, type Obstacle, type Point } from './geo.ts'
import { Body, detailMid, detailNear, detailPhone, loft, type Detail } from './auto/carrozzeria.ts'
import { Kind, Shape, type V3 } from './auto/forme.ts'
import { specs, type Spec } from './auto/modelli.ts'
import { furniture, fascia } from './auto/parti.ts'
import { wheel, type WheelDetail } from './auto/ruote.ts'
import { blob, lacquer } from './auto/vernice.ts'

export type Level='near'|'phone'|'mid'|'lean'

const detail:Record<Level,{body:Detail,wheel:WheelDetail|null,parts:boolean,rich:boolean}>={
  near:{body:detailNear,wheel:{sectors:20,rim:'spokes',barrel:true},parts:true,rich:true},
  phone:{body:detailPhone,wheel:{sectors:10,rim:'flat',barrel:false,simple:true},parts:true,rich:false},
  // For a phone, with the wheels left out: the hull comes lower to make up for them.
  lean:{body:detailMid,wheel:null,parts:false,rich:false},
  mid:{body:detailMid,wheel:{sectors:6,rim:'none',barrel:false,simple:true},parts:false,rich:false}
}

/** The model of a car, standing on the ground, nose towards +x, the middle of its length at the origin. */
export function carShape(spec:Spec,level:Level) {
  const {body:bodyDetail,wheel:wheelDetail,parts,rich}=detail[level]
  if (!wheelDetail) spec={...spec,floor:.1}
  const body=new Body(spec), shape=loft(body,bodyDetail)
  if (parts) {
    fascia(shape,body,rich)
    furniture(shape,body,rich)
  }
  if (!wheelDetail) return shape
  const tyres=wheel(spec,wheelDetail)
  for (const x of body.axles) for (const side of [-1,1]) {
    shape.merge(tyres,new THREE.Matrix4().makeScale(1,1,side).setPosition(x,spec.r,side*spec.track/2))
  }
  return shape
}

/** What is too far to tell apart, and what casts the shadow of every car: its plan with the rounded ends, its hood and tail, its cabin. */
export function farShape(lean=false) {
  const shape=new Shape()
  const L=4.2, W=1.78, base=lean?.12:.22
  // Rings of the hull from the tail to the nose: position, half width, height of the top.
  const rings:[number,number,number][]=[[-L/2,.27*W,.92],[-L/2+.34,.482*W,.97],[L/2-.6,.482*W,.97],[L/2,.27*W,.76]]
  const ring=([x,w,top]:[number,number,number]):V3[]=>[[x,base,-w*.97],[x,top,-w],[x,top,w],[x,base,w*.97]]
  const outward:V3[]=[[0,0,-1],[0,1,0],[0,0,1],[0,-1,0]]
  for (let i=0;i<rings.length-1;i++) {
    const a=ring(rings[i]), b=ring(rings[i+1])
    for (let j=0;j<4;j++) shape.flat([a[j],b[j],b[(j+1)%4],a[(j+1)%4]],outward[j],Kind.paint,0xffffff)
  }
  shape.flat(ring(rings[0]),[-1,0,0],Kind.paint,0xffffff)
  shape.flat(ring(rings.at(-1)!),[1,0,0],Kind.paint,0xffffff)
  // Cabin: windscreen, rear window, two sides, roof.
  const belt=.97, top=1.5, z=W/2-.15, zr=W/2-.36
  const lower:V3[]=[[.82,belt,-z],[.82,belt,z],[-1.18,belt,z],[-1.18,belt,-z]]
  const upper:V3[]=[[.12,top,-zr],[.12,top,zr],[-.7,top,zr],[-.7,top,-zr]]
  shape.flat([lower[0],lower[1],upper[1],upper[0]],[1,.6,0],Kind.glass,0x10161b)
  shape.flat([lower[2],lower[3],upper[3],upper[2]],[-1,.8,0],Kind.glass,0x10161b)
  shape.flat([lower[1],lower[2],upper[2],upper[1]],[0,.3,1],Kind.glass,0x10161b)
  shape.flat([lower[3],lower[0],upper[0],upper[3]],[0,.3,-1],Kind.glass,0x10161b)
  shape.flat([upper[0],upper[1],upper[2],upper[3]],[0,1,0],Kind.paint,0xffffff)
  // On a phone the wheels are the dark band under the hull.
  if (!lean) for (const x of [1.28,-1.28]) for (const g of [-1,1]) {
    shape.box([x-.31,0,g*(W/2-.1)-.1],[x+.31,.62,g*(W/2-.1)+.1],Kind.tyre,0x151515,g>0?'+z+y':'-z+y')
  }
  return shape
}

export const farSize:[number,number,number]=[4.2,1.5,1.78]

export type Car={spec:number,matrix:THREE.Matrix4,paint:number}

export const models=specs

/** The material of all the cars. */
export function carMaterial() {
  return lacquer(new THREE.MeshPhongMaterial({vertexColors:true,shininess:34,specular:0x4c4c4c}))
}

// Share of the traffic and the colours that make it up; the rarest colours stay below two per cent each.
const palette:[number,number[]][]=[
  [.30,[0xf3f3ef,0xeceae4,0xe6e7e5,0xf6f4ee]],
  [.14,[0xb7bbbf,0xa9adb2,0xc4c6c6]],
  [.10,[0x7c8084,0x686c71,0x8d9196]],
  [.04,[0x4b4f54,0x3a3d41]],
  [.17,[0x18191b,0x202225,0x111214]],
  [.09,[0x233b63,0x2e4f7e,0x1b2c4b,0x48739e]],
  [.08,[0xa8211f,0x8e1c1a,0xb83a2d]],
  [.03,[0x3f5b47,0x2f4a3a]],
  [.02,[0xcbbd9f,0xb9ae96]],
  [.01,[0x5b4737]],
  [.01,[0xd7b52a]],
  [.005,[0xc0652a]],
  [.005,[0x5b1b25]]
]
const vanPalette:[number,number[]][]=[[.72,[0xf3f3ef,0xeceae4,0xf6f4ee]],[.14,[0x9a9ea2,0x686c71]],[.14,[0x233b63,0xa8211f,0x18191b,0x3f5b47]]]

/** A body and a colour, in the proportions of the traffic of an Italian town. */
export function randomCar(rng:()=>number):{model:number,paint:number} {
  let r=rng(), model=0
  for (;model<specs.length-1;model++) { r-=specs[model].share; if (r<0) break }
  let q=rng(), colors:number[]=[]
  for (const [share,list] of model===4?vanPalette:palette) { q-=share; colors=list; if (q<0) break }
  const hex=colors[Math.floor(rng()*colors.length)]
  // A little dust: the paint drifts towards a pale brown.
  const dusty=new THREE.Color(hex).lerp(new THREE.Color(0x9a8f7c),.03+.07*rng())
  return {model,paint:dusty.getHex()}
}

const boxOf=(spots:Spot[])=>{
  const box=new THREE.Box3()
  for (const {matrix:{elements:m}} of spots) box.expandByPoint(new THREE.Vector3(m[12],m[13],m[14]))
  return box.expandByVector(new THREE.Vector3(3,0,3)).expandByVector(new THREE.Vector3(0,2,0))
}

/** Where a car stands, as a rectangle on the ground: for the collisions. */
export function footprint(spot:Spot) {
  const {L,W,H}=specs[spot.model??0], m=spot.matrix.elements
  const sx=Math.hypot(m[0],m[1],m[2]), sz=Math.hypot(m[8],m[9],m[10])
  return {a:L/2*sx,b:W/2*sz,height:H*m[5]/Math.hypot(m[4],m[5],m[6])}
}

/** A square cut in four as long as it holds more than `most` cars, down to squares of 31 m: dense streets get small cells, empty ones large. */
function divide(spots:Spot[],x0:number,z0:number,size:number,most:number):Spot[][] {
  if (spots.length<=most || size<=32) return [spots]
  const half=size/2, quarters:Spot[][]=[[],[],[],[]]
  for (const spot of spots) quarters[(spot.matrix.elements[12]>=x0+half?1:0)+(spot.matrix.elements[14]>=z0+half?2:0)].push(spot)
  return quarters.flatMap((list,k)=>list.length?divide(list,x0+(k&1?half:0),z0+(k&2?half:0),half,most):[])
}

/**
 * Three levels of detail: the full model, a mesh for every body in every cell, close to the camera; one body of a tenth of its size at
 * middle distance; and one box for the rest. The cells are small where the cars are many, because three.js draws a whole mesh or none of it.
 */
export function vehicles(scene:THREE.Scene,cars:Spot[],mobile:boolean) {
  if (!cars.length) return
  const level:Level=mobile?'phone':'near', t1=mobile?18:45, t2=mobile?55:130, reach=mobile?350:1500
  // One body in the middle distance, stretched to the size of each car: the draw calls count more than the silhouette there.
  const near=models.map(spec=>carShape(spec,level).geometry()), mid=carShape(models[1],mobile?'lean':'mid').geometry()
  const stretch=models.map(({L,W,H})=>new THREE.Matrix4().makeScale(L/models[1].L,H/models[1].H,W/models[1].W))
  const far=farShape(mobile).geometry(), material=carMaterial()
  const patch=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2).translate(0,.03,0)
  const dark=blob(new THREE.MeshBasicMaterial({color:0x050607,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  const spread=models.map(({L,W})=>new THREE.Matrix4().makeScale(L/2+.2,1,W/2+.2))
  const scaled=models.map(({L,H,W})=>new THREE.Matrix4().makeScale(L/farSize[0],H/farSize[1],W/farSize[2]))
  const byModel=(spots:Spot[])=>{
    const lists=new Map<number,Spot[]>()
    for (const spot of spots) {
      const m=spot.model??0
      if (!lists.has(m)) lists.set(m,[])
      lists.get(m)!.push(spot)
    }
    return lists
  }
  for (const sector of sectors(cars)) {
    const zone=boxOf(sector)
    const low=instances(scene,'Auto lontane',far,material,sector.map(({matrix,paint,model})=>({matrix:matrix.clone().multiply(scaled[model??0]),paint})))
    Object.assign(low.userData,{zone,beyond:t2,range:reach})
    low.castShadow=true
    const group=new THREE.Group()
    Object.assign(group.userData,{zone,range:t2})
    scene.add(group)
    instances(group,'Ombre',patch,dark,sector.map(({matrix,model})=>({matrix:matrix.clone().multiply(spread[model??0])})))
    const x0=Math.floor(sector[0].matrix.elements[12]/250)*250, z0=Math.floor(sector[0].matrix.elements[14]/250)*250
    const cells=divide(sector,x0,z0,250,mobile?64:36)
    for (const spots of cells) {
      const here=boxOf(spots)
      const close=new THREE.Group(), between=new THREE.Group()
      Object.assign(close.userData,{zone:here,range:t1})
      Object.assign(between.userData,{zone:here,beyond:t1})
      scene.add(close)
      group.add(between)
      for (const [m,list] of byModel(spots)) instances(close,'Auto '+specs[m].name,near[m],material,list)
      instances(between,'Auto a media distanza',mid,material,spots.map(({matrix,paint,model})=>({matrix:matrix.clone().multiply(stretch[model??0]),paint})))
    }
  }
}

/** The cars read on the orthophoto, the file of public/data/auto.bin: columns of x and z (steps of 0.125 m from the corner), heading (256 steps) and body and paint, six bytes each. */
export type Detections={count:number,bytes:Uint8Array}
const corner=[-3120,-6700], unit=.125

/** The colour of a class of paint of public/data/auto.json, with a little dust. */
function tinted(group:number[],rng:()=>number) {
  const hex=group[Math.floor(rng()*group.length)]
  return new THREE.Color(hex).lerp(new THREE.Color(0x9a8f7c),.03+.07*rng()).getHex()
}

const rectangle=(x:number,z:number,front:number,spec:Spec,margin:number)=>{
  const c=Math.cos(front), s=Math.sin(front), a=spec.L/2+margin, b=spec.W/2+margin
  return {x,z,u:[c,s] as Point,v:[-s,c] as Point,a,b}
}
type Rectangle=ReturnType<typeof rectangle>
const apart=(p:Rectangle,q:Rectangle)=>{
  const dx=q.x-p.x, dz=q.z-p.z
  for (const [ax,az] of [p.u,p.v,q.u,q.v]) {
    const rp=p.a*Math.abs(ax*p.u[0]+az*p.u[1])+p.b*Math.abs(ax*p.v[0]+az*p.v[1])
    const rq=q.a*Math.abs(ax*q.u[0]+az*q.u[1])+q.b*Math.abs(ax*q.v[0]+az*q.v[1])
    if (Math.abs(ax*dx+az*dz)>rp+rq) return true
  }
  return false
}

/** A grid of cells, for asking what stands within some metres. */
export class Cloud<T extends Point> {
  private cells=new Map<number,T[]>()
  private side:number
  constructor(side:number) { this.side=side }
  add(p:T) {
    const k=this.key(p[0],p[1])
    if (!this.cells.has(k)) this.cells.set(k,[])
    this.cells.get(k)!.push(p)
  }
  private key(x:number,z:number) { return Math.floor(x/this.side)+65536*Math.floor(z/this.side) }
  near(x:number,z:number,radius:number,test:(p:T)=>boolean) {
    const r=Math.ceil(radius/this.side), i=Math.floor(x/this.side), j=Math.floor(z/this.side)
    for (let a=i-r;a<=i+r;a++) for (let b=j-r;b<=j+r;b++) {
      for (const p of this.cells.get(a+65536*b)??[]) if (test(p)) return true
    }
    return false
  }
}

export type Parking={
  ground:Ground
  /** The buildings and the walls, tight: they do not stop a car 1.3 m away. */
  obstacle:Ground
  sidewalk:Ground
  walk:(x:number,z:number)=>number
  /** Where hand-placed cars stand: no car read on the orthophoto goes there. */
  excluded:(x:number,z:number)=>boolean
}

export function carPose(x:number,z:number,front:number,ground:Ground) {
  const c=Math.cos(front),s=Math.sin(front), y=ground(x,z)
  const grade=(u:number,v:number)=>ground(x+u*c-v*s,z+u*s+v*c)-y
  const slope=(grade(1.3,0)-grade(-1.3,0))/2.6, bank=(grade(0,.82)-grade(0,-.82))/1.64
  if (Math.abs(slope)>.34 || Math.abs(bank)>.36) return
  const forward=new THREE.Vector3(c,slope,s).normalize(), lateral=new THREE.Vector3(-s,bank,c)
  const up=new THREE.Vector3().crossVectors(lateral,forward).normalize()
  return new THREE.Matrix4().makeBasis(forward,up,lateral.crossVectors(forward,up)).setPosition(x,y,z)
}

/**
 * Places the cars read on the orthophoto where they were seen, as long as the game has a place for them: not over buildings or water, not on the
 * guided walk or the pedestrian streets, not on steep ground, nor on the sidewalks. Their count, paint and heading come from the data.
 */
export function parked(fleet:Detections,{ground,obstacle,sidewalk,walk,excluded}:Parking) {
  const {count,bytes}=fleet, x=new Uint16Array(bytes.buffer,bytes.byteOffset,count), z=new Uint16Array(bytes.buffer,bytes.byteOffset+2*count,count)
  const heading=bytes.subarray(4*count,5*count), flags=bytes.subarray(5*count,6*count)
  const spots:Spot[]=[], detections:number[]=[], cloud=new Cloud<Point>(40)
  const dropped:Record<string,number>={walk:0,building:0,steep:0,sidewalk:0,excluded:0}
  const groups=palette.map(([,list])=>list)
  // The nine points of a car's rectangle that tell whether it stands on a pavement.
  const marks=(spec:Spec):Point[]=>{
    const a=spec.L/2*.9, b=spec.W/2*.85
    return [[0,0],[a,b],[a,-b],[-a,b],[-a,-b],[a,0],[-a,0],[0,b],[0,-b]]
  }
  const onWalk=(x:number,z:number,front:number,spec:Spec)=>{
    const c=Math.cos(front), s=Math.sin(front)
    return marks(spec).filter(([u,v])=>sidewalk(x+u*c-v*s,z+u*s+v*c)>-Infinity).length
  }
  /** A car partly on a pavement slides towards the road along its short axis (1.2 m at most) and turns a little to follow the kerb. */
  const settle=(x:number,z:number,front:number,spec:Spec):[number,number,number]|null=>{
    const touching=onWalk(x,z,front,spec)
    if (touching===0 || touching===9) return [x,z,front]
    let best:[number,number,number]|null=null, cost=Infinity
    for (let shift=-1.2;shift<=1.2001;shift+=.1) for (const turn of [0,-.09,.09,-.17,.17,-.26,.26]) {
      const f=front+turn, c=-Math.sin(f)*shift, d=Math.cos(f)*shift, price=Math.abs(shift)+1.5*Math.abs(turn)
      if (price<cost && onWalk(x+c,z+d,f,spec)===0) { cost=price; best=[x+c,z+d,f] }
    }
    return best
  }
  for (let i=0;i<count;i++) {
    const model=flags[i]&7
    if (model>=specs.length) continue
    const spec=specs[model], first=[corner[0]+x[i]*unit,corner[1]+z[i]*unit,2*Math.PI*heading[i]/256] as const
    if (excluded(first[0],first[1])) { dropped.excluded++; continue }
    const moved=settle(first[0],first[1],first[2],spec)
    if (!moved) { dropped.sidewalk++; continue }
    const [px,pz,front]=moved, c=Math.cos(front), s=Math.sin(front)
    const at=(u:number,v:number):Point=>[px+u*c-v*s,pz+u*s+v*c]
    const a=spec.L/2*.9, b=spec.W/2*.85
    // A corner may graze a wall: the positions have the error of the orthophoto.
    if (obstacle(...at(0,0))>-Infinity || [[a,b],[a,-b],[-a,b],[-a,-b],[a,0],[-a,0],[0,b],[0,-b]].filter(([u,v])=>obstacle(...at(u,v))>-Infinity).length>=3) { dropped.building++; continue }
    if ([[0,0],[a,0],[-a,0]].some(([u,v])=>walk(...at(u,v))<1.35)) { dropped.walk++; continue }
    const matrix=carPose(px,pz,front,ground)
    if (!matrix) { dropped.steep++; continue }
    const rng=random(Math.imul(x[i]+1,73856093)^Math.imul(z[i]+1,19349663))
    detections.push(i)
    spots.push({matrix,model,paint:tinted(groups[(flags[i]>>3)&15]??groups[0],rng)})
    cloud.add([px,pz])
  }
  return {spots,detections,dropped,covered:(px:number,pz:number)=>cloud.near(px,pz,24,p=>Math.hypot(p[0]-px,p[1]-pz)<24)}
}

/** The rectangle of a car on the ground, for the collisions. */
export function outline(spot:Spot):Obstacle {
  const {a,b,height}=footprint(spot), m=spot.matrix.elements
  const ring=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v]):Point=>[m[12]+u*m[0]+v*m[8],m[14]+u*m[2]+v*m[10]])
  return {ring,top:m[13]+height*m[5]/Math.hypot(m[4],m[5],m[6])}
}

/** Whether a car of this body at (x, z), facing `front`, would touch one of those already placed. */
export function crowded(cars:Spot[],x:number,z:number,front:number,model:number,margin=.15) {
  const mine=rectangle(x,z,front,specs[model],margin)
  return cars.some(({matrix:{elements:m},model:other})=>{
    const q=rectangle(m[12],m[14],Math.atan2(m[2],m[0]),specs[other??0],margin)
    return !apart(mine,q)
  })
}
