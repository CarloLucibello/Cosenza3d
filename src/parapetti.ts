import * as THREE from 'three'
import { BALCONY, balconyCode, type Balcone } from './prospetto.ts'
import type { Point } from './geo.ts'
import { parapetti } from './materials.ts'

// The shadow pass samples the same holes as the colour pass.
const width=64, height=80, strips=BALCONY.length, floor=16, rise=60
const pitch:Record<Balcone,number>={pietra:.8,ferro:1,barre:.8,pieno:1.55,mattoni:1.44,vetro:1.15}

export const solidPanel=(kind:Balcone)=>kind==='pieno'||kind==='mattoni'

export function panelUV(kind:Balcone,length:number):Point[] {
  const n=Math.max(1,Math.round(length/pitch[kind]))
  const y=(balconyCode(kind)*height+floor)/(strips*height)
  const bottom=y-(solidPanel(kind)?12/(strips*height):0), top=y+rise/(strips*height)
  return [[0,bottom],[n,bottom],[n,top],[0,top]]
}

function opacity(kind:Balcone,x:number,y:number) {
  const edge=Math.min(x,1-x)
  if (y>.95 || edge<.019) return 1
  if (solidPanel(kind)) return y<.82?1:0
  if (kind==='vetro') return y<.07 || y>.91?0:edge<.036?1:.53
  const bars=kind==='barre'?6:kind==='ferro'?5:4
  const d=Math.abs(x*bars-Math.round(x*bars))
  if (d<.052 || Math.abs(y-.1)<.017) return 1
  if (kind==='barre') return Math.abs(y-.8)<.014?1:0
  if (kind==='ferro') return Math.abs(y-.49)<.013?1:0
  const ring=Math.hypot((d-.5)*.2,y-.86)
  return Math.abs(ring-.071)<.009 || Math.abs(y-.766)<.014?1:0
}

const alpha=new Uint8Array(width*height*strips*2)
for (const kind of BALCONY) for (let j=0;j<height;j++) for (let i=0;i<width;i++) {
  let coverage=0
  for (const dx of [.25,.75]) for (const dy of [.25,.75]) {
    coverage+=opacity(kind,(i+dx)/width,(j+dy-floor)/rise)
  }
  alpha[((balconyCode(kind)*height+j)*width+i)*2+1]=Math.round(coverage*255/4)
}
const mask=new THREE.DataTexture(alpha,width,height*strips,THREE.RGFormat)
mask.wrapS=THREE.RepeatWrapping
mask.anisotropy=8
mask.magFilter=THREE.LinearFilter
mask.minFilter=THREE.LinearMipmapLinearFilter
mask.generateMipmaps=true
mask.needsUpdate=true
// Partly covered pixels on thin bars must not occlude the wall in the screen-space shadow pass.
const panel=(open:boolean)=>parapetti(new THREE.MeshLambertMaterial({
  vertexColors:true,side:THREE.DoubleSide,alphaMap:mask,alphaTest:.03,transparent:true,depthWrite:!open,forceSinglePass:true
}))
export const railing=panel(true), parapet=panel(false)
