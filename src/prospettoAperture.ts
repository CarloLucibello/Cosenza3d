import { letteraAl, upperCode, type Campata, type MisuraApertura } from './prospetto.ts'

export type Apertura={left:number,right:number,bottom:number,head:number,depth:number,rise:number,frame:boolean,sill:number}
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
  const add=(left:number,right:number,bottom:number,head:number,depth:number,rise=0,frame=true,sill=0)=>{
    apertures.push({left,right,bottom,head,depth,rise,frame,sill})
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
    add(cx-width/2,cx+width/2,base+low,base+head,depth,kind==='A'?width*.5:0,kind!=='l',sill)
  }
  return apertures
}

export type AperturaMisurata=Apertura & { floor:number, kind:number, sporgenza?:number }
export const aperturaAssegnata=(a:AperturaMisurata)=>[a.left,a.right,a.bottom,a.head]
export const stileApertura=(a:AperturaMisurata)=>[a.kind,a.depth,a.floor]

/** Convert measurements to the metres of the packed bay without changing their size or centring them. */
export function apertureMisurate(m:Campata,row:(piano:number)=>string|undefined,misure:readonly MisuraApertura[],
  from:number,width:number,wall:number,split:number,top:number,reverse:boolean) {
  const measured=new Map<number,AperturaMisurata>()
  // The estimated ground floor can end above a measured sill. Preserve terrain clearance and the actual shop or door below it.
  let previous=Math.max(.2-m.groundHeight,...aperture(m).filter(a=>a.bottom<0).map(a=>a.head+.03))
  for (const {piano,sinistra,destra,basso,alto,out,sporgenza} of [...misure].sort((a,b)=>a.piano-b.piano)) {
    if (!Number.isInteger(piano) || piano<1 || piano>m.floors || measured.has(piano-1)) continue
    const l=row(piano)
    if (!l || !'WDBCLSANVl'.includes(l)) continue
    const kind=upperCode(l), floor=piano-1, floorY=floor*m.storey
    const left=(reverse?wall-destra:sinistra)-from, right=(reverse?wall-sinistra:destra)-from
    const bottom=basso-split, head=alto-split, centre=(bottom+head)/2
    if (![left,right,bottom,head].every(Number.isFinite) || left<0 || right>width ||
      right-left<.02 || head-bottom<.02 || bottom<previous || head>Math.min(top,m.floors*m.storey) ||
      centre<floorY || centre>=floorY+m.storey) continue
    const rise=l==='A'?(right-left)*.5:0
    if (rise && head-bottom<=rise) continue
    const estimated=l==='V'?.05:'Ll'.includes(l)?1.35:m.family===2?.34:m.family===1?.12:.24
    const depth=out!==undefined && Number.isFinite(out) && out<=0?-out:estimated
    const sill=m.sill && 'WAN'.includes(l)?m.sill>1?.1:.06:0
    previous=head
    measured.set(floor,{left,right,bottom,head,depth,rise,frame:l!=='l',sill,floor,kind,sporgenza:l==='B' && sporgenza!==undefined && sporgenza>0 && Number.isFinite(sporgenza)?sporgenza:undefined})
  }
  return measured
}
