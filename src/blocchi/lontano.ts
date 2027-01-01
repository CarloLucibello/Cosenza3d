import { MeshoptSimplifier } from 'meshoptimizer'
import * as THREE from 'three'
import { horizon, type Box } from '../context.ts'
import { signedArea } from '../buildings.ts'
import { mean, plainTile, weather } from '../materials.ts'
import type { Casting } from './formato.ts'

/**
 * The versions for the distance, made when the site is built. One pixel is about `distance/pixels` metres wide, so a version that is at most
 * `bound` metres off the full one can stand in for it from `bound*pixels` metres away. Phones draw 500 pixels of the horizon, computers 1000.
 * The simplifier is asked for `error`; its measure is a quadric one, and the surface that results is up to `slack` times as far.
 */
export type Distance={mobile:boolean, error:number, reach:number}
export const pixels=(mobile:boolean)=>mobile?500:1000
export const slack=1.8
export const settings=(mobile:boolean):Distance=>{ const error=mobile?.5:.3; return {mobile,error,reach:Math.round(error*slack*pixels(mobile))} }

/** Side of the squares that share a version for the distance: those of the full versions (`joinModels`). */
const far=500
const big=2500

/** Corners of the triangles from which a version for the distance deserves one more. */
const heavy=3*8000

type Part={mesh:THREE.Mesh, box:THREE.Box3}
type Condition={range?:number,beyond?:number}

/** Properties that decide whether two meshes can be drawn by one call; the colours are in the vertices or the same. */
function sameLook(m:THREE.Mesh) {
  const material=m.material as THREE.Material, {uuid:_u,name:_n,version:_v,...rest}=material as THREE.Material&Record<string,unknown>
  const values=Object.entries(rest).map(([key,v])=>[key,v instanceof THREE.Texture?v.uuid:v])
  return [material.customProgramCacheKey(),JSON.stringify(values),m.castShadow,m.receiveShadow,m.renderOrder,Object.keys(m.geometry.attributes).sort()].join('|')
}

const triangles=(g:THREE.BufferGeometry)=>(g.index?g.index.count:g.attributes.position.count)/3

/** The attributes are plain floats that a simplifier may interpolate; the facade cells (`celle`) are not: their v says which cell, and a pixel cannot be an average of cells. */
function interpolable(m:THREE.Mesh) {
  const {geometry:g,material}=m, recipe=(material as THREE.Material).userData?.recipe as [string][]|undefined
  if (recipe?.some(([name])=>name==='celle') || (material as THREE.Material).transparent) return false
  return Object.values(g.attributes).every(a=>a instanceof THREE.BufferAttribute && a.array instanceof Float32Array)
}

/** Meshes of `scene`, or of a district that shows as a whole, that no distance conditions: models of places, paving, doors… */
function free(scene:THREE.Object3D) {
  const found:Part[]=[]
  scene.updateMatrixWorld(true)
  const visit=(o:THREE.Object3D)=>{
    const {range,beyond}=o.userData as Condition
    if (range!==undefined || beyond!==undefined) return
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && o.geometry.attributes.position && o.geometry.attributes.normal && interpolable(o)) {
      const g=o.geometry
      g.computeBoundingBox()
      const box=g.boundingBox!.clone().applyMatrix4(o.matrixWorld), size=box.getSize(new THREE.Vector3())
      if (Math.max(size.x,size.z)<big && !(o.material as THREE.Material).userData?.recipe?.some?.(([name]:[string])=>name==='terreno')) found.push({mesh:o,box})
    }
    for (const child of o.children) visit(child)
  }
  for (const child of scene.children) visit(child)
  return found
}

type Soup={attributes:Record<string,{size:number,array:Float32Array}>, index:Uint32Array}

