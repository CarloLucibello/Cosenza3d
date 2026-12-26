import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dist, random, type Ground, type Network, type Obstacle, type Point } from './geo.ts'
import { frame } from './places/kit.ts'
import { center, contains, west } from './areas.ts'

type Spot={ matrix:THREE.Matrix4, paint?:number }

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

function instances(scene:THREE.Scene,name:string,parts:THREE.BufferGeometry[],spots:Spot[],paint=false) {
  if (!spots.length) return
  const mesh=new THREE.InstancedMesh(mergeGeometries(parts),new THREE.MeshPhongMaterial({vertexColors:true,shininess:35}),spots.length)
  mesh.name=name
  const color=new THREE.Color()
  spots.forEach(({matrix,paint:hex},i)=>{
    mesh.setMatrixAt(i,matrix)
    if (paint && hex) mesh.setColorAt(i,color.setHex(hex))
  })
  mesh.castShadow=mesh.receiveShadow=true
  scene.add(mesh)
}

function vehicles(scene:THREE.Scene,cars:Spot[]) {
  const cabin=new THREE.BoxGeometry(3.12,.62,1.66)
  const p=cabin.getAttribute('position')
  for (let i=0;i<p.count;i++) {
    if (p.getY(i)>0) p.setXYZ(i,p.getX(i)*.61-.23,p.getY(i),p.getZ(i)*.85)
  }
  cabin.computeVertexNormals()
  const trim=[
    part(cabin,0x35444a,-.17,1.15,0),block(3.93,.16,1.68,0x252629,0,.26),
    block(.04,.17,.82,0x222323,2.035,.52)
  ]
  const body=[block(4.06,.57,1.77,0xffffff,0,.615),block(1.95,.09,1.44,0xffffff,-.4,1.46)]
  for (const side of [-1,1]) {
    body.push(part(new THREE.BoxGeometry(.09,.58,.06).rotateX(-side*.215),0xffffff,-.31,1.17,side*.77))
    trim.push(block(.05,.18,.38,0xe7e6d9,2.03,.754,side*.59),block(.05,.23,.34,0xa12414,-2.03,.73,side*.62))
    for (const x of [-1.28,1.28]) {
      trim.push(part(new THREE.CylinderGeometry(.335,.335,.21,8).rotateX(Math.PI/2),0x212120,x,.315,side*.822))
      trim.push(part(new THREE.CircleGeometry(.197,8).rotateY(side===1?0:Math.PI),0xa2a39f,x,.315,side*.93))
    }
  }
  instances(scene,'Carrozzerie',body,cars,true)
  instances(scene,'Vetri e ruote',trim,cars)
}

const paint=[0xd3cfc5,0xf5f3ea,0x818991,0x2c3033,0x344c61,0xaf352b,0x8e948f,0x41454b,0xe5e7e6]

// Corso Mazzini, Piazza dei Bruzi and Piazza Bilotti are closed to traffic.
const walkway=(x:number,z:number)=>z<-455 && z>-1385 && Math.abs(x+240-.35*(z+450))<15 ||
  Math.hypot(x+222,z+428)<34 || Math.hypot(x+586,z+1418)<42

export function streetDetails(scene:THREE.Scene,network:Network,ground:Ground,obstacle:Ground,area=center) {
  const rng=random(810273), lamps:Spot[]=[], cars:Spot[]=[], occupied:Point[]=[]
  if (area===west) {
    for (const [x,z,azimuth,n,spacing,lift] of [
      [-1360,-2267,106,22,2.77,.17],
      [-1369,-2272,88,3,2.75,0],
      [-2244,-2191,69,14,2.9,0],
      [-2475,-2060,69,12,2.9,0],
      [-2436,-2046,69,11,2.9,0],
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
  for (const [path,width] of network.roads) {
    if (area===west && width===11) continue
    if (width<7.5 && width!==5.1) continue
    const wide=width>=7.5
    let lamp=wide?9+11*rng():Infinity, car=6+rng()*(wide?12:32)
    const verge=rng()<.5?1:-1
    for (let i=1;i<path.length;i++) {
      const a=path[i-1], b=path[i], length=dist(a,b)
      if (!length) continue
      const dx=(b[0]-a[0])/length, dz=(b[1]-a[1])/length
      const point=(t:number,d:number):Point=>[a[0]+t*dx-d*dz,a[1]+t*dz+d*dx]
      const clear=([x,z]:Point,gap:number)=>contains(area,x,z,10) &&
        (area!==center || !walkway(x,z)) &&
        (area!==west || (Math.hypot(x+1381,z+2259)>32 && Math.hypot(x+1810,z+2340)>22 && Math.hypot(x+2285,z+2155)>23)) &&
        obstacle(x,z)===-Infinity && occupied.every(q=>dist(q,[x,z])>gap)
      for (;lamp<length;lamp+=35) {
        const p=point(lamp,verge*(width/2+.34))
        if (!clear(p,3)) continue
        const matrix=new THREE.Matrix4().makeRotationY(Math.atan2(dx*verge,dz*verge))
        lamps.push({matrix:matrix.setPosition(p[0],ground(...p),p[1])})
        occupied.push(p)
      }
      lamp-=length
      for (;car<length;car+=rng()<(wide?.6:.23)?6.1+rng()*1.7:18+rng()*38) {
        if (length<5 || car<1 || car>length-1) continue
        const side=rng()<.67?verge:-verge, d=(width/2-1.11)*side, p=point(car,d)
        if (!clear(p,4.8) || !clear(point(car-1.6,d),1.2) || !clear(point(car+1.6,d),1.2)) continue
        const y=ground(...p)
        const grade=(u:number,v:number)=>ground(...point(car+u,d+v))-y
        const slope=(grade(1.3,0)-grade(-1.3,0))/2.6, bank=(grade(0,.82)-grade(0,-.82))/1.64
        if (Math.abs(slope)>.205 || Math.abs(bank)>.208) continue
        const front=new THREE.Vector3(dx,slope,dz).normalize().multiplyScalar(side)
        const lateral=new THREE.Vector3(-dz,bank,dx).multiplyScalar(side)
        const up=new THREE.Vector3().crossVectors(lateral,front).normalize()
        const matrix=new THREE.Matrix4().makeBasis(front,up,lateral.crossVectors(front,up))
        matrix.scale(new THREE.Vector3(.88+rng()*.23,.9+rng()*.17,.95+rng()*.08))
        cars.push({matrix:matrix.setPosition(p[0],y,p[1]),paint:paint[Math.floor(rng()*paint.length)]})
        occupied.push(p)
      }
      car-=length
    }
  }
  instances(scene,'Lampioni',[
    part(new THREE.CylinderGeometry(.055,.107,5.5,6),0x424746,0,2.53,0),
    block(1.27,.09,.09,0x444846,.6,5.21),block(.58,.14,.29,0x555853,1.14,5.21),
    block(.49,.08,.23,0xe2dfcc,1.14,5.12)
  ],lamps)
  vehicles(scene,cars)
  function footprint({matrix}:Spot,a:number,b:number,height:number):Obstacle {
    const m=matrix.elements
    const ring=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v]):Point=>
      [m[12]+u*m[0]+v*m[8],m[14]+u*m[2]+v*m[10]])
    return {ring,top:m[13]+height}
  }
  return [...cars.map(s=>footprint(s,2.04,.94,1.5)),...lamps.map(s=>footprint(s,.11,.11,5.5))]
}
