import * as THREE from 'three'
import { nextTask } from './loading.ts'

type Attribute=THREE.BufferAttribute|THREE.InterleavedBufferAttribute
type Data=THREE.BufferAttribute|THREE.InterleavedBuffer

// Steps of the lattice for positions, per metre. Each lattice contains the coarser ones, so the largest meshes
// round to points that finer meshes also have. Five more bits per axis refine the lattice 32 times (see `patchChunks`).
const lattices=[256,128,64,32,16,8], levels=65535, refine=32

const isMesh=(o:THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh
const isPlain=(a:Attribute|undefined): a is THREE.BufferAttribute => a instanceof THREE.BufferAttribute
const materialsOf=(mesh:THREE.Mesh)=>Array.isArray(mesh.material)?mesh.material:[mesh.material]
const isInstancedGeometry=(g:THREE.BufferGeometry)=>g instanceof THREE.InstancedBufferGeometry

/**
 * Teaches the shaders the two formats `compact` writes. Colours are square roots in 8 bits, which leaves the dark ones
 * enough steps: the vertex shader squares them back. Positions are 16-bit lattice points; the spare 16 bits of each vertex
 * (`fine`, 5 bits per axis) hold the fraction of a step, so that rounding is no coarser than a few tenths of a millimetre
 * and the two sides of a long wall edge do not drift apart. Vertices without `fine` read 0.
 */
export function patchChunks() {
  const chunk=THREE.ShaderChunk
  if (chunk.color_vertex.includes('color.rgb')) return
  chunk.color_vertex=chunk.color_vertex.replace('vColor *= color;','vColor *= color;\n vColor.rgb *= color.rgb;')
  chunk.morphtarget_pars_vertex+='\n#define COMPACT_POSITIONS\nattribute vec2 fine;\n'
  chunk.begin_vertex=chunk.begin_vertex.replace('vec3 transformed = vec3( position );',`vec3 transformed = vec3( position );
    #ifdef COMPACT_POSITIONS
      uint bits = uint( fine.y * 65535. + .5 );
      transformed += vec3( float( bits & 31u ), float( ( bits >> 5u ) & 31u ), float( ( bits >> 10u ) & 31u ) ) / ${refine*levels}.;
    #endif`)
}

/** The step of the finest lattice that holds `extent` metres in 16 bits, or 0 when none does. */
export function latticeStep(extent:number) {
  const per=lattices.find(n=>extent*n<=levels-1)
  return per?1/per:0
}

function scan(a:THREE.BufferAttribute) {
  const v=a.array as Float32Array, low=[Infinity,Infinity,Infinity], high=[-Infinity,-Infinity,-Infinity]
  for (let i=0;i<v.length;i+=3) for (let k=0;k<3;k++) {
    const x=v[i+k]
    if (x<low[k]) low[k]=x
    if (x>high[k]) high[k]=x
  }
  return {low,high}
}

// Strides are multiples of 4 bytes: other layouts make some drivers (ANGLE on Metal) convert the buffers.
function pad<T extends THREE.TypedArray>(array:T,stride:number,normalized:boolean) {
  return new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(array,stride),3,0,normalized)
}

function packPositions(a:THREE.BufferAttribute,origin:number[],step:number) {
  const v=a.array as Float32Array, out=new Uint16Array(4*a.count), inverse=refine/step, [ox,oy,oz]=origin
  for (let i=0,j=0;i<v.length;i+=3,j+=4) {
    // Never negative: truncating after half a step rounds, and is faster than Math.round.
    const x=(v[i]-ox)*inverse+.5|0, y=(v[i+1]-oy)*inverse+.5|0, z=(v[i+2]-oz)*inverse+.5|0
    out[j]=x>>5
    out[j+1]=y>>5
    out[j+2]=z>>5
    out[j+3]=(x&31)|(y&31)<<5|(z&31)<<10
  }
  const data=new THREE.InterleavedBuffer(out,4)
  return {position:new THREE.InterleavedBufferAttribute(data,3,0,true),fine:new THREE.InterleavedBufferAttribute(data,2,2,true)}
}

