import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dist, random, type Ground, type Network, type Obstacle, type Point } from './geo.ts'
import { instances, sectors, type Spot } from './instances.ts'
import { frame } from './places/kit.ts'
import { center, city, contains, east, north, west } from './areas.ts'
import { roadSpans, type roadSurface } from './roadSurface.ts'
import { nearestWalk } from './walk/route.ts'

function part(geometry:THREE.BufferGeometry,hex:number,x:number,y:number,z:number) {
  const color=new THREE.Color(hex), count=geometry.getAttribute('position').count
  const colors=new Float32Array(count*3)
  for (let i=0;i<count;i++) color.toArray(colors,3*i)
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3))
  return geometry.translate(x,y,z)
}

function block(w:number,h:number,d:number,hex:number,x:number,y:number,z=0) {
  return part(new THREE.BoxGeometry(w,h,d),hex,x,y,z)
}

const lacquer=()=>new THREE.MeshPhongMaterial({vertexColors:true,shininess:35})

// One material for the whole simple car: `painted` says which vertices take the colour of the instance.
function distantLacquer() {
  const material=lacquer()
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float painted;\n'+shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        vColor.xyz=color*color*mix(vec3(1.),instanceColor,painted);
      #endif`)
  }
  return material
}

// Narrows the top of a box, moving its centre by `shift`.
function taper(geometry:THREE.BoxGeometry,length:number,width:number,shift:number) {
  const p=geometry.getAttribute('position')
  for (let i=0;i<p.count;i++) {
    if (p.getY(i)>0) p.setXYZ(i,p.getX(i)*length+shift,p.getY(i),p.getZ(i)*width)
  }
  geometry.computeVertexNormals()
  return geometry
}

// Faces of a BoxGeometry come in the order +x, -x, +y, -y, +z, -z.
function faces(geometry:THREE.BufferGeometry,keep:number[],painted:(face:number)=>boolean) {
  const index=Array.from(geometry.index!.array), position=geometry.getAttribute('position')
  const mask=new Float32Array(position.count)
  for (let i=0;i<position.count;i++) mask[i]=Number(painted(Math.floor(i/4)))
  geometry.setAttribute('painted',new THREE.BufferAttribute(mask,1))
  geometry.setIndex(keep.flatMap(f=>index.slice(6*f,6*f+6)))
  return geometry
}

// 38 triangles. The body stays closed because the shadow map is drawn from the back faces.
function simpleCar() {
  const cabin=taper(new THREE.BoxGeometry(3.12,.59,1.66),.615,.86,-.228)
  const roof=part(cabin,0x35444a,-.17,1.195,0)
  const color=roof.getAttribute('color')
  for (let i=8;i<12;i++) color.setXYZ(i,1,1,1)
  return mergeGeometries([
    faces(block(4.06,.57,1.77,0xffffff,0,.615),[0,1,2,3,4,5],()=>true),
    faces(roof,[0,1,2,4,5],f=>f===2),
    ...[-1.28,1.28].map(x=>faces(block(.62,.33,1.86,0x212120,x,.165),[0,1,4,5],()=>false))
  ])
}

