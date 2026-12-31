import { FURNISHED, SEATS } from './corso/arredo.ts'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dist, random, type Ground, type Network, type Obstacle, type Point } from './geo.ts'
import { instances, sector, sectors, type Spot } from './instances.ts'
import { roadSpans, type roadSurface } from './roadSurface.ts'

/** A piece of a model: a geometry in one colour, turned and then moved. */
export function piece(geometry:THREE.BufferGeometry,hex:number,at:[number,number,number]=[0,0,0],turn:[number,number,number]=[0,0,0]) {
  const g=geometry.index?geometry.toNonIndexed():geometry
  g.deleteAttribute('uv')
  g.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at)
  const color=new THREE.Color(hex), n=g.getAttribute('position').count, colors=new Float32Array(3*n)
  for (let i=0;i<n;i++) color.toArray(colors,3*i)
  g.setAttribute('color',new THREE.BufferAttribute(colors,3))
  return g
}
export const block=(w:number,h:number,d:number,hex:number,at:[number,number,number]=[0,0,0])=>piece(new THREE.BoxGeometry(w,h,d),hex,at)
/** A tube along y from `y0` to `y1`, `r0` wide at the bottom and `r1` at the top. */
export const tube=(r0:number,r1:number,y0:number,y1:number,sides:number,hex:number,at:[number,number,number]=[0,0,0])=>
  piece(new THREE.CylinderGeometry(r1,r0,y1-y0,sides,1,false).translate(0,(y0+y1)/2,0),hex,at)
export const model=(parts:THREE.BufferGeometry[])=>mergeGeometries(parts)!

/** The material of the small things of the streets and the façades: the colour is in the vertices, and in the instance. */
export const small=()=>new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})

/** The square that holds a point, from the ground to the sky: every small thing in it is shown from the same distance, and the writer counts one gate. */
export const squareOf=(x:number,z:number,side=sector)=>{
  const x0=Math.floor(x/side)*side, z0=Math.floor(z/side)*side
  return new THREE.Box3(new THREE.Vector3(x0,-100,z0),new THREE.Vector3(x0+side,700,z0+side))
}
export const reach=(mobile:boolean)=>mobile?45:90

/** One mesh in every square of `side` metres. */
export function populate(scene:THREE.Object3D,name:string,geometry:THREE.BufferGeometry,material:THREE.Material,spots:Spot[],range:number,side=sector) {
  for (const group of sectors(spots,side)) {
    const mesh=instances(scene,name,geometry,material,group), m=group[0].matrix.elements
    mesh.userData.zone=squareOf(m[12],m[14],side)
    mesh.userData.range=range
  }
}

/** Where a thing stands, looking along (fx, fz): its model looks along +z and has its +x on the right of whoever looks at it. */
export function pose(x:number,y:number,z:number,fx:number,fz:number,scale:[number,number,number]=[1,1,1]) {
  const l=Math.hypot(fx,fz)||1, a=fx/l, b=fz/l
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(b,0,-a).multiplyScalar(scale[0]),new THREE.Vector3(0,scale[1],0),new THREE.Vector3(a,0,b).multiplyScalar(scale[2])).setPosition(x,y,z)
}

const bins=[0x4f5d52,0x3d6b8f,0xd8b830,0x4a8049,0x7b5a3c,0x6b6e70]

