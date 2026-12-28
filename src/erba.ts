import * as THREE from 'three'
import { classGrid, groundKinds, type GroundKind } from './classi.ts'
import { clamp, random, type Ground } from './geo.ts'
import { cell, columns as roadColumns, north as roadNorth, rows as roadRows, west as roadWest } from './roadShader.ts'
import { uniform } from './ricette.ts'

/**
 * Grass and weeds near the camera: instanced tufts of a few blades, placed on a fixed grid from the classes of the ground
 * (public/data/suolo.webp, see src/classi.ts) and from its height. Tufts are made in squares of CHUNK metres, kept while they are near,
 * so that moving the camera only copies them.
 */
export const tufts={ lawn:0, dry:1, weed:2, flower:3 } as const

const CHUNK=8
const STRIDE=10
/** Packed raster: per square of the classes, the class in the low 3 bits and, in bit 3, whether a wall is within 75 cm outside. */
export type Classes={ read:(x:number,z:number)=>number }

/** What the packed value of a square says. */
export const kindOf=(value:number):GroundKind=>groundKinds[value&7] ?? 'ignoto'
export const nearWall=(value:number)=>(value&8)!==0

/** Packs the bytes of suolo.webp (R channel of each pixel, rows from north to south) into nibbles. */
export function packClasses(bytes:ArrayLike<number>,columns=classGrid.columns,rows=classGrid.rows):Classes {
  const packed=new Uint8Array(Math.ceil(columns*rows/2))
  for (let i=0;i<columns*rows;i++) {
    const v=bytes[i], wall=(v>>3)&15, nibble=(v&7)|(wall>=5 && wall<=8 ? 8 : 0)
    packed[i>>1]|=nibble<<((i&1)*4)
  }
  return {read:(x,z)=>{
    const i=Math.floor((x-classGrid.west)/classGrid.step), j=Math.floor((z-classGrid.north)/classGrid.step)
    if (i<0 || j<0 || i>=columns || j>=rows) return 0
    const k=i+columns*j
    return packed[k>>1]>>((k&1)*4)&15
  }}
}

