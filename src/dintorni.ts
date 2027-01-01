import * as THREE from 'three'
import { city, inset, slice, valleyTile } from './areas.ts'
import { distantCrowns, distantHouses, shed, windowed } from './dintorniShader.ts'
import { distantWindows } from './materials.ts'
import { type Ground, random } from './geo.ts'
import type { Lane } from './stradeLontane.ts'

/** `height` is that of the eaves over the ground. */
type Block={ x:number, z:number, width:number, depth:number, angle:number, height:number }
/** A house as one to three rectangles. `roof` is 0 when flat, 1 hipped, 2 gabled; `colour` has the sRGB bytes of the roof. */
export type House={ parts:Block[], roof:number, colour:[number,number,number] }
/** What scripts/dintorni.py found between the sheets of the city and the edge of the valley. A tree is [x, z, height, crown radius, kind]. */
export type Surroundings={ houses:House[], trees:number[][], lanes?:Lane[] }

// Drawn from the walls that src/palazzi.ts gives to the houses of the city.
const plaster=['#efdac5','#b8977e','#ebebe1','#d4d0ca','#afa579','#d1bca5','#dddcd6','#c9c5ae','#e8e6dd','#f5d9b2','#dbd3bd','#c2b38d','#c79a80','#b6b4ac','#b8b5af',
  '#a5a196','#bab29b','#e3dcca','#c1c0b7','#dbd5cd','#e3ab7d','#f3c6a7','#d9bf9a','#e5ad91','#e4c3af','#cfb89f','#dfb4a3','#d3b786','#c1beb8','#d2bda7'].map(c=>new THREE.Color(c))
// Leaves of the kinds of src/vegetation.ts: broadleaf, olive, poplar.
const leaves:Record<number,THREE.Color[]>={
  0:['#46593a','#3f5233','#4f6338','#38492e','#586b3a','#4a5f3c','#5f6a3a','#2f4129'].map(c=>new THREE.Color(c)),
  3:['#76825f','#7f8a66','#6c7a58','#868f6e'].map(c=>new THREE.Color(c)),
  4:['#76893f','#6d8238','#819547'].map(c=>new THREE.Color(c)),
}
const storey=3.2, slope=.33

type Batch={ position:number[], color:number[], uv:number[], index:number[] }
const batch=():Batch=>({position:[],color:[],uv:[],index:[]})

const ends=city.parts!.flatMap(({x,z,width,depth})=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j]):[number,number]=>[x+i*width/2,z+j*depth/2]))
/** The drone never leaves the city: a wall that looks away from all of it is never seen. `out` is the way the wall at `x`, `z` looks. */
const faces=(x:number,z:number,out:[number,number])=>ends.some(([ex,ez])=>(ex-x)*out[0]+(ez-z)*out[1]>0)