function vehicles(scene:THREE.Scene,cars:Spot[],mobile:boolean) {
  if (!cars.length) return
  const cabin=taper(new THREE.BoxGeometry(3.12,.62,1.66),.61,.85,-.23)
  const trim=[
    part(cabin,0x35444a,-.17,1.15,0),block(3.93,.16,1.68,0x252629,0,.26),
    block(.04,.17,.82,0x222323,2.035,.52)
  ]
  const shell=new THREE.BoxGeometry(4.06,.57,1.77,mobile?1:3,1,mobile?1:3)
  if (!mobile) {
    const p=shell.getAttribute('position')
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
      const corner=Math.abs(x)>2 && Math.abs(z)>.8
      p.setXYZ(i,x*(corner?.955:1),y-(x>2 && y>0?.09:0),z*(corner?.855:1))
    }
    shell.computeVertexNormals()
    trim.push(block(.05,.13,.53,0xe4e4da,-2.034,.6),block(.05,.12,.53,0xe4e4da,2.035,.52),
      block(.08,.14,1.52,0x272a2e,-2.012,.394),block(.08,.11,1.52,0x272a2e,2.012,.38))
  }
  const body=[part(shell,0xffffff,0,.615,0),block(1.95,.09,1.44,0xffffff,-.4,1.46)]
  for (const side of [-1,1]) {
    body.push(part(new THREE.BoxGeometry(.09,.58,.06).rotateX(-side*.215),0xffffff,-.31,1.17,side*.77))
    trim.push(block(.075,.145,.39,0xe7e6d9,2.012,.728,side*.56),block(.085,.18,.34,0xac291d,-2.01,.73,side*.59))
    if (!mobile) {
      trim.push(block(.12,.115,.18,0x272a2e,.77,.992,side*.891),
        block(.47,.032,.025,0xeccba3,0,.694,side*.887))
    }
    for (const x of [-1.28,1.28]) {
      trim.push(part(new THREE.CylinderGeometry(.335,.335,.21,8).rotateX(Math.PI/2),0x212120,x,.315,side*.822))
      trim.push(part(new THREE.CircleGeometry(.197,8).rotateY(side===1?0:Math.PI),0xa2a39f,x,.315,side*.93))
    }
  }
  const bodywork=mergeGeometries(body), details=mergeGeometries(trim), simple=simpleCar()
  const gloss=lacquer(), distant=distantLacquer()
  const near=mobile?110:260, far=mobile?600:1500
  for (const group of sectors(cars)) {
    const low=instances(scene,'Auto semplificate',simple,distant,group)
    const zone=low.boundingBox!
    Object.assign(low.userData,{zone,beyond:near,range:far})
    // The full model only receives: the simple one stands in for it in the shadow map.
    low.castShadow=true
    const full=[
      instances(scene,'Carrozzerie',bodywork,gloss,group),
      instances(scene,'Vetri e ruote',details,gloss,group.map(({matrix})=>({matrix})))
    ]
    for (const mesh of full) Object.assign(mesh.userData,{zone,range:near})
  }
}

const paint=[0xd3cfc5,0xf5f3ea,0x818991,0x2c3033,0x344c61,0xaf352b,0x8e948f,0x41454b,0xe5e7e6]

export function roadsideTrees(streets:ReturnType<typeof roadSurface>,trees:Network['trees'],obstacle:Ground) {
  const rng=random(21049)
  const nearby=trees.filter(([x,z])=>z<-1000 && z>-3100 && x< -180)
  const rows:Network['trees']=[]
  for (const [road,kind] of streets.kinds) {
    const [path]=road, median=kind==='magna'
    if (!median && kind!=='mancini') continue
    // One row shared by the two carriageways. The cycle track loops back at both ends.
    if (path[0][1]>=path.at(-1)![1]) continue
    for (const side of median?[-6.2]:[-4.5,3.8]) {
      let t=10+8*rng()
      for (const {x,z,dx,dz,length} of roadSpans(road)) {
        for (;t<length;t+=(median?21:10)+rng()*4) {
          const a=x+t*dx-side*dz, b=z+t*dz+side*dx
          if (!streets.clear(road,[a,b],1.2) || obstacle(a,b)>-Infinity) continue
          if (nearby.some(([u,v])=>(u-a)**2+(v-b)**2<25)) continue
          const h=median?39+rng()*20:63+rng()*33
          rows.push([a,b,Math.round(h),Math.round(h*(median?.24:.31))])
        }
        t-=length
      }
    }
  }
  return rows
}

