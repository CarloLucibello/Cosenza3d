import * as THREE from 'three'
import { classGrid, extraByte, groundKinds, isWoodland, type GroundKind, type GroundSheet } from './classi.ts'
import { clamp, random, type Ground } from './geo.ts'
import { easel, picture } from './immagini.ts'
import { cell, columns as roadColumns, manciniShoulder, north as roadNorth, roadKindBits, roadKinds, rows as roadRows, unloadedRoad, west as roadWest } from './roadShader.ts'
import { uniform } from './ricette.ts'

/**
 * Grass and weeds near the camera: instanced tufts, each two crossed cards of public/data/erba.webp (25-40 strands on a card),
 * placed on a fixed grid from the classes of the ground
 * (public/data/suolo.webp, see src/classi.ts) and from its height. Tufts are made in squares of CHUNK metres, kept while they are near,
 * so that moving the camera only copies them.
 */
export const tufts={ lawn:0, dry:1, green:2, rosette:3, flower:4, stalks:5 } as const

const CHUNK=8
const STRIDE=10
// The combination 'ignoto' with the wall-foot bit is free: only outdoor squares get that bit.
const woodlandClass=8

/** Packed raster: per square, the class in the low 3 bits and the wall-foot bit, or woodlandClass. */
export type Classes={ read:(x:number,z:number)=>number, readonly loaded?:number }

/** What the packed value of a square says. */
export const kindOf=(value:number):GroundKind=>value===woodlandClass ? 'incolto' : groundKinds[value&7] ?? 'ignoto'
export const nearWall=(value:number)=>value!==woodlandClass && (value&8)!==0

function nibble(v:number) {
  const kind=v&7, wall=(v>>3)&15
  return isWoodland(v) ? woodlandClass : kind | (kind!==0 && wall>=5 && wall<=8 ? 8 : 0)
}

/** Packs the bytes of suolo.webp (R channel of each pixel, rows from north to south) into nibbles. */
export function packClasses(bytes:ArrayLike<number>) {
  const packed=new Uint8Array(Math.ceil(classGrid.columns*classGrid.rows/2))
  for (let i=0;i<2*packed.length;i++) {
    packed[i>>1]|=nibble(bytes[i]??0)<<((i&1)*4)
  }
  return packed
}
export function classReader(packed:Uint8Array,sheets:GroundSheet[]=[]):Classes {
  const {columns,rows,step,west,north}=classGrid
  return {get loaded() { return sheets.reduce((mask,s)=>mask*2+Number(!!s.classes),0) },read:(x,z)=>{
    const value=extraByte(sheets,x,z)
    if (value!==undefined) return nibble(value)
    const i=Math.floor((x-west)/step), j=Math.floor((z-north)/step)
    if (i<0 || j<0 || i>=columns || j>=rows) return 0
    const k=i+columns*j
    return packed[k>>1]>>((k&1)*4)&15
  }}
}

/** Decodes suolo.webp in bands of rows, so that the colour image never exists whole. Slow: see src/officina.ts. */
export async function classBytes(url:string,{columns,rows}=classGrid) {
  const bitmap=await picture(url), band=256
  if (bitmap.width!==columns || bitmap.height!==rows) {
    bitmap.close()
    throw new Error('Griglia del suolo non valida · '+url)
  }
  const g=easel(columns,band), bytes=new Uint8Array(columns*rows)
  for (let y=0;y<rows;y+=band) {
    const h=Math.min(band,rows-y)
    g.clearRect(0,0,columns,band)
    g.drawImage(bitmap,0,y,columns,h,0,0,columns,h)
    const {data}=g.getImageData(0,0,columns,h)
    for (let i=0;i<columns*h;i++) bytes[y*columns+i]=data[4*i]
  }
  bitmap.close()
  return bytes
}

export async function packedClasses(url:string) { return packClasses(await classBytes(url)) }

/** Whether a point is within `gap` metres of a road or a path of the tables of src/roadSurface.ts. */
export function roadReader({offsets,segments}:{offsets:Float32Array,segments:Float32Array}) {
  const mancini=roadKinds.indexOf('mancini')
  return (x:number,z:number,gap:number)=>{
    const col=Math.floor((x-roadWest)/cell), row=Math.floor((z-roadNorth)/cell)
    if (col<0 || col>=roadColumns || row<0 || row>=roadRows) return false
    const bucket=row*roadColumns+col
    for (let j=offsets[bucket];j<offsets[bucket+1];j++) {
      const index=offsets[j]
      if (index<0 || index===unloadedRoad) continue
      const i=index*4, length=segments[i+4], half=segments[i+5]
      if (!length || segments[i+6]<0) continue
      const u=x-segments[i], v=z-segments[i+1], dx=segments[i+2], dz=segments[i+3], t=clamp(u*dx+v*dz,0,length)
      const shoulder=(segments[i+6]&((1<<roadKindBits)-1))===mancini && dx*v>dz*u ? manciniShoulder : 0
      if ((u-dx*t)**2+(v-dz*t)**2<(half+Math.max(gap,shoulder))**2) return true
    }
    return false
  }
}