/** Adds a house to `out`. `plain` leaves out the slopes of the roof and the windows, whose average darkens the walls. */
function build(out:Batch,{parts,roof,colour}:House,ground:Ground,wall:THREE.Color,plain:boolean) {
  const cover=new THREE.Color().setRGB(colour[0]/255,colour[1]/255,colour[2]/255,THREE.SRGBColorSpace)
  const face=plain?wall.clone().multiplyScalar(windowed):wall, hall=parts[0].height<12 && parts[0].width*parts[0].depth>650
  const corners=parts.map(({x,z,width,depth,angle})=>{
    const c=Math.cos(angle), s=Math.sin(angle)
    return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j]):[number,number]=>[x+c*i*width/2-s*j*depth/2,z+s*i*width/2+c*j*depth/2])
  })
  const feet=corners.map(ring=>ring.map(p=>ground(...p))), all=feet.flat()
  const level=all.reduce((sum,y)=>sum+y,0)/all.length
  // Always the same for a house: how wide its bays are, and which of its walls are blind.
  const own=random(Math.round(4*parts[0].x)*31+Math.round(4*parts[0].z)), bay=2.9+1.3*own()
  const vertex=(x:number,y:number,z:number,tone:THREE.Color,u:number,v:number)=>{
    out.position.push(x,y,z)
    out.color.push(tone.r,tone.g,tone.b)
    if (!plain) out.uv.push(u,v)
    return out.position.length/3-1
  }
  parts.forEach(({x,z,width,depth,angle,height},k)=>{
    const eaves=level+height, ring=corners[k], low=Math.min(...feet[k])-1.2, storeys=hall?1:Math.max(1,Math.round(height/storey)), below=(level-low)/height*storeys
    // Whole bays on every wall keep the windows centred.
    let along=hall?shed:0
    const wide=[width,depth,width,depth].map(w=>Math.max(1,Math.round(w/(hall?7:bay))))
    const foot:number[]=[], head:number[]=[], shown=[0,1,2,3].map(i=>{
      const px=(ring[i][0]+ring[(i+1)%4][0])/2, pz=(ring[i][1]+ring[(i+1)%4][1])/2
      return !plain || faces(px,pz,[px-x,pz-z])
    })
    for (let i=0;i<(plain?4:5);i++) {
      const [px,pz]=ring[i%4]
      if (plain && !shown[i] && !shown[(i+3)%4]) { foot.push(-1); head.push(-1); continue }
      foot.push(vertex(px,low,pz,face,along,-below))
      head.push(vertex(px,eaves,pz,face,along,storeys))
      along+=wide[i%4]
    }
    for (let i=0;i<4;i++) if (shown[i]) {
      const j=plain?(i+1)%4:i+1, blind=!plain && !hall && own()<(i%2 && depth<14?.42:storeys<3?.08:0)
      const [a,b,c,d]=blind?[i,j].flatMap(n=>{ const [px,pz]=ring[n%4]; return [vertex(px,low,pz,face,-9,-below),vertex(px,eaves,pz,face,-9,storeys)] }):[foot[i],head[i],foot[j],head[j]]
      out.index.push(a,b,c,c,b,d)
    }
    const top=ring.map(([px,pz])=>vertex(px,eaves,pz,cover,-30,0))
    if (plain || !roof || depth>16) {
      out.index.push(top[0],top[2],top[1],top[0],top[3],top[2])
      return
    }
    const rise=Math.min(3.4,depth/2*slope), half=roof===1?Math.max(.05,(width-depth)/2):width/2, c=Math.cos(angle), s=Math.sin(angle)
    const [a,b]=[-half,half].map(t=>vertex(x+c*t,eaves+rise,z+s*t,cover,-30,0))
    out.index.push(top[0],b,top[1],top[0],a,b,top[2],a,top[3],top[2],b,a)
    // The ends are slopes of a hipped roof, or the top of the wall under a gable.
    if (roof===1) out.index.push(top[1],b,top[2],top[3],a,top[0])
    else {
      const [p,q]=[a,b].map((_,i)=>{ const t=i?half:-half; return vertex(x+c*t,eaves+rise,z+s*t,wall,-9,storeys) })
      const gable=[0,1,2,3].map(i=>vertex(ring[i][0],eaves,ring[i][1],wall,-9,storeys))
      out.index.push(gable[1],q,gable[2],gable[3],p,gable[0])
    }
  })
}