function models() {
  // Waste container of the kerb: a box with a lid and a flap.
  const container=model([block(1.3,1,1.1,0xffffff,[0,.62,0]),block(1.36,.08,1.16,0xc4c4c4,[0,1.16,0]),block(.5,.08,.06,0x2a2a2a,[0,1.0,.58])])
  const wheelie=model([block(.48,.8,.55,0xffffff,[0,.5,0]),block(.52,.05,.6,0xc4c4c4,[0,.92,0]),tube(.06,.06,.05,.16,6,0x1d1d1d,[0,0,-.22])])
  const litter=model([tube(.17,.19,.72,1.1,6,0x3f5a46),tube(.03,.03,0,.72,4,0x555555)])
  const cabinet=model([block(.95,1.55,.4,0x9fa69a,[0,.78,0]),block(.44,1.4,.02,0x8d948a,[-.23,.78,.21]),block(.44,1.4,.02,0x8d948a,[.23,.78,.21]),block(1,.06,.44,0x777d73,[0,1.57,0])])
  const bollard=model([tube(.07,.06,0,.9,6,0x55585a),tube(.065,.065,.62,.68,6,0xe0e0dc)])
  const bench=model([block(1.7,.05,.42,0x7b5a3c,[0,.46,0]),block(1.7,.05,.1,0x7b5a3c,[0,.86,-.24]),block(.06,.45,.06,0x3b3d3e,[-.7,.22,0]),block(.06,.45,.06,0x3b3d3e,[.7,.22,0]),
    block(.05,.45,.05,0x3b3d3e,[-.7,.66,-.24]),block(.05,.45,.05,0x3b3d3e,[.7,.66,-.24])])
  const post=(faces:THREE.BufferGeometry[])=>model([tube(.035,.035,0,2.45,6,0x7b7e80),...faces])
  const plate=(y:number,w:number,hex:number,z:number)=>block(w,w,.02,hex,[0,y,z])
  const disc=(r:number,hex:number,z:number,sides=16)=>piece(new THREE.CircleGeometry(r,sides),hex,[0,2.2,z])
  const crossing=post([plate(2.2,.62,0x888888,.045),plate(2.2,.62,0x1c4f9c,.056),piece(new THREE.CircleGeometry(.25,3).rotateZ(Math.PI/2),0xf2f2f2,[0,2.2,.068]),block(.07,.16,.002,0x15181b,[0,2.2,.07])])
  const forbidden=post([disc(.3,0x888888,.045),disc(.3,0xb12a22,.056),disc(.245,0x1c4f9c,.062),piece(new THREE.PlaneGeometry(.5,.065),0xb12a22,[0,2.2,.068],[0,0,Math.PI/4])])
  const stop=post([piece(new THREE.CircleGeometry(.33,8).rotateZ(Math.PI/8),0x888888,[0,2.2,.045]),piece(new THREE.CircleGeometry(.33,8).rotateZ(Math.PI/8),0xb12a22,[0,2.2,.056]),block(.46,.09,.002,0xf0f0f0,[0,2.2,.06])])
  const yielding=post([piece(new THREE.CircleGeometry(.4,3).rotateZ(-Math.PI/2),0x888888,[0,2.22,.045]),piece(new THREE.CircleGeometry(.4,3).rotateZ(-Math.PI/2),0xb12a22,[0,2.22,.056]),
    piece(new THREE.CircleGeometry(.27,3).rotateZ(-Math.PI/2),0xf0f0f0,[0,2.22,.062])])
  // A wooden pole of the electric and telephone lines, with a cross arm and three insulators.
  const pole=model([tube(.17,.1,0,8.6,6,0xffffff),block(1.6,.09,.09,0x4a3b2e,[0,8.15,0])])
  return {container,wheelie,litter,cabinet,bollard,bench,crossing,forbidden,stop,yielding,pole}
}
const sizes:Record<string,[number,number]>={container:[1.35,1.15],wheelie:[.5,.6],litter:[.4,.4],cabinet:[1,.44],bollard:[.14,.14],bench:[1.7,.45],crossing:[.1,.1],forbidden:[.1,.1],stop:[.1,.1],yielding:[.1,.1],pole:[.35,.35]}
const heights:Record<string,number>={container:1.2,wheelie:.95,litter:1.15,cabinet:1.6,bollard:.9,bench:.9,crossing:2.5,forbidden:2.5,stop:2.5,yielding:2.5,pole:8.6}

type Streets=ReturnType<typeof roadSurface>
export type Furnishing={
  roads:Network['roads'], streets:Streets, crossings:[number,number][], ground:Ground, sidewalk:Ground
  /** The buildings and the walls, tight: their height where there is one. */
  solid:Ground
  mobile:boolean
  /** Whether a thing may stand there: not on the guided walk, not on the floor of the places that are built by hand. */
  free:(x:number,z:number)=>boolean
  poleSite?:(x:number,z:number)=>boolean
  walkway:(x:number,z:number)=>boolean
  /** Roads of the centre, whose walls the cables of the old town are hung from. */
  town:(x:number,z:number)=>boolean
}

const KERB=new Set(['street','single','avenue','magna','stadi','umberto'])

/**
 * Bins, signs, cabinets, bollards, benches and poles along the streets, and the cables over the narrow ones. They stand on the pavements,
 * never on the guided walk, and each kind is one mesh in every square of 250 m. Returns what stops whoever walks.
 */