/** Decodes suolo.webp in bands of rows, so that the colour image never exists whole. */
export async function loadClasses(url:string):Promise<Classes> {
  const response=await fetch(url)
  if (!response.ok) throw new Error('Dati mancanti · '+url)
  const bitmap=await createImageBitmap(await response.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
  const {columns,rows}=classGrid
  if (bitmap.width!==columns || bitmap.height!==rows) throw new Error('suolo.webp non ha le dimensioni attese')
  const canvas=document.createElement('canvas'), band=256
  canvas.width=columns; canvas.height=band
  const g=canvas.getContext('2d',{willReadFrequently:true})!
  const bytes=new Uint8Array(columns*rows)
  for (let y=0;y<rows;y+=band) {
    const h=Math.min(band,rows-y)
    g.clearRect(0,0,columns,band)
    g.drawImage(bitmap,0,y,columns,h,0,0,columns,h)
    const {data}=g.getImageData(0,0,columns,h)
    for (let i=0;i<columns*h;i++) bytes[y*columns+i]=data[4*i]
  }
  bitmap.close()
  return packClasses(bytes)
}

/** Whether a point is within `gap` metres of a road or a path of the tables of src/roadSurface.ts. */
export function roadReader({offsets,segments}:{offsets:Float32Array,segments:Float32Array}) {
  return (x:number,z:number,gap:number)=>{
    const col=Math.floor((x-roadWest)/cell), row=Math.floor((z-roadNorth)/cell)
    if (col<0 || col>=roadColumns || row<0 || row>=roadRows) return false
    const bucket=row*roadColumns+col
    for (let j=offsets[bucket];j<offsets[bucket+1];j++) {
      const i=offsets[j]*4, length=segments[i+4], half=segments[i+5]
      if (!length) continue
      const u=x-segments[i], v=z-segments[i+1], dx=segments[i+2], dz=segments[i+3], t=clamp(u*dx+v*dz,0,length)
      if ((u-dx*t)**2+(v-dz*t)**2<(half+gap)**2) return true
    }
    return false
  }
}

const paved=new Set<GroundKind>(['asfalto','lastre','cemento','ignoto'])
// Linear colours of the grass over each class: living lawn, straw on waste ground, dust, gravel.
const colours:Record<string,number[]>={ erba:[.12,.165,.06], incolto:[.23,.2,.1], terra:[.2,.15,.085], ghiaia:[.16,.15,.09] }
const straw=[.27,.22,.11], leaf=[.09,.15,.04]

/** The tufts of a square of CHUNK metres: x, y, z, kind, height, turn, phase, then the linear colour. Deterministic from its place. */
export function plantChunk(ci:number,cj:number,classes:Classes,floor:Ground,step:number,blocked:(x:number,z:number)=>boolean=()=>false):number[] {
  const rand=random(Math.imul(ci+4096,73856093)^Math.imul(cj+4096,19349663)), out:number[]=[]
  const put=(x:number,z:number,tuft:number,height:number,ground:GroundKind,bright:number)=>{
    const c=tuft===tufts.dry ? straw : tuft===tufts.weed || tuft===tufts.flower ? leaf : colours[ground] ?? colours.erba
    out.push(x,floor(x,z)-.02,z,tuft,height,rand(),rand(),c[0]*bright,c[1]*bright,c[2]*bright)
  }
  for (let a=0;a<CHUNK;a+=step) for (let b=0;b<CHUNK;b+=step) {
    const x=ci*CHUNK+a+(rand()*.8+.1)*step, z=cj*CHUNK+b+(rand()*.8+.1)*step
    const value=classes.read(x,z), kind=kindOf(value)
    const roll=rand(), bright=.8+rand()*.4, h=rand(), edge=rand()
    // Nothing on what is paved, nor inside a house.
    if (paved.has(kind) || blocked(x,z)) continue
    if ([[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]].some(([u,v])=>paved.has(kindOf(classes.read(x+u,z+v))))) {
      // Along the roads and the walls, where it is not paved, weeds grow.
      if (edge<.5) put(x,z,roll<.6?tufts.dry:tufts.weed,.15+h*.2,kind,bright)
      continue
    }
    let tuft:number, height:number
    if (kind==='erba') {
      if (roll>.93) continue
      tuft=roll<.04?tufts.weed:roll<.055?tufts.flower:roll<.09?tufts.dry:tufts.lawn
      height=tuft===tufts.lawn?.07+h*.09:tuft===tufts.dry?.22+h*.2:tuft===tufts.flower?.12+h*.1:.1+h*.1
    } else if (kind==='incolto') {
      if (roll>.85) continue
      tuft=roll<.45?tufts.dry:roll<.65?tufts.weed:roll<.7?tufts.flower:tufts.lawn
      height=tuft===tufts.dry?.25+h*.3:tuft===tufts.lawn?.08+h*.1:.12+h*.14
    } else if (kind==='terra') {
      if (roll>.25) continue
      tuft=roll<.12?tufts.dry:tufts.weed
      height=.12+h*.2
    } else {
      if (roll>.12) continue
      tuft=tufts.weed
      height=.1+h*.14
    }
    put(x,z,tuft,height,kind,bright)
    // A weed at the foot of a wall comes with a second one.
    if (nearWall(value) && roll<.5 && !blocked(x+.15,z+.1)) put(x+.15,z+.1,tufts.weed,.2+h*.25,kind,bright)
  }
  return out
}

// A tuft of twelve blades, each a strip of three triangles with a side (-1, 0, 1) and a height along the blade; the kinds differ in the shader.
function template() {
  const along:number[]=[], blade:number[]=[], side:number[]=[], index:number[]=[]
  for (let b=0;b<12;b++) {
    const base=along.length
    for (const [s,t] of [[-1,0],[1,0],[-.8,.5],[.8,.5],[0,1]]) { along.push(t); blade.push(b); side.push(s) }
    index.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4)
  }
  const g=new THREE.InstancedBufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(along.length*3),3))
  g.setAttribute('along',new THREE.Float32BufferAttribute(along,1))
  g.setAttribute('blade',new THREE.Float32BufferAttribute(blade,1))
  g.setAttribute('side',new THREE.Float32BufferAttribute(side,1))
  g.setIndex(index)
  return g
}

const vertexShader=/* glsl */`
attribute vec3 offset;
attribute vec4 info;
attribute vec3 tone;
attribute float along;
attribute float blade;
attribute float side;
uniform float seconds;
varying vec4 vInfo;
varying vec3 vTone;
varying float vAlong;
varying float vBlade;
`
const bladeShader=/* glsl */`
  int kind=int(info.x+.5);
  float tall=info.y, turn=info.z*6.2831853, phase=info.w;
  // Kinds: lawn blades, dry tall grass, broad weeds, flowers on a stem. Blades beyond the count of the kind fold into the root.
  float count=kind==2||kind==3?5.:kind==1?10.:12.;
  float seed=fract(sin(blade*12.9898+phase*78.233)*43758.5453);
  float fade=1.-smoothstep(RANGE-6.,RANGE,length(offset.xz-cameraPosition.xz));
  float h=tall*(.55+.5*seed)*fade*(blade<count?1.:0.);
  float a=turn+blade*2.4;
  vec2 out2=vec2(cos(a),sin(a)), across=vec2(-out2.y,out2.x);
  float root=(.01+.06*seed)*(kind==2?2.:1.);
  float spread=kind==2?.4:kind==3?.04:kind==1?.2:.16;
  float lean=kind==1?.6:kind==2?.5:kind==3?.1:.3;
  // Width: a thin blade tapering to the tip; a weed leaf is broad in the middle; the head of a flower is a small wedge.
  float w=kind==2?.03*sin(3.1416*min(along,1.)*.9+.1):kind==3?(along>.8?.022:.003):kind==1?.003*(1.-.8*along):.0034*(1.-.85*along);
  float bend=along*along*(kind==1?.5:.25);
  vec2 flat2=out2*(root+(spread*along+lean*along*along)*h)+across*side*w;
  float t=seconds*1.6+phase*40.+(offset.x+offset.z)*.35;
  flat2+=vec2(sin(t)+.4*sin(t*2.7+1.),cos(t*.9)+.3*sin(t*2.1))*.05*along*along*min(h*(kind==1?3.:2.),.5);
  vec3 transformed=vec3(flat2.x,along*h*(1.-bend),flat2.y)+offset;
  vInfo=info; vTone=tone; vAlong=along; vBlade=seed;
`