/** From some 2.5 km a house is two pixels wide: one front that looks at the city, with a strip of roof above it, takes the place of the block. */
function front(out:Batch,{parts:[p],roof,colour}:House,ground:Ground,wall:THREE.Color) {
  const away=Math.hypot(city.x-p.x,city.z-p.z), dx=(city.x-p.x)/away, dz=(city.z-p.z)/away, c=Math.cos(p.angle), s=Math.sin(p.angle)
  const across=Math.abs(dx*c+dz*s), along=Math.abs(dz*c-dx*s), half=(p.width*along+p.depth*across)/2, deep=(p.width*across+p.depth*along)/2
  const x=p.x+dx*deep, z=p.z+dz*deep, ends=[-half,half].map((t):[number,number]=>[x-dz*t,z+dx*t]), feet=ends.map(e=>ground(...e))
  const eaves=(feet[0]+feet[1])/2+p.height, low=Math.min(...feet)-1.2, ridge=eaves+.2*deep+(roof?Math.min(3.4,p.depth/2*slope)*.6:0)
  const cover=new THREE.Color().setRGB(colour[0]/255,colour[1]/255,colour[2]/255,THREE.SRGBColorSpace), face=wall.clone().multiplyScalar(windowed), first=out.position.length/3
  for (const [y,tone] of [[low,face],[eaves,face],[eaves,cover],[ridge,cover]] as [number,THREE.Color][]) for (const [ex,ez] of ends) {
    out.position.push(ex,y,ez)
    out.color.push(tone.r,tone.g,tone.b)
  }
  for (const k of [first,first+4]) out.index.push(k,k+2,k+1,k+1,k+2,k+3)
}

function geometry({position,color,uv,index}:Batch) {
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
  g.setAttribute('color',new THREE.Float32BufferAttribute(color,3))
  if (uv.length) g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeBoundingSphere()
  g.computeBoundingBox()
  return g
}

/** The lists of `items` by square of `side` metres. */
function squares<T>(items:T[],side:number,at:(item:T)=>[number,number]) {
  const found=new Map<string,T[]>()
  for (const item of items) {
    const [x,z]=at(item), key=Math.floor((x-valleyTile.x)/side)+' '+Math.floor((z-valleyTile.z)/side)
    if (!found.has(key)) found.set(key,[])
    found.get(key)!.push(item)
  }
  return [...found.values()]
}

const footprint=({parts}:House)=>parts.reduce((sum,p)=>sum+p.width*p.depth,0)

/**
 * Houses and trees from the edge of the sheets to that of the valley. They stand on `ground`, the far ground as it is drawn: on the coarse
 * one of the phones the measured heights would leave them in the air. Computers draw every house in full from everywhere. Phones have plain
 * boxes, always in memory, and near the limit of the flight the full houses in their place.
 */
