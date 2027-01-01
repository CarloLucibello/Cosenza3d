import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Area } from './areas.ts'
import { classTile, contains } from './areas.ts'
import { random, type Ground, type Network, type Obstacle, type Point } from './geo.ts'
import { packLamp, reach, type Lamp, type Span } from './lampada.ts'
import type { RoadKind } from './roadSurface.ts'
import { lampGap, lamplit, type Lane } from './stradeLontane.ts'

/** The lamps of the models, as they are built. `lampList` takes them away. */
const lit:Lamp[]=[]
export function accendi(kind:Lamp['kind'],at:ArrayLike<number>,settings:Partial<Omit<Lamp,'kind'|'at'>>={}) {
  lit.push({kind,at:[at[0],at[1],at[2]],...settings})
}
let span:Span|undefined
/** The bridge that src/luci.ts lights by formula. */
export const campata=(bridge:Span)=>{ span=bridge }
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
type Support={foot:Vec,head:Vec,post:boolean,old:boolean}
/** The same for the lanterns of the old town: on brackets of wrought iron, or on cast-iron posts (telesio-balconi, cosenza-ex-chiesa-di-santa-chiara-00). */
const lantern=[24,4.1,14] as const

type Town={
  scene:THREE.Object3D, roads:Road[], kinds:Map<Road,RoadKind>, ground:Ground, solid:Ground
  /** The stone streets of the old town, with lanterns of their own. */
  old?:Set<Road>
  /** The buildings, whose light needs a street lamp nearby. */
  houses:Obstacle[], area:Area
  /** Squares and streets closed to traffic: lit, though no road crosses them. */
  onFoot:(x:number,z:number)=>boolean
  /** Whether a post may stand at a point beside a road: not in a tree, in the water, on a bench or on the carriageway of another road. */
  free:(road:Road,x:number,z:number)=>boolean
  mobile:boolean
  /** Lights of the houses outside `area`, pairs of x and z, and the roads there, cut by `lightLanes`. */
  around?:number[], lanes?:Lane[]
}

/** Every light of the night, in the words of four numbers that `openLamp` reads, and what stops whoever walks. Adds the posts to the scene. */
export function lampList({scene,roads,kinds,old=new Set,ground,solid,houses,area,onFoot,free,mobile,around=[],lanes=[]}:Town) {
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
    const half=road[1]/2, edge=half+(contains(classTile,cx,cz)?.45:1.2), antique=old.has(road), at=(v:number):Point=>[cx+nx*v,cz+nz*v], y=ground(cx,cz)
    for (let v=Math.min(half,.8);v<half+2.8;v+=.1) {
      const [x,z]=at(v), top=solid(x,z)
      if (top===-Infinity) continue
      if (top>y+height+.5) {
        const [hx,hz]=at(v-(antique?.72:Math.min(1.05,.5*v)))
        return {foot:[x,y+height+.25,z],head:[hx,y+height,hz],post:false,old:antique}
      }
      // A fence, a parapet or a low house: the post stands in front of it, if there is room.
      if (v<edge+.2) return
      break
    }
    const [x,z]=at(edge), level=ground(x,z)
    if (!free(road,x,z) || Math.abs(level-y)>1.4 || solid(x,z)>-Infinity) return
    const [hx,hz]=at(edge-(antique?.001:1.15))
    return {foot:[x,level,z],head:[hx,Math.max(level,y)+height,hz],post:true,old:antique}
  }

  const supports:Support[]=[]
  for (const road of roads) {
    const [path,width]=road, [[x0,z0]]=path, [xm,zm]=path[path.length>>1], kind=kinds.get(road)!
    const rule=old.has(road)?lantern:onFoot(x0,z0) && onFoot(xm,zm)?[23,5.6,17]:usual[kind]
    if (!rule || width<2.4 && kind!=='steps' && !old.has(road)) continue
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
  // Phones have fewer reliefs to hold the posts, and the same light.
  const placed=new Set(supports.map(s=>s.head))
  for (const lamp of lamps) if (placed.has(lamp.at) && !standing.has(lamp.at)) lamp.kind='bare'

  for (const {kind,width,path} of lanes) if (kind%1===lamplit) {
    let next=lampGap/2, side=1
    for (let i=1;i<path.length;i++) {
      const [a,b]=[path[i-1],path[i]], length=Math.hypot(b[0]-a[0],b[1]-a[1]), [dx,dz]=[(b[0]-a[0])/length,(b[1]-a[1])/length]
      for (;next<length;next+=lampGap,side=-side) {
        const off=side*Math.max(0,width/2-.8), x=a[0]+dx*next-dz*off, z=a[1]+dz*next+dx*off, y=ground(x,z)
        if (contains(area,x,z) || !Number.isFinite(y) || !apart(x,z,16)) continue
        // Whole metres, for the size of the file.
        lamps.push({kind:'road',at:[Math.round(x),Math.round(y+7),Math.round(z)],strength:.42})
        occupy(x,z)
      }
      next-=length
    }
  }
  for (const lamp of lamps) lamp.bank??=bank(lamp,ground)

  for (let i=0;i<around.length;i+=2) {
    const [x,z]=[around[i],around[i+1]], y=ground(x,z)
    if (Number.isFinite(y) && apart(x,z,20)) lamps.push({kind:'far',at:[x,y+5,z],strength:.5+((x*7+z*13)%16+16)%16/16})
  }
  // Neighbours in the file are neighbours in the city: the differences are small.
  const place=({kind,at:[x,,z]}:Lamp)=>(kind==='far'?1e6:0)+Math.floor((z+11000)/120)*200+(Math.floor((z+11000)/120)%2?-1:1)*Math.floor((x+7000)/70)
  const words=Int32Array.from(lamps.sort((a,b)=>place(a)-place(b)).flatMap(packLamp))
  const obstacles=supports.filter(s=>s.post && standing.has(s.head)).map(({foot:[x,,z],head}):Obstacle=>
    ({ring:[[x-.09,z-.09],[x+.09,z-.09],[x+.09,z+.09],[x-.09,z+.09]],top:head[1]+.2}))
  const bridge=span
  span=undefined
  return {words,obstacles,span:bridge}
}

