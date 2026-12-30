import { MeshoptEncoder } from 'meshoptimizer'
import * as THREE from 'three'
import { uniformNames, uniformValues } from '../ricette.ts'
import { firstEqual } from './codice.ts'
import { packPoses } from './posa.ts'
import { CASTS, gateKey, layout, materialTypes, LINES, ONLY_SHADOW, pack, RECEIVES, SHARP_ONLY, WIDE_ONLY, type BlockHeader, type BlockRecord, type Gate, type Casting, type GeometryRecord, type Index, type MaterialRecord, type MeshRecord, type ProgramRecord, type Reach, type TextureRecord } from './formato.ts'

type Painted=(texture:THREE.Texture)=>{bytes:Uint8Array,extension:string}
type Detail=(texture:THREE.Texture)=>Promise<{bytes:Uint8Array,preview:Uint8Array,width:number,height:number}>
type Condition={zone:THREE.Box3|THREE.Sphere, from:number, to:number}
type Drawn=THREE.Mesh|THREE.LineSegments
type Entry={mesh:Drawn, gates:number[], hidden:boolean, key:string, indices:Uint32Array, reach?:Reach}

const photographs=new Set(['city','corso','collegamento','nord','est','rende','ovest','valley'])
// Squares of 250 m for what shows up close, larger ones for what shows from far away.
const side=(reach:number)=>reach<=500?250:reach<=1000?500:1000
const round=(v:number,k=1000)=>Math.round(v*k)/k

