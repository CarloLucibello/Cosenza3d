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

/**
 * The sheets of the terrain fill less than half of the grid, so the textures hold pages of `page` squares a side. Nobody flies away from the
 * sheets: there a page covers 2 or 4 times as many, each the average of those it stands for. A page has a border of one square, to filter
 * without its neighbours: `slot` squares a side, `deep` heights, half as many, so that one coordinate serves both textures.
 */
const page=32, slot=page+2, deep=page/coarse+1, across=Math.ceil(columns/page), down=Math.ceil(rows/page)
/** Slots side by side in the textures. */
const row=64
export type SkyPage={i:number,j:number,side:number,column:number,line:number}
function layout() {
  const pages:SkyPage[]=[], table=new Uint8Array(2*across*down), [wideTable,tallTable]=[across,down].map(n=>Math.ceil(n/slot))
  let next=0
  const sheet=(i:number,j:number,side:number)=>{
    const half=side*page*step/2, x=west+i*page*step+half, z=north+j*page*step+half
    return cityTile.parts!.some(t=>Math.abs(x-t.x)<t.width/2+half+step && Math.abs(z-t.z)<t.depth/2+half+step)
  }
  function add(i:number,j:number,power:number) {
    if (i>=across || j>=down) return
    const side=2**power
    if (power && sheet(i,j,side)) {
      for (const [a,b] of [[0,0],[1,0],[0,1],[1,1]]) add(i+a*side/2,j+b*side/2,power-1)
      return
    }
    // The table takes the corner of the first texture.
    while (next%row<wideTable && next<tallTable*row) next++
    const column=next%row, line=Math.floor(next++/row)
    for (let v=j;v<Math.min(down,j+side);v++) for (let u=i;u<Math.min(across,i+side);u++) table.set([column+row*power,line],2*(v*across+u))
    pages.push({i:i*page,j:j*page,side,column,line})
  }
  for (let j=0;j<down;j+=4) for (let i=0;i<across;i+=4) add(i,j,2)
  return {pages,table,lines:Math.ceil(next/row)}
}
const {pages,table,lines}=layout()
export const skyPages={page,slot,deep,across,pages,width:row*slot,height:lines*slot}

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

/** The pages one after the other, row by row: the share seen low, the one seen high, the ground in half metres over `base`. */
export type SkyPlanes={shares:Uint8Array[],ground:Uint16Array}

/** The file of the build: the two shares, then the low and the high bytes of the ground. */
export function packSky({shares,ground}:SkyPlanes) {
  const cells=pages.length*slot**2, nodes=pages.length*deep**2, out=new Uint8Array(2*cells+2*nodes)
  shares.forEach((plane,c)=>differences(plane,slot,out,c*cells))
  differences(ground.map(v=>v&255),deep,out,2*cells)
  differences(ground.map(v=>v>>8),deep,out,2*cells+nodes)
  return out
}
export function openSky(file:Uint8Array):SkyPlanes {
  const cells=pages.length*slot**2, nodes=pages.length*deep**2
  const [fine,rough]=[2*cells,2*cells+nodes].map(start=>sums(file,start,nodes,deep))
  return {shares:[0,cells].map(start=>sums(file,start,cells,slot)),ground:Uint16Array.from(fine,(v,i)=>v+256*rough[i])}
}

function texture(data:Uint8Array<ArrayBuffer>|Uint16Array<ArrayBuffer>,width:number,height:number,format:THREE.PixelFormat,type:THREE.TextureDataType) {
  const map=new THREE.DataTexture(data,width,height,format,type)
  map.magFilter=map.minFilter=THREE.LinearFilter
  map.unpackAlignment=1
  map.needsUpdate=true
  // Once in the GPU nothing reads the numbers again.
  map.onUpdate=()=>{ (map.image as {data:unknown}).data=null }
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
// Where both textures keep a point of the city.
vec2 skyPlace(vec2 place) {
  vec2 cell=clamp((place-vec2(${west}.,${north}.))*${1/step},vec2(0.),vec2(${columns-.01},${rows-.01}));
  vec2 held=texelFetch(skySeen,ivec2(cell*${1/page}),0).rg*255.;
  float power=floor(held.x*${1/row}+.01);
  return (vec2(held.x-${row}.*power,held.y)*${slot}.+1.+fract(cell*${1/page}*exp2(-power))*${page}.)*vec2(${1/(row*slot)},${1/(lines*slot)});
}
#ifndef ON_GROUND
uniform sampler2D skyGround;
float overGround(vec2 at,float y) { return y-${base}.-texture2D(skyGround,at).r; }
#endif
`
  chunks.aomap_fragment+=`
  #if defined(LAMBERT) || defined(PHONG)
  if (skyStrength>0.) {
    vec3 at=cameraPosition+(normal*1.8-vViewPosition)*mat3(viewMatrix);
    vec2 place=skyPlace(at.xz), seen=texture2D(skySeen,place).rg;
    #ifdef ON_GROUND
    float up=0.;
    #else
    float up=overGround(place,at.y);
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
  const {shares:[near,above],ground}=openSky(file), width=row*slot, seen=new Uint8Array(2*width*lines*slot), floor=new Uint16Array(row*deep*lines*deep)
  for (let j=0;j<down;j++) seen.set(table.subarray(2*j*across,2*(j+1)*across),2*j*width)
  const halves=Uint16Array.from({length:ground.reduce((a,b)=>Math.max(a,b),0)+1},(_,v)=>THREE.DataUtils.toHalfFloat(v/2))
  let cell=0, node=0
  for (const {column,line} of pages) {
    for (let y=0;y<slot;y++) for (let x=0;x<slot;x++,cell++) {
      const at=2*((line*slot+y)*width+column*slot+x)
      seen[at]=near[cell]*255/levels
      seen[at+1]=above[cell]*255/levels
    }
    for (let y=0;y<deep;y++) for (let x=0;x<deep;x++,node++) floor[(line*deep+y)*row*deep+column*deep+x]=halves[ground[node]]
  }
  return {seen,floor}
}

export function showSky({seen,floor}:ReturnType<typeof skyTexels>) {
  uniform('cielo-visto').value=texture(seen,row*slot,lines*slot,THREE.RGFormat,THREE.UnsignedByteType)
  uniform('cielo-suolo').value=texture(floor,row*deep,lines*deep,THREE.RedFormat,THREE.HalfFloatType)
}

/** The shade comes in over a second, or at once. */
export function fadeSky(now:number,sudden=false) {
  if (strength.value===1) return
  since??=now
  strength.value=sudden?1:Math.min(1,(now-since)/1000)
}