export function streetFurniture(scene:THREE.Object3D,{roads,streets,crossings,ground,sidewalk,solid,mobile,free,walkway,town,poleSite}:Furnishing):Obstacle[] {
  const shapes=models(), material=small(), rng=random(40321)
  const lists:Record<string,Spot[]>={}, outlines:Obstacle[]=[], taken:Point[]=[]
  const roomFor=(x:number,z:number,gap:number)=>free(x,z) && !walkway(x,z) && solid(x,z)===-Infinity && taken.every(p=>dist(p,[x,z])>gap)
  /** Looking along (fx, fz) at (x, z), on the ground or on the pavement. */
  const add=(kind:string,x:number,z:number,fx:number,fz:number,hex?:number)=>{
    const y=Math.max(ground(x,z),sidewalk(x,z))
    ;(lists[kind]??=[]).push({matrix:pose(x,y,z,fx,fz),paint:hex})
    taken.push([x,z])
    const [w,d]=sizes[kind], l=Math.hypot(fx,fz)||1, a=fx/l, b=fz/l
    const ring=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([u,v]):Point=>[x+u*b+v*a,z-u*a+v*b])
    outlines.push({ring,top:y+heights[kind]})
  }
  const right=(dx:number,dz:number):Point=>[-dz,dx]
  const kindOf=(road:Network['roads'][number])=>streets.kinds.get(road) ?? ''
  // A change to one pavement must not move the bins and poles in the next district.
  const alongRoad=([path]:Network['roads'][number],salt:number)=>{
    const a=path[0]??[0,0], b=path.at(-1)??a
    return random(salt+Math.round(a[0]*10)*7919+Math.round(a[1]*10)*104729+Math.round(b[0]*10)*541+Math.round(b[1]*10)*157)
  }

  // At a zebra crossing: a sign for the traffic that comes from each side, a litter bin and a row of bollards now and then.
  for (const [index,distance] of crossings) {
    const road=roads[index]
    if (!road || !KERB.has(kindOf(road))) continue
    const half=road[1]/2
    for (const {x,z,dx,dz,length,along} of roadSpans(road)) {
      if (distance<along || distance>along+length) continue
      const t=distance-along, [rx,rz]=right(dx,dz), cx=x+dx*t, cz=z+dz*t
      for (const side of [-1,1]) {
        const px=cx+side*rx*(half+.6)-side*dx*1.8, pz=cz+side*rz*(half+.6)-side*dz*1.8
        if (sidewalk(px,pz)>-Infinity && roomFor(px,pz,2.5)) add('crossing',px,pz,-side*dx,-side*dz)
        const bx=cx+side*rx*(half+.7)+side*dx*2.4, bz=cz+side*rz*(half+.7)+side*dz*2.4
        if (rng()<.3 && sidewalk(bx,bz)>-Infinity && roomFor(bx,bz,2)) add('litter',bx,bz,side*rx,side*rz)
        if (rng()<.22) for (let k=0;k<4;k++) {
          const qx=cx+side*rx*(half+.45)+dx*(3.2+k*1.5)*side, qz=cz+side*rz*(half+.45)+dz*(3.2+k*1.5)*side
          if (sidewalk(qx,qz)>-Infinity && roomFor(qx,qz,1)) add('bollard',qx,qz,0,1)
        }
      }
    }
  }

  // Where a road ends against another: a stop or a give-way sign, a few metres back on the right of whoever arrives.
  const pieces:{a:Point,b:Point,w:number,road:Network['roads'][number]}[]=[]
  for (const road of roads) if (KERB.has(kindOf(road))) for (let i=1;i<road[0].length;i++) pieces.push({a:road[0][i-1],b:road[0][i],w:road[1],road})
  const grid=new Map<number,typeof pieces>()
  const cell=(n:number)=>Math.floor(n/40)
  for (const p of pieces) for (let i=cell(Math.min(p.a[0],p.b[0])-2);i<=cell(Math.max(p.a[0],p.b[0])+2);i++) for (let j=cell(Math.min(p.a[1],p.b[1])-2);j<=cell(Math.max(p.a[1],p.b[1])+2);j++) {
    const k=i+4096*j
    if (!grid.has(k)) grid.set(k,[])
    grid.get(k)!.push(p)
  }
  for (const road of roads) {
    if (!KERB.has(kindOf(road)) || road[0].length<2) continue
    for (const [end,toward] of [[road[0][0],road[0][1]],[road[0].at(-1)!,road[0].at(-2)!]] as [Point,Point][]) {
      const major=(grid.get(cell(end[0])+4096*cell(end[1]))??[]).find(({a,b,w,road:other})=>{
        if (other===road || w<road[1]) return false
        const dx=b[0]-a[0], dz=b[1]-a[1], t=Math.min(1,Math.max(0,((end[0]-a[0])*dx+(end[1]-a[1])*dz)/(dx*dx+dz*dz)))
        return Math.hypot(end[0]-a[0]-t*dx,end[1]-a[1]-t*dz)<1.2 && t>.02 && t<.98
      })
      if (!major) continue
      // The traffic arrives going from `toward` to `end`: the sign stands on its right, 5 m before.
      const dx=end[0]-toward[0], dz=end[1]-toward[1], l=Math.hypot(dx,dz)
      if (l<8) continue
      const [ux,uz]=[dx/l,dz/l], [rx,rz]=right(ux,uz), px=end[0]-ux*(major.w/2+5)+rx*(road[1]/2+.7), pz=end[1]-uz*(major.w/2+5)+rz*(road[1]/2+.7)
      if (sidewalk(px,pz)>-Infinity && roomFor(px,pz,6)) add(rng()<.6?'stop':'yielding',px,pz,-ux,-uz)
    }
  }

  // Along the streets: containers, cabinets, no-parking signs.
  for (const road of roads) {
    if (!KERB.has(kindOf(road)) || road[1]<5.1) continue
    const half=road[1]/2, rng=alongRoad(road,40321)
    let next=15+70*rng(), cabinetAt=50+200*rng(), signAt=25+90*rng()
    for (const {x,z,dx,dz,length} of roadSpans(road)) {
      const [rx,rz]=right(dx,dz), spot=(t:number,v:number):Point=>[x+dx*t+rx*v,z+dz*t+rz*v]
      for (;next<length;next+=75+110*rng()) {
        const side=rng()<.7?1:-1, lot=2+Math.floor(rng()*3)
        for (let k=0;k<lot;k++) {
          const kind=rng()<.75?'container':'wheelie', paint=bins[Math.floor(rng()*bins.length)]
          const [w,d]=sizes[kind], s=next+k*1.5, rim=half+.3
          const [qx,qz]=spot(s,side*(rim+d/2))
          if (sidewalk(qx,qz)===-Infinity || !roomFor(qx,qz,1.4)) continue
          // Both ends on the pavement and a metre left for pedestrians behind the bin.
          const paved=(t:number,v:number)=>{
            const [x,z]=spot(t,side*v)
            return sidewalk(x,z)>-Infinity && solid(x,z)===-Infinity
          }
          if ([-w/2,w/2].every(u=>paved(s+u,rim) && paved(s+u,rim+d+1))) add(kind,qx,qz,rx*side,rz*side,paint)
        }
      }
      next-=length
      for (;cabinetAt<length;cabinetAt+=130+170*rng()) {
        const side=rng()<.5?1:-1, [px,pz]=spot(cabinetAt,side*(half+1.3))
        if (sidewalk(px,pz)>-Infinity && roomFor(px,pz,6)) add('cabinet',px,pz,rx*side,rz*side)
      }
      cabinetAt-=length
      for (;signAt<length;signAt+=100+130*rng()) {
        const [px,pz]=spot(signAt,half+.6)
        if (sidewalk(px,pz)>-Infinity && roomFor(px,pz,12)) add('forbidden',px,pz,-dx,-dz)
      }
      signAt-=length
    }
  }

  // Benches along the pedestrian streets and in the squares, a few metres off the axis of the Corso, which is the guided walk.
  const corso=(z:number)=>-240+.35*(z+450)
  for (let z=-500;z>-1350;z-=42+8*rng()) {
    for (const side of [-1,1]) {
      const x=corso(z)+side*(7+4*rng())
      if ((z<FURNISHED[0] || z>FURNISHED[1]) && walkway(x,z) && free(x,z) && solid(x,z)===-Infinity && taken.every(p=>dist(p,[x,z])>10) && SEATS.every(p=>dist(p,[x,z])>5)) add('bench',x,z,-side*.94,-side*.34)
    }
  }
  for (const [cx,cz,r] of [[-222,-428,28],[-586,-1418,34]]) for (let k=0;k<7;k++) {
    const a=2*Math.PI*(k+.5)/7, x=cx+r*Math.cos(a), z=cz+r*Math.sin(a)
    if (free(x,z) && solid(x,z)===-Infinity && taken.every(p=>dist(p,[x,z])>6)) add('bench',x,z,-Math.cos(a),-Math.sin(a))
  }

  // Poles along the roads of the hills, and the cables between them.
  const wires:number[]=[]
  const sag=(a:[number,number,number],b:[number,number,number],drop:number)=>{
    const steps=Math.max(3,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/6))
    let last=a
    for (let i=1;i<=steps;i++) {
      const t=i/steps, next:[number,number,number]=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-drop*4*t*(1-t),a[2]+(b[2]-a[2])*t]
      wires.push(...last,...next)
      last=next
    }
  }
  type Pole={x:number,z:number,dx:number,dz:number,color:number,placed:boolean}
  const anchor=(p:Pole,d:number):[number,number,number]=>[p.x-p.dz*d,ground(p.x,p.z)+8.15,p.z+p.dx*d]
  for (const road of roads) {
    const kind=kindOf(road), rng=alongRoad(road,81971)
    if (!['street','single','service'].includes(kind) || road[1]>8 || rng()<.45) continue
    const half=road[1]/2
    let side=rng()<.5?1:-1
    let previous:Pole|undefined
    let t=10+25*rng()
    for (const {x,z,dx,dz,length} of roadSpans(road)) {
      const [rx,rz]=right(dx,dz)
      // Shorten the span around a hairpin and anchor it outside the bend.
      if (previous && previous.dx*dx+previous.dz*dz<.65) {
        side=previous.dx*dz-previous.dz*dx>0?-1:1
        t=Math.min(t,length/2)
      }
      for (;t<length;t+=34+10*rng()) {
        const px=x+dx*t+rx*side*(half+2.3), pz=z+dz*t+rz*side*(half+2.3)
        // On the hills, away from the pavements and the old town.
        if (town(px,pz) || poleSite?.(px,pz)===false || sidewalk(px,pz)>-Infinity ||
            !roomFor(px,pz,12) || !streets.clear(undefined,[px,pz],1,true)) {
          previous=undefined
          continue
        }
        const color=[0x7b6650,0x6c5a46,0x8a7a64,0xa09d96][Math.floor(rng()*4)]
        const pole:Pole={x:px,z:pz,dx,dz,color,placed:false}
        // Wait for a second support. Each end of a cable follows its own cross arm through the bend.
        const span=previous?Math.hypot(previous.x-px,previous.z-pz):0
        if (previous && span>12 && Math.abs(ground(px,pz)-ground(previous.x,previous.z))>.035*span) {
          if (!previous.placed) add('pole',previous.x,previous.z,previous.dx,previous.dz,previous.color)
          add('pole',px,pz,dx,dz,color)
          pole.placed=true
          for (const off of [-.7,0,.7]) sag(anchor(previous,off),anchor(pole,off),.45)
        }
        previous=pole
      }
      t-=length
    }
  }
  // Over the narrow streets of the old town: a cable from wall to wall, now and then.
  for (const road of roads) {
    const kind=kindOf(road)
    if (!['street','single'].includes(kind) || road[1]>7.2 || road[1]<3) continue
    let t=18+30*rng()
    for (const {x,z,dx,dz,length} of roadSpans(road)) {
      const [rx,rz]=right(dx,dz)
      for (;t<length;t+=48+30*rng()) {
        const cx=x+dx*t, cz=z+dz*t
        if (!town(cx,cz) || rng()<.4) continue
        const reach=(side:number)=>{
          for (let v=road[1]/2;v<9;v+=.2) {
            const top=solid(cx+rx*side*v,cz+rz*side*v)
            if (top>-Infinity) return {v,top}
          }
          return null
        }
        const [l,r]=[reach(-1),reach(1)]
        if (!l || !r) continue
        const base=Math.min(ground(cx+rx*-l.v,cz+rz*-l.v),ground(cx+rx*r.v,cz+rz*r.v))
        const high=Math.min(base+8,l.top-2.2,r.top-2.2)
        if (high<base+5.2) continue
        sag([cx-rx*l.v,high,cz-rz*l.v],[cx+rx*r.v,high+(rng()-.5)*.8,cz+rz*r.v],.35)
      }
      t-=length
    }
  }

  const near=reach(mobile)
  for (const [name,geometry] of Object.entries(shapes)) {
    if (mobile && !['container','crossing','pole'].includes(name)) continue
    if (lists[name]?.length) populate(scene,'Arredo · '+name,geometry,material,lists[name],near)
  }
  if (wires.length) {
    const cables=new THREE.LineBasicMaterial({color:0x1c1c1e})
    // Wires are a pixel wide: cut by squares of 250 m, shown while they can be told apart.
    const cell250=new Map<string,number[]>()
    for (let i=0;i<wires.length;i+=6) {
      const key=Math.floor(wires[i]/250)+' '+Math.floor(wires[i+2]/250)
      if (!cell250.has(key)) cell250.set(key,[])
      cell250.get(key)!.push(...wires.slice(i,i+6))
    }
    for (const list of cell250.values()) {
      const lines=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(list,3)),cables)
      lines.name='Cavi'
      lines.geometry.computeBoundingBox()
      Object.assign(lines.userData,{zone:squareOf(list[0],list[2]),range:reach(mobile)})
      scene.add(lines)
    }
  }
  return outlines
}