export async function writeBlocks(scene:THREE.Scene,paint:Painted,detail?:Detail) {
  await MeshoptEncoder.ready
  scene.updateMatrixWorld(true)
  const files=new Map<string,Uint8Array>(), index:Index={textures:[],materials:[],programs:[],blocks:[],gates:[],lights:[],files:{}}
  const materials=catalogue(index,files,paint)
  const pages=new Map<number,{source:THREE.Texture,users:Map<number,THREE.Box3>}>()

  const gates=new Map<string,number>(), far=new Map<number,boolean>()
  function gate(zone:THREE.Box3|THREE.Sphere,at:number) {
    const numbers=(zone instanceof THREE.Sphere?[...zone.center,zone.radius]:[...zone.min,...zone.max]).map(v=>round(v,100)), key=gateKey({zone:numbers,at})
    if (!gates.has(key)) gates.set(key,index.gates.push({zone:numbers,at,blocks:[]})-1)
    return gates.get(key)!
  }

  const found:{mesh:Drawn,conditions:Condition[]}[]=[]
  const visit=(o:THREE.Object3D,above:Condition[])=>{
    const {range:to=Infinity,beyond:from=-Infinity,zone}=o.userData as {range?:number,beyond?:number,zone?:Condition['zone']}
    const drawn=o instanceof THREE.Mesh || o instanceof THREE.LineSegments
    const own=to<Infinity || from>-Infinity?[{zone:zone??(drawn?ball(o):undefined)!,from,to}]:[]
    const conditions=[...above,...own]
    if (drawn) found.push({mesh:o,conditions})
    else if (o instanceof THREE.PointLight && !o.castShadow && !conditions.length) {
      const {color,intensity,distance,decay}=o
      index.lights.push({color:color.toArray(),intensity,distance,decay,at:o.getWorldPosition(new THREE.Vector3()).toArray().map(v=>round(v))})
    } else if (!(o instanceof THREE.Group || o instanceof THREE.Scene) && o.type!=='Object3D') throw new Error('Oggetto che un blocco non contiene · '+o.type+' '+o.name)
    for (const child of o.children) visit(child,conditions)
  }
  visit(scene,[])

  // Near a gate is positive, far from it negative; numbers start from one.
  const sided=found.map(({mesh,conditions})=>{
    const hidden=conditions.some(c=>c.from===Infinity)
    const sides=hidden?[]:conditions.flatMap(({zone,from,to})=>[...to<Infinity?[gate(zone,to)+1]:[],...from>-Infinity?[-gate(zone,from)-1]:[]])
    for (const s of sides) if (s<0) far.set(-s-1,far.get(-s-1) || mesh.castShadow)
    return {mesh,conditions,hidden,sides}
  })
  const users=new Map<THREE.BufferGeometry,Set<string>>(), named=new Set<string>()
  const entries=sided.map(({mesh,hidden,sides}):Entry=>{
    const near=sides.filter(s=>s>0).map(s=>s-1), tight=near.sort((a,b)=>index.gates[a].at-index.gates[b].at)[0]
    const reach=mesh.userData.reach as Reach|undefined
    let key='0'
    // What only the wide shadow map draws is needed where the light is.
    if (hidden && mesh.userData.shadow==='wide') {
      const [x,,z]=ball(mesh).center.toArray()
      key=['ombra',Math.floor(x/1000),Math.floor(z/1000),'s'].join(' ')
    }
    if (tight!==undefined && !hidden) {
      const {zone,at}=index.gates[tight], [x,z]=zone.length===4?[zone[0],zone[2]]:[(zone[0]+zone[3])/2,(zone[2]+zone[5])/2], s=(mesh.userData.square as number|undefined)??side(at)
      // Without a version for the distance that casts, the shadow map needs this one wherever it reaches.
      const needed=mesh.castShadow && mesh.userData.shadow!=='sharp' && far.get(tight)===false
      // Meshes that draw from the same vertices ask for the same block by name.
      const {block,square}=mesh.userData as {block?:string,square?:number}
      key=block??[at,Math.floor(x/s),Math.floor(z/s),...reach?[reach.ask,reach.drop]:[],...square?['q'+s]:[],needed?'s':''].join(' ')
      if (block && needed) named.add(block)
    }
    if (mesh instanceof THREE.InstancedMesh) {
      if (!users.has(mesh.geometry)) users.set(mesh.geometry,new Set())
      users.get(mesh.geometry)!.add(key)
    }
    return {mesh,gates:sides,hidden,key,indices:corners(mesh.geometry),reach}
  }).filter(({mesh,indices})=>indices.length && (!(mesh instanceof THREE.InstancedMesh) || mesh.count))

  const blocks=new Map<string,Entry[]>([['0',[]]])
  for (const entry of entries) {
    const list=blocks.get(entry.key)
    if (list) list.push(entry)
    else blocks.set(entry.key,[entry])
  }
  const order=[...blocks].sort(([a],[b])=>a==='0'?-1:b==='0'?1:a<b?-1:1)
  const common=new Map<THREE.BufferGeometry,number>()
  const programs=new Map<string,ProgramRecord>()
  for (const [number,[key,list]] of order.entries()) {
    const block=new Block()
    if (!number) for (const [geometry,keys] of users) if (keys.size>2) {
      const [model]=block.add([{mesh:entries.find(e=>e.mesh.geometry===geometry)!.mesh,indices:corners(geometry)}])
      common.set(geometry,(block.header.common??=[]).push(model)-1)
    }
    const box=new THREE.Box3()
    // Meshes that pick from the same vertices share them.
    const families=new Map<THREE.BufferAttribute|THREE.InterleavedBufferAttribute,Entry[]>()
    for (const entry of list) {
      if (common.has(entry.mesh.geometry)) continue
      const {position}=entry.mesh.geometry.attributes
      if (families.has(position)) families.get(position)!.push(entry)
      else families.set(position,[entry])
    }
    const placed=new Map<Entry,Pick<MeshRecord,'geometry'|'index'>>()
    for (const family of families.values()) block.add(family).forEach((p,i)=>placed.set(family[i],p))
    for (const entry of list) {
      const {mesh}=entry, shared=common.get(mesh.geometry), record=materials(mesh.material as THREE.Material)
      const bounds=mesh instanceof THREE.InstancedMesh?mesh.boundingBox??(mesh.computeBoundingBox(),mesh.boundingBox!):extent(mesh,entry.indices)
      const world=bounds.clone().applyMatrix4(mesh.matrixWorld)
      box.union(world)
      const map=(mesh.material as THREE.MeshLambertMaterial).map
      if (detail && map?.userData.local && !entry.hidden && !entry.gates.some(s=>s<0)) {
        const texture=index.materials[record].maps.map
        if (!pages.has(texture)) pages.set(texture,{source:map,users:new Map()})
        const {users}=pages.get(texture)!
        if (!users.has(number)) users.set(number,new THREE.Box3())
        users.get(number)!.union(world)
      }
      if (Object.hasOwn(mesh,'onBeforeRender')) throw new Error('Funzione che non si può scrivere in un blocco · '+mesh.name)
      if (![...world.min,...world.max].every(Number.isFinite)) throw new Error('Coordinate non valide · '+(mesh.name || JSON.stringify(index.materials[record].recipe)))
      const made:MeshRecord={...(shared===undefined?placed.get(entry)!:{geometry:shared,shared:true as const,index:['',0,0] as MeshRecord['index']}),name:mesh.name||undefined,material:record,matrix:transform(mesh.matrixWorld),gates:entry.gates,
        flags:(mesh.castShadow?CASTS:0)|(mesh.receiveShadow?RECEIVES:0)|(mesh instanceof THREE.LineSegments?LINES:0)|(entry.hidden?ONLY_SHADOW:0)|casting(mesh),
        order:mesh.renderOrder||undefined,box:mesh.castShadow?[...world.min,...world.max].map(v=>round(v,100)):undefined}
      if (mesh instanceof THREE.InstancedMesh) {
        const sphere=mesh.boundingSphere??(mesh.computeBoundingSphere(),mesh.boundingSphere!)
        const matrices=(mesh.instanceMatrix.array as Float32Array).subarray(0,16*mesh.count), poses=packPoses(matrices,mesh.count)
        // Colours to a thousandth: the eye does not tell, and the numbers repeat more.
        const tints=mesh.instanceColor&&Float32Array.from(mesh.instanceColor.array,v=>Math.round(v*1024)/1024)
        made.instances={count:mesh.count,at:poses?block.stream('long:36',poses):block.stream('instances:64',matrices),pose:poses?true:undefined,
          tint:tints?block.stream('tints:12',tints):undefined,
          sphere:[...sphere.center,sphere.radius].map(v=>round(v,100)),box:[...bounds.min,...bounds.max].map(v=>round(v,100))}
      }
      block.header.meshes.push({...made,material:block.place('materials',index.materials[record].id),
        gates:entry.gates.map(s=>Math.sign(s)*(1+block.place('gates',gateKey(index.gates[Math.abs(s)-1]))))})
      const program:ProgramRecord={material:record,attributes:Object.entries(mesh.geometry.attributes).filter(([name])=>name!=='fine').map(([name,a]):[string,number]=>[name,(a as THREE.BufferAttribute).itemSize]).sort(),
        instanced:mesh instanceof THREE.InstancedMesh || undefined,tinted:mesh instanceof THREE.InstancedMesh && !!mesh.instanceColor || undefined,shaded:mesh.receiveShadow || undefined,casts:mesh.castShadow || undefined}
      const key=JSON.stringify({...program,material:{...index.materials[record],params:{...index.materials[record].params,color:0},maps:Object.keys(index.materials[record].maps)}})
      if (programs.get(key)?.fade || entry.gates.length) program.fade=true
      programs.set(key,program)
      for (const s of entry.gates) if (s>0 && !index.gates[s-1].blocks.includes(number) && tightest(entry.gates,index.gates)===s-1) index.gates[s-1].blocks.push(number)
    }
    const bytes=block.bytes(), file='blocco-'+digest(bytes)+'.bin'
    files.set(file,bytes)
    index.blocks.push({file,bytes:block.size,box:box.isEmpty()?[]:[...box.min,...box.max].map(v=>round(v,10)),cast:key.endsWith('s') || named.has(key) || undefined,
      reach:list[0]?.reach} satisfies BlockRecord)
  }
  index.programs=[...programs.values()]
  for (const value of uniformValues()) if (value instanceof THREE.Texture) materials.texture(value)
  for (const [texture,{source,users}] of pages) {
    const {bytes,preview,width,height}=await detail!(source), file='pagina-'+digest(bytes)+'.ktx2'
    const fallback=index.textures[texture]
    if (fallback.file && !index.textures.some(t=>t!==fallback && t.file===fallback.file)) files.delete(fallback.file)
    delete fallback.picture
    fallback.file='tela-'+digest(preview)+'.webp'
    files.set(fallback.file,preview)
    files.set(file,bytes)
    ;(index.pages??=[]).push({file,width,height,texture,users:[...users].map(([block,b])=>({block,box:[...b.min,...b.max].map(v=>round(v,10))}))})
  }
  return {index,files}
}

