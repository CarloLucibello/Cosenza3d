import * as THREE from 'three'
import { cook } from '../ricette.ts'
import { keep } from '../materials.ts'
import { CASTS, LINES, materialTypes, RECEIVES, type BlockHeader, type Index, type MeshRecord, type TextureRecord, type Unpacked } from './formato.ts'
import type { Reply, Request } from './lettore.ts'
import { unpackPoses } from './posa.ts'
import { faded } from './sfuma.ts'

/** Reads the files of the city in a worker: blocks and tables decoded, or with `plain` just the bytes. `base` is an absolute address. */
export function reader(base:string) {
  const worker=new Worker(new URL('./lettore.ts',import.meta.url),{type:'module'})
  const waiting=new Map<number,{resolve:(v:never)=>void,reject:(e:Error)=>void}>()
  // `bytes` counts what has been downloaded: the page does not see the requests of a worker.
  const total={bytes:0}
  let last=0
  worker.onmessage=({data:{id,content,bytes,error}}:MessageEvent<Reply>)=>{
    const {resolve,reject}=waiting.get(id)!
    waiting.delete(id)
    total.bytes+=bytes ?? 0
    if (content) resolve(content as never)
    else reject(new Error(error))
  }
  worker.onerror=event=>{
    for (const {reject} of waiting.values()) reject(new Error('Lettura dei blocchi interrotta · '+event.message))
    waiting.clear()
  }
  const ask=<T>(file:string,plain?:true)=>new Promise<T>((resolve,reject)=>{
    const id=++last
    waiting.set(id,{resolve,reject})
    worker.postMessage({id,url:base+file,plain} satisfies Request)
  })
  return {total,read:<T extends object>(file:string)=>ask<Unpacked<T>>(file),plain:(file:string)=>ask<Uint8Array>(file,true)}
}
export type Read=<T extends object>(file:string)=>Promise<Unpacked<T>>

const kinds:Record<typeof materialTypes[number],new()=>THREE.Material>={MeshLambertMaterial:THREE.MeshLambertMaterial,MeshPhongMaterial:THREE.MeshPhongMaterial,
  MeshBasicMaterial:THREE.MeshBasicMaterial,LineBasicMaterial:THREE.LineBasicMaterial}

export async function readTextures(records:TextureRecord[],picture:(file:string)=>Promise<THREE.Texture>,painted:(file:string)=>Promise<THREE.Texture>) {
  return Promise.all(records.map(async ({picture:file,photo,file:canvas,raw,name,settings,repeat})=>{
    // The orthophotos arrive later: until then the ground has no colours.
    const texture=file?await picture(file):canvas?await painted(canvas)
      :raw?new THREE.DataTexture(Uint8Array.from(atob(raw.data),c=>c.charCodeAt(0)),raw.width,raw.height):new THREE.Texture()
    Object.assign(texture,settings)
    if (repeat) texture.repeat.set(...repeat)
    if (raw) texture.needsUpdate=true
    if (name) keep(name,texture)
    return photo?null:texture
  }))
}

export function readMaterials({materials}:Index,textures:(THREE.Texture|null)[],photo:(name:string)=>THREE.Texture,records:TextureRecord[]) {
  return materials.map(({type,params,maps,recipe})=>{
    const material=new kinds[type as keyof typeof kinds]() as unknown as THREE.Material & Record<string,unknown>
    for (const [key,value] of Object.entries(params)) {
      const own=material[key]
      if (own instanceof THREE.Color || own instanceof THREE.Vector2) own.fromArray(value as number[])
      else material[key]=value
    }
    for (const [slot,i] of Object.entries(maps)) material[slot]=textures[i]??photo(records[i].photo!)
    return recipe?cook(material,recipe):material
  })
}

type Data=THREE.BufferAttribute|THREE.InterleavedBuffer
// The renderer lets go of the numbers once the GPU has them.
const once=<T extends Data>(data:T)=>{ data.onUpload(()=>{ (data as {array:unknown}).array=null }); return data }

function attributesOf({streams}:Unpacked<BlockHeader>,at:Record<string,number>,count:number) {
  const made:Record<string,THREE.BufferAttribute|THREE.InterleavedBufferAttribute>={}
  for (const [id,first] of Object.entries(at)) {
    const [name,bytes]=id.split(':'), stream=streams[id], per=Number(bytes)/stream.BYTES_PER_ELEMENT, array=stream.subarray(first*per,(first+count)*per)
    if (stream instanceof Float32Array || id==='bay:12' || id==='uv:4') made[name]=once(new THREE.BufferAttribute(array,per))
    else {
      const data=once(new THREE.InterleavedBuffer(array,per))
      made[name]=new THREE.InterleavedBufferAttribute(data,3,0,true)
      if (name==='position') made.fine=new THREE.InterleavedBufferAttribute(data,2,2,true)
      if (name==='color' && !('bay:12' in at)) made.lit=new THREE.InterleavedBufferAttribute(data,1,3,true)
      if (name==='color' && 'bay:12' in at) made.wallHi=new THREE.InterleavedBufferAttribute(data,1,3,false)
    }
  }
  return made
}