const paved=new Set<GroundKind>(['asfalto','lastre','cemento','ignoto'])
/** Tile of the atlas of each kind of tuft, and how many variants it has; the width of its card is `aspect` times its height. */
export const cards=[{tile:0,variants:4,aspect:2.2},{tile:4,variants:4,aspect:.85},{tile:8,variants:2,aspect:.85},{tile:10,variants:2,aspect:1.7},{tile:12,variants:2,aspect:.75},{tile:14,variants:2,aspect:.7}]

// What grows on each class: [kind, share of the squares, least height, most height, tone]. The painted tiles are green: the tone turns them
// to straw or dust where the ground is dry. Whatever the shares do not add to is bare.
type Growth=[number,number,number,number,[number,number,number]][]
const green:[number,number,number]=[1,1,.95], straw:[number,number,number]=[2.1,1.45,.6], dust:[number,number,number]=[2.3,1.6,.9]
const growth:Partial<Record<GroundKind,Growth>>={
  erba:[[tufts.lawn,.85,.045,.09,green],[tufts.green,.04,.12,.22,green],[tufts.dry,.03,.2,.35,[1.3,1.1,.8]],[tufts.rosette,.03,.05,.09,green],[tufts.flower,.03,.1,.18,green]],
  incolto:[[tufts.dry,.4,.22,.45,[1,1,1]],[tufts.lawn,.25,.05,.09,straw],[tufts.green,.08,.12,.25,[1.4,1.15,.7]],[tufts.rosette,.1,.05,.1,green],[tufts.stalks,.08,.15,.3,[1,1,1]],[tufts.flower,.04,.1,.18,green]],
  terra:[[tufts.stalks,.12,.12,.28,[1,1,1]],[tufts.rosette,.1,.04,.08,[1.5,1.2,.8]],[tufts.lawn,.08,.04,.07,dust]],
  ghiaia:[[tufts.rosette,.06,.04,.08,[1.4,1.15,.8]],[tufts.stalks,.03,.1,.2,[1,1,1]]]
}
// Along kerbs, roads and walls, where it is not paved: dry grass, stalks and weeds.
const verge:Growth=[[tufts.dry,.4,.18,.35,[1,1,1]],[tufts.stalks,.2,.12,.25,[1,1,1]],[tufts.rosette,.2,.06,.12,green],[tufts.green,.1,.12,.2,[1.3,1.1,.75]]]
const wallFoot:Growth=[[tufts.rosette,.45,.08,.14,green],[tufts.green,.3,.15,.3,green],[tufts.dry,.25,.2,.4,[1.2,1.1,.8]]]
const undergrowth:Growth=[[tufts.rosette,.24,.1,.22,[.85,.88,.79]],[tufts.stalks,.13,.16,.34,[1,1,.85]],[tufts.green,.1,.13,.27,[.8,.89,.76]]]

/** The tufts of a square of CHUNK metres: x, y, z, kind, height, turn, phase, tone. Deterministic from its place. */
export function plantChunk(ci:number,cj:number,classes:Classes,floor:Ground,step:number,blocked:(x:number,z:number)=>boolean=()=>false):number[] {
  const rand=random(Math.imul(ci+4096,73856093)^Math.imul(cj+4096,19349663)), out:number[]=[]
  const put=(x:number,z:number,[kind,,lo,hi,tone]:Growth[number],bright:number)=>{
    out.push(x,floor(x,z)-.01,z,kind,lo+(hi-lo)*rand(),rand(),rand(),tone[0]*bright,tone[1]*bright,tone[2]*bright)
  }
  const grow=(table:Growth,roll:number)=>{
    let at=0
    for (const row of table) { at+=row[1]; if (roll<at) return row }
    return undefined
  }
  // The checks of the ground are made once for a block of 2 x 2 tufts.
  const macro=step*2
  for (let a=0;a<CHUNK;a+=macro) for (let b=0;b<CHUNK;b+=macro) {
    const mx=ci*CHUNK+a+macro/2, mz=cj*CHUNK+b+macro/2, value=classes.read(mx,mz), kind=kindOf(value)
    if (paved.has(kind) || blocked(mx,mz)) continue
    const edge=[[1,1],[-1,1],[1,-1],[-1,-1]].some(([u,v])=>paved.has(kindOf(classes.read(mx+u*.8,mz+v*.8))))
    // Along a pavement the weeds keep a step away from it: its edge is only known to the metre.
    if (edge && [[1,1],[-1,1],[1,-1],[-1,-1]].some(([u,v])=>blocked(mx+u*.6,mz+v*.6))) continue
    const table=nearWall(value) ? wallFoot : edge ? verge : value===woodlandClass ? undergrowth : growth[kind]
    if (!table) continue
    for (let i=0;i<2;i++) for (let j=0;j<2;j++) {
      const x=mx+(i-.5)*step+(rand()-.5)*step*.9, z=mz+(j-.5)*step+(rand()-.5)*step*.9
      const row=grow(table,rand())
      if (row && !paved.has(kindOf(classes.read(x,z))) && !blocked(x,z)) put(x,z,row,.8+rand()*.4)
      else { rand(); rand(); rand(); rand() }
    }
  }
  return out
}