function packNormals(a:THREE.BufferAttribute) {
  const out=new Int8Array(4*a.count), v=a.array instanceof Float32Array?a.array:Float32Array.from({length:3*a.count},(_,i)=>a.getComponent(i/3|0,i%3))
  for (let i=0,j=0;i<v.length;i+=3,j+=4) {
    const x=v[i], y=v[i+1], z=v[i+2], k=127/(Math.sqrt(x*x+y*y+z*z) || 1)
    out[j]=(x*k+127.5|0)-127
    out[j+1]=(y*k+127.5|0)-127
    out[j+2]=(z*k+127.5|0)-127
  }
  return pad(out,4,true)
}

function packColors(a:THREE.BufferAttribute,scale:THREE.Vector3) {
  const v=a.array as Float32Array, out=new Uint8ClampedArray(4*a.count), words=new Uint32Array(out.buffer), {x,y,z}=scale
  for (let i=0,j=0;i<v.length;i+=3,j+=4) {
    // Faces have one colour: most vertices repeat that of the one before.
    if (i && v[i]===v[i-3] && v[i+1]===v[i-2] && v[i+2]===v[i-1]) words[i/3]=words[i/3-1]
    else {
      out[j]=255*Math.sqrt(Math.max(0,v[i]/x))
      out[j+1]=255*Math.sqrt(Math.max(0,v[i+1]/y))
      out[j+2]=255*Math.sqrt(Math.max(0,v[i+2]/z))
    }
  }
  // The fourth byte is free: see `litOrder`.
  const {fourth}=a as {fourth?:Uint8Array}
  if (fourth) for (let i=0;i<a.count;i++) out[4*i+3]=fourth[i]
  return pad(out,4,true)
}

// The sphere and box of a geometry live in the coordinates of its positions: the lattice ones now.
function retarget(g:THREE.BufferGeometry,origin:THREE.Vector3,scale:number,step:number) {
  const inLattice=(p:THREE.Vector3)=>p.clone().sub(origin).divideScalar(scale)
  if (g.boundingSphere) g.boundingSphere=new THREE.Sphere(inLattice(g.boundingSphere.center),(g.boundingSphere.radius+step)/scale)
  if (g.boundingBox) g.boundingBox=new THREE.Box3(inLattice(g.boundingBox.min),inLattice(g.boundingBox.max)).expandByScalar(step/scale)
}

// The mesh draws the lattice as the unit cube: its own transform becomes `own · translate(origin) · scale(scale)`.
function place(mesh:THREE.Mesh,origin:THREE.Vector3,scale:number) {
  if (mesh.matrixAutoUpdate) {
    mesh.position.add(origin.clone().multiply(mesh.scale).applyQuaternion(mesh.quaternion))
    mesh.scale.multiplyScalar(scale)
    mesh.updateMatrix()
  } else {
    mesh.matrix.multiply(new THREE.Matrix4().compose(origin,new THREE.Quaternion(),new THREE.Vector3(scale,scale,scale)))
    mesh.matrixWorldNeedsUpdate=true
  }
}

// A quad written as two triangles repeats two of its six vertices a few places back. Only the last `lookback` vertices are
// compared, in a linear pass over the packed words; the index then says which vertex each position uses, so that draw
// ranges of geometries sharing the buffers still select the same triangles. Geometries that pick from the same buffers with
// an index of their own (far versions) follow, or the GPU would keep both the welded vertices and the original ones.
const lookback=6, columns=['position','normal','color','uv']
type Column={name:string, array:THREE.TypedArray, words:Uint32Array, per:number}
type Fresh=Record<string,THREE.BufferAttribute|THREE.InterleavedBufferAttribute>