/** The meshes as one soup of triangles, in the coordinates of the world. */
export function bake(meshes:THREE.Mesh[]):Soup {
  const names=Object.keys(meshes[0].geometry.attributes), count=meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0)
  const attributes:Soup['attributes']={}
  for (const name of names) {
    const size=meshes[0].geometry.attributes[name].itemSize
    attributes[name]={size,array:new Float32Array(count*size)}
  }
  const index=new Uint32Array(meshes.reduce((n,m)=>n+3*triangles(m.geometry),0))
  const point=new THREE.Vector3(), normal=new THREE.Matrix3()
  let vertex=0, corner=0
  for (const mesh of meshes) {
    const g=mesh.geometry, n=g.attributes.position.count
    normal.getNormalMatrix(mesh.matrixWorld)
    for (const name of names) {
      const from=g.attributes[name], to=attributes[name]
      for (let i=0;i<n;i++) {
        const at=(vertex+i)*to.size
        if (name==='position') point.fromBufferAttribute(from as THREE.BufferAttribute,i).applyMatrix4(mesh.matrixWorld).toArray(to.array,at)
        else if (name==='normal') point.fromBufferAttribute(from as THREE.BufferAttribute,i).applyNormalMatrix(normal).normalize().toArray(to.array,at)
        else for (let k=0;k<to.size;k++) to.array[at+k]=from.array[i*to.size+k]
      }
    }
    const m=g.index?g.index.count:n
    for (let i=0;i<m;i++) index[corner++]=vertex+(g.index?g.index.getX(i):i)
    vertex+=n
  }
  return {attributes,index}
}

/** Vertices with the same numbers in every attribute become one. */
function weld({attributes,index}:Soup):Soup {
  const names=Object.keys(attributes), n=attributes.position.array.length/3, to=new Int32Array(n), seen=new Map<string,number>()
  let kept=0
  for (let i=0;i<n;i++) {
    const key=names.map(name=>{ const {size,array}=attributes[name]; return Array.from(array.subarray(i*size,i*size+size)).join(',') }).join(';')
    let at=seen.get(key)
    if (at===undefined) seen.set(key,at=kept++)
    to[i]=at
  }
  const out:Soup['attributes']={}
  for (const name of names) {
    const {size,array}=attributes[name]
    out[name]={size,array:new Float32Array(kept*size)}
    for (let i=0;i<n;i++) out[name].array.set(array.subarray(i*size,i*size+size),to[i]*size)
  }
  return {attributes:out,index:index.map(i=>to[i])}
}

/** The triangles `index` of a soup, with the vertices they use. */
function only({attributes}:Soup,index:number[]):Soup {
  const to=new Map<number,number>(), used:number[]=[]
  for (const i of index) if (!to.has(i)) to.set(i,used.push(i)-1)
  const out:Soup['attributes']={}
  for (const [name,{size,array}] of Object.entries(attributes)) {
    out[name]={size,array:new Float32Array(used.length*size)}
    used.forEach((i,j)=>out[name].array.set(array.subarray(i*size,i*size+size),j*size))
  }
  return {attributes:out,index:Uint32Array.from(index,i=>to.get(i)!)}
}

/** How much an attribute counts against the position when two vertices are joined: normals and colours of a house are worth about a metre. */
const weights:Record<string,number>={normal:.5,color:.6,uv:.4,style:2}

/** Triangles of `soup` that remain when nothing moves by more than `error` metres: what is smaller than that disappears. */
export async function simplify(soup:Soup,error:number):Promise<Soup> {
  await MeshoptSimplifier.ready
  const welded=weld(soup), names=Object.keys(welded.attributes).filter(name=>name!=='position')
  const n=welded.attributes.position.array.length/3, stride=names.reduce((s,name)=>s+welded.attributes[name].size,0)
  const rows=new Float32Array(n*stride), weight:number[]=[]
  for (const name of names) for (let k=0;k<welded.attributes[name].size;k++) weight.push(weights[name]??1)
  for (let i=0;i<n;i++) {
    let at=i*stride
    for (const name of names) { const {size,array}=welded.attributes[name]; rows.set(array.subarray(i*size,i*size+size),at); at+=size }
  }
  const [indices]=MeshoptSimplifier.simplifyWithAttributes(welded.index,welded.attributes.position.array,3,rows,stride,weight,null,0,error,['ErrorAbsolute','Permissive','Prune'])
  // The indices are renumbered in place; `remap` says where each old vertex went.
  const [remap,count]=MeshoptSimplifier.compactMesh(indices), out:Soup['attributes']={}
  for (const [name,{size,array}] of Object.entries(welded.attributes)) {
    out[name]={size,array:new Float32Array(count*size)}
    for (let i=0;i<remap.length;i++) if (remap[i]!==0xffffffff) out[name].array.set(array.subarray(i*size,i*size+size),remap[i]*size)
  }
  return {attributes:out,index:indices}
}

