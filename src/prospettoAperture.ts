import { BufferAttribute, type BufferGeometry } from 'three'
import { letteraAl, upperCode, type Campata, type MisuraApertura, type RettangoloFacciata } from './prospetto.ts'

export type Contorno={left:number,right:number,bottom:number,head:number}
export type Apertura=Contorno&{depth:number,rise:number,frame:boolean,sill:number,floor?:number}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
export const shopArchRise=.36

// The same float operations as speck() in prospettoShader.ts. In particular, keep the old houses' irregular axes.
function h2(x:number,y:number) {
  const f=Math.fround
  const fract=(v:number)=>f(v-Math.floor(v))
  const a=fract(f(f(x)*f(.1031))), b=fract(f(f(y)*f(.103))), c=fract(f(f(x)*f(.0973)))
  const dot=f(f(f(a*f(b+f(33.33)))+f(b*f(c+f(33.33))))+f(c*f(a+f(33.33))))
  return fract(f(f(f(a+dot)+f(b+dot))*f(c+dot)))
}

/** The opening contours drawn by upperOpening() and groundFloor(), in the packed bay's UV coordinates. */
export function aperture(m:Campata) {
  const {width:w,storey:st,groundHeight:gh,seed}=m, apertures:Apertura[]=[]
  const s=seed+1
  const add=(left:number,right:number,bottom:number,head:number,depth:number,rise=0,frame=true,sill=0,floor?:number)=>{
    apertures.push({left,right,bottom,head,depth,rise,frame,sill,floor})
  }
  const gd=Math.min(gh,Math.max(1.15*st,3.4)), mid=w*.5, ground=(lo:number,hi:number,y:number,top:number,d:number,rise=0,frame=true,sill=0)=>{
    // At y=0 starts the first upper floor, even when the rounded height leaves less room for a high window.
    if (top<=gh) add(lo,hi,y-gh,top-gh,d,rise,frame,sill)
  }
  switch (m.ground) {
    case 'S': case 'A': case 'G': case 'H': case 'X':
      ground(.2,w-.2,.07,Math.max(gd-.78,Math.min(2.22,gd-.24)),m.ground==='X'?.18:.22,
        'AH'.includes(m.ground)?shopArchRise:0,true,.075)
      break
    case 'P': case 'Q': {
      const half=clamp(w*.5,1.25,1.7)*.5
      ground(mid-half,mid+half,0,Math.min(2.55,gd-.35),.2,m.ground==='Q'?half:0,false)
      break
    }
    case 'R': {
      const width=Math.min(w-.24,clamp(w-.6,2.2,3.1)), x=(w-width)*(w>=3.9?.2+.6*h2(Math.fround(s*1.7),63):.5)
      ground(x,x+width,0,Math.min(2.4,gd-.4),.17,0,false)
      break
    }
    case 'E': case 'O':
      ground(mid-.85,mid+.85,.08,Math.min(2.7,gd-.35),.5,0,false,.06)
      break
    case 'W': {
      const half=clamp(w*.34,.7,1.1)*.5
      ground(mid-half,mid+half,1.15,2.25,.2,0,true,.08)
      break
    }
    case 'F':
      ground(.35,w-.35,.08,Math.min(2.7,gd-.4),.22,0,true,.075)
  }
  const sizing=[1,1.14,.88,1.25][m.size], wallDepth=m.family===2?.34:m.family===1?.12:.24
  for (let k=0;k<m.floors;k++) {
    const j=m.floors-1-k, kind=letteraAl(m.column,m.top,m.exceptions,j), base=k*st
    let cx=mid, low=.98, head=2.28, width=0, depth=wallDepth
    switch (kind) {
      case 'W': {
        const tall=h2(s,4)
        width=clamp(w*.4*sizing,.78,1.5)
        head=low+(tall<.3?1.5:tall<.7?1.32:1.2)
        break
      }
      case 'D': case 'B': case 'C':
        width=clamp(w*.36*sizing,.82,1.3); low=.02; head=2.26
        break
      case 'L': case 'l':
        width=w*.7; low=.05; head=2.5; depth=1.35
        break
      case 'S':
        width=w-.2; low=.95; head=2.15
        break
      case 'A':
        width=clamp(w*.34,.8,1.1); low=.62; head=2.5
        break
      case 'N':
        width=.62; low=st*.5-.1+.25*(h2(s,2)-.5); head=low+.96
        break
      case 'V':
        width=w*.84; low=.12; head=2.3; depth=.05
        break
      default: continue
    }
    if (!j && 'WDBC'.includes(kind)) head=Math.min(head,st-.68)
    if (m.family===2 && !'SVLl'.includes(kind)) {
      const n=Math.fround(Math.fround(s*Math.fround(1.37))+Math.fround(j*Math.fround(11.1)))
      cx+=(h2(n,5)-.5)*.34*clamp((w-width)/.6,0,1)
      const dy=low>=.3?(h2(n,6)-.5)*.2:0
      low+=dy; head+=dy
    }
    const sill=m.sill && 'WAN'.includes(kind)?m.sill>1?.1:.06:0
    add(cx-width/2,cx+width/2,base+low,base+head,depth,kind==='A'?width*.5:0,kind!=='l',sill,k)
  }
  return apertures
}