/**
 * Rounds positions and texture coordinates to what the eye can tell apart from where they are seen: digits below that only make
 * the files longer. Call it before compact().
 */
export function trim(scene:THREE.Scene) {
  const nearest=new Map<THREE.BufferAttribute,number>()
  const visit=(o:THREE.Object3D,from:number)=>{
    from=Math.max(from,o.userData.beyond??0)
    if (o instanceof THREE.Mesh) for (const name of ['position','uv']) {
      const a=o.geometry.attributes[name]
      if (a instanceof THREE.BufferAttribute && a.array instanceof Float32Array) nearest.set(a,Math.min(from,nearest.get(a)??Infinity))
    }
    for (const child of o.children) visit(child,from)
  }
  visit(scene,0)
  for (const [a,from] of nearest) {
    const steps=a.itemSize===3?from<100?1024:from<200?256:64:from<100?8192:2048
    for (let i=0;i<a.array.length;i++) a.array[i]=Math.round(a.array[i]*steps)/steps
  }
}

const casting=(mesh:Drawn)=>{ const only=mesh.userData.shadow as Casting; return mesh.castShadow && only?only==='sharp'?SHARP_ONLY:WIDE_ONLY:0 }
const tightest=(sides:number[],gates:Gate[])=>sides.filter(s=>s>0).map(s=>s-1).sort((a,b)=>gates[a].at-gates[b].at)[0]

