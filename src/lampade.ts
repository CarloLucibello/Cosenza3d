import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Area } from './areas.ts'
import { contains } from './areas.ts'
import { random, type Ground, type Network, type Obstacle, type Point } from './geo.ts'
import { packLamp, type Lamp } from './lampada.ts'
import type { RoadKind } from './roadSurface.ts'

/** The lamps of the models, as they are built. `lampList` takes them away. */
const lit:Lamp[]=[]
export function accendi(kind:Lamp['kind'],at:ArrayLike<number>,settings:Partial<Omit<Lamp,'kind'|'at'>>={}) {
  lit.push({kind,at:[at[0],at[1],at[2]],...settings})
}
/** The light of the lamps of a bridge on its deck, high over the ground. */
export const sulPonte=(at:ArrayLike<number>,radius:number)=>accendi('flood',at,{radius,strength:1.6})
/** Floodlights at the foot of a wall, along a line on the ground. */
export function riflettori(path:Point[],ground:Ground,{step=8,radius=9,strength=.6}={}) {
  for (let i=1;i<path.length;i++) {
    const [a,b]=[path[i-1],path[i]], n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/step))
    for (let k=0;k<n;k++) {
      const x=a[0]+(b[0]-a[0])*(k+.5)/n, z=a[1]+(b[1]-a[1])*(k+.5)/n
      accendi('flood',[x,ground(x,z),z],{radius,strength})
    }
  }
}

/** The lamps repeated by instanced meshes: the name of the mesh, and where the light is on the model. */
const repeated:Record<string,[Lamp['kind'],number,number,number]>={'Lampioni':['street',1.14,5.05,0],'Lampade a globo':['globe',0,0,0]}

/** Metres between two lamps, height and reach of the light, for the streets that have no lamp posts of their own. */
const usual:Partial<Record<RoadKind,[step:number,height:number,radius:number]>>={
  street:[31,6.4,20], single:[31,6.4,20], roundabout:[31,7,21], avenue:[34,7,22], service:[42,5.6,17], steps:[20,4.2,13], bus:[34,6.4,20]
}
type Road=Network['roads'][number]
type Vec=[number,number,number]
/** A bracket on a wall, or with `post` a post on the ground, and the lamp at the end of its arm. */
type Support={foot:Vec,head:Vec,post:boolean}

type Town={
  scene:THREE.Object3D, roads:Road[], kinds:Map<Road,RoadKind>, ground:Ground, solid:Ground
  /** The buildings, whose light needs a street lamp nearby. */
  houses:Obstacle[], area:Area
  /** Squares and streets closed to traffic: lit, though no road crosses them. */
  onFoot:(x:number,z:number)=>boolean
  /** Whether a post may stand at a point beside a road: not in a tree, in the water, on a bench or on the carriageway of another road. */
  free:(road:Road,x:number,z:number)=>boolean
  mobile:boolean
  /** Pairs of x and z outside `area`. */
  around?:number[]
}