export type AperturaMisurata=Apertura&{kind:number,sporgenza?:number,parapetto?:Contorno,fondo?:Contorno,contorno:Contorno}
/** Measured rows count from the top. Each bit in skip suppresses a generated row counted from the bottom. */
export type MisureCampata={aperture:Map<number,AperturaMisurata>,skip:number}
export type AperturaShader={misura?:AperturaMisurata,piano?:number,skip:number}
const bounds=({left,right,bottom,head}:Contorno)=>[left,right,bottom,head]
const overlaps=(a:Contorno,b:Contorno)=>a.left<b.right && a.right>b.left && a.bottom<b.head && a.head>b.bottom
export function attributiAperture(geometry:BufferGeometry,faces:[number,number,AperturaShader][]) {
  const count=geometry.getAttribute('position').count
  const opening=new Float32Array(count*4), style=new Float32Array(count*4), back=new Float32Array(count*4)
  for (const [first,n,{misura,piano,skip}] of faces) {
    const front=misura && bounds(misura), rear=misura?.fondo && bounds(misura.fondo)
    const values=[misura?.kind??0,misura?.depth??0,piano??0,skip]
    for (let i=4*first;i<4*(first+n);i+=4) {
      if (front) opening.set(front,i)
      if (rear) back.set(rear,i)
      style.set(values,i)
    }
  }
  geometry.setAttribute('opening',new BufferAttribute(opening,4))
  geometry.setAttribute('openingStyle',new BufferAttribute(style,4))
  geometry.setAttribute('openingBack',new BufferAttribute(back,4))
}