/** A name that changes with the content, so that a cache never mixes two versions. */
export function digest(bytes:Uint8Array) {
  let a=0x811c9dc5, b=0x1000193
  for (const v of bytes) {
    a=Math.imul(a^v,0x01000193)
    b=Math.imul(b^v,0x5bd1e995)^(b>>>15)
  }
  return (a>>>0).toString(36).padStart(7,'0')+(b>>>0).toString(36).padStart(7,'0')
}

function ball(o:Drawn) {
  if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
  return o.geometry.boundingSphere!.clone().applyMatrix4(o.matrixWorld)
}

function corners({index,drawRange,attributes}:THREE.BufferGeometry) {
  const count=index?.count ?? attributes.position.count, end=Math.min(count,drawRange.start+drawRange.count)
  return Uint32Array.from({length:end-drawRange.start},(_,i)=>index?index.getX(drawRange.start+i):drawRange.start+i)
}

function extent({geometry:{attributes:{position}}}:Drawn,indices:Uint32Array) {
  const box=new THREE.Box3(), p=new THREE.Vector3()
  for (const i of indices) box.expandByPoint(p.fromBufferAttribute(position,i))
  return box
}

function transform(m:THREE.Matrix4) {
  const e=m.elements, s=e[0]
  const plain=[1,2,3,4,6,7,8,9,11].every(i=>e[i]===0) && e[5]===s && e[10]===s
  return plain?[e[12],e[13],e[14],s]:[...e]
}

/** The vertices and indices of a block, piled by kind. */
class Block {
  header:BlockHeader={materials:[],gates:[],geometries:[],meshes:[]}
  /** Once in memory. */
  size=0
  private piles=new Map<string,{length:number,parts:ArrayLike<number>[],starts:number[]}>()

  /** Where a name is in a list of the block, added if it is new. */
  place(list:'materials'|'gates',name:string) {
    const at=this.header[list].indexOf(name)
    return at<0?this.header[list].push(name)-1:at
  }

  /** Adds numbers to a stream and says from which element they start. */
  stream(id:string,numbers:ArrayLike<number>) {
    if (!this.piles.has(id)) this.piles.set(id,{length:0,parts:[],starts:[]})
    const pile=this.piles.get(id)!, at=pile.length/layout(id).channels
    pile.parts.push(numbers)
    pile.length+=numbers.length
    pile.starts.push(at)
    return at
  }

