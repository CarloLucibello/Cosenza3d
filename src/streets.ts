import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dist, random, type Ground, type Network, type Obstacle, type Point } from './geo.ts'
import { instances, sectors, type Spot } from './instances.ts'
import { center, city, classTile, contains, east, north, rende, west } from './areas.ts'
import type { roadSurface } from './roadSurface.ts'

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

// Corso Mazzini, Piazza dei Bruzi and Piazza Bilotti are closed to traffic.
export const walkway=(x:number,z:number)=>z<-455 && z>-1385 && Math.abs(x+240-.35*(z+450))<15 ||
  Math.hypot(x+222,z+428)<34 || Math.hypot(x+586,z+1418)<42

// Via Isonzo has lamps on its walls and cables (src/isonzo/dettagli.ts).
const isonzo=(x:number,z:number)=>x>-660 && x<-340 && Math.abs(z+673-.355*(-438-x))<9

export function streetDetails(scene:THREE.Scene,network:Network,ground:Ground,obstacle:Ground,area=center,mobile=false,
  sidewalk:Ground=()=>-Infinity,streets?:ReturnType<typeof roadSurface>) {
  const rng=random(810273), lamps:Spot[]=[], occupied:Point[]=[]
  // The centre's road extract extends past its buildings towards the west and east.
  const inArea=(x:number,z:number)=>area===center && streets ?
    contains(city,x,z,10) && (contains(center,x,z,10) || !contains(east,x,z,10)) :
    contains(area,x,z,10) && (area!==east || !contains(center,x,z,10))
  for (const road of network.roads) {
    const [path,width]=road, kind=streets?.kinds.get(road)
    if (kind && !['street','single','avenue','magna','stadi','umberto'].includes(kind)) continue
    // The motorway, and the state road 107 in Rende and east.
    if ((area===west || area===north || area===rende) && width===11 || area===east && width>=9) continue
    if (width<7.5) continue
    let lamp=9+11*rng()
    const verge=kind==='magna'?1:kind==='umberto'?-1:rng()<.5?1:-1
    for (let i=1;i<path.length;i++) {
      const a=path[i-1], b=path[i], length=dist(a,b)
      if (!length) continue
      const dx=(b[0]-a[0])/length, dz=(b[1]-a[1])/length
      const point=(t:number,d:number):Point=>[a[0]+t*dx-d*dz,a[1]+t*dz+d*dx]
      const clear=([x,z]:Point)=>inArea(x,z) &&
        (area!==center || kind==='umberto' || !walkway(x,z)) &&
        (area!==west || (Math.hypot(x+1381,z+2259)>32 && Math.hypot(x+1810,z+2340)>22 && Math.hypot(x+2285,z+2155)>23)) &&
        obstacle(x,z)===-Infinity && occupied.every(q=>dist(q,[x,z])>3)
      for (;lamp<length;lamp+=35) {
        const bank=!contains(classTile,...point(lamp,0))
        const p=point(lamp,verge*(width/2+(bank?1.2:.34)))
        if (kind==='stadi' && Math.hypot(p[0]+2191,p[1]+2195)<12) continue
        if (kind==='umberto' && p[0]>-270) continue
        if (isonzo(...p) || !clear(p) || streets && !streets.clear(bank?undefined:road,p,bank?1:.4)) continue
        if (bank && Math.abs(ground(...p)-ground(...point(lamp,0)))>1.4) continue
        const matrix=new THREE.Matrix4().makeRotationY(Math.atan2(dx*verge,dz*verge))
        if (kind==='magna') matrix.scale(new THREE.Vector3(1.35,1.48,1))
        lamps.push({matrix:matrix.setPosition(p[0],Math.max(ground(...p),sidewalk(...p)),p[1])})
        occupied.push(p)
      }
      lamp-=length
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
    Object.assign(mesh.userData,{zone:mesh.boundingBox,range:mobile?400:1800})
  }
  return lamps.map((spot):Obstacle=>{
    const m=spot.matrix.elements
    const ring=[[-.11,-.11],[.11,-.11],[.11,.11],[-.11,.11]].map(([u,v]):Point=>
      [m[12]+u*m[0]+v*m[8],m[14]+u*m[2]+v*m[10]])
    return {ring,top:m[13]+5.5*m[5]}
  })
}