export type Common=THREE.BufferGeometry[]

/** The meshes of a block, in the order of its header, hidden. */
export function build(block:Unpacked<BlockHeader>,materials:Map<string,THREE.Material>,common:Common) {
  const {header:{materials:used,geometries,meshes,common:models=[]},streams}=block, shared=new Map<string,ReturnType<typeof attributesOf>>()
  const shape=({geometry:g,index:[id,first,count]}:Pick<MeshRecord,'geometry'|'index'>)=>{
    const {at,count:vertices,sphere}=geometries[g], key=JSON.stringify(at), geometry=new THREE.BufferGeometry()
    if (!shared.has(key)) shared.set(key,attributesOf(block,at,vertices))
    for (const [name,a] of Object.entries(shared.get(key)!)) geometry.setAttribute(name,a)
    geometry.setIndex(once(new THREE.BufferAttribute(streams[id].subarray(first,first+count),1)))
    geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(...sphere),sphere[3])
    return geometry
  }
  common.push(...models.map(shape))
  return meshes.map(record=>{
    const {name,material:m,matrix,flags,order,instances:group}=record, geometry=record.shared?common[record.geometry]:shape(record), material=materials.get(used[m])!
    let mesh:THREE.Mesh|THREE.LineSegments
    if (group) {
      const many=new THREE.InstancedMesh(geometry,material,0), {count,at,pose,tint,sphere,box}=group
      many.count=count
      const matrices=pose?unpackPoses((streams['long:36'] as Int32Array).subarray(9*at,9*(at+count)),count):streams['instances:64'].subarray(16*at,16*(at+count))
      many.instanceMatrix=once(new THREE.InstancedBufferAttribute(matrices as Float32Array,16))
      if (tint!==undefined) many.instanceColor=once(new THREE.InstancedBufferAttribute(streams['tints:12'].subarray(3*tint,3*(tint+count)),3))
      many.boundingSphere=new THREE.Sphere(new THREE.Vector3(...sphere),sphere[3])
      many.boundingBox=new THREE.Box3(new THREE.Vector3(...box),new THREE.Vector3(...box.slice(3)))
      mesh=many
    } else mesh=flags&LINES?new THREE.LineSegments(geometry,material):new THREE.Mesh(geometry,material)
    if (name) mesh.name=name
    mesh.castShadow=!!(flags&CASTS)
    mesh.receiveShadow=!!(flags&RECEIVES)
    mesh.renderOrder=order??0
    if (matrix.length===4) mesh.matrix.makeScale(matrix[3],matrix[3],matrix[3]).setPosition(matrix[0],matrix[1],matrix[2])
    else mesh.matrix.fromArray(matrix)
    mesh.matrixAutoUpdate=false
    mesh.matrixWorld.copy(mesh.matrix)
    mesh.visible=false
    return mesh
  })
}

/** The lamps of the city. How many they are is written in the programs: they go in the scene before those are compiled. */
export const readLights=({lights}:Index)=>lights.map(({color,intensity,distance,decay,at})=>{
  const light=new THREE.PointLight(new THREE.Color(...color as [number,number,number]),intensity,distance,decay)
  light.position.set(...at as [number,number,number])
  return light
})

/** A mesh that draws nothing for each way of drawing the city, to compile the programs before the blocks arrive. */
export function samples({programs}:Index,materials:THREE.Material[]) {
  const group=new THREE.Group()
  for (const {material,attributes,instanced,tinted,shaded,casts,fade} of programs) {
    const geometry=new THREE.BufferGeometry()
    for (const [name,size] of attributes) {
      if (name==='bay') {
        geometry.setAttribute('bay',new THREE.BufferAttribute(new Uint32Array(9),3))
        geometry.setAttribute('wallHi',new THREE.BufferAttribute(new Uint8Array(3),1))
      } else geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(3*size),size))
    }
    const mesh=instanced?new THREE.InstancedMesh(geometry,materials[material],1):materials[material].type.startsWith('Line')?new THREE.LineSegments(geometry,materials[material]):new THREE.Mesh(geometry,materials[material])
    if (tinted) (mesh as THREE.InstancedMesh).instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(3),3)
    mesh.receiveShadow=!!shaded
    mesh.castShadow=!!casts
    mesh.frustumCulled=false
    group.add(mesh)
    if (fade) {
      const copy=mesh.clone()
      copy.material=faded(materials[material]).material
      group.add(copy)
    }
  }
  return group
}