export function surroundings(scene:THREE.Scene,{houses,trees}:Surroundings,ground:Ground,mobile:boolean,covered=(x:number,z:number)=>false) {
  const rand=random(9127), painted=houses.map(house=>({house,wall:plaster[Math.floor(rand()*plaster.length)].clone().multiplyScalar(.82+rand()*.14)}))
    .filter(({house:{parts:[p]}})=>!covered(p.x,p.z))
  type Painted=typeof painted[number]
  const place=({house:{parts:[p]}}:Painted):[number,number]=>[p.x,p.z]
  const material=(windows:boolean)=>distantWindows(distantHouses(new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}),windows),windows)
  const full=material(true), bare=mobile?material(false):full
  // From afar a house is a single block of the same area, or nothing at all.
  const whole=(list:Painted[],least:number)=>list.flatMap(p=>{
    const area=footprint(p.house), [main]=[...p.house.parts].sort((a,b)=>b.width*b.depth-a.width*a.depth), k=Math.min(1.2,Math.sqrt(area/(main.width*main.depth)))
    return area<least?[]:[{...p,house:{...p.house,parts:[{...main,width:main.width*k,depth:main.depth*k}]}}]
  })
  const draw=(list:Painted[],plain:boolean,small?:(p:Painted)=>boolean)=>{
    const out=batch()
    for (const p of list) if (small?.(p)) front(out,p.house,ground,p.wall); else build(out,p.house,ground,p.wall,plain)
    const mesh=new THREE.Mesh(geometry(out),plain?bare:full)
    mesh.name='Case oltre il limite'
    return mesh
  }
  if (!mobile) for (const list of squares(painted,4000,place)) scene.add(draw(list,false))
  else {
    const reach=900, faint=2200, close=(p:Painted)=>inset(city,...place(p))>-reach-300, modest=(p:Painted)=>footprint(p.house)<500
    for (const large of squares(painted.filter(close),4500,place)) {
      const group=new THREE.Group(), around=new THREE.Box3()
      for (const list of squares(large,2000,place)) {
        const near=draw(list,false), far=draw(whole(list,45),true), zone=near.geometry.boundingBox!
        near.userData={range:reach,zone}
        far.userData={beyond:reach,zone}
        around.union(zone)
        scene.add(near)
        group.add(far)
      }
      group.userData={range:faint,zone:around}
      const fronts=draw(whole(large,60),true,modest)
      fronts.userData={beyond:faint,zone:around}
      scene.add(group,fronts)
    }
    const rest:Painted[][]=[]
    for (const p of whole(painted.filter(p=>!close(p)),80)) (rest[slice(...place(p))]??=[]).push(p)
    for (const list of rest) if (list) scene.add(draw(list,true,p=>modest(p) && inset(city,...place(p))<-faint))
  }

  const foliage=distantCrowns(new THREE.MeshLambertMaterial())
  const matrix=new THREE.Matrix4(), turn=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), tint=new THREE.Color(), reach=mobile?800:1500
  const wanted=trees.filter(([x,z])=>inset(city,x,z)>-reach-100 && !covered(x,z) && (!mobile || rand()<.6))
  // Fewer and fewer faces with the distance. On computers the trees of the city change at 480 m too.
  const steps:[THREE.BufferGeometry,number][]=mobile?[[new THREE.IcosahedronGeometry(1,0),400],[new THREE.OctahedronGeometry(1,0),reach]]
    :[[new THREE.IcosahedronGeometry(1,1),480],[new THREE.IcosahedronGeometry(1,0),850],[new THREE.OctahedronGeometry(1,0),reach]]
  const shapes=steps.map(([model,range],i)=>({model:ball(model),range,...i?{beyond:steps[i-1][1]}:{}}))
  for (const list of squares(wanted,mobile?750:500,([x,z])=>[x,z])) {
    const poses=list.map(([x,z,h,r])=>{
      const wide=r*(mobile?1.15:1), foot=h*.16
      return matrix.compose(new THREE.Vector3(x,ground(x,z)+(h+foot)/2,z),turn.setFromAxisAngle(up,rand()*6.28),new THREE.Vector3(wide,(h-foot)/2,wide)).clone()
    })
    const tints=list.map(([,,,,kind])=>tint.copy(leaves[kind][Math.floor(rand()*leaves[kind].length)]).multiplyScalar(.82+rand()*.36).clone())
    let zone:THREE.Box3|undefined
    for (const {model,...levels} of shapes) {
      const mesh=new THREE.InstancedMesh(model,foliage,list.length)
      poses.forEach((pose,i)=>{ mesh.setMatrixAt(i,pose); mesh.setColorAt(i,tints[i]) })
      mesh.name='Alberi oltre il limite'
      mesh.computeBoundingSphere()
      mesh.computeBoundingBox()
      zone??=mesh.boundingBox!.clone()
      mesh.userData={...levels,zone}
      scene.add(mesh)
    }
  }
}

/** A sphere of few faces whose corners are shared, so that it shades as a round one. */
function ball({attributes:{position:p}}:THREE.BufferGeometry) {
  const g=new THREE.BufferGeometry(), points:number[]=[], order:number[]=[], seen=new Map<string,number>()
  for (let i=0;i<p.count;i++) {
    const v=[p.getX(i),p.getY(i),p.getZ(i)], key=v.map(k=>k.toFixed(3)).join()
    if (!seen.has(key)) { seen.set(key,points.length/3); points.push(...v) }
    order.push(seen.get(key)!)
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  g.setAttribute('normal',new THREE.Float32BufferAttribute(points,3))
  g.setIndex(order)
  return g
}