const geometryOf=({attributes,index}:Soup)=>{
  const g=new THREE.BufferGeometry()
  for (const [name,{size,array}] of Object.entries(attributes)) g.setAttribute(name,new THREE.BufferAttribute(array,size))
  g.setIndex(new THREE.BufferAttribute(index,1))
  g.computeBoundingSphere()
  return g
}

// Mean of the photographs that repeat over a wall, in linear light: the build knows them only by name.
const pictures:Record<string,[number,number,number]>={masonry:[.126,.095,.06],'duomo-stone':[.352,.359,.375],soil:[.279,.228,.132]}
const means=new WeakMap<THREE.Texture,THREE.Color|null>()
function meanOf(map:THREE.Texture) {
  if (means.has(map)) return means.get(map)
  let found:THREE.Color|null=null
  const canvas=map.image as {width:number,height:number,getContext?:(kind:'2d')=>{getImageData(x:number,y:number,w:number,h:number):{data:ArrayLike<number>}}}|null
  // A picture that does not repeat is a drawing of its own: a façade, a sign.
  if (map.name in pictures) found=new THREE.Color(...pictures[map.name])
  else if (map.wrapS===THREE.RepeatWrapping && canvas?.getContext) {
    const {data}=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height), one=new THREE.Color(), n=data.length/4
    found=new THREE.Color(0,0,0)
    for (let i=0;i<data.length;i+=4) found.add(one.setRGB(data[i]/255,data[i+1]/255,data[i+2]/255,THREE.SRGBColorSpace))
    found.multiplyScalar(1/n)
  }
  means.set(map,found)
  return found
}

/**
 * Phones: what is left of a surface from some 400 m, its mean colour, with the large stains of a wall or without. One draw then takes all
 * the models of a square, whatever they are made of. Undefined for what must keep its look.
 */
function plainLook(mesh:THREE.Mesh):{look:'muri'|'lisci',tint:THREE.Color}|undefined {
  const m=mesh.material as THREE.MeshLambertMaterial, recipe=(m.userData?.recipe??[]) as [string,string][], [name,kind]=recipe[0]??[]
  if (!(m instanceof THREE.MeshLambertMaterial) || m.transparent || m.alphaTest || m.polygonOffset || recipe.length>1 || m.emissive.getHex()) return
  const tint=m.color.clone()
  if (name==='intemperie' && kind==='tiles') return {look:'muri',tint:tint.multiply(plainTile)}
  const share=name==='intemperie'?mean[kind as keyof typeof mean]:name==='lastroni'?1:name===undefined?1:undefined, photo=m.map?meanOf(m.map):white
  if (share===undefined || !photo) return
  return {look:name?'muri':'lisci',tint:tint.multiply(photo).multiplyScalar(share)}
}
// A closed model gives the shadow map the faces turned away from the sun, or flat roofs would shade themselves in stripes. A sheet gives both.
const white=new THREE.Color(1,1,1), plain=(solid:boolean)=>new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,shadowSide:solid?THREE.BackSide:null})
const looks={muri:{solid:weather(plain(true),'remote'),sheet:weather(plain(false),'remote')},lisci:{solid:plain(true),sheet:plain(false)}}
function plainly(mesh:THREE.Mesh,stained=false) {
  const {look,tint}=plainLook(mesh)!, {side,shadowSide}=mesh.material as THREE.Material, body=(shadowSide??side)===THREE.DoubleSide?'sheet':'solid', {position,normal,color}=mesh.geometry.attributes, n=position.count, own=(mesh.material as THREE.MeshLambertMaterial).vertexColors && color
  const colors=new Float32Array(3*n), rgb=tint.toArray()
  for (let i=0;i<n;i++) for (let k=0;k<3;k++) colors[3*i+k]=rgb[k]*(own?color.array[3*i+k]:1)
  const geometry=new THREE.BufferGeometry().setIndex(mesh.geometry.index)
  geometry.setAttribute('position',position)
  geometry.setAttribute('normal',normal)
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3))
  const made=new THREE.Mesh(geometry,looks[stained?'muri':look][body])
  made.matrixWorld.copy(mesh.matrixWorld)
  return Object.assign(made,{castShadow:mesh.castShadow,receiveShadow:mesh.receiveShadow,name:'Luoghi'})
}

