import { MeshoptSimplifier } from 'meshoptimizer'
import * as THREE from 'three'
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

/** Meshes of the scene that no distance conditions: models of places, paving, doors… */
function free(scene:THREE.Scene) {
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

/**
 * Meshes that show up close and the version for the distance of each square of `far` metres: from `reach` metres on, the versions of
 * a square are drawn instead of the full ones, which are in blocks of their own. The shadow map takes the version for the distance: its
 * error is under the pixel of the map.
 */
export async function models(scene:THREE.Scene,{error,reach}:Distance) {
  const squares=new Map<string,Part[]>()
  for (const part of free(scene)) {
    const c=part.box.getCenter(new THREE.Vector3()), key=Math.floor(c.x/far)+' '+Math.floor(c.z/far)
    if (!squares.has(key)) squares.set(key,[])
    squares.get(key)!.push(part)
  }
  const made:THREE.Mesh[]=[]
  for (const [,parts] of [...squares].sort(([a],[b])=>a<b?-1:1)) {
    const zone=new THREE.Box3()
    for (const {box} of parts) zone.union(box)
    const looks=new Map<string,Part[]>()
    for (const part of parts) { const key=sameLook(part.mesh); if (!looks.has(key)) looks.set(key,[]); looks.get(key)!.push(part) }
    // In order of appearance: the keys hold the identifiers of textures, which change from one run to the next.
    for (const group of looks.values()) {
      const [{mesh:first}]=group, soup=await simplify(bake(group.map(p=>p.mesh)),error)
      for (const {mesh} of group) Object.assign(mesh.userData,{range:reach,zone})
      if (!soup.index.length) continue
      const distant=new THREE.Mesh(geometryOf(soup),first.material)
      Object.assign(distant,{name:first.name,castShadow:first.castShadow,receiveShadow:first.receiveShadow,renderOrder:first.renderOrder})
      distant.userData={beyond:reach,zone}
      if (first.castShadow) for (const {mesh} of group) mesh.castShadow=false
      made.push(distant)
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
      } else if (!o.castShadow && beyond!==undefined) farther.push({mesh:o,at:beyond,zone})
    }
    for (const child of o.children) visit(child,Math.min(within,own))
  }
  visit(scene,Infinity)
  for (const {mesh,at,zone} of farther) if (closer.some(c=>c.name===mesh.name && c.at===at && c.zone===zone)) {
    mesh.castShadow=true
    mesh.userData.shadow='wide'
  }
}

/** Called when the scene is complete, before `trim` and `compact`. */
export async function distant(scene:THREE.Scene,mobile:boolean) {
  await models(scene,settings(mobile))
  if (mobile) lightShadows(scene)
}
