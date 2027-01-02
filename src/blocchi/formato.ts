import type { Recipe } from '../ricette.ts'
import { decode, encode, type Kind } from './codice.ts'
import type { Region } from './settore.ts'

/**
 * The city prepared by the build. An index in JSON lists materials, textures, blocks and gates; every block is a file with the meshes
 * of one square, at one level of detail. The game keeps in memory the first block, which holds what is visible from everywhere and the
 * models repeated all over the city, and the blocks around the player.
 */
export type Index={
  textures:TextureRecord[]
  pages?:PageRecord[]
  materials:MaterialRecord[]
  /** One example for each way of drawing, so that all the programs can be compiled at the start. */
  programs:ProgramRecord[]
  blocks:BlockRecord[]
  gates:Gate[]
  lights:LightRecord[]
  /** Other files, by role. */
  files:Record<string,string>
  regions?:{
    collisions:Region
    trees:Region
    treeCount:number
    streets:Region
  }
  orthophotos?:Record<string,string>
}

/** A local colour map replaces the small texture in the same UV space. Only the nearby users ask for it. */
export type PageRecord={
  file:string, width:number, height:number, texture:number
  users:{block:number,box:number[]}[]
}

/** `picture` is a file of public/data, `photo` an orthophoto, `file` an image painted by the build, `raw` a few pixels in base64. */
export type TextureRecord={
  picture?:string, photo?:string, file?:string, raw?:{width:number,height:number,data:string}
  /** The name by which shaders ask for it. */
  name?:string
  settings:Record<string,unknown>, repeat?:[number,number]
}

export const materialTypes=['MeshLambertMaterial','MeshPhongMaterial','MeshBasicMaterial','LineBasicMaterial'] as const
/** `id` depends on the content. `maps` gives the texture of each slot (`map`, `normalMap`…); `params` are the properties that differ from the defaults of the class. */
export type MaterialRecord={id:string, type:string, params:Record<string,unknown>, maps:Record<string,number>, recipe?:Recipe}

export type ProgramRecord={material:number, attributes:[name:string,size:number][], instanced?:true, tinted?:true, shaded?:true, casts?:true, fade?:true}

/** A lamp that shines all the time: colour, place in the world, and how far and how fast its light falls. */
export type LightRecord={color:number[], intensity:number, distance:number, decay:number, at:number[]}

/** `bytes` once in memory. `box` holds the meshes, `cast` says that their shadows are needed in the whole lit area. */
export type BlockRecord={file:string, bytes:number, box:number[], cast?:true, reach?:Reach}

/** Metres before a block shows where it is asked for, and beyond which it is dropped. */
export type Reach={ask:number, drop:number}

/**
 * A distance from a box, or from a sphere, where one version of an object gives way to another. Closer than `at` the near side
 * shows, as soon as `blocks` are loaded; until then, and farther away, the far side does.
 */
export type Gate={zone:number[], at:number, blocks:number[]}

export const gateKey=({zone,at}:Pick<Gate,'zone'|'at'>)=>[at,...zone].join()

/** Numbers of one kind, for all the meshes of a block: name and bytes for each element, how many elements, how many bytes once encoded. */
export type Stream=[id:string,count:number,length:number]

export type GeometryRecord={
  /** For each attribute, as name:bytes, the first vertex in its stream. */
  at:Record<string,number>
  count:number
  /** Bounding sphere in the coordinates of the vertices. */
  sphere:number[]
}
export type MeshRecord={
  name?:string
  /** Place in the lists of the block. Among the gates, near a gate is positive and far from it negative; numbers start from one. */
  material:number, gates:number[]
  /** Index of the geometry, or with `shared` of the model in `common` of the first block. */
  geometry:number, shared?:true
  /** The stream of the triangles, the first index and how many. */
  index:[id:string,first:number,count:number]
  /** Position and scale, or the 16 numbers of a matrix. */
  matrix:number[]
  /** Flags: 1 casts, 2 receives, 4 lines, 8 only for the shadow map, 16 casts only in the sharp map around the camera, 32 only in the wide one. */
  flags:number
  order?:number
  /** Bounds in world coordinates. Older blocks have them only for shadow casters. */
  box?:number[]
  /** With `pose`, `at` is a place in the stream of poses (`long:36`, see posa.ts), not of matrices. */
  instances?:{count:number, at:number, pose?:true, tint?:number, sphere:number[], box:number[]}
}
/**
 * Materials by id and gates by `gateKey`, not by their number in the index: a block stays the same when others change. `common`, in the
 * first block, are the models that other blocks repeat: `shared` meshes count them.
 */
