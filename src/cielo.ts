import * as THREE from 'three'
import { cityTile } from './areas.ts'
import { uniform } from './ricette.ts'

// Extending the map must not move the light cells on the old streets.
const skyStep=4
const skyWest=Math.floor((cityTile.x-cityTile.width/2)/skyStep)*skyStep
const skyNorth=Math.floor((cityTile.z-cityTile.depth/2)/skyStep)*skyStep

/**
 * How much of the sky each point sees between the houses. Squares of `step` metres over `cityTile`, rows from north to south: for each one
 * the share seen at `low` and at `high` metres above the ground, then every `coarse` squares the height of the ground.
 */
export const skyGrid={
  step:skyStep, coarse:2, low:1.5, high:10, base:150, levels:31,
  west:skyWest, north:skyNorth,
  columns:Math.ceil((cityTile.x+cityTile.width/2-skyWest)/skyStep), rows:Math.ceil((cityTile.z+cityTile.depth/2-skyNorth)/skyStep)
}
const {step,coarse,low,high,base,levels,west,north,columns,rows}=skyGrid
export const wide=Math.ceil(columns/coarse)+1, tall=Math.ceil(rows/coarse)+1

// Best of the left, upper and upper-left neighbours, as in PNG.
function guess(a:number,b:number,c:number) {
  const p=a+b-c, x=Math.abs(p-a), y=Math.abs(p-b), z=Math.abs(p-c)
  return x<=y && x<=z?a:y<=z?b:c
}
function differences(plane:ArrayLike<number>,width:number,out:Uint8Array,start:number) {
  for (let i=0;i<plane.length;i++) {
    const x=i%width
    out[start+i]=plane[i]-guess(x?plane[i-1]:0,i>=width?plane[i-width]:0,x && i>=width?plane[i-width-1]:0)
  }
}
function sums(file:Uint8Array,start:number,length:number,width:number) {
  const plane=new Uint8Array(length)
  for (let i=0;i<length;i++) {
    const x=i%width
    plane[i]=file[start+i]+guess(x?plane[i-1]:0,i>=width?plane[i-width]:0,x && i>=width?plane[i-width-1]:0)
  }
  return plane
}

/** The file of the build: the share seen low, the one seen high, the low and the high bytes of the ground in half metres over `base`. */
export function packSky(shares:Uint8Array[],ground:Uint16Array) {
  const cells=columns*rows, out=new Uint8Array(2*cells+2*ground.length)
  shares.forEach((plane,c)=>differences(plane,columns,out,c*cells))
  differences(ground.map(v=>v&255),wide,out,2*cells)
  differences(ground.map(v=>v>>8),wide,out,2*cells+ground.length)
  return out
}
export function openSky(file:Uint8Array) {
  const cells=columns*rows, nodes=wide*tall
  const [fine,rough]=[2*cells,2*cells+nodes].map(start=>sums(file,start,nodes,wide))
  return {shares:[0,cells].map(start=>sums(file,start,cells,columns)),ground:Uint16Array.from(fine,(v,i)=>v+256*rough[i])}
}

function texture(data:Uint8Array<ArrayBuffer>|Uint16Array<ArrayBuffer>,width:number,height:number,format:THREE.PixelFormat,type:THREE.TextureDataType) {
  const map=new THREE.DataTexture(data,width,height,format,type)
  map.magFilter=map.minFilter=THREE.LinearFilter
  map.unpackAlignment=1
  map.needsUpdate=true
  return map
}

const strength=uniform<number>('cielo-forza')
strength.value=0
let since:number|undefined

const shared:Record<string,THREE.IUniform>={}
/** Adds to every lit material values that change during the game. Three.js gives each material a copy of its own values, which would stay behind. */
export function shareWithLit(values:Record<string,THREE.IUniform>) {
  if (!Object.keys(shared).length) {
    const {clone}=THREE.UniformsUtils
    THREE.UniformsUtils.clone=<T extends Record<string,THREE.IUniform>>(source:T)=>{
      const own=Object.entries(source), copies=clone(Object.fromEntries(own.filter(([name])=>!(name in shared))))
      return {...copies,...Object.fromEntries(own.filter(([name])=>name in shared))} as T
    }
  }
  Object.assign(shared,values)
  for (const name of ['lambert','phong'] as const) Object.assign(THREE.ShaderLib[name].uniforms,values)
}

/** Dims the light of the sky, in every lit material, where walls hide it, once `showSky` has the file. Call it before the materials are made. */
export function hideSky() {
  uniform('cielo-visto').value=uniform('cielo-suolo').value=texture(new Uint8Array(4),1,1,THREE.RGBAFormat,THREE.UnsignedByteType)
  const chunks=THREE.ShaderChunk
  if (chunks.aomap_pars_fragment.includes('skySeen')) return
  chunks.aomap_pars_fragment+=`
uniform sampler2D skySeen;
uniform float skyStrength;
#ifndef ON_GROUND
uniform sampler2D skyGround;
#endif
`
  chunks.aomap_fragment+=`
  #if defined(LAMBERT) || defined(PHONG)
  if (skyStrength>0.) {
    vec3 outward=normal*mat3(viewMatrix);
    vec3 at=cameraPosition-vViewPosition*mat3(viewMatrix)+outward*1.8;
    vec2 cell=(at.xz-vec2(${west}.,${north}.))/${step}.;
    vec2 seen=texture2D(skySeen,cell/vec2(${columns}.,${rows}.)).rg;
    #ifdef ON_GROUND
    float up=0.;
    #else
    float up=at.y-${base}.-texture2D(skyGround,(cell/${coarse}.+.5)/vec2(${wide}.,${tall}.)).r;
    #endif
    float sky=up<${high}.?mix(seen.r,seen.g,clamp((up-${low})/${high-low},0.,1.)):mix(seen.g,1.,smoothstep(${high}.,${3*high}.,up));
    // What the sky does not light is lit by the walls and the ground in front, which are darker and warmer.
    reflectedLight.indirectDiffuse*=mix(vec3(1.),mix(vec3(.43,.405,.375),vec3(1.),sky*sky*(3.-2.*sky)),skyStrength);
  }
  #endif
  `
  shareWithLit({skySeen:uniform('cielo-visto'),skyGround:uniform('cielo-suolo'),skyStrength:strength})
}

/** The numbers of the two textures. Slow: see src/officina.ts. */
export function skyTexels(file:Uint8Array) {
  const {shares:[near,above],ground}=openSky(file), both=new Uint8Array(2*near.length)
  for (let i=0;i<near.length;i++) { both[2*i]=near[i]*255/levels; both[2*i+1]=above[i]*255/levels }
  return {both,ground}
}

export function showSky({both,ground}:ReturnType<typeof skyTexels>) {
  const halves=Uint16Array.from({length:ground.reduce((a,b)=>Math.max(a,b),0)+1},(_,v)=>THREE.DataUtils.toHalfFloat(v/2))
  uniform('cielo-visto').value=texture(both,columns,rows,THREE.RGFormat,THREE.UnsignedByteType)
  uniform('cielo-suolo').value=texture(ground.map(v=>halves[v]),wide,tall,THREE.RedFormat,THREE.HalfFloatType)
}

/** The shade comes in over a second, or at once. */
export function fadeSky(now:number,sudden=false) {
  if (strength.value===1) return
  since??=now
  strength.value=sudden?1:Math.min(1,(now-since)/1000)
}