// Corso Mazzini, Piazza dei Bruzi and Piazza Bilotti are closed to traffic.
const walkway=(x:number,z:number)=>z<-455 && z>-1385 && Math.abs(x+240-.35*(z+450))<15 ||
  Math.hypot(x+222,z+428)<34 || Math.hypot(x+586,z+1418)<42

// Along Via Isonzo the lamps are on the walls and on cables, see src/isonzo/dettagli.ts, and cars are parked bumper to bumper.
const isonzo=(x:number,z:number)=>x>-660 && x<-340 && Math.abs(z+673-.355*(-438-x))<9

export function streetDetails(scene:THREE.Scene,network:Network,ground:Ground,obstacle:Ground,area=center,mobile=false,
  sidewalk:Ground=()=>-Infinity,streets?:ReturnType<typeof roadSurface>) {
  const rng=random(810273), lamps:Spot[]=[], cars:Spot[]=[], occupied:Point[]=[]
  if (area===west) {
    for (const [x,z,azimuth,n,spacing,lift] of [
      [-1360,-2267,106,10,2.77,.08],
      [-1328.1,-2257.8,106,10,2.77,.08],
      [-1369,-2272,88,3,2.75,0],
      [-2244,-2191,69,14,2.9,0],
      [-2475,-2060,69,12,2.9,0],
      [-2436,-2046,69,11,2.9,0],
      [-2204,-2199,69,8,2.76,0], // Piazzale del civico 140.
    ]) {
      const row=frame(x,z,azimuth)
      for (let i=0;i<n;i++) {
        const u=i*spacing, p=row.p2(u,0)
        if (rng()<.22 || occupied.some(q=>dist(q,p)<2.6) ||
          [-2,0,2].some(v=>obstacle(...row.p2(u,v))!==-Infinity)) continue
        const matrix=row.matrix(u,ground(...p)+lift,0)
        const slope=(ground(...row.p2(u,2))-ground(...row.p2(u,-2)))/4
        matrix.multiply(new THREE.Matrix4().makeRotationZ(Math.atan(slope)))
        if (rng()<.4) matrix.multiply(new THREE.Matrix4().makeRotationY(Math.PI))
        cars.push({matrix,paint:paint[Math.floor(rng()*paint.length)]})
        occupied.push(p)
      }
    }
  }
  // The centre's road extract extends past its buildings towards the west and east.
  const inArea=(x:number,z:number)=>area===center && streets ?
    contains(city,x,z,10) && (contains(center,x,z,10) || !contains(east,x,z,10)) :
    contains(area,x,z,10) && (area!==east || !contains(center,x,z,10))
  for (const road of network.roads) {
    const [path,width]=road, kind=streets?.kinds.get(road)
    if (kind && !['street','single','avenue','magna','stadi','umberto'].includes(kind)) continue
    // The motorway, and east the state road 107.
    if ((area===west || area===north) && width===11 || area===east && width>=9) continue
    if (width<7.5 && width!==5.1) continue
    const wide=width>=7.5
    let lamp=wide?9+11*rng():Infinity, car=6+rng()*(wide?12:32)
    const verge=kind==='magna'?1:kind==='umberto'?-1:rng()<.5?1:-1
    if (kind==='magna') car=Infinity
    for (let i=1;i<path.length;i++) {
      const a=path[i-1], b=path[i], length=dist(a,b)
      if (!length) continue
      const dx=(b[0]-a[0])/length, dz=(b[1]-a[1])/length
      const point=(t:number,d:number):Point=>[a[0]+t*dx-d*dz,a[1]+t*dz+d*dx]
      const clear=([x,z]:Point,gap:number)=>inArea(x,z) &&
        (area!==center || kind==='umberto' || !walkway(x,z)) &&
        (area!==west || (Math.hypot(x+1381,z+2259)>32 && Math.hypot(x+1810,z+2340)>22 && Math.hypot(x+2285,z+2155)>23)) &&
        obstacle(x,z)===-Infinity && occupied.every(q=>dist(q,[x,z])>gap)
      for (;lamp<length;lamp+=35) {
        const p=point(lamp,verge*(width/2+.34))
        if (kind==='stadi' && Math.hypot(p[0]+2191,p[1]+2195)<12) continue
        if (kind==='umberto' && p[0]>-270) continue
        if (isonzo(...p) || !clear(p,3) || streets && !streets.clear(road,p,.4)) continue
        const matrix=new THREE.Matrix4().makeRotationY(Math.atan2(dx*verge,dz*verge))
        if (kind==='magna') matrix.scale(new THREE.Vector3(1.35,1.48,1))
        lamps.push({matrix:matrix.setPosition(p[0],Math.max(ground(...p),sidewalk(...p)),p[1])})
        occupied.push(p)
      }
      lamp-=length
      const municipio=kind==='umberto' && a[0]>-280, packed=wide && isonzo(...a) && isonzo(...b)
      if (municipio) car=23
      for (;car<length;car+=municipio?6.6+rng()*4:packed?.9+rng()*.6:rng()<(wide?.6:.23)?6.1+rng()*1.7:18+rng()*38) {
        if (length<5 || car<1 || car>length-1) continue
        if (municipio && car>82) continue
        const side=kind==='umberto' || rng()<.67?verge:-verge, d=(width/2-1.11)*side, p=point(car,d)
        if (streets && !streets.clear(road,p,2.4)) continue
        if (!clear(p,4.8) || !clear(point(car-1.6,d),1.2) || !clear(point(car+1.6,d),1.2)) continue
        // The guided walk crosses a few streets.
        if (nearestWalk(...p).distance<3.2) continue
        const y=ground(...p)
        const grade=(u:number,v:number)=>ground(...point(car+u,d+v))-y
        const slope=(grade(1.3,0)-grade(-1.3,0))/2.6, bank=(grade(0,.82)-grade(0,-.82))/1.64
        if (Math.abs(slope)>.205 || Math.abs(bank)>.208) continue
        const direction=kind==='umberto' || packed?1:side
        const front=new THREE.Vector3(dx,slope,dz).normalize().multiplyScalar(direction)
        const lateral=new THREE.Vector3(-dz,bank,dx).multiplyScalar(direction)
        const up=new THREE.Vector3().crossVectors(lateral,front).normalize()
        const matrix=new THREE.Matrix4().makeBasis(front,up,lateral.crossVectors(front,up))
        matrix.scale(new THREE.Vector3(.88+rng()*.23,.9+rng()*.17,.95+rng()*.08))
        cars.push({matrix:matrix.setPosition(p[0],y,p[1]),paint:paint[Math.floor(rng()*paint.length)]})
        occupied.push(p)
      }
      car-=length
    }
  }
  const lamp=mergeGeometries([
    part(new THREE.CylinderGeometry(.055,.107,5.5,6),0x424746,0,2.53,0),
    block(1.27,.09,.09,0x444846,.6,5.21),block(.58,.14,.29,0x555853,1.14,5.21),
    block(.49,.08,.23,0xe2dfcc,1.14,5.12)
  ]), iron=lacquer()
  for (const group of sectors(lamps)) {
    const mesh=instances(scene,'Lampioni',lamp,iron,group)
    mesh.castShadow=true
    Object.assign(mesh.userData,{zone:mesh.boundingBox,range:mobile?600:1800})
  }
  vehicles(scene,cars,mobile)
  function footprint({matrix}:Spot,a:number,b:number,height:number):Obstacle {
    const m=matrix.elements
    const ring=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v]):Point=>
      [m[12]+u*m[0]+v*m[8],m[14]+u*m[2]+v*m[10]])
    return {ring,top:m[13]+height*m[5]}
  }
  return [...cars.map(s=>footprint(s,2.04,.94,1.5)),...lamps.map(s=>footprint(s,.11,.11,5.5))]
}
