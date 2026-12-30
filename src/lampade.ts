import * as THREE from 'three'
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

type Town={
  scene:THREE.Object3D, roads:Network['roads'], kinds:Map<Network['roads'][number],RoadKind>, ground:Ground, solid:Ground
  /** The buildings, whose light needs a street lamp nearby. */
  houses:Obstacle[], area:Area
  /** Squares and streets closed to traffic: lit, though no road crosses them. */
  onFoot:(x:number,z:number)=>boolean
  /** Pairs of x and z outside `area`. */
  around?:number[]
}

/** Every light of the night, in the words of four numbers that `openLamps` reads. */
export function lampList({scene,roads,kinds,ground,solid,houses,area,onFoot,around=[]}:Town) {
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
  const free=(x:number,z:number,gap:number)=>[-1,0,1].every(i=>[-1,0,1].every(j=>(taken.get(key(x+i*cell,z+j*cell))??[]).every(q=>Math.hypot(q[0]-x,q[1]-z)>gap)))
  for (const {kind,at} of lamps) if (kind!=='flood') occupy(at[0],at[2])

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
        if (!contains(area,cx,cz) || !lived.has(key(cx,cz)) || solid(cx,cz)>-Infinity || !free(cx,cz,.62*step)) continue
        // On the wall where there is one, over the edge of the road where there is none.
        let out=Math.min(1.2,width/2-.3)
        while (out<width/2+.5 && solid(cx-dz*side*(out+.7),cz+dx*side*(out+.7))===-Infinity) out+=.3
        const x=cx-dz*side*out, z=cz+dx*side*out
        lamps.push({kind:'hung',at:[x,Math.max(ground(x,z),ground(cx,cz))+height,z],radius})
        occupy(x,z)
        side=-side
      }
      next-=length
    }
  }
  for (let i=0;i<around.length;i+=2) {
    const [x,z]=[around[i],around[i+1]], y=ground(x,z)
    if (Number.isFinite(y)) lamps.push({kind:'far',at:[x,y+5,z],strength:.5+((x*7+z*13)%16+16)%16/16})
  }
  // Neighbours in the file are neighbours in the city: the differences are small.
  const place=({kind,at:[x,,z]}:Lamp)=>(kind==='far'?1e6:0)+Math.floor((z+11000)/120)*200+(Math.floor((z+11000)/120)%2?-1:1)*Math.floor((x+7000)/70)
  return Int32Array.from(lamps.sort((a,b)=>place(a)-place(b)).flatMap(packLamp))
}