// Two crossed cards: for each corner, where it is on the card (u across, v up) and which card it belongs to.
function template() {
  const corner:number[]=[], plane:number[]=[], index:number[]=[]
  for (let p=0;p<2;p++) {
    const base=corner.length/2
    for (const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) { corner.push(u,v); plane.push(p) }
    index.push(base,base+1,base+2,base,base+2,base+3)
  }
  const g=new THREE.InstancedBufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(corner.length/2*3),3))
  g.setAttribute('corner',new THREE.Float32BufferAttribute(corner,2))
  g.setAttribute('plane',new THREE.Float32BufferAttribute(plane,1))
  g.setIndex(index)
  return g
}

const cardTable=`const vec4 cards[6]=vec4[6](${cards.map(c=>`vec4(${c.tile}.,${c.variants}.,${c.aspect},0.)`).join(',')});`
const vertexShader=/* glsl */`
attribute vec3 offset;
attribute vec4 info;
attribute vec3 tone;
attribute vec2 corner;
attribute float plane;
uniform float seconds;
varying vec2 vCard;
varying vec3 vTone;
${cardTable}
`
const cardShader=/* glsl */`
  int kind=int(info.x+.5);
  vec4 card=cards[kind];
  float phase=info.w;
  float fade=1.-smoothstep(RANGE-8.,RANGE,length(offset.xz-cameraPosition.xz));
  float patchSize=.5+.24*sin(offset.x*1.72+offset.z*1.18)+.26*sin(offset.z*2.83-offset.x*.93);
  float h=info.y*fade*mix(.4,1.22,patchSize), w=h*card.z*mix(.86,1.42,fract(phase*23.));
  float a=info.z*6.2831853+plane*1.5708+phase*.5;
  vec2 across=vec2(cos(a),sin(a));
  // Each tuft leans its own way, the tall ones more; the tip sways.
  float lean=(fract(phase*91.7)-.5)*(kind==1||kind==5?.7:.35);
  float t=seconds*1.5+phase*40.+(offset.x+offset.z)*.35;
  float sway=(sin(t)+.4*sin(t*2.7+1.))*(kind==1||kind==5?.1:.05)*corner.y*corner.y;
  vec2 flat2=across*((corner.x-.5)*w+(lean+sway)*h*corner.y);
  vec3 transformed=vec3(flat2.x,corner.y*h,flat2.y)+offset;
  float tile=card.x+floor(fract(phase*7.31)*card.y);
  float col=tile-floor(tile/4.)*4., row=floor(tile/4.);
  vCard=vec2((col+.02+corner.x*.96)*.25,1.-(row+1.-.02-corner.y*.96)*.25);
  vTone=mix(tone,vec3(1.85,1.4,1.),.65-.58*patchSize)*(1.-.33*corner.y*step(.5,info.x));
`