/** Every light of the night, in the words of four numbers that `openLamp` reads, and what stops whoever walks. Adds the posts to the scene. */
export function lampList({scene,roads,kinds,ground,solid,houses,area,onFoot,free,mobile,around=[]}:Town) {
  const lamps=lit.splice(0), m=new THREE.Matrix4(), p=new THREE.Vector3()
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{
    const known=repeated[o.name]
    if (!known || !(o instanceof THREE.InstancedMesh)) return
    const [kind,...at]=known
    for (let i=0;i<o.count;i++) {
      o.getMatrixAt(i,m)
      p.set(at[0],at[1],at[2]).applyMatrix4(m).applyMatrix4(o.matrixWorld)
      lamps.push({kind,at:p.toArray(),strength:kind==='globe'?.5:1})
    }
  })

  const cell=36, key=(x:number,z:number)=>Math.floor(x/cell)+4096*Math.floor(z/cell)
  const lived=new Set<number>(), taken=new Map<number,Point[]>()
  for (const {ring} of houses) {
    const x=ring.reduce((s,q)=>s+q[0],0)/ring.length, z=ring.reduce((s,q)=>s+q[1],0)/ring.length
    for (const i of [-1,0,1]) for (const j of [-1,0,1]) lived.add(key(x+i*cell,z+j*cell))
  }
  const occupy=(x:number,z:number)=>{ const k=key(x,z); if (!taken.has(k)) taken.set(k,[]); taken.get(k)!.push([x,z]) }
  const apart=(x:number,z:number,gap:number)=>[-1,0,1].every(i=>[-1,0,1].every(j=>(taken.get(key(x+i*cell,z+j*cell))??[]).every(q=>Math.hypot(q[0]-x,q[1]-z)>gap)))
  for (const {kind,at} of lamps) if (kind!=='flood') occupy(at[0],at[2])

  /** Beside a point of the axis, on the side that (nx, nz) looks to: on the wall where one is near, else on a post past the edge. */
  function support(road:Road,cx:number,cz:number,nx:number,nz:number,height:number):Support|undefined {
    const half=road[1]/2, edge=half+.45, at=(v:number):Point=>[cx+nx*v,cz+nz*v], y=ground(cx,cz)
    for (let v=Math.min(half,.8);v<half+2.8;v+=.1) {
      const [x,z]=at(v), top=solid(x,z)
      if (top===-Infinity) continue
      if (top>y+height+.5) {
        const [hx,hz]=at(v-Math.min(1.05,.5*v))
        return {foot:[x,y+height+.25,z],head:[hx,y+height,hz],post:false}
      }
      // A fence, a parapet or a low house: the post stands in front of it, if there is room.
      if (v<edge+.2) return
      break
    }
    const [x,z]=at(edge), level=ground(x,z)
    if (!free(road,x,z) || Math.abs(level-y)>1.4 || solid(x,z)>-Infinity) return
    const [hx,hz]=at(edge-1.15)
    return {foot:[x,level,z],head:[hx,Math.max(level,y)+height,hz],post:true}
  }

  const supports:Support[]=[]
  for (const road of roads) {
    const [path,width]=road, [[x0,z0]]=path, [xm,zm]=path[path.length>>1], kind=kinds.get(road)!
    const rule=onFoot(x0,z0) && onFoot(xm,zm)?[23,5.6,17]:usual[kind]
    if (!rule || width<2.4 && kind!=='steps') continue
    const [step,height,radius]=rule
    const rng=random(9157+Math.round(x0*10)*7919+Math.round(z0*10)*104729)
    let next=step*(.2+.5*rng()), side=rng()<.5?1:-1
    for (let i=1;i<path.length;i++) {
      const [a,b]=[path[i-1],path[i]], length=Math.hypot(b[0]-a[0],b[1]-a[1])
      if (!length) continue
      const dx=(b[0]-a[0])/length, dz=(b[1]-a[1])/length
      for (;next<length;next+=step*(.9+.2*rng())) {
        const cx=a[0]+dx*next, cz=a[1]+dz*next
        if (!contains(area,cx,cz) || !lived.has(key(cx,cz)) || solid(cx,cz)>-Infinity || !apart(cx,cz,.62*step)) continue
        let found:Support|undefined
        for (const move of [0,3,-3,6,-6]) for (const s of [side,-side]) found??=support(road,cx+dx*move,cz+dz*move,-dz*s,dx*s,height)
        if (!found) continue
        supports.push(found)
        lamps.push({kind:'hung',at:found.head,radius})
        occupy(found.head[0],found.head[2])
        side=-side
      }
      next-=length
    }
  }
  const standing=raise(scene,supports,mobile)
  for (let i=lamps.length-1;i>=0;i--) if (lamps[i].kind==='hung' && !standing.has(lamps[i].at) && supports.some(s=>s.head===lamps[i].at)) lamps.splice(i,1)

  for (let i=0;i<around.length;i+=2) {
    const [x,z]=[around[i],around[i+1]], y=ground(x,z)
    if (Number.isFinite(y)) lamps.push({kind:'far',at:[x,y+5,z],strength:.5+((x*7+z*13)%16+16)%16/16})
  }
  // Neighbours in the file are neighbours in the city: the differences are small.
  const place=({kind,at:[x,,z]}:Lamp)=>(kind==='far'?1e6:0)+Math.floor((z+11000)/120)*200+(Math.floor((z+11000)/120)%2?-1:1)*Math.floor((x+7000)/70)
  const words=Int32Array.from(lamps.sort((a,b)=>place(a)-place(b)).flatMap(packLamp))
  const obstacles=supports.filter(s=>s.post && standing.has(s.head)).map(({foot:[x,,z],head}):Obstacle=>
    ({ring:[[x-.09,z-.09],[x+.09,z-.09],[x+.09,z+.09],[x-.09,z+.09]],top:head[1]+.2}))
  return {words,obstacles}
}