function weld(list:THREE.BufferGeometry[]) {
  const names=Object.keys(list[0].attributes), whole=list.filter(g=>!g.index)
  if (!whole.length) return
  if (names.some(n=>n!=='fine' && !columns.includes(n))) return
  if (!list.every(g=>Object.keys(g.attributes).length===names.length && names.every(n=>g.attributes[n]===list[0].attributes[n]))) return
  const used:Column[]=[]
  for (const name of columns) {
    const a=list[0].attributes[name]
    if (!a) continue
    // Anything but the formats written above (and uv) stays as it is.
    if (isPlain(a)!==(name==='uv')) return
    const data=isPlain(a)?a:a.data, array=data.array as THREE.TypedArray
    used.push({name,array,words:new Uint32Array(array.buffer,array.byteOffset,array.byteLength>>2),per:array.byteLength/data.count>>2})
  }
  const [{words:head},...tail]=used, count=head.length>>1
  const owner=new Uint32Array(count), keep=new Uint32Array(count)
  let kept=0
  const equal=(i:number,j:number)=>{
    for (let t=0;t<tail.length;t++) {
      const {words,per}=tail[t]
      if (words[i*per]!==words[j*per] || per===2 && words[2*i+1]!==words[2*j+1]) return false
    }
    return true
  }
  for (let i=0;i<count;i++) {
    const a=head[2*i], b=head[2*i+1]
    let found=-1
    for (let j=i-1;j>=i-lookback && j>=0;j--) {
      if (head[2*j]===a && head[2*j+1]===b && equal(i,j)) {
        found=owner[j]
        break
      }
    }
    if (found<0) { found=kept; keep[kept++]=i }
    owner[i]=found
  }
  const bytes=4*used.reduce((sum,{per})=>sum+per,0), wide=kept>65535
  // Worth it only when what the index costs is well below what the repeated vertices cost.
  if (kept*bytes+count*(wide?4:2)>.92*count*bytes) return
  const fresh:Fresh={}
  for (const {name,array,words,per} of used) {
    const out=new Uint8Array(4*per*kept), to=new Uint32Array(out.buffer)
    for (let u=0;u<kept;u++) {
      const v=keep[u]
      to[u*per]=words[v*per]
      if (per===2) to[2*u+1]=words[2*v+1]
    }
    const typed=new (array.constructor as new(b:ArrayBuffer)=>THREE.TypedArray)(out.buffer)
    if (name==='uv') fresh.uv=new THREE.BufferAttribute(typed,2)
    else {
      const buffer=new THREE.InterleavedBuffer(typed,per*4/array.BYTES_PER_ELEMENT)
      fresh[name]=new THREE.InterleavedBufferAttribute(buffer,3,0,true)
      if (name==='position') fresh.fine=new THREE.InterleavedBufferAttribute(buffer,2,2,true)
    }
  }
  const indexed=(vertices:Uint32Array)=>new THREE.BufferAttribute(wide?vertices:new Uint16Array(vertices),1)
  const index=indexed(owner), renewed=new Map<THREE.BufferAttribute,THREE.BufferAttribute>()
  for (const g of list) {
    for (const name of Object.keys(fresh)) g.setAttribute(name,fresh[name])
    const old=g.index
    if (old && !renewed.has(old)) renewed.set(old,indexed(Uint32Array.from(old.array,i=>owner[i])))
    g.setIndex(old?renewed.get(old)!:index)
  }
}

// The renderer lets go of the array once the GPU has the data.
function release(data:Data,armed:Set<Data>) {
  if (armed.has(data) || data.usage!==THREE.StaticDrawUsage) return
  armed.add(data)
  data.onUpload(()=>{ (data as {array:unknown}).array=null })
}

/**
 * Packs the vertex data of the finished scene and frees the JavaScript copies as the GPU receives them.
 * Normals take 4 bytes and colours 4 (square roots, see `patchChunks`). Positions take 8, on a lattice of 1/256 m
 * (meshes up to 255 m wide) to 1/8 m (up to 8191 m) aligned to the world, which the mesh transform undoes: equal points
 * of neighbouring meshes round to the same place. Meshes with instances or a shader of their own keep their positions.
 * Faces repeated in non-indexed geometry are welded. Nothing may read the arrays of this scene afterwards, and the
 * scene must not change.
 */