  /** Stores the vertices that some meshes over the same attributes use, and the triangles of each. */
  add(family:{mesh:Drawn,indices:Uint32Array}[]) {
    const [{mesh}]=family, columns=Object.entries(mesh.geometry.attributes).filter(([name])=>name!=='fine').map(([name,a])=>({name,...raw(name,a)}))
    // The vertices in use, in order of appearance, and among them the different ones.
    const slot=new Int32Array(mesh.geometry.attributes.position.count).fill(-1), used:number[]=[]
    for (const {indices} of family) for (const i of indices) if (slot[i]<0) slot[i]=used.push(i)-1
    const width=columns.reduce((n,{per})=>n+per,0), rows=new Uint32Array(used.length*width)
    used.forEach((i,j)=>{ let to=j*width; for (const {words,per} of columns) for (let k=0;k<per;k++) rows[to++]=words[i*per+k] })
    const same=firstEqual(rows,width), number=new Uint32Array(used.length), kept:number[]=[]
    same.forEach((other,j)=>{ if (other===j) number[j]=kept.push(used[j])-1 })
    const vertex=(i:number)=>number[same[slot[i]]]
    const lists=family.map(({mesh,indices})=>{
      const list=indices.map(vertex)
      // The order counts only for what is transparent.
      if (mesh instanceof THREE.LineSegments || (mesh.material as THREE.Material).transparent) return list
      const [remap]=MeshoptEncoder.reorderMesh(list,true,true), back=new Uint32Array(kept.length)
      remap.forEach((to,from)=>{ if (to!==0xffffffff) back[to]=from })
      return list.map(i=>back[i])
    })
    const rank=new Int32Array(kept.length).fill(-1), sorted:number[]=[]
    for (const list of lists) for (let i=0;i<list.length;i++) {
      const v=list[i]
      if (rank[v]<0) rank[v]=sorted.push(kept[v])-1
      list[i]=rank[v]
    }
    const at:GeometryRecord['at']={}, attributes=mesh.geometry.attributes
    if (attributes.bay) {
      const {bay,uv,color}=packWall(attributes,sorted)
      at['bay:12']=this.stream('bay:12',bay)
      at['uv:4']=this.stream('uv:4',uv)
      at['color:4']=this.stream('color:4',color)
    }
    for (const {name,words,per} of columns) {
      if (attributes.bay && (name==='bay' || name==='uv' || name==='color')) continue
      const out=new Uint32Array(sorted.length*per), id=name+':'+4*per
      sorted.forEach((i,j)=>{ for (let k=0;k<per;k++) out[j*per+k]=words[i*per+k] })
      const typed=layout(id).make(0).constructor as new(b:ArrayBuffer)=>Uint32Array
      at[id]=this.stream(id,new typed(out.buffer))
    }
    const ball=mesh.geometry.boundingSphere??(mesh.geometry.computeBoundingSphere(),mesh.geometry.boundingSphere!)
    const wide=sorted.length>65535
    return lists.map(list=>{
      const geometry=this.header.geometries.push({at,count:sorted.length,sphere:lists.length>1?around(mesh,sorted,rank,list):[...ball.center,ball.radius]})-1
      const id=(mesh instanceof THREE.LineSegments?'line:':'index:')+(wide?4:2)
      return {geometry,index:[id,this.stream(id,list),list.length] as MeshRecord['index']}
    })
  }

  bytes() {
    const streams=new Map([...this.piles].sort(([a],[b])=>a<b?-1:1).map(([id,{length,parts,starts}])=>{
      const numbers=layout(id).make(length)
      this.size+=numbers.byteLength
      parts.reduce((at,part)=>{ numbers.set(part,at); return at+part.length },0)
      return [id,{numbers,starts}]
    }))
    return pack(this.header,streams)
  }
}

// Four 24-bit values per bay. Keep the 1/8192 m of trim(): the high four bits of each coordinate fit in the padding of RGB.
function packWall(a:THREE.BufferGeometry['attributes'],sorted:number[]) {
  const n=sorted.length, bay=new Uint32Array(3*n), uv=new Uint16Array(2*n), color=new Uint8Array(4*n)
  if (!(a.color instanceof THREE.InterleavedBufferAttribute && a.color.data.stride===4)) throw new Error('Colore della campata non compattato')
  const b=a.bay.array, p=a.uv.array, rgb=a.color.array
  for (let j=0;j<n;j++) {
    const i=sorted[j], k=4*i, t=b[k+3], u=p[2*i]*8192, v=(p[2*i+1]+32)*8192
    if (!(Number.isInteger(u) && u>=0 && u<2**20 && Number.isInteger(v) && v>=0 && v<2**20)) throw new Error('Coordinate della campata fuori griglia')
    for (let l=k;l<k+4;l++) if (!Number.isInteger(b[l]) || b[l]<0 || b[l]>=2**24) throw new Error('Campata oltre i 24 bit')
    bay[3*j]=b[k]|t<<24
    bay[3*j+1]=b[k+1]|(t>>>8)<<24
    bay[3*j+2]=b[k+2]|(t>>>16)<<24
    uv[2*j]=u
    uv[2*j+1]=v
    color[4*j]=rgb[k]
    color[4*j+1]=rgb[k+1]
    color[4*j+2]=rgb[k+2]
    color[4*j+3]=(u>>>16)|((v>>>16)<<4)
  }
  return {bay,uv,color}
}

function around({geometry:{attributes:{position}}}:Drawn,sorted:number[],rank:Int32Array,list:Uint32Array) {
  const box=new THREE.Box3(), p=new THREE.Vector3()
  for (const i of list) box.expandByPoint(p.fromBufferAttribute(position,sorted[i]))
  const {center,radius}=box.getBoundingSphere(new THREE.Sphere())
  return [...center,radius]
}