/** Where the ground beside a lamp climbs: light that falls from six metres does not. */
function bank(lamp:Lamp,ground:Ground):Lamp['bank'] {
  const {kind,at:[x,,z]}=lamp, far=Math.min(30,reach(lamp)), turns=16, rise=3
  if (kind==='flood' || far<4) return
  const level=ground(x,z), clear=Array.from({length:turns},(_,i)=>{
    const a=2*Math.PI*i/turns
    for (let d=2;d<far;d+=1.5) if (ground(x+d*Math.cos(a),z+d*Math.sin(a))>level+rise) return d
    return far
  })
  if (clear.every(d=>d===far)) return
  // The straight edge that leaves out the slope and as little as possible of the rest.
  let best:Lamp['bank'], most=-Infinity
  for (let turn=0;turn<turns;turn++) {
    const across=clear.map((_,i)=>Math.cos(2*Math.PI*(i-turn)/turns))
    const edge=Math.min(...clear.map((d,i)=>d<far && across[i]>.3?d*across[i]:far)), missed=clear.filter((d,i)=>d<far && across[i]<=.3).reduce((s,d)=>s+far-d,0)
    if (edge<far && edge-missed/4>most) { best=[turn,edge]; most=edge-missed/4 }
  }
  return best
}

const wrought=new THREE.Color(0x26292a), pane=new THREE.Color(0xe0cfa0)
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
  for (const {foot,head,post,old} of supports) {
    const base=new THREE.Vector3(...foot), lamp=new THREE.Vector3(...head), out=lamp.clone().sub(base).setY(0).normalize(), side=out.clone().cross(up)
    const at=(from:THREE.Vector3,o:number,y:number,s:number)=>from.clone().addScaledVector(out,o).addScaledVector(up,y).addScaledVector(side,s)
    if (old) {
      // Square sections, from `low` to `high` around a point: the lantern, its roof and the shaft of the post.
      const prism=(from:THREE.Vector3,low:number,r0:number,high:number,r1:number,c:THREE.Color)=>{
        const ring=(y:number,r:number)=>[[-r,-r],[r,-r],[r,r],[-r,r]].map(([o,s])=>at(from,o,y,s)), a=ring(low,r0), b=ring(high,r1)
        for (let i=0;i<4;i++) face([a[i],b[i],b[(i+1)%4],a[(i+1)%4]],c)
        return {a,b}
      }
      const {a}=prism(lamp,-.24,.1,.16,.155,pane)
      face([a[3],a[2],a[1],a[0]],wrought)
      prism(lamp,.16,.2,.31,.03,wrought)
      if (!mobile) for (const [o,s] of [[-1,-1],[1,-1],[1,1],[-1,1]]) prism(at(lamp,o*.128,0,s*.128),-.24,.014,.16,.014,wrought)
      if (post) {
        const shaft=base.clone(), tall=lamp.y-.24-base.y
        prism(shaft,-.3,.15,.5,.12,wrought)
        prism(shaft,.5,.075,tall,.035,wrought)
        prism(shaft,tall-.06,.12,tall,.12,wrought)
      } else {
        for (const [y,s] of [[.022,0],[0,.022]]) {
          face([at(base,0,-y,-s),at(lamp,.02,.38-y,-s),at(lamp,.02,.38+y,s),at(base,0,y,s)],wrought)
          face([at(base,0,-.5-y,-s),at(lamp,-.18,.33-y,-s),at(lamp,-.18,.33+y,s),at(base,0,-.5+y,s)],wrought)
        }
        prism(lamp,.3,.012,.4,.012,wrought)
      }
      continue
    }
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
