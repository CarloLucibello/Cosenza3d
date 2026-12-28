import * as THREE from 'three'
import { instances, sectors, type Spot } from './instances.ts'
import { Body, detailMid, detailNear, detailPhone, loft, type Detail } from './auto/carrozzeria.ts'
import { Kind, Shape } from './auto/forme.ts'
import { specs, type Spec } from './auto/modelli.ts'
import { furniture, fascia } from './auto/parti.ts'
import { wheel, type WheelDetail } from './auto/ruote.ts'
import { blob, lacquer } from './auto/vernice.ts'

export type Level='near'|'phone'|'mid'

const detail:Record<Level,{body:Detail,wheel:WheelDetail,parts:boolean,rich:boolean}>={
  near:{body:detailNear,wheel:{sectors:20,rim:'spokes',barrel:true},parts:true,rich:true},
  phone:{body:detailPhone,wheel:{sectors:10,rim:'flat',barrel:false,simple:true},parts:true,rich:false},
  mid:{body:detailMid,wheel:{sectors:8,rim:'none',barrel:false,simple:true},parts:false,rich:false}
}

/** The model of a car, standing on the ground, nose towards +x, the middle of its length at the origin. */
export function carShape(spec:Spec,level:Level) {
  const {body:bodyDetail,wheel:wheelDetail,parts,rich}=detail[level]
  const body=new Body(spec), shape=loft(body,bodyDetail)
  if (parts) {
    fascia(shape,body,rich)
    furniture(shape,body,rich)
  }
  const tyres=wheel(spec,wheelDetail)
  for (const x of body.axles) for (const side of [-1,1]) {
    shape.merge(tyres,new THREE.Matrix4().makeScale(1,1,side).setPosition(x,spec.r,side*spec.track/2))
  }
  return shape
}

/** A box on wheels: 40 triangles for what is too far to tell apart, and the shadow of the car. */
export function farShape() {
  const shape=new Shape()
  const L=4.2, W=1.78, base=.2, belt=.98, top=1.5
  // Body and cabin, sharing the nose and the tail.
  shape.box([-L/2,base,-W/2],[L/2,belt,W/2],Kind.paint,0xffffff,'+x-x+y-y+z-z')
  const inset=.34, front=.4, back=-.78
  const z=W/2-.14, zr=W/2-.34
  const a:[number,number,number][]=[[front+.55,belt,-z],[front+.55,belt,z],[back-.5,belt,z],[back-.5,belt,-z]]
  const b:[number,number,number][]=[[front-.55,top,-zr],[front-.55,top,zr],[back+.55,top,zr],[back+.55,top,-zr]]
  void inset
  // Cabin: windscreen, rear window, two sides, roof.
  shape.flat([a[0],a[1],b[1],b[0]],[1,.6,0],Kind.glass,0x10161b)
  shape.flat([a[2],a[3],b[3],b[2]],[-1,.8,0],Kind.glass,0x10161b)
  shape.flat([a[1],a[2],b[2],b[1]],[0,.3,1],Kind.glass,0x10161b)
  shape.flat([a[3],a[0],b[0],b[3]],[0,.3,-1],Kind.glass,0x10161b)
  shape.flat([b[0],b[1],b[2],b[3]],[0,1,0],Kind.paint,0xffffff)
  for (const x of [1.28,-1.28]) for (const g of [-1,1]) {
    shape.box([x-.31,0,g*(W/2-.1)-.1],[x+.31,.62,g*(W/2-.1)+.1],Kind.tyre,0x151515,g>0?'+z+x-x+y':'-z+x-x+y')
  }
  return shape
}

export const farSize:[number,number,number]=[4.2,1.5,1.78]

export type Car={spec:number,matrix:THREE.Matrix4,paint:number}

export const models=specs

/** The material of all the cars. */
export function carMaterial() {
  return lacquer(new THREE.MeshPhongMaterial({vertexColors:true,shininess:70,specular:0x3a3a3a}))
}

const palette:[number,number[]][]=[
  [.30,[0xf3f3ef,0xeceae4,0xe6e7e5,0xf6f4ee]],
  [.14,[0xb7bbbf,0xa9adb2,0xc4c6c6]],
  [.10,[0x7c8084,0x686c71,0x8d9196]],
  [.04,[0x4b4f54,0x3a3d41]],
  [.17,[0x18191b,0x202225,0x111214]],
  [.09,[0x233b63,0x2e4f7e,0x1b2c4b,0x48739e]],
  [.08,[0xa8211f,0x8e1c1a,0xb83a2d]],
  [.08,[0x3f5b47,0xcbbd9f,0x5b4737,0xd7b52a,0xc0652a,0x5b1b25]]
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

/**
 * Three levels of detail, each one a mesh for every body in every cell of 60 m: the full model close to the camera, one a tenth of
 * its size at middle distance, and one box for the rest. The cells are small because three.js draws a whole mesh or none of it.
 */
export function vehicles(scene:THREE.Scene,cars:Spot[],mobile:boolean) {
  if (!cars.length) return
  const level:Level=mobile?'phone':'near', t1=mobile?25:45, t2=mobile?90:200, reach=mobile?600:1500, cell=mobile?50:60
  // One body in the middle distance, stretched to the size of each car: the draw calls count more than the silhouette there.
  const near=models.map(spec=>carShape(spec,level).geometry()), mid=carShape(models[1],'mid').geometry()
  const stretch=models.map(({L,W,H})=>new THREE.Matrix4().makeScale(L/models[1].L,H/models[1].H,W/models[1].W))
  const far=farShape().geometry(), material=carMaterial()
  const patch=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2).translate(0,.03,0)
  const dark=blob(new THREE.MeshBasicMaterial({color:0x050607,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  const spread=models.map(({L,W})=>new THREE.Matrix4().makeScale(L/2+.35,1,W/2+.3))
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
    const cells=new Map<string,Spot[]>()
    for (const spot of sector) {
      const m=spot.matrix.elements, key=Math.floor(m[12]/cell)+' '+Math.floor(m[14]/cell)
      if (!cells.has(key)) cells.set(key,[])
      cells.get(key)!.push(spot)
    }
    for (const spots of cells.values()) {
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