/** Grass and weeds around the camera, on the classes of the ground, with the floor of the walk. `classes` may arrive late. */
export function grass(scene:THREE.Scene,floor:Ground,blocked:(x:number,z:number)=>boolean,mobile:boolean,classes:Promise<Classes>) {
  const range=mobile?12:22, step=mobile?.62:.42, load=range+4, capacity=mobile?1500:9000
  const chunks=new Map<number,Float32Array>()
  const geometry=template()
  const buffer=new THREE.InstancedInterleavedBuffer(new Float32Array(capacity*STRIDE),STRIDE)
  buffer.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('offset',new THREE.InterleavedBufferAttribute(buffer,3,0))
  geometry.setAttribute('info',new THREE.InterleavedBufferAttribute(buffer,4,3))
  geometry.setAttribute('tone',new THREE.InterleavedBufferAttribute(buffer,3,7))
  geometry.instanceCount=0
  const material=new THREE.MeshLambertMaterial({side:THREE.DoubleSide})
  Object.assign(material,{defines:{RANGE:range.toFixed(1)}})
  material.onBeforeCompile=shader=>{
    shader.uniforms.seconds=uniform<number>('secondi')
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+vertexShader)
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>',bladeShader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec4 vInfo;
      varying vec3 vTone;
      varying float vAlong;
      varying float vBlade;`)
      .replace('#include <color_fragment>',`
      diffuseColor.rgb*=vTone*(.62+.6*vAlong*(.7+.5*vBlade));
      if (int(vInfo.x+.5)==3 && vAlong>.88) {
        // The head of a flower: white, yellow, violet or pink, one colour for the tuft.
        float c=fract(vInfo.w*7.3);
        diffuseColor.rgb=c<.35?vec3(.62,.6,.5):c<.6?vec3(.7,.5,.03):c<.8?vec3(.22,.08,.34):vec3(.6,.14,.25);
      }`)
      // Seen from either side, a blade is lit as the ground under it.
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);')
  }
  material.customProgramCacheKey=()=>'erba'+(mobile?'m':'c')
  const mesh=new THREE.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.receiveShadow=true
  mesh.visible=false
  mesh.name='Erba'
  scene.add(mesh)

  let ready:Classes|undefined, lastX=Infinity, lastZ=Infinity, pending=false
  const eye=new THREE.Vector3()
  /** Missing squares near the camera are made a few at a time, so that a step never costs more than a frame can spare. */
  function update(camera:THREE.Camera) {
    if (!ready) return
    camera.getWorldPosition(eye)
    if (!pending && Math.hypot(eye.x-lastX,eye.z-lastZ)<2) return
    const c0=Math.floor((eye.x-load)/CHUNK), c1=Math.floor((eye.x+load)/CHUNK), d0=Math.floor((eye.z-load)/CHUNK), d1=Math.floor((eye.z+load)/CHUNK)
    const array=buffer.array as Float32Array
    let n=0
    const start=performance.now()
    pending=false
    for (let j=d0;j<=d1;j++) for (let i=c0;i<=c1;i++) {
      const key=(i+4096)+(j+4096)*8192
      let list=chunks.get(key)
      if (!list) {
        if (performance.now()-start>1.5) { pending=true; continue }
        list=Float32Array.from(plantChunk(i,j,ready,floor,step,blocked))
        chunks.set(key,list)
      }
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
  }
  const settled=classes.then(c=>{ ready=c },error=>console.warn('Erba · niente classi del suolo',error))
  const previous=scene.onBeforeRender
  scene.onBeforeRender=function (...args) {
    previous.apply(this,args)
    // Shadow passes draw the scene again from another camera: the tufts do not cast.
    if (!args[0].shadowMap.needsUpdate) update(args[2])
  }
  return settled
}
