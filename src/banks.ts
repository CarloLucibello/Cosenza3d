import * as THREE from 'three'
import { center, contains, eastTile } from './areas.ts'
import { type Ground, type Obstacle, type Point, type WaterPoint, random, mix } from './geo.ts'
import { instances, sectors, type Spot } from './instances.ts'
import { projectSurface, masonry } from './materials.ts'
import { addPlants, kinds, plant, type Plant } from './vegetation.ts'

type Vec = [number,number,number]
const courses=[0xbab5a5,0xcac1aa,0x948576,0xb07455,0xd19b73,0x9e7056,0xc3b7a3,0xcec4af,0x958875]
const stones=[0xbab5a8,0xc3b9a2,0xe3ded3,0xd4cbb9,0xaba598,0x948978]

// Walls are split in squares of this side. From afar each keeps the face, the top and the back of its walls, in stretches of
// up to `stride` sections of 3 m, shorter where the outline would move by more than `drift` metres.
const side=500, stride=5, drift=.6
type Shell={ positions:number[], colors:number[] }
const shell=():Shell=>({positions:[],colors:[]})

type Reach=(x:number,z:number)=>boolean
const central:Reach=(x,z)=>contains(center,x,z,60)
/** Upstream of the centre, with a short overlap. */
export const upstream:Reach=(x,z)=>contains(eastTile,x,z) && z>-600 && !contains(center,x,z,56)