/**
 * Meshes that show up close and the version for the distance of each square of `far` metres: from `reach` metres on, the versions of
 * a square are drawn instead of the full ones, which are in blocks of their own. The shadow map takes the version for the distance: its
 * error is under the pixel of the map. Squares under `few` triangles change sooner, and the meshes named in `except` stay as they are.
 */
export async function models(scene:THREE.Object3D,distance:Distance,few=0,except?:Set<string>) {
  const {mobile}=distance
  const squares=new Map<string,Part[]>()
  for (const part of free(scene)) {
    if (except?.has(part.mesh.name)) continue
    const c=part.box.getCenter(new THREE.Vector3()), key=Math.floor(c.x/far)+' '+Math.floor(c.z/far)
    if (!squares.has(key)) squares.set(key,[])
    squares.get(key)!.push(part)
  }
  const count=(parts:Part[])=>parts.reduce((n,{mesh})=>n+triangles(mesh.geometry),0)
  // A handful of small models costs more in draws than in triangles: they become one sooner, and in larger squares.
  const sparse=new Set<Part[]>()
  if (few) for (const [key,parts] of [...squares]) if (count(parts)<few) {
    const large=key.split(' ').map(v=>Math.floor(Number(v)/3)).join(' ')+' larghi'
    squares.delete(key)
    squares.set(large,[...squares.get(large)??[],...parts])
    sparse.add(squares.get(large)!)
  }
  const made:THREE.Mesh[]=[]
  for (const [,parts] of [...squares].sort(([a],[b])=>a<b?-1:1)) {
    const {error,reach}=sparse.has(parts)?{error:.2,reach:180}:distance
    const zone=new THREE.Box3()
    for (const {box} of parts) zone.union(box)
    const looks=new Map<string,Part[]>()
    const walls=new Map<THREE.Mesh,THREE.Mesh>()
    if (mobile) {
      const flat=parts.map(p=>p.mesh).filter(mesh=>plainLook(mesh)), smooth=flat.filter(mesh=>plainLook(mesh)!.look==='lisci')
      // A few smooth pieces among the walls take their stains: one draw less.
      const one=smooth.length<flat.length && smooth.reduce((n,mesh)=>n+triangles(mesh.geometry),0)<1500
      for (const mesh of flat) walls.set(mesh,plainly(mesh,one))
    }
    for (const part of parts) { const key=sameLook(walls.get(part.mesh)??part.mesh); if (!looks.has(key)) looks.set(key,[]); looks.get(key)!.push(part) }
    // In order of appearance: the keys hold the identifiers of textures, which change from one run to the next.
    for (const group of looks.values()) {
      const seen=group.map(({mesh})=>walls.get(mesh)??mesh), [first]=seen, whole=bake(seen), soup=await simplify(whole,error)
      for (const {mesh} of group) Object.assign(mesh.userData,{range:reach,zone})
      if (!soup.index.length) continue
      const distant=new THREE.Mesh(geometryOf(soup),first.material)
      Object.assign(distant,{name:first.name,castShadow:first.castShadow,receiveShadow:first.receiveShadow,renderOrder:first.renderOrder})
      distant.userData={beyond:reach,zone}
      // On phones the sharp map, around whoever walks, still takes the full ones: the simplified have lost what is under a metre.
      if (first.castShadow) {
        if (mobile) distant.userData.shadow='wide'
        for (const {mesh} of group) if (mobile) mesh.userData.shadow='sharp'; else mesh.castShadow=false
      }
      made.push(distant)
      // What is still heavy, the steps of a stadium for one, soon changes again.
      const rough=mobile && soup.index.length>heavy?await simplify(whole,2*error):soup
      if (rough.index.length<.6*soup.index.length) {
        const at=1.4*reach, farther=new THREE.Mesh(geometryOf(rough),first.material)
        Object.assign(farther,{name:first.name,receiveShadow:first.receiveShadow,renderOrder:first.renderOrder,userData:{beyond:at,zone}})
        distant.userData.range=at
        made.push(farther)
      }
    }
  }
  for (const mesh of made) scene.add(mesh)
  return made
}

/**
 * Phones: a texel of the wide shadow map is a metre, and it covers a square of 1.5 km. What shows only from nearby, railings, sills, lamps and
 * stones, would flicker in it, and every block that holds it would stay in memory. It casts in the sharp map alone, around whoever walks.
 * Where walls come with the small things (`Dettagli` holds gables and party walls too), their version for the distance takes the wide map.
 */
