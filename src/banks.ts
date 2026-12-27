import * as THREE from 'three'
import { center, contains, eastTile } from './areas.ts'
import { type Ground, type Obstacle, type Point, type WaterPoint, random, mix } from './geo.ts'
import { instances, sectors, type Spot } from './instances.ts'
import { projectSurface, masonry } from './materials.ts'
import { addPlants, kinds, plant, type Plant } from './vegetation.ts'

type Vec = [number,number,number]
const courses=[0xbab5a5,0xcac1aa,0x948576,0xb07455,0xd19b73,0x9e7056,0xc3b7a3,0xcec4af,0x958875]
const stones=[0xbab5a8,0xc3b9a2,0xe3ded3,0xd4cbb9,0xaba598,0x948978]

type Reach=(x:number,z:number)=>boolean
const central:Reach=(x,z)=>contains(center,x,z,60)
/** Upstream of the centre, with a short overlap. */
export const upstream:Reach=(x,z)=>contains(eastTile,x,z) && z>-600 && !contains(center,x,z,56)

export function riverbanks(scene:THREE.Scene,rivers:WaterPoint[][],ground:Ground,mobile=false,within=central) {
  const rand=random(3557)
  const banks:number[]=[], colors:number[]=[], obstacles:Obstacle[]=[]
  const plants:Plant[]=[], rocks:THREE.Matrix4[]=[], tint=new THREE.Color()
  const dummy=new THREE.Object3D()
  const quad=(a:Vec,b:Vec,c:Vec,d:Vec,hex:number)=>{
    banks.push(...a,...b,...c,...a,...c,...d)
    tint.setHex(hex).multiplyScalar(.93+rand()*.14)
    for (let i=0;i<6;i++) colors.push(tint.r,tint.g,tint.b)
  }
  const cap=(rib:Vec[])=>{
    quad(rib[0],rib[1],rib[8],rib[9],courses[1])
    quad(rib[1],rib[4],rib[5],rib[7],courses[3])
  }
  for (const river of rivers) for (const side of [-1,1]) {
    const busento=river.at(-1)!.along===0
    const insideFork=busento?side===1:side===-1
    let previous:Vec[]|undefined
    for (let i=1;i<river.length-1;i++) {
      const {x,z,half,y,along,walls}=river[i]
      if (!within(x,z)) continue
      const a=river[Math.max(0,i-3)], b=river[Math.min(river.length-1,i+3)]
      const angle=Math.atan2(b.z-a.z,b.x-a.x)
      const dx=-Math.sin(angle)*side, dz=Math.cos(angle)*side
      const point=(d:number,h:number):Vec=>[x+dx*d,h,z+dz*d]
      const floor=(d:number)=>ground(x+dx*d,z+dz*d)
      const open=insideFork && along> -11 && along<40
      // The wall stands where the survey finds one: its face and the height of its top.
      const wall=open?undefined:walls?.[side<0?0:1]
      const quay=wall!==undefined
      if (wall) {
        const [d,top]=wall
        const h=Math.min(y+14,top+.21)
        const rib=[
          point(d-.45,y-.48),point(d,h-.38),point(d-.06,h-.38),
          point(d-.06,h+.27),point(d-.11,h+.27),point(d+.51,h+.27),
          point(d+.51,h+.11),point(d+.43,h-.44),point(d+3.2,h-.44),point(d+3.2,y-.55)
        ]
        if (previous) {
          for (let j=0;j<courses.length;j++)
            quad(previous[j],previous[j+1],rib[j+1],rib[j],courses[j])
          const ring=[previous[0],previous[5],rib[5],rib[0]].map(([x,,z]):Point=>[x,z])
          obstacles.push({ring,top:Math.max(previous[4][1],rib[4][1])})
        } else cap(rib)
        previous=rib
      } else if (previous) {
        cap(previous)
        previous=undefined
      }
      if (open || floor(half+2.6)<y-.1) continue
      if (Math.abs(x)<285 && z<180) {
        const count=quay?5:1
        for (let j=0;j<count;j++) {
          const d=half+.65+rand()**2*1.6
          const t=(j+rand())/count
          const u=mix(x,river[i+1].x,t)+dx*d, v=mix(z,river[i+1].z,t)+dz*d
          const base=ground(u,v)
          if (base<y-.56) continue
          const r=.2+rand()**.85*.67
          dummy.position.set(u,base+.02,v)
          dummy.rotation.set(rand()*.7,angle+rand(),rand()*.8)
          dummy.scale.set(r*1.2,r*(.58+rand()*.43),r*.9)
          dummy.updateMatrix()
          rocks.push(dummy.matrix.clone())
        }
      }
      if (rand()<.36) {
        const d=half+.2+rand()*1.65, u0=x+dx*d, v0=z+dz*d
        for (let j=0;j<3;j++) {
          const u=u0+(rand()-.5)*1.4, v=v0+(rand()-.5)*1.4
          plants.push(plant(u,ground(u,v)-.1,v,kinds.reed,8+Math.floor(rand()*15),rand))
        }
      }
      if (rand()<(quay?.22:.42)) {
        const d=half+.9+rand()*(quay?2:5)
        const u=x+dx*d+rand()-.5, v=z+dz*d+rand()-.5
        if (ground(u,v)>=y-.3) plants.push(plant(u,ground(u,v)-.1,v,kinds.shrub,10+Math.floor(rand()*22),rand,1.1))
      }
    }
    if (previous) cap(previous)
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(banks,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  projectSurface(geo,5.4)
  const walls=new THREE.Mesh(geo,masonry())
  walls.castShadow=walls.receiveShadow=true
  scene.add(walls)
  addPlants(plants)
  const rock=new THREE.IcosahedronGeometry(1), stone=new THREE.MeshLambertMaterial({flatShading:true})
  const spots=rocks.map((matrix):Spot=>({matrix,paint:stones[Math.floor(rand()*stones.length)]}))
  for (const group of sectors(spots)) {
    const mesh=instances(scene,'Sassi',rock,stone,group)
    mesh.castShadow=true
    // From here on a rock covers about one pixel.
    Object.assign(mesh.userData,{zone:mesh.boundingBox,range:mobile?400:1100})
  }
  return obstacles
}
