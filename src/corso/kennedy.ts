import * as THREE from 'three'
import { box, tri, type Batch, type Vec } from '../buildings.ts'
import { random } from '../geo.ts'
import { poster } from '../places/ovest/insegne.ts'
import type { Front, Mason, Opening } from './palazzo.ts'
import type { Look } from './types.ts'

// Pixel rectangles shared by the photograph sampler and the builder. Each has a border for the mipmaps.
export const atlasWidth=512, atlasHeight=1024, padding=4
export const tiles={
  pier: {y:0,cols:5,height:320,count:10},
  panel:{y:640,cols:3,height:96,count:6},
  head: {y:832,cols:3,height:84,count:3},
  edge: {y:916,cols:2,height:36,count:6},
}
type Finish=keyof typeof tiles
export function tile(part:Finish,index:number) {
  const {y,cols,height,count}=tiles[part], i=index%count, width=Math.floor(atlasWidth/cols)
  return {x:i%cols*width,y:y+Math.floor(i/cols)*height,width,height}
}

export function cladding() {
  const map=new THREE.Texture()
  map.name='kennedy'
  map.userData.local=true
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  return map
}

const white=new THREE.Color(1,1,1)
function facing(batch:Batch,part:Finish,index:number,a:Vec,b:Vec,c:Vec,d:Vec,normal:Vec) {
  const {x,y,width,height}=tile(part,index)
  const left=(x+padding)/atlasWidth, right=(x+width-padding)/atlasWidth
  const bottom=1-(y+height-padding)/atlasHeight, top=1-(y+padding)/atlasHeight
  tri(batch,[a,b,c],white,normal,[[left,bottom],[right,bottom],[right,top]])
  tri(batch,[a,c,d],white,normal,[[left,bottom],[right,top],[left,top]])
}

// Keep the grain continuous up each pier, even where an adjacent opening starts or ends.
export function kennedyWall(m:Mason,f:Front,openings:Opening[],low:number,high:number,floor:number) {
  const normal:Vec=[f.normals[0][0],0,f.normals[0][1]]
  const face=(part:Finish,index:number,a:number,b:number,y:number,z:number,out=0)=>{
    if (b-a<.01 || z-y<.01) return
    facing(m.skin.kennedy,part,index,m.point(f,a,y,out),m.point(f,b,y,out),m.point(f,b,z,out),m.point(f,a,z,out),normal)
  }
  let start=0
  for (const [i,o] of openings.entries()) {
    const index=7*floor+i
    face('pier',index,start,o.from,low,high)
    if (o.kind==='W') {
      face('panel',2*floor+(i-1)/2,o.from,o.to,low,o.low,.015)
      face('head',index,o.from,o.to,o.high,high)
    } else {
      face('edge',index,o.from,o.to,low,o.low)
      face('edge',index,o.from,o.to,o.high,high)
    }
    start=o.to
  }
  face('pier',7*floor+openings.length,start,f.length,low,high)
}

const bronze=new THREE.Color('#c59a46'), walnut=new THREE.Color('#503227'), concrete=new THREE.Color('#b6b3ac')
const leaves=['#263d25','#39492a','#4d5931','#55402e'].map(color=>new THREE.Color(color))