export type BlockHeader={materials:string[], gates:string[], geometries:GeometryRecord[], meshes:MeshRecord[], common?:Pick<MeshRecord,'geometry'|'index'>[]}

export const CASTS=1, RECEIVES=2, LINES=4, ONLY_SHADOW=8, SHARP_ONLY=16, WIDE_ONLY=32
/** `userData.shadow` of a mesh that casts in one of the two maps. */
export type Casting='sharp'|'wide'|undefined

type Numbers=Float32Array|Int32Array|Uint32Array|Uint16Array|Int8Array|Uint8Array
/** How the elements of a stream are encoded, and the array they become. */
export function layout(id:string):{channels:number, kind:Kind, make:(length:number)=>Numbers} {
  const [name,bytes]=id.split(':'), size=Number(bytes)
  if (name==='index' || name==='line') return {channels:1,kind:'index',make:size===4?n=>new Uint32Array(n):n=>new Uint16Array(n)}
  if (id==='position:8') return {channels:4,kind:'short',make:n=>new Uint16Array(n)}
  if (id==='bay:12') return {channels:3,kind:'long',make:n=>new Uint32Array(n)}
  if (id==='uv:4') return {channels:2,kind:'short',make:n=>new Uint16Array(n)}
  if (id==='normal:4') return {channels:4,kind:'byte',make:n=>new Int8Array(n)}
  if (id==='color:4') return {channels:4,kind:'byte',make:n=>new Uint8Array(n)}
  if (name==='long') return {channels:size/4,kind:'long',make:n=>new Int32Array(n)}
  return {channels:size/4,kind:'float',make:n=>new Float32Array(n)}
}

// A file is: length of the header, header in JSON padded to 4 bytes, streams. All of it goes through gzip.
export function pack(header:object,streams:Map<string,{numbers:ArrayLike<number>,starts?:number[]}>) {
  const list:Stream[]=[], parts:Uint8Array[]=[]
  for (const [id,{numbers,starts}] of streams) {
    const {channels,kind}=layout(id), part=encode(numbers,channels,kind,starts)
    list.push([id,numbers.length/channels,part.length])
    parts.push(part)
  }
  const head=new TextEncoder().encode(JSON.stringify({...header,streams:list})), out=new Uint8Array(4+head.length+parts.reduce((n,p)=>n+p.length,0))
  new DataView(out.buffer).setUint32(0,head.length,true)
  out.set(head,4)
  parts.reduce((at,part)=>{ out.set(part,at); return at+part.length },4+head.length)
  return out
}
export type Unpacked<T extends object>={header:T, streams:Record<string,Numbers>}
/** `starts` finds in the header where the lists of a stream of indices begin. */
export function unpack<T extends object>(bytes:Uint8Array,starts?:(header:T,id:string)=>number[]):Unpacked<T> {
  const length=new DataView(bytes.buffer,bytes.byteOffset).getUint32(0,true), streams:Record<string,Numbers>={}
  const header=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+length))) as T & {streams:Stream[]}
  let at=4+length
  for (const [id,count,size] of header.streams) {
    const {channels,kind,make}=layout(id)
    streams[id]=decode(bytes.subarray(at,at+=size),count,channels,kind,make(count*channels),kind==='index'?starts?.(header,id):undefined) as Numbers
  }
  return {header,streams}
}
/** Where the triangles of each mesh of a block begin. Meshes with the same triangles share them. */
export const beginnings=({meshes,common}:BlockHeader,id:string)=>
  [...new Set([...meshes,...common??[]].filter(m=>m.index[0]===id).map(m=>m.index[1]))].sort((a,b)=>a-b)