/** Grass and weeds around the camera, on the classes of the ground, with the floor of the walk. `classes` may arrive late. */
export function grass(scene:THREE.Scene,floor:Ground,blocked:(x:number,z:number)=>boolean,mobile:boolean,classes:Promise<Classes>,atlas:Promise<THREE.Texture>) {
  const range=mobile?12:22, step=mobile?.4:.3, load=range+4, capacity=mobile?3200:22000
  const chunks=new Map<number,{x:number,z:number,tufts:Float32Array}>()
  const geometry=template()
  const buffer=new THREE.InstancedInterleavedBuffer(new Float32Array(capacity*STRIDE),STRIDE)
  buffer.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('offset',new THREE.InterleavedBufferAttribute(buffer,3,0))
  geometry.setAttribute('info',new THREE.InterleavedBufferAttribute(buffer,4,3))
  geometry.setAttribute('tone',new THREE.InterleavedBufferAttribute(buffer,3,7))
  geometry.instanceCount=0
  const material=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,alphaTest:.5})
  material.alphaToCoverage=!mobile
  Object.assign(material,{defines:{RANGE:range.toFixed(1)}})
  const map={value:null as THREE.Texture|null}
  material.onBeforeCompile=shader=>{
    shader.uniforms.seconds=uniform<number>('secondi')
    shader.uniforms.grassMap=map
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+vertexShader)
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>',cardShader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D grassMap;
      varying vec2 vCard;
      varying vec3 vTone;`)
      .replace('#include <color_fragment>',`
      vec4 strand=texture2D(grassMap,vCard);
      diffuseColor=vec4(pow(strand.rgb,vec3(2.2))*vTone,strand.a);`)
      // Seen from either side, a card is lit as the ground under it.
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);')
  }
  material.customProgramCacheKey=()=>'erba'+(mobile?'m':'c')
  const mesh=new THREE.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.receiveShadow=true
  mesh.visible=false
  mesh.name='Erba'
  scene.add(mesh)

  let ready:Classes|undefined, lastX=Infinity, lastZ=Infinity, pending=false, loaded:number|undefined
  const eye=new THREE.Vector3()
  function invalidate(x:number,z:number,side:number) {
    // Checks around the edge of a square reach into its neighbours.
    for (const [key,chunk] of chunks) {
      if (chunk.x+CHUNK+1<x || chunk.x-1>x+side || chunk.z+CHUNK+1<z || chunk.z-1>z+side) continue
      chunks.delete(key)
      lastX=Infinity
    }
  }
  /** Missing squares near the camera are made a few at a time, so that a step never costs more than a frame can spare. */
  function update(camera:THREE.Camera) {
    if (!ready || !map.value) return
    if (loaded!==ready.loaded) {
      chunks.clear()
      loaded=ready.loaded
      lastX=Infinity
    }
    camera.getWorldPosition(eye)
    // From this high a tuft is a couple of pixels, right under the camera: phones save the work of planting along the whole flight.
    if (mobile && eye.y-floor(eye.x,eye.z)>30) {
      mesh.visible=mesh.userData.pending=false
      lastX=Infinity
      return
    }
    if (!pending && Math.hypot(eye.x-lastX,eye.z-lastZ)<2) return
    const c0=Math.floor((eye.x-load)/CHUNK), c1=Math.floor((eye.x+load)/CHUNK), d0=Math.floor((eye.z-load)/CHUNK), d1=Math.floor((eye.z+load)/CHUNK)
    const array=buffer.array as Float32Array
    let n=0
    const start=performance.now()
    pending=false
    for (let j=d0;j<=d1;j++) for (let i=c0;i<=c1;i++) {
      const key=(i+4096)+(j+4096)*8192
      let chunk=chunks.get(key)
      if (!chunk) {
        if (performance.now()-start>1.5) { pending=true; continue }
        chunk={x:i*CHUNK,z:j*CHUNK,tufts:Float32Array.from(plantChunk(i,j,ready,floor,step,blocked))}
        chunks.set(key,chunk)
      }
      const {tufts:list}=chunk
      for (let k=0;k<list.length && n<capacity;k+=STRIDE) {
        const dx=list[k]-eye.x, dz=list[k+2]-eye.z
        if (dx*dx+dz*dz>load*load) continue
        array.set(list.subarray(k,k+STRIDE),n*STRIDE)
        n++
      }
    }
    // Squares far from the camera are forgotten, oldest first.
    if (chunks.size>500) for (const key of [...chunks.keys()].slice(0,chunks.size-350)) chunks.delete(key)
    geometry.instanceCount=n
    mesh.visible=n>0
    buffer.clearUpdateRanges(); buffer.addUpdateRange(0,Math.max(1,n)*STRIDE); buffer.needsUpdate=true
    if (!pending) { lastX=eye.x; lastZ=eye.z }
    // A measure taken while squares are missing would count less than the scene.
    mesh.userData.pending=pending
  }
  const settled=Promise.all([classes,atlas]).then(([c,texture])=>{ ready=c; map.value=texture },error=>console.warn('Erba · manca un dato',error))
  const previous=scene.onBeforeRender
  scene.onBeforeRender=function (...args) {
    previous.apply(this,args)
    // Shadow passes draw the scene again from another camera: the tufts do not cast.
    if (!args[0].shadowMap.needsUpdate) update(args[2])
  }
  return {ready:settled,invalidate}
}
