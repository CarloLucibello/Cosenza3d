import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dist, random, type Ground, type Network, type Obstacle, type Point } from './geo.ts'
import { instances, sectors, type Spot } from './instances.ts'
import { frame } from './places/kit.ts'
import { center, city, contains, east, north, west } from './areas.ts'
import { roadSpans, type roadSurface } from './roadSurface.ts'
import { footprint, randomCar, vehicles } from './auto.ts'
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
export const walkway=(x:number,z:number)=>z<-455 && z>-1385 && Math.abs(x+240-.35*(z+450))<15 ||
  Math.hypot(x+222,z+428)<34 || Math.hypot(x+586,z+1418)<42

// Along Via Isonzo the lamps are on the walls and on cables, see src/isonzo/dettagli.ts, and cars are parked bumper to bumper.
export const isonzo=(x:number,z:number)=>x>-660 && x<-340 && Math.abs(z+673-.355*(-438-x))<9

/** Rows of cars set by hand in the west: x, z, azimuth, how many, spacing, lift. */
const westRows:[number,number,number,number,number,number][]=[
  [-1360,-2267,106,10,2.77,.08],
  [-1328.1,-2257.8,106,10,2.77,.08],
  [-1369,-2272,88,3,2.75,0],
  [-2244,-2191,69,14,2.9,0],
  [-2475,-2060,69,12,2.9,0],
  [-2436,-2046,69,11,2.9,0],
  [-2204,-2199,69,8,2.76,0], // Piazzale del civico 140.
]

/** Where hand-placed cars stand (Via Isonzo, the municipio, the lots of the west): the cars read on the orthophoto leave those places alone. */
export function handPlaced(roads:Network['roads'],kinds:Map<Network['roads'][number],string>) {
  const segments:[Point,Point][]=[]
  for (const road of roads) if (kinds.get(road)==='umberto') for (let i=1;i<road[0].length;i++) if (road[0][i-1][0]>-280) segments.push([road[0][i-1],road[0][i]])
  const rows=westRows.map(([x,z,azimuth,n,spacing])=>{
    const row=frame(x,z,azimuth)
    return {row,length:(n-1)*spacing}
  })
  const near=([a,b]:[Point,Point],x:number,z:number)=>{
    const dx=b[0]-a[0], dz=b[1]-a[1], t=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
    return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<12
  }
  return (x:number,z:number)=>isonzo(x,z) || segments.some(s=>near(s,x,z)) || rows.some(({row,length})=>{
    // The rows are drawn along their azimuth: the point in the frame of the row.
    const [x0,z0]=row.p2(0,0), [x1,z1]=row.p2(1,0), [x2,z2]=row.p2(0,1)
    const u=(x-x0)*(x1-x0)+(z-z0)*(z1-z0), v=(x-x0)*(x2-x0)+(z-z0)*(z2-z0)
    return u>-3.5 && u<length+3.5 && Math.abs(v)<5
  })
}

export function streetDetails(scene:THREE.Scene,network:Network,ground:Ground,obstacle:Ground,area=center,mobile=false,
  sidewalk:Ground=()=>-Infinity,streets?:ReturnType<typeof roadSurface>,park?:{spots:Spot[],covered:(x:number,z:number)=>boolean}) {
  // The looks of the cars have a generator of their own: the hand-placed rows keep the places that the other one gave them.
  const rng=random(810273), looks=random(5821), lamps:Spot[]=[], cars:Spot[]=[], occupied:Point[]=[]
  if (area===west) {
    for (const [x,z,azimuth,n,spacing,lift] of westRows) {
      const row=frame(x,z,azimuth)
      for (let i=0;i<n;i++) {
        const u=i*spacing, p=row.p2(u,0)
        if (rng()<.22 || occupied.some(q=>dist(q,p)<2.6) ||
          [-2,0,2].some(v=>obstacle(...row.p2(u,v))!==-Infinity)) continue
        const matrix=row.matrix(u,ground(...p)+lift,0)
        const slope=(ground(...row.p2(u,2))-ground(...row.p2(u,-2)))/4
        matrix.multiply(new THREE.Matrix4().makeRotationZ(Math.atan(slope)))
        if (rng()<.4) matrix.multiply(new THREE.Matrix4().makeRotationY(Math.PI))
        rng()
        cars.push({matrix,...randomCar(looks)})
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
        // Where the orthophoto shows cars, they are those; the rest of the street keeps a few chance ones.
        if (park && !municipio && !packed && park.covered(p[0],p[1])) continue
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
        // The same three draws as when the cars were scaled a little: the rows set by hand stay where they were.
        rng(); rng(); rng()
        rng()
        cars.push({matrix:matrix.setPosition(p[0],y,p[1]),...randomCar(looks)})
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
  if (park) park.spots.push(...cars)
  else vehicles(scene,cars,mobile)
  function outline(spot:Spot,a:number,b:number,height:number):Obstacle {
    const m=spot.matrix.elements
    const ring=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v]):Point=>
      [m[12]+u*m[0]+v*m[8],m[14]+u*m[2]+v*m[10]])
    return {ring,top:m[13]+height*m[5]}
  }
  return [...cars.map(spot=>{ const {a,b,height}=footprint(spot); return outline(spot,a,b,height) }),...lamps.map(spot=>outline(spot,.11,.11,5.5))]
}