export async function compact(scene:THREE.Object3D) {
  patchChunks()
  scene.updateMatrixWorld(true)
  const meshes:THREE.Mesh[]=[]
  scene.traverse(o=>{ if (isMesh(o)) meshes.push(o) })
  const owners=new Map<THREE.BufferGeometry,THREE.Mesh[]>()
  for (const mesh of meshes) {
    if (isInstancedGeometry(mesh.geometry)) continue
    if (!owners.has(mesh.geometry)) owners.set(mesh.geometry,[])
    owners.get(mesh.geometry)!.push(mesh)
  }
  // Bounds first: nothing can compute them once the arrays are packed or gone.
  for (const g of owners.keys()) if (!g.boundingSphere) g.computeBoundingSphere()
  for (const mesh of meshes) if (mesh instanceof THREE.InstancedMesh && !mesh.boundingSphere) mesh.computeBoundingSphere()
  await nextTask()

  const attributes=(name:string)=>{
    const map=new Map<THREE.BufferAttribute,THREE.BufferGeometry[]>()
    for (const g of owners.keys()) {
      const a=g.getAttribute(name)
      if (!isPlain(a)) continue
      const list=map.get(a)
      if (list) list.push(g)
      else map.set(a,[g])
    }
    return map
  }
  let mark=performance.now()
  const breathe=async()=>{
    if (performance.now()-mark<8) return
    await nextTask()
    mark=performance.now()
  }

  const normals=attributes('normal')
  for (const [old,list] of normals) {
    const packed=packNormals(old)
    for (const g of list) g.setAttribute('normal',packed)
    normals.delete(old)
    await breathe()
  }

  // A colour above 1 (a joined model keeps the colour of its material in the vertices) moves into the material, so that
  // 8 bits cover the vertices. Attributes and materials that share each other end up with one factor.
  const colors=attributes('color'), factor=new Map<object,THREE.Vector3>(), pairs:[THREE.BufferAttribute,THREE.Material][]=[]
  for (const mesh of meshes) {
    const a=mesh.geometry.getAttribute('color')
    if (!isPlain(a) || isInstancedGeometry(mesh.geometry)) continue
    for (const m of materialsOf(mesh)) {
      if (!(m as THREE.MeshLambertMaterial).vertexColors) continue
      pairs.push([a,m])
      if (!factor.has(m)) factor.set(m,new THREE.Vector3(1,1,1))
      if (factor.has(a)) continue
      const v=a.array as Float32Array, high=new THREE.Vector3(1,1,1)
      for (let i=0;i<v.length;i+=3) {
        if (v[i]>high.x) high.x=v[i]
        if (v[i+1]>high.y) high.y=v[i+1]
        if (v[i+2]>high.z) high.z=v[i+2]
      }
      factor.set(a,high)
    }
  }
  for (let changed=true;changed;) {
    changed=false
    for (const [a,m] of pairs) {
      const fa=factor.get(a)!, fm=factor.get(m)!
      if (fa.equals(fm)) continue
      fa.max(fm)
      fm.copy(fa)
      changed=true
    }
  }
  for (const [m,f] of factor) {
    if (!(m instanceof THREE.Material)) continue
    const color=(m as THREE.MeshLambertMaterial).color
    color.setRGB(color.r*f.x,color.g*f.y,color.b*f.z)
  }
  for (const [old,list] of colors) {
    if (!factor.has(old)) continue
    const packed=packColors(old,factor.get(old)!)
    for (const g of list) g.setAttribute('color',packed)
    colors.delete(old)
    await breathe()
  }

  const moves=(mesh:THREE.Mesh)=>!(mesh instanceof THREE.InstancedMesh) && !mesh.children.length &&
    !materialsOf(mesh).some(m=>(m as THREE.ShaderMaterial).isShaderMaterial)
  const positions=attributes('position')
  for (const [old,list] of positions) {
    positions.delete(old)
    if (!(old.array instanceof Float32Array) || old.itemSize!==3 || !list.every(g=>owners.get(g)!.every(moves))) continue
    const {low,high}=scan(old), step=latticeStep(Math.max(high[0]-low[0],high[1]-low[1],high[2]-low[2]))
    if (!step) continue
    const origin=new THREE.Vector3(...low.map(x=>Math.floor(x/step)*step)), scale=levels*step
    const packed=packPositions(old,origin.toArray(),step)
    for (const g of list) {
      g.setAttribute('position',packed.position)
      g.setAttribute('fine',packed.fine)
      retarget(g,origin,scale,step/refine)
      for (const mesh of owners.get(g)!) place(mesh,origin,scale)
    }
    await breathe()
  }

  const shared=new Map<object,THREE.BufferGeometry[]>()
  for (const g of owners.keys()) {
    const p=g.attributes.position
    if (isPlain(p) || !p || !p.normalized) continue
    if (!shared.has(p.data)) shared.set(p.data,[])
    shared.get(p.data)!.push(g)
  }
  for (const list of shared.values()) {
    weld(list)
    await breathe()
  }

  const armed=new Set<Data>()
  for (const g of owners.keys()) {
    for (const a of Object.values(g.attributes)) release(isPlain(a)?a:a.data,armed)
    if (g.index) release(g.index,armed)
  }
  for (const mesh of meshes) if (mesh instanceof THREE.InstancedMesh) {
    release(mesh.instanceMatrix,armed)
    if (mesh.instanceColor) release(mesh.instanceColor,armed)
  }
  scene.updateMatrixWorld(true)
}