/** `deck` is the height of the bridges: a wall that would cross one stops at its sides and goes on lower, under it. */
export function riverbanks(scene:THREE.Scene,rivers:WaterPoint[][],ground:Ground,mobile=false,within=central,deck:Ground=()=>-Infinity) {
  const rand=random(3557)
  const squares=new Map<string,{full:Shell, rough:Shell}>(), obstacles:Obstacle[]=[]
  const plants:Plant[]=[], rocks:THREE.Matrix4[]=[], tint=new THREE.Color()
  const dummy=new THREE.Object3D()
  const square=([x,,z]:Vec)=>{
    const key=Math.floor(x/side)+' '+Math.floor(z/side)
    if (!squares.has(key)) squares.set(key,{full:shell(),rough:shell()})
    return squares.get(key)!
  }
  const put=({positions,colors}:Shell,a:Vec,b:Vec,c:Vec,d:Vec,color:THREE.Color)=>{
    positions.push(...a,...b,...c,...a,...c,...d)
    for (let i=0;i<6;i++) colors.push(color.r,color.g,color.b)
  }
  const varied=()=>.93+rand()*.14
  // Pieces added at a bridge, and the banks that a measure has given a shelf, do not draw from the sequence that also places rocks and plants.
  const shelved=random(9113), shelvedTint=()=>.93+shelved()*.14
  let shade=varied, tints=varied
  const quad=(to:Shell,a:Vec,b:Vec,c:Vec,d:Vec,hex:number)=>put(to,a,b,c,d,tint.setHex(hex).multiplyScalar(shade()))
  const cap=(rib:Vec[],{full,rough}=square(rib[0]))=>{
    quad(full,rib[0],rib[1],rib[8],rib[9],courses[1])
    quad(full,rib[1],rib[4],rib[5],rib[7],courses[3])
    put(rough,rib[0],rib[4],rib[8],rib[9],tint.setHex(courses[1]))
  }
  // Ribs since the last one that the distant version kept, all in one square.
  let run:Vec[][]=[]
  const strays=(end:Vec[])=>run.slice(1).some((rib,i)=>[0,4].some(j=>{
    const [a,p,b]=[run[0][j],rib[j],end[j]], t=(i+1)/run.length
    return Math.hypot(...p.map((v,k)=>v-mix(a[k],b[k],t)))>drift
  }))
  function flush() {
    const [a,b]=[run[0],run.at(-1)!]
    if (run.length>1) for (const [i,j,hex] of [[0,4,courses[0]],[4,8,courses[7]],[8,9,courses[8]]])
      put(square(b[0]).rough,a[i],a[j],b[j],b[i],tint.setHex(hex))
    run=run.slice(-1)
  }
  for (const river of rivers) for (const side of [-1,1]) {
    const busento=river.at(-1)!.along===0
    const insideFork=busento?side===1:side===-1
    let previous:Vec[]|undefined, whole:Vec[]|undefined, walk:[Vec,Vec]|undefined
    for (let i=1;i<river.length-1;i++) {
      const {x,z,half,y,along,walls}=river[i]
      if (!within(x,z)) continue
      const a=river[Math.max(0,i-3)], b=river[Math.min(river.length-1,i+3)]
      const angle=Math.atan2(b.z-a.z,b.x-a.x)
      const dx=-Math.sin(angle)*side, dz=Math.cos(angle)*side
      const point=(d:number,h:number):Vec=>[x+dx*d,h,z+dz*d]
      const floor=(d:number)=>ground(x+dx*d,z+dz*d)
      const walled=walls?.[side<0?0:1], mine=walled?.[2]!==undefined, rnd=mine?shelved:rand
      shade=tints=mine?shelvedTint:varied
      const open=insideFork && along> -11 && along<40
      // The wall stands where the survey finds one: its face and the height of its top.
      const wall=open?undefined:walled
      const quay=wall!==undefined
      if (wall) {
        const [d,top]=wall
        const h=Math.min(y+14,top+.21)
        const rib=[
          point(d-.45,y-.48),point(d,h-.38),point(d-.06,h-.38),
          point(d-.06,h+.27),point(d-.11,h+.27),point(d+.51,h+.27),
          point(d+.51,h+.11),point(d+.43,h-.44),point(d+3.2,h-.44),point(d+3.2,y-.55)
        ]
        const build=(rib:Vec[])=>{
          if (previous) {
            const to=square(rib[0])
            for (let j=0;j<courses.length;j++) quad(to.full,previous[j],previous[j+1],rib[j+1],rib[j],courses[j])
            if (run.length>stride || run.length>1 && (square(run.at(-1)![0])!==to || strays(rib))) flush()
            run.push(rib)
            const ring=[previous[0],previous[5],rib[5],rib[0]].map(([x,,z]):Point=>[x,z])
            obstacles.push({ring,top:Math.max(previous[4][1],rib[4][1])})
          } else {
            cap(rib)
            run=[rib]
          }
          previous=rib
        }
        const below=(rib:Vec[])=>{ const [u,h,v]=rib[4], over=deck(u,v); return over>-Infinity && h>over-.8 ? over-1.3 : undefined }
        const lowered=(rib:Vec[])=>{ const h=below(rib); return h===undefined ? rib : rib.map(([u,y,v]):Vec=>[u,Math.min(y,h),v]) }
        if (previous && whole) for (let k=1,from=whole;k<=16;k++) {
          const at=(t:number)=>from.map((p,j):Vec=>[mix(p[0],rib[j][0],t),mix(p[1],rib[j][1],t),mix(p[2],rib[j][2],t)])
          const [last,next]=[at((k-1)/16),at(k/16)]
          if ((below(last)===undefined)===(below(next)===undefined)) continue
          shade=()=>1
          build(lowered(last))
          flush()
          cap(lowered(last))
          previous=undefined
          build(lowered(next))
          shade=tints
        }
        build(lowered(rib))
        whole=rib
        // The footpath of concrete along the foot of a wall with a shelf.
        if (wall[2]!==undefined && below(rib)===undefined) {
          const next:[Vec,Vec]=[point(wall[0]-1.55,y+wall[2]+.06),point(wall[0]-.35,y+wall[2]+.06)]
          if (walk) put(square(next[0]).full,walk[0],walk[1],next[1],next[0],tint.setHex(0xb5b0a3))
          walk=next
        } else walk=undefined
      } else if (previous) {
        flush()
        cap(previous)
        previous=whole=undefined
        walk=undefined
      }
      if (open || floor(half+2.6)<y-.1) continue
      if (Math.abs(x)<285 && z<180) {
        const count=mine?0:quay?5:1
        for (let j=0;j<count;j++) {
          const d=half+.65+rnd()**2*1.6
          const t=(j+rnd())/count
          const u=mix(x,river[i+1].x,t)+dx*d, v=mix(z,river[i+1].z,t)+dz*d
          const base=ground(u,v)
          if (base<y-.56) continue
          const r=.2+rnd()**.85*.67
          dummy.position.set(u,base+.02,v)
          dummy.rotation.set(rnd()*.7,angle+rnd(),rnd()*.8)
          dummy.scale.set(r*1.2,r*(.58+rnd()*.43),r*.9)
          dummy.updateMatrix()
          rocks.push(dummy.matrix.clone())
        }
      }
      // On a shelf the reeds grow in a thick bed along the water.
      if (mine || rnd()<.36) {
        const d=half+(mine?.8:.2)+rnd()*(mine?1.4:1.65), u0=x+dx*d, v0=z+dz*d
        for (let j=0;j<3;j++) {
          const u=u0+(rnd()-.5)*(mine?2.6:1.4), v=v0+(rnd()-.5)*(mine?2.6:1.4)
          plants.push(plant(u,ground(u,v)-.1,v,kinds.reed,(mine?9:8)+Math.floor(rnd()*(mine?11:15)),rnd))
        }
      }
      if (rnd()<(quay?.22:.42)) {
        const d=half+.9+rnd()*(quay?2:5)
        const u=x+dx*d+rnd()-.5, v=z+dz*d+rnd()-.5
        if (ground(u,v)>=y-.3) plants.push(plant(u,ground(u,v)-.1,v,kinds.shrub,10+Math.floor(rnd()*22),rnd,1.1))
      }
    }
    if (previous) {
      flush()
      cap(previous)
    }
  }
  const material=masonry()
  for (const {full,rough} of squares.values()) {
    const zone=new THREE.Box3().setFromArray(full.positions), reach=mobile?400:1100
    for (const [{positions,colors},levels] of [[full,{range:reach}],[rough,{beyond:reach}]] as const) {
      const geo=new THREE.BufferGeometry()
      geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
      geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
      geo.computeVertexNormals()
      projectSurface(geo,5.4)
      const walls=new THREE.Mesh(geo,material)
      walls.name='Argini'
      walls.castShadow='range' in levels
      walls.receiveShadow=true
      walls.userData={...levels,zone}
      scene.add(walls)
    }
  }
  addPlants(plants)
  const rock=new THREE.IcosahedronGeometry(1), stone=new THREE.MeshLambertMaterial({flatShading:true})
  const spots=rocks.map((matrix):Spot=>({matrix,paint:stones[Math.floor(rand()*stones.length)]}))
  // On phones a rock farther than 90 m is a few pixels wide: eight faces are enough.
  const lump=new THREE.OctahedronGeometry(1.08), close=90
  for (const group of sectors(spots,mobile?125:undefined)) {
    const mesh=instances(scene,'Sassi',rock,stone,group), zone=mesh.boundingBox
    mesh.castShadow=true
    // From here on a rock covers about one pixel.
    if (!mobile) { Object.assign(mesh.userData,{zone,range:1100}); continue }
    Object.assign(mesh.userData,{zone,range:close})
    instances(scene,'Sassi',lump,stone,group).userData={zone,beyond:close,range:400}
  }
  return obstacles
}