const iron=new THREE.Color(0x4a4e4e), shell=new THREE.Color(0x5b5f61), under=new THREE.Color(0xe2dfcc)

/**
 * Posts and brackets, in the meshes that hold the reliefs of the façades around: those show from close by only, so nothing is added to the
 * calls of a frame. Returns the lamps that found one.
 */
function raise(scene:THREE.Object3D,supports:Support[],mobile:boolean) {
  const hosts:{mesh:THREE.Mesh,zone:THREE.Box3,ball:THREE.Sphere,own:Support[]}[]=[], standing=new Set<ArrayLike<number>>(), p=new THREE.Vector3()
  scene.traverse(o=>{
    if (o.name!=='Rilievi delle aperture' || !(o instanceof THREE.Mesh)) return
    o.geometry.computeBoundingSphere()
    hosts.push({mesh:o,zone:o.userData.zone as THREE.Box3,ball:o.geometry.boundingSphere!,own:[]})
  })
  for (const s of supports) {
    p.set(...s.foot)
    let best:typeof hosts[number]|undefined, away=30
    // Inside the sphere that decides whether the mesh is in view, or a post would bring all of it back.
    for (const host of hosts) { const d=host.zone.distanceToPoint(p); if (d<away && host.ball.distanceToPoint(p)<-1.5) { best=host; away=d } }
    if (!best) continue
    best.own.push(s)
    standing.add(s.head)
  }
  for (const {mesh,own,ball} of hosts) if (own.length) mesh.geometry=Object.assign(mergeGeometries([mesh.geometry,shape(own,mobile)])!,{boundingSphere:ball.clone()})
  return standing
}

function shape(supports:Support[],mobile:boolean) {
  const position:number[]=[], color:number[]=[], index:number[]=[], up=new THREE.Vector3(0,1,0)
  const face=(corners:THREE.Vector3[],c:THREE.Color)=>{
    const n=position.length/3
    for (const v of corners) { position.push(v.x,v.y,v.z); color.push(c.r,c.g,c.b) }
    index.push(n,n+1,n+2,n,n+2,n+3)
  }
  for (const {foot,head,post} of supports) {
    const base=new THREE.Vector3(...foot), lamp=new THREE.Vector3(...head), out=lamp.clone().sub(base).setY(0).normalize(), side=out.clone().cross(up)
    const at=(from:THREE.Vector3,o:number,y:number,s:number)=>from.clone().addScaledVector(out,o).addScaledVector(up,y).addScaledVector(side,s)
    const top=post?base.clone().setY(lamp.y+.14):base
    if (post) {
      const n=mobile?4:7, ring=(from:THREE.Vector3,y:number,r:number)=>Array.from({length:n},(_,i)=>at(from,r*Math.cos(2*Math.PI*i/n),y,r*Math.sin(2*Math.PI*i/n)))
      const low=ring(base,-.3,.085), high=ring(top,0,.05)
      for (let i=0;i<n;i++) face([low[i],high[i],high[(i+1)%n],low[(i+1)%n]],iron)
    }
    // The arm is two crossed blades, the lamp a flat box with a pale underside.
    for (const [y,s] of [[.035,0],[0,.035]]) face([at(top,0,-y,-s),at(lamp,-.2,.08-y,-s),at(lamp,-.2,.08+y,s),at(top,0,y,s)],iron)
    const box=[-.24,.3].flatMap(o=>[.02,.11].flatMap(y=>[-.11,.11].map(s=>at(lamp,o,y,s))))
    face([box[0],box[4],box[5],box[1]],under)
    face([box[2],box[3],box[7],box[6]],shell)
    for (const [a,b,c,d] of [[0,2,6,4],[1,5,7,3],[4,6,7,5],[0,1,3,2]]) face([box[a],box[b],box[c],box[d]],shell)
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}