/** Convert measurements to the metres of the packed bay without changing their size or centring them. */
export function apertureMisurate(m:Campata,row:(piano:number)=>string|undefined,misure:readonly MisuraApertura[],
  from:number,width:number,wall:number,split:number,top:number,foot:number,floors:number,reverse:boolean):MisureCampata {
  const measured=new Map<number,AperturaMisurata>()
  const convert=({sinistra,destra,basso,alto}:RettangoloFacciata):Contorno=>({
    left:(reverse?wall-destra:sinistra)-from,right:(reverse?wall-sinistra:destra)-from,bottom:basso-split,head:alto-split
  })
  const fits=({left,right,bottom,head}:Contorno)=>[left,right,bottom,head].every(Number.isFinite) &&
    left>=0 && right<=width && right-left>=.02 && head-bottom>=.02 && bottom>=foot-split+.2 && head<=top
  const estimatedOpenings=aperture(m), ground=estimatedOpenings.filter(a=>a.floor===undefined).map(a=>({...a,head:a.head+.03}))
  let skip=0
  for (const raw of [...misure].sort((a,b)=>a.piano-b.piano)) {
    const {piano,out,sporgenza,parapetto}=raw, j=floors-piano
    if (!Number.isInteger(piano) || piano<1 || piano>floors || measured.has(j)) continue
    const l=row(piano)
    if (!l || !'WDBCLSANVl'.includes(l)) continue
    const vano=convert(raw)
    if (!fits(vano)) continue
    const loggia='Ll'.includes(l), rail=loggia && parapetto?convert(parapetto):undefined
    const front=rail && fits(rail)?rail:undefined
    // The top of the mouth is inferred from the rear opening and the measured parapet.
    const mouth=front?{
      left:Math.min(front.left,vano.left),right:Math.max(front.right,vano.right),
      bottom:Math.min(front.bottom,vano.bottom),head:Math.min(top,Math.max(vano.head+.12,front.head+.25)),
    }:vano
    if (ground.some(a=>overlaps(a,mouth)) || [...measured.values()].some(a=>overlaps(a,mouth))) continue
    const rise=l==='A'?(mouth.right-mouth.left)*.5:0
    if (rise && mouth.head-mouth.bottom<=rise) continue
    const estimated=l==='V'?.05:'Ll'.includes(l)?1.35:m.family===2?.34:m.family===1?.12:.24
    const depth=out!==undefined && Number.isFinite(out) && out<=0?-out:estimated
    const sill=m.sill && 'WAN'.includes(l)?m.sill>1?.1:.06:0
    measured.set(j,{...mouth,contorno:mouth,depth,rise,frame:!loggia,sill,kind:upperCode(l),
      parapetto:front,fondo:loggia?vano:undefined,
      sporgenza:l==='B' && sporgenza!==undefined && sporgenza>0 && Number.isFinite(sporgenza)?sporgenza:undefined})
    if (j<m.floors) skip|=1<<(m.floors-1-j)
    for (const a of estimatedOpenings) if (a.floor!==undefined && overlaps(a,mouth)) skip|=1<<a.floor
  }
  // The shader draws the casing, hood and sill on the wall outside the glass.
  const holes=[...measured.values(),...estimatedOpenings.filter(a=>a.floor===undefined || !(skip&(1<<a.floor)))]
  for (const a of measured.values()) {
    if (!a.frame) continue
    let left=Math.max(0,a.left-.14), right=Math.min(width,a.right+.14)
    let bottom=Math.max(foot-split,a.bottom-.42), head=Math.min(top,a.head+.22)
    for (const b of holes) {
      if (b===a) continue
      if (b.head<=a.bottom) bottom=Math.max(bottom,(b.head+a.bottom)/2)
      else if (b.bottom>=a.head) head=Math.min(head,(b.bottom+a.head)/2)
      else if (b.right<=a.left) left=Math.max(left,(b.right+a.left)/2)
      else if (b.left>=a.right) right=Math.min(right,(b.left+a.right)/2)
    }
    a.contorno={left,right,bottom,head}
  }
  return {aperture:measured,skip}
}

/** Rectangles of the wall remaining after the openings are cut. */
export function pareteForata(width:number,bottom:number,top:number,holes:readonly Contorno[],
  add:(left:number,right:number,bottom:number,top:number)=>void) {
  const levels=[...new Set([bottom,top,...holes.flatMap(a=>[a.bottom,a.head])])].sort((a,b)=>a-b)
  const order=[...holes].sort((a,b)=>a.left-b.left)
  for (let i=1;i<levels.length;i++) {
    const low=levels[i-1], high=levels[i]
    let left=0
    for (const hole of order) {
      if (hole.bottom>=high || hole.head<=low) continue
      if (hole.left>left) add(left,hole.left,low,high)
      left=Math.max(left,hole.right)
    }
    if (width>left) add(left,width,low,high)
  }
}
