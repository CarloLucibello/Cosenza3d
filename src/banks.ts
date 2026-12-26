import * as THREE from 'three'
import { type Ground, type WaterPoint, random, mix } from './geo.ts'
import { projectSurface, surface } from './materials.ts'
import { addPlants, kinds, plant, type Plant } from './vegetation.ts'

type Vec = [number,number,number]

export function riverbanks(scene:THREE.Scene, rivers:WaterPoint[][], ground:Ground) {
  const rand=random(3557)
  const banks:number[]=[], colors:number[]=[]
  const plants:Plant[]=[], stones:THREE.Matrix4[]=[], tint=new THREE.Color()
  const dummy=new THREE.Object3D()
  const quad=(a:Vec,b:Vec,c:Vec,d:Vec,hex:number)=>{
    banks.push(...a,...b,...c,...a,...c,...d)
    tint.setHex(hex).multiplyScalar(.92+rand()*.16)
    for (let i=0;i<6;i++) colors.push(tint.r,tint.g,tint.b)
  }
  for (const river of rivers) for (const side of [-1,1]) {
    const busento=river.at(-1)!.along===0
    let previous:Vec[]|undefined
    for (let i=1;i<river.length-1;i++) {
      const p=river[i], a=river[i-1], b=river[i+1]
      const {x,z,half,y,along}=p
      if (Math.max(Math.abs(x),Math.abs(z))>560) continue
      const angle=Math.atan2(b.z-a.z,b.x-a.x)
      const dx=-Math.sin(angle)*side, dz=Math.cos(angle)*side
      const point=(d:number,h:number):Vec=>[x+dx*d,h,z+dz*d]
      // Leave both branches open at the fork.
      if (ground(x+dx*(half+2.6),z+dz*(half+2.6))<y-.1) {previous=undefined;continue}
      const high=!busento && side===1 && along>49 && along<400
      const low=along>24 && along<175
      if (high || low) {
        const d=half+(high?3.9:1.55)
        const h=high?y+2.9:y+.85
        const rib=[point(d-.6,y-1),point(d,h),point(d+.85,h),point(d+1,y-.5)]
        if (previous && Math.abs(previous[1][1]-h)<1) {
          for (let j=0;j<3;j++)
            quad(previous[j],previous[j+1],rib[j+1],rib[j],j===1?0xcac1a8:0xa59c82)
        }
        previous=rib
      } else previous=undefined
      if (Math.max(Math.abs(x),Math.abs(z))>600) continue
      const near=Math.abs(x)<285 && z<180
      if (near) for (let j=0;j<(along<200?3:1);j++) {
        const d=half+rand()*2.5+.2
        const u=mix(x,b.x,rand())+dx*d, v=mix(z,b.z,rand())+dz*d
        const floor=ground(u,v)
        if (floor<y-.63) continue
        const r=.1+rand()**2*.42
        dummy.position.set(u,floor-.04,v)
        dummy.rotation.set(rand()*.6,angle+rand(),rand()*.61)
        dummy.scale.set(r*1.17,r*(.4+rand()*.4),r*.86)
        dummy.updateMatrix()
        stones.push(dummy.matrix.clone())
      }
      // Reeds in the shallows, bushes on the flood bank.
      if (rand()<.34) {
        const d=half-.5+rand()*1.6, u0=x+dx*d, v0=z+dz*d
        for (let j=0;j<3;j++) {
          const u=u0+(rand()-.5)*1.4, v=v0+(rand()-.5)*1.4
          plants.push(plant(u,ground(u,v)-.1,v,kinds.reed,8+Math.floor(rand()*15),rand))
        }
      }
      if (rand()<(high?.2:.42)) {
        const d=half+.9+rand()*(high?2:5)
        const u=x+dx*d+rand()-.5, v=z+dz*d+rand()-.5
        if (ground(u,v)>=y-.3) plants.push(plant(u,ground(u,v)-.1,v,kinds.shrub,10+Math.floor(rand()*22),rand,1.1))
      }
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(banks,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  projectSurface(geo,4.2)
  const walls=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,map:surface('stone'),side:THREE.DoubleSide}))
  walls.castShadow=walls.receiveShadow=true
  scene.add(walls)
  addPlants(plants)
  const pieces=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),new THREE.MeshLambertMaterial(),stones.length)
  stones.forEach((m,i)=>{
    pieces.setMatrixAt(i,m)
    pieces.setColorAt(i,tint.setHex([0x938571,0x81786b,0xb3a68e,0xa69886,0x766c61][Math.floor(rand()*5)]))
  })
  pieces.receiveShadow=pieces.castShadow=true
  scene.add(pieces)
}