function lightShadows(scene:THREE.Scene) {
  // The districts at the edges show up to 400 m or more, houses included: only a mesh of its own may go farther than that and still be small.
  const small=600, group=350, closer:{name:string,at:number,zone:unknown}[]=[], farther:{mesh:THREE.Mesh,at:number,zone:unknown}[]=[]
  const visit=(o:THREE.Object3D,within:number)=>{
    const {range:own=Infinity,beyond,zone,shadow,solid}=o.userData as Condition&{zone?:THREE.Box3,shadow?:Casting,solid?:true}
    if (o instanceof THREE.Mesh && !shadow && !solid) {
      if (o.castShadow && (own<=small || within<=group)) {
        o.userData.shadow='sharp'
        closer.push({name:o.name,at:own,zone})
      } else if (!o.castShadow && beyond!==undefined && !(o instanceof THREE.InstancedMesh)) farther.push({mesh:o,at:beyond,zone})
    }
    for (const child of o.children) visit(child,Math.min(within,own))
  }
  visit(scene,Infinity)
  for (const {mesh,at,zone} of farther) if (closer.some(c=>c.name===mesh.name && c.at===at && c.zone===zone)) {
    mesh.castShadow=true
    mesh.userData.shadow='wide'
  }
}

/** What stands in the scene on its own, or in groups that only keep the parts of a model together. */
function loose(scene:THREE.Object3D):THREE.Object3D[] {
  const still=new THREE.Matrix4()
  return scene.children.flatMap(o=>o instanceof THREE.Group && o.userData.range===undefined && o.userData.beyond===undefined && o.matrixWorld.equals(still)?loose(o):[o])
}

type Horizon={from:number, to:number, at:number, side:number, error:number, houses?:number}
const horizons:Horizon[]=[{from:200,to:420,at:600,side:1500,error:.7},{from:0,to:1000,at:855,side:1500,error:.95},{from:700,to:1450,at:1500,side:2000,error:2,houses:0},
  {from:0,to:1000,at:2200,side:4500,error:2},{from:1500,to:2000,at:3300,side:4000,error:4,houses:180}]
/**
 * Phones: beyond `at` metres the versions for the distance of a square of `side` become one mesh, simplified again. The single ones
 * then leave the first block, which stays in memory, for blocks of their own. `houses` is the least area in square metres of the
 * blocks that stand for houses, which have levels of their own.
 */
async function gather(scene:THREE.Scene,{from,to,at,side,error,houses}:Horizon) {
  const groups=new Map<string,THREE.Mesh[]>(), centre=new THREE.Vector3()
  for (const o of loose(scene)) {
    const {range,beyond,zone}=o.userData as Condition&{zone?:THREE.Box3}
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || !(zone instanceof THREE.Box3) || range!==undefined || beyond===undefined || beyond<from || beyond>=to) continue
    const attributes=Object.values((o.geometry as THREE.BufferGeometry).attributes)
    // The ground has levels of its own.
    if ((o.userData.boxes!==undefined)!==(houses!==undefined) || !attributes.every(a=>a instanceof THREE.BufferAttribute && a.array instanceof Float32Array) || o.material.userData.recipe?.some(([name]:[string])=>name==='terreno')) continue
    zone.getCenter(centre)
    const boxes=o.userData.boxes!==undefined, look=boxes?'case':plainLook(o)?.look??o.name+sameLook(o)
    const key=[Math.floor(centre.x/side),Math.floor(centre.z/side),look].join('|')
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(o)
  }
  for (const meshes of groups.values()) {
    const [first]=meshes, zone=new THREE.Box3(), group=new THREE.Group(), boxes=meshes.flatMap(mesh=>mesh.userData.boxes as Box[]|undefined??[])
    if (meshes.length<2 && !boxes.length && triangles(first.geometry)<heavy/3) continue
    for (const mesh of meshes) zone.union(mesh.userData.zone)
    const seen=boxes.filter(({ring})=>Math.abs(signedArea(ring))>=(houses??0)), walls=!boxes.length?plainLook(first)?.look:undefined
    const far=boxes.length?horizon(seen,.75):await merged(walls?meshes.map(mesh=>plainly(mesh)):meshes,error)
    if (meshes.length<2 && !boxes.length && far.index!.count>.75*3*triangles(first.geometry)) continue
    group.userData={zone,range:at}
    group.add(...meshes)
    scene.add(group)
    if (!far.index!.count) continue
    const mesh=new THREE.Mesh(far,walls?looks[walls].solid:first.material)
    Object.assign(mesh,{name:first.name,receiveShadow:first.receiveShadow,renderOrder:first.renderOrder})
    mesh.userData={beyond:at,zone,...seen.length?{boxes:seen}:{}}
    scene.add(mesh)
  }
}
async function merged(meshes:THREE.Mesh[],error:number) {
  const soup=bake(meshes)
  return geometryOf(interpolable(meshes[0]) && soup.attributes.normal?await simplify(soup,error):soup)
}