function planters(m:Mason,f:Front,o:Opening) {
  const {from,to,low}=o, r=random(Math.round(from*100)), {details}=m.skin
  const count=to-from>2?4:2, terracotta=new THREE.Color('#a66341')
  const tuft=(x:number,y:number,out:number,w:number,h:number)=>{
    const normal:Vec=[f.normals[0][0],.4,f.normals[0][1]]
    const root=m.point(f,x,y,out)
    for (let j=0;j<3;j++) {
      const color=leaves[Math.floor(r()*leaves.length)]
      const s=x+w*(r()*2-1), top=y+h*(.6+.4*r()), offset=out+r()*.09
      const a=m.point(f,s-.07,top-.08,offset), b=m.point(f,s+.07,top-.08,offset)
      tri(details,[a,b,root],color,normal)
      tri(details,[a,b,m.point(f,s,top,offset+.03)],color,normal)
    }
  }
  for (let i=0;i<count;i++) {
    const s=from+(to-from)*(i+.5)/count
    m.slab(f,s-.3,s+.3,low+.78,low+.97,.32,terracotta)
    for (let j=0;j<7;j++) tuft(s+(r()-.5)*.59,low+.94,.32,.15,.13+.22*r())
  }
  for (const edge of [from,to]) {
    let s=edge
    for (let j=0;j<20;j++) {
      const h=.94+j*.104, drift=(r()-.5)*.095
      m.panel(details,f,s-.013,s+.013,low+h,low+h+.12,.14,walnut)
      s=.8*(s+drift)+.2*edge
      tuft(s,low+h,.15,.09+.17*r(),.23)
      if (j>16) tuft(s+(edge===from?.16:-.16),low+h,.15,.23,.22)
    }
  }
}

export function loggia(m:Mason,f:Front,o:Opening,look:Look,depth:number,glassTop:number,floor:number) {
  const {from,to,low}=o, middle=(from+to)/2, half=Math.min(1.1,(to-from)*.36), out=.26
  const {details,kennedy}=m.skin
  const panes=half<.9?2:3
  for (let i=1;i<panes;i++) {
    const x=middle+half*(2*i/panes-1)
    m.panel(details,f,x-.035,x+.035,low+.08,low+glassTop,-depth+.06,walnut)
  }
  const a=from-.11,b=to+.11,y=low-.23
  if (f.side.cladding==='kennedy') {
    const index=floor+(middle<6?0:middle<11?2:4)
    facing(kennedy,'edge',index,m.point(f,a,y,out),m.point(f,b,y,out),m.point(f,b,low,out),m.point(f,a,low,out),[f.normals[0][0],0,f.normals[0][1]])
    m.shelf(f,a,b,low,0,out,concrete)
    m.shelf(f,a,b,y,0,out,concrete,[0,-1,0])
    m.cheek(f,a,y,low,0,out,concrete,-1)
    m.cheek(f,b,y,low,0,out,concrete,1)
  } else m.slab(f,a,b,y,low,out,concrete)
  m.railing(f,from,to,low,out-.08,look,false)
  m.panel(details,f,from,to,low+1.03,low+1.075,out-.05,bronze)
  for (const s of [from,to]) m.panel(details,f,s-.03,s+.03,low,low+1.04,out-.04,concrete)
  if (floor===1) planters(m,f,o)
  if (floor>=4 || floor===2 && middle<11) {
    const x=middle<6?to-.22:from+.22, y=low+2.25, [nx,nz]=f.normals[0]
    box(details,m.point(f,x,y,-.68),[.42,.57,.79],Math.atan2(-nx,nz),concrete)
    for (let j=0;j<6;j++) m.panel(details,f,x-.14,x+.14,y+.07+j*.075,y+.11+j*.075,-.275,walnut)
    m.panel(details,f,x-.22,x+.22,y-.09,y-.05,-.27,concrete)
  }
}

export function signboard(m:Mason,f:Front,y:number) {
  m.slab(f,10.12,10.18,y-7,y+11.62,.12,new THREE.Color('#534b45'))
  const [x,,z]=m.point(f,6,y,.38)
  m.slab(f,2.7,9.3,y+.06,y+1.18,.36,concrete)
  poster(m.signs,[x,z],f.normals[0],y+.62,6.6,1.12,'kennedy-unipol','#b7b2aa',(g,w,h)=>{
    g.fillStyle='#bd8532'
    g.font='bold '+Math.floor(h*.55)+'px sans-serif'
    g.fillText('UnipolSai',w*.09,h*.69,w*.38)
    g.font='bold '+Math.floor(h*.3)+'px sans-serif'
    g.fillText('ASSICURAZIONI',w*.49,h*.7,w*.43)
  })
}