/** The words of 32 bits of an attribute, `per` for each vertex. */
function raw(name:string,a:THREE.BufferAttribute|THREE.InterleavedBufferAttribute) {
  const data=a instanceof THREE.InterleavedBufferAttribute?a.data:a, array=data.array as THREE.TypedArray
  const bytes=array.BYTES_PER_ELEMENT*(a instanceof THREE.InterleavedBufferAttribute?a.data.stride:a.itemSize)
  if (bytes%4) throw new Error('Attributo non allineato · '+name)
  return {words:new Uint32Array(array.buffer,array.byteOffset,array.byteLength>>2),per:bytes/4}
}

const slots=['map','alphaMap','normalMap','emissiveMap','bumpMap','specularMap','aoMap','lightMap','envMap','displacementMap']
const ignored=new Set([...slots,'uuid','name','type','version','userData','onBeforeCompile','customProgramCacheKey','isMaterial'])

/** Lists materials and textures once each, however many copies the builders made. */
function catalogue(index:Index,files:Map<string,Uint8Array>,paint:Painted) {
  const known=new Map<THREE.Texture,number>(), byContent=new Map<string,number>(), made=new Map<THREE.Material,number>()
  const once=<T>(list:T[],kind:string,record:T)=>{
    const key=kind+JSON.stringify(record)
    if (!byContent.has(key)) byContent.set(key,list.push(record)-1)
    return byContent.get(key)!
  }
  const standard=new THREE.Texture()
  function texture(t:THREE.Texture) {
    if (known.has(t)) return known.get(t)!
    const record:TextureRecord={settings:{}}, names=uniformNames(t)
    for (const key of ['wrapS','wrapT','anisotropy','colorSpace','magFilter','minFilter','generateMipmaps','format'] as const)
      // Textures made of numbers have other defaults.
      if (t[key]!==standard[key] || t instanceof THREE.DataTexture) record.settings[key]=t[key]
    if (t.repeat.x!==1 || t.repeat.y!==1) record.repeat=[t.repeat.x,t.repeat.y]
    if (names.length) record.name=names[0]
    const image=t.image as {data?:Uint8Array,width:number,height:number}|null
    if (t.name) record[photographs.has(t.name)?'photo':'picture']=t.name
    else if (t instanceof THREE.DataTexture) record.raw={width:image!.width,height:image!.height,data:btoa(String.fromCharCode(...image!.data!))}
    else {
      const {bytes,extension}=paint(t), file='tela-'+digest(bytes)+'.'+extension
      files.set(file,bytes)
      record.file=file
    }
    const number=once(index.textures,'t',record)
    known.set(t,number)
    return number
  }
  const defaults=new Map<string,THREE.Material>()
  return Object.assign((material:THREE.Material)=>{
    if (made.has(material)) return made.get(material)!
    const {type}=material
    if (!(materialTypes as readonly string[]).includes(type)) throw new Error('Materiale che il gioco non sa leggere · '+type)
    if (!defaults.has(type)) defaults.set(type,new (THREE as unknown as Record<string,new()=>THREE.Material>)[type]())
    const plain=defaults.get(type)! as unknown as Record<string,unknown>, record:MaterialRecord={id:'',type,params:{},maps:{}}
    for (const [key,value] of Object.entries(material)) {
      if (slots.includes(key)) { if (value) record.maps[key]=texture(value) }
      if (ignored.has(key) || key.startsWith('_') || value===plain[key]) continue
      if (value instanceof THREE.Color || value instanceof THREE.Vector2) {
        if (!value.equals(plain[key] as never)) record.params[key]=value.toArray().map(v=>round(v,1e6))
      } else if (value===null || typeof value!=='object') record.params[key]=value
      else if (JSON.stringify(value)!==JSON.stringify(plain[key])) throw new Error(`Proprietà ${key} non prevista in un materiale`)
    }
    if (material.alphaTest) record.params.alphaTest=material.alphaTest
    if (material.userData.recipe) record.recipe=material.userData.recipe
    else if (material.onBeforeCompile!==plain.onBeforeCompile && Object.hasOwn(material,'onBeforeCompile')) throw new Error('Shader modificato senza ricetta · '+type)
    // The numbers of the textures would change with every new one.
    record.id=digest(new TextEncoder().encode(JSON.stringify({...record,maps:Object.entries(record.maps).map(([slot,i])=>[slot,index.textures[i]])})))
    const number=once(index.materials,'m',record)
    made.set(material,number)
    return number
  },{texture})
}