/**
 * Phones: a long row of balconies is one mesh, near as a whole as soon as one end is. In cells of `side` metres, those farther than `near`
 * metres show a simplified version.
 */
const rows:Record<string,{side:number,near:number,error:number}>={details:{side:500/3,near:70,error:.12}}
async function thin(scene:THREE.Scene) {
  const found:THREE.Mesh[]=[]
  scene.traverse(o=>{ if (o instanceof THREE.Mesh && o.name in rows && o.userData.range<=460 && o.userData.beyond===undefined && triangles(o.geometry)>4000 && interpolable(o)) found.push(o) })
  for (const mesh of found) {
    // The cells are cut in the coordinates of the world.
    if (!mesh.parent!.matrixWorld.equals(new THREE.Matrix4())) continue
    const {side,near,error}=rows[mesh.name], whole=bake([mesh]), {position}=whole.attributes, cells=new Map<string,number[]>()
    for (let i=0;i<whole.index.length;i+=3) {
      const [x,z]=[0,2].map(k=>[0,1,2].reduce((sum,j)=>sum+position.array[3*whole.index[i+j]+k],0)/3), key=Math.floor(x/side)+' '+Math.floor(z/side)
      if (!cells.has(key)) cells.set(key,[])
      cells.get(key)!.push(whole.index[i],whole.index[i+1],whole.index[i+2])
    }
    const {zone=new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(position.array,3)),range,shadow}=mesh.userData, group=new THREE.Group()
    group.userData={zone,range}
    const put=(soup:Soup,data:object,castShadow:boolean)=>{
      const part=new THREE.Mesh(geometryOf(soup),mesh.material)
      Object.assign(part,{name:mesh.name,castShadow,receiveShadow:mesh.receiveShadow,renderOrder:mesh.renderOrder,userData:data})
      group.add(part)
    }
    for (const index of cells.values()) {
      const cell=only(whole,index), box=new THREE.Box3(), at=new THREE.Vector3()
      for (const i of cell.index) box.expandByPoint(at.fromArray(cell.attributes.position.array,3*i))
      put(cell,{zone:box,range:near,...shadow?{shadow}:{}},mesh.castShadow)
      const rough=await simplify(cell,error)
      if (rough.index.length) put(rough,{zone:box,beyond:near},false)
    }
    mesh.parent!.add(group)
    mesh.removeFromParent()
  }
}

/** The houses of a district: roofs and walls are as simple as they can be. */
const generic=new Set(['Tetti','Facciate','Terrazze','Muri','Prospetti'])

/** Called when the scene is complete, before `trim` and `compact`. */
export async function distant(scene:THREE.Scene,mobile:boolean) {
  await models(scene,settings(mobile))
  if (!mobile) return
  for (const district of scene.children) if (district instanceof THREE.Group && district.userData.range>settings(mobile).reach) await models(district,{...settings(mobile),error:.75},3000,generic)
  // What stands in many copies and has no threshold, brackets and globes of lamps for the most part: to where it is a pixel and a half wide.
  scene.updateMatrixWorld(true)
  for (const mesh of loose(scene)) {
    if (!(mesh instanceof THREE.InstancedMesh) || mesh.name==='Ponti' || mesh.userData.range!==undefined || mesh.userData.beyond!==undefined) continue
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
    mesh.computeBoundingBox()
    mesh.userData={zone:mesh.boundingBox!.clone().applyMatrix4(mesh.matrixWorld),range:Math.min(600,Math.max(150,330*mesh.geometry.boundingSphere!.radius))}
  }
  lightShadows(scene)
  await thin(scene)
  for (const level of horizons) await gather(scene,level)
}
