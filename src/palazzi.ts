import * as THREE from 'three'
import { box, mitre, outline, overhang, quad, ridges, signedArea, tileUV, tri, up, type Batch, type Building, type Facades, type Sector, type Shape, type Vec, type Wall } from './buildings.ts'
import { entranceUv, tileTint } from './materials.ts'
import { random, type Ground, type Point } from './geo.ts'
import { lift, planeHeight, roofBreaks } from './roofs.ts'
import type { Front } from './segni.ts'

export type Profile={
  section:number
  era:number // ISTAT E8…E16
  use:'residential'|'commercial'|'industrial'|'agricultural'|'public'|'other'
  floors:number
  wall:string
  cover:string
  sheet:boolean
  origin:Record<'section'|'era'|'use'|'floors'|'wall'|'cover'|'sheet','misurato'|'dedotto'|'stimato'>
}
type Family='mattoni'|'intonaco'|'fasce'|'nastro'|'tapparelle'|'casa'|'capannone'
type Ledge={ every:number, wide:number, depth:number, solid:boolean }
type Look={
  family:Family, row:number, bay:number, floors:number
  paint:THREE.Color, wall:THREE.Color, deck:THREE.Color
  slab:THREE.Color, rail:THREE.Color, ledge:Ledge|null
  ground:'shops'|'garage'|'homes'
}

const white=new THREE.Color('#e7e3d9'), iron=new THREE.Color('#4b4845')
const tank=['#d9d8d2','#8fa0ab','#b9b6ae'].map(c=>new THREE.Color(c))
const canvas=['#668270','#d2b686','#b17862','#e1d7bc'].map(c=>new THREE.Color(c))
const rows:Record<Family,number>={mattoni:0,intonaco:1,fasce:2,nastro:3,tapparelle:4,casa:5,capannone:6}
export const houseKey=(b:Building)=>b.id.split(':')[0]+':'+(b.look??'')

function facade(era:number,use:Profile['use'],floors:number,area:number):Family {
  if (use==='industrial' || use==='agricultural' || use==='other' && floors<=2 && area>400) return 'capannone'
  if (use!=='residential') return era<=10?'tapparelle':'nastro'
  if (floors<=2 || area<70 && floors<4) return 'casa'
  if (era<=9) return floors<4?'casa':'intonaco'
  if (era<=11) return floors>=6 && area>300?'tapparelle':'intonaco'
  if (era<=13) return area>=380 && floors>=5?'mattoni':floors>=5?'fasce':'tapparelle'
  return area>=300?'fasce':'intonaco'
}

export function buildingLooks(data:Building[]) {
  const groups=new Map<string,{area:number,main:Building,size:number}>()
  for (const b of data) {
    const key=houseKey(b), size=Math.abs(signedArea(b.ring))-(b.holes??[]).reduce((a,h)=>a+Math.abs(signedArea(h)),0)
    const group=groups.get(key)??{area:0,main:b,size:0}
    group.area+=size
    if (size>group.size) { group.main=b; group.size=size }
    groups.set(key,group)
  }
  const looks=new Map<string,Look>()
  for (const [key,{area,main:b}] of groups) {
    const {era=11,use='residential',floors=Math.max(1,Math.round(b.h/3.2))}=b.profile??{}
    const family=facade(era,use,floors,area)
    const wall=new THREE.Color(b.profile?.wall??b.wall??'#e7deca')
    const brick=family==='mattoni'
    const continuous=brick || era>=13 && area>350 || era===11 && floors>=5 && area>250
    const ledge=use!=='residential' || floors<2?null:
      continuous?{every:1,wide:1,depth:1.25,solid:era>=12}:
      family==='casa'?{every:4,wide:1,depth:.8,solid:false}:
      era===10 && floors>=6 && area>=450?{every:4,wide:3,depth:1.05,solid:false}:
      {every:era<=10?2:3,wide:era<=10?1:2,depth:era<10?.85:1.1,solid:era>=12 && floors>=5}
    const ground=use==='commercial' || use==='residential' && floors>=4 && era<=12 && area>=220?'shops':
      use==='industrial' || use==='agricultural' || use==='residential' && era>=13 && floors>=3?'garage':'homes'
    looks.set(key,{
      family,row:rows[family],floors,wall,ledge,ground,
      paint:brick?wall.clone().multiplyScalar(1.15):wall,
      bay:family==='capannone'?5:family==='nastro'?3.8:era<=10?3.15:3.45,
      slab:era<=10?wall.clone().lerp(white,.42):white,rail:iron,
      deck:new THREE.Color(b.profile?.cover??b.cover??'#aba59c')
    })
  }
  return looks
}

const plainWall=new THREE.Color(1.1,1.11,1.1)
export function blockColours(data:Building[]) {
  const looks=buildingLooks(data)
  return (b:Building)=>{
    const look=looks.get(houseKey(b))
    if (!look) return
    const wall=look.wall.clone().multiply(plainWall)
    if (look.family==='mattoni') wall.multiply(new THREE.Color('#c78b76'))
    return {wall,roof:new THREE.Color(b.profile?.cover??b.cover??look.deck)}
  }
}

const cell=(column:number,row:number,floors:number):Point=>[column,32*row+8+floors]
export const blank=cell(.5,6,.5)
const entranceHeight=2.5

// Repeating cutout for the ironwork, including its shadow. One panel per side of a balcony.
const bars=new THREE.DataTexture(new Uint8Array(16*64*4),16,64)
for (let y=0;y<64;y++) for (let x=0;x<16;x++) {
  if (x===0 || x===15 || y>=60 || y===6 || y===7) bars.image.data[4*(y*16+x)+1]=255
}
bars.wrapS=THREE.RepeatWrapping
bars.anisotropy=8
bars.magFilter=THREE.LinearFilter
bars.minFilter=THREE.LinearMipmapLinearFilter
bars.generateMipmaps=true
bars.needsUpdate=true
export const railing=new THREE.MeshLambertMaterial({
  vertexColors:true,side:THREE.DoubleSide,alphaMap:bars,alphaTest:.03,transparent:true,depthWrite:false,forceSinglePass:true
})

function sheet(out:Batch,points:Vec[],color:THREE.Color,facing:Vec,uv:Point[]=points.map(()=>blank)) {
  for (let i=2;i<points.length;i++) tri(out,[points[0],points[i-1],points[i]],color,facing,[uv[0],uv[i-1],uv[i]])
}

function streetBands(bays:number,length:number,groundAt:(t:number)=>number) {
  const bands:{left:number,right:number,low:number,high:number}[]=[]
  const steps=Math.ceil(length/bays)
  let high=-Infinity
  for (let bay=0;bay<bays;bay++) {
    let foot=Infinity, shoulder=-Infinity
    for (let j=0;j<=steps;j++) {
      const y=groundAt((bay+j/steps)/bays)
      foot=Math.min(foot,y)
      shoulder=Math.max(shoulder,y)
    }
    const last=bands.at(-1), right=(bay+1)/bays
    if (last && (right-last.left)*bays<=48 && Math.max(last.high,shoulder)-Math.min(last.low,foot)<=.34) {
      last.right=right
      last.low=Math.min(last.low,foot)
      last.high=Math.max(last.high,shoulder)
    } else bands.push({left:bay/bays,right,low:foot,high:shoulder})
    high=Math.max(high,shoulder)
  }
  return {bands,high}
}

export function apartmentBlock(sector:Sector,b:Building,look:Look,shape:Shape,mobile:boolean,ground:Ground,district:boolean,fronts?:Facades) {
  const {walls,roofs,eaves,details,fixtures}=sector
  const {bottom,eave,kind,planes,faces}=shape, holes=b.holes??[]
  const {paint,wall}=look, parapet=kind==='flat'?.85:0
  const tile=kind!=='flat' && !(b.profile?.sheet??b.sheet)
  const colour=new THREE.Color(b.profile?.cover??b.cover??look.deck)
  const cover=tile?tileTint(colour):colour
  const ridge=colour.clone().multiplyScalar(tile?.82:1.12)
  const rand=random(Math.round(b.ring[0][0]*97+b.ring[0][1]*13))
  const continuous=look.ledge && (look.ledge.every===1 || mobile && look.ledge.wide>1)

  for (const {plane,triangle} of faces) {
    const points=triangle.map((p):Vec=>[p[0],eave+planeHeight(plane,p),p[1]])
    if (tile) tri(roofs,points,cover,up,triangle.map(p=>tileUV(p,plane)))
    else if (!mobile && !district) tri(sector.terraces,points,cover,up)
    else sheet(walls,points,cover,up)
    if (!mobile) ridges(fixtures,triangle,plane,planes,eave,ridge)
  }

  for (const [ring,hole] of [[b.ring,false],...holes.map(h=>[h,true])] as [Point[],boolean][]) {
    const sides=outline(ring,hole,b.party??[])
    const info=sides.map(({a,b:c,shared},i)=>{
      const length=Math.hypot(c[0]-a[0],c[1]-a[1])
      const spot=(t:number):Point=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]
      const cuts=roofBreaks(a,c,planes), tops=cuts.map(t=>eave+lift(planes,spot(t))+parapet)
      const low=Math.min(...tops), next=shared && !hole?b.over?.[b.party!.indexOf(i)]:undefined
      const hidden=next==null?bottom:Math.max(bottom,Math.min(low,next-.4))
      // A wall that rises a storey or more above the neighbours has windows of its own.
      const upper=shared && next!=null && length>4 && low-hidden>4.2
      const joined=shared && !!b.flat && b.y!==undefined // parts of one large roof
      const open=!shared && !joined && length>=2 && !hole
      return {length,spot,cuts,tops,low,next,hidden,upper,joined,open}
    })
    const ledged=info.map((s,i)=>!!look.ledge && (hole || !fronts?.[i]) && !(mobile && look.family==='casa') && s.open && s.length>=(look.family==='casa'?5:look.family==='mattoni'?5.5:7.5) && b.h>=(look.family==='casa'?5.5:8))
    sides.forEach((side:Wall,i)=>{
      const {normal,shared}=side, {length,spot,cuts,tops,low,next,hidden,upper,joined}=info[i]
      if (length<.02 || joined) return
      const facing:Vec=[normal[0],0,normal[1]]
      const at=([x,z]:Point,y:number):Vec=>[x,y,z]
      const point=(t:number,y:number)=>at(spot(t),y)
      const color=shared && !upper?wall.clone().multiplyScalar(.82):wall
      const bare=(p:Vec,q:Vec,r:Vec,s:Vec,shade:THREE.Color)=>{
        if (!district) quad(details,p,q,r,s,shade,facing)
        else sheet(walls,[p,q,r,s],shade,facing)
      }
      const model=hole?undefined:fronts?.[i]
      if (!model) for (let k=1;k<cuts.length;k++) {
        if (Math.max(tops[k-1],tops[k])<low+.02) continue
        bare(point(cuts[k-1],low),point(cuts[k],low),point(cuts[k],tops[k]),point(cuts[k-1],tops[k-1]),color)
      }
      const top=low-parapet, bays=Math.max(1,Math.round(length/look.bay))
      const column=4*Math.floor(rand()*2)+2*((bays+i)%2)
      // Textured wall from the lower to the upper height, over a span of bays.
      const face=(from:number,to:number,y0:number,y1:number,u0:number,u1:number,row:number,v0:number,v1:number,shade=paint)=>
        sheet(walls,[point(from,y0),point(to,y0),point(to,y1),point(from,y1)],shade,facing,
          [cell(u0,row,v0),cell(u1,row,v0),cell(u1,row,v1),cell(u0,row,v1)])
      const plain=(y0:number,y1:number,shade=color)=>{
        if (y1>y0+.02) bare(point(0,y0),point(1,y0),point(1,y1),point(0,y1),shade)
      }
      if (model) (sector.fronts??=[]).push(model(side,hidden,cuts,tops))
      else if (shared && !upper || length<2) plain(hidden,low)
      else {
        const streetAt=(t:number)=>{
          const [x,z]=spot(t)
          return Math.max(ground(x,z),ground(x+.15*normal[0],z+.15*normal[1]))
        }
        const {bands,high}=streetBands(bays,length,streetAt)
        const solid=(from:number,to:number,y0:number,y1:number)=>{
          if (y1>y0+.001) sheet(walls,[point(from,y0),point(to,y0),point(to,y1),point(from,y1)],wall,facing)
        }
        if (parapet) plain(top,low,wall)
        if (upper) {
          const foot=high<=hidden?hidden:Math.max(hidden,top-3.2*Math.max(0,Math.floor((top-high-.06)/3.2)))
          solid(0,1,hidden,foot)
          if (top>foot+.02) face(0,1,foot,top,column,column+bays,look.row,(top-foot)/3.2,0)
        } else if (look.family==='capannone') {
          for (const {left,right,low,high} of bands) {
            const base=low-1.2
            const foot=high+.04, head=Math.min(top,foot+4.6)
            if (head-foot<2.6 || high-low>.46) solid(left,right,base,top)
            else {
              solid(left,right,base,foot)
              face(left,right,foot,head,column+left*bays,column+right*bays,6,1,0)
              solid(left,right,head,top)
            }
          }
        } else {
          const street=Math.min(...[0,.5,1].map(t=>ground(...spot(t))))
          const height=top-street
          const inferred=Math.max(0,Math.min(look.floors-1,Math.floor((height-2.6)/2.65)))
          const storey=THREE.MathUtils.clamp(height/(inferred+1),2.65,3.8)
          const use=look.ground==='garage'?2:look.ground==='homes' || length<12?3:1
          const stepped=bands.map(band=>{
            const foot=band.high+.04
            const possible=band.high-band.low<=.46
            const clear=possible?foot+entranceHeight:band.high+.06
            const floors=Math.max(0,Math.min(inferred,Math.floor((top-clear)/storey)))
            return {...band,foot,floors,split:top-floors*storey,possible}
          })
          for (const {left,right,low,high,foot,floors,split,possible} of stepped) {
            const base=low-1.2
            if (top<=base+.001) continue
            const row=look.row+8*use
            const enough=possible && split-foot>=entranceHeight
            // Keep the upstairs cells on the original floor grid and preserve their alternating columns.
            const first=column+Math.round(left*bays)+4*((inferred-floors)%2)
            const span=Math.round((right-left)*bays)
            const rise=enough?Math.floor((split-foot)/storey*entranceUv):0
            if (rise>=7*entranceUv) {
              const head=foot+storey
              solid(left,right,head,split)
              face(left,right,base,head,first,first+span,row,17+(foot-base)/storey,16)
              if (floors) face(left,right,split,top,first,first+span,look.row,16,16-floors)
              continue
            }
            const u=Math.abs(rise-entranceUv)<=1 && split-storey>=high?first:first%8+8-(rise+1)*entranceUv
            const limit=Math.max(base,split-7*storey)
            solid(left,right,base,limit)
            face(left,right,limit,top,u,u+span,row,16+(split-limit)/storey,16-floors)
          }
          const front:Front={id:b.id,a:side.a,b:side.b,normal,length,side:'fronte',era:b.profile?.era??11,use:b.profile?.use??'residential',
            bays,floors:inferred,storey,top,foot:high,ground:look.ground,balconies:[],openings:[]}
          if (ledged[i]) balconies(i,top,Math.min(inferred,12),storey,bays,facing,stepped,front)
          sector.notes?.push(front)
        }
      }
      const exposed=!shared || next!=null && low>next+.6
      if (!exposed || kind==='flat' || mobile && !tile) return
      const trim=tile?look.slab:cover
      overhang(sides,i,cuts,planes,eave,hole,(corners,drop,plane)=>{
        const points=corners.map(([x,z],j):Vec=>[x,eave+planeHeight(plane,[x,z])+.03-drop[j],z])
        if (tile) for (const t of [[0,1,2],[0,2,3]]) tri(eaves,t.map(j=>points[j]),cover,up,t.map(j=>tileUV(corners[j],plane)))
        else if (district) sheet(walls,points,cover,up)
        else quad(fixtures,points[0],points[1],points[2],points[3],cover,up)
      },(p,q,r,s,soffit)=>{ if (!mobile && !soffit) quad(fixtures,p,q,r,s,trim,facing) })
    })

    // One balcony of side `i` from l to r, fractions of its length; at the ends of the side it turns the corner.
    function ledge(i:number,l:number,r:number,y:number,depth:number,facing:Vec) {
      const side=sides[i], {a,b:c,normal}=side, {spot,length}=info[i]
      const n=sides.length, before=(i+n-1)%n, after=(i+1)%n
      const left=continuous && l===0 && ledged[before], right=continuous && r===1 && ledged[after]
      const out=([x,z]:Point,d:number):Point=>[x+normal[0]*d,z+normal[1]*d]
      const inner=[left?a:spot(l),right?c:spot(r)]
      const edge=[left?mitre(a,side,sides[before],true,depth):out(inner[0],depth),
        right?mitre(c,side,sides[after],true,depth):out(inner[1],depth)]
      const at=([x,z]:Point,h:number):Vec=>[x,y+h,z]
      const along:Vec=[(c[0]-a[0])/length,0,(c[1]-a[1])/length], back:Vec=[-along[0],0,-along[2]]
      const front=(h0:number,h1:number,color:THREE.Color)=>quad(fixtures,at(edge[0],h0),at(edge[1],h0),at(edge[1],h1),at(edge[0],h1),color,facing)
      const ends=(h0:number,h1:number,color:THREE.Color)=>[left,right].forEach((joined,k)=>{
        if (!joined) quad(fixtures,at(inner[k],h0),at(edge[k],h0),at(edge[k],h1),at(inner[k],h1),color,k?along:back)
      })
      quad(fixtures,at(inner[0],0),at(inner[1],0),at(edge[1],0),at(edge[0],0),look.slab,up)
      // Phones draw parapets only.
      if (look.ledge!.solid || mobile) {
        front(-.2,1,look.slab)
        ends(-.2,1,look.slab)
      } else {
        front(-.19,.01,look.slab)
        ends(-.19,.01,look.slab)
        const panel=(a:Point,b:Point,outward:Vec)=>{
          const posts=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.2))
          sheet(sector.rails,[at(a,0),at(b,0),at(b,1.02),at(a,1.02)],look.rail,outward,
            [[0,0],[posts,0],[posts,1],[0,1]])
        }
        panel(edge[0],edge[1],facing)
        if (!left) panel(inner[0],edge[0],back)
        if (!right) panel(inner[1],edge[1],along)
      }
    }

    function balconies(i:number,top:number,floors:number,storey:number,bays:number,facing:Vec,
      bands:{left:number,right:number,split:number}[],front:Front) {
      const {every,wide,depth}=look.ledge!
      const spans:Point[]=[]
      if (continuous) spans.push([0,1])
      else {
        for (let j=0;j<bays;j+=every) {
          if (j===bays-1 && j%2) break
          spans.push([(j+.08)/bays,(Math.min(bays,j+wide)-.08)/bays])
        }
      }
      const {spot,length}=info[i]
      const groundAt=([left,right]:Point)=>{
        const steps=Math.ceil((right-left)*length), levels:number[]=[]
        for (let j=0;j<=steps;j++) {
          const [x,z]=spot(left+(right-left)*j/steps)
          levels.push(ground(x+facing[0]*depth,z+facing[2]*depth))
        }
        return Math.max(...levels)
      }
      const grades=spans.map(span=>bands.reduce((high,{left,right,split})=>
        span[0]<right && span[1]>left?Math.max(high,split):high,groundAt(span)+.2))
      for (let f=1;f<=floors;f++) {
        const y=top-f*storey
        // Houses have only a few.
        if (look.family==='casa' && f>1 && f<floors) continue
        for (const [j,[l,r]] of spans.entries()) {
          // A balcony omitted on a slope must not move the tanks and stair heads on the roof.
          const fabric=!mobile && rand()<=.085?canvas[Math.floor(rand()*canvas.length)]:undefined
          if (y<grades[j]-.001) continue
          ledge(i,l,r,y,depth,facing)
          front.balconies.push({from:l,to:r,y,depth})
          if (!fabric) continue
          const start=l+.05/bays, end=Math.min(r-.05/bays,start+1.6/bays)
          const cloth=(t:number,d:number,h:number):Vec=>{
            const [x,z]=info[i].spot(t)
            return [x+facing[0]*d,y+h,z+facing[2]*d]
          }
          const p=cloth(start,depth,1.9), q=cloth(end,depth,1.9)
          quad(fixtures,cloth(start,0,2.4),cloth(end,0,2.4),q,p,fabric,up)
          quad(fixtures,p,q,cloth(end,depth,1.75),cloth(start,depth,1.75),fabric,facing)
        }
      }
    }
  }

  const area=Math.abs(signedArea(b.ring))
  if (kind==='flat') {
    // Even-odd over the outline and the courtyards together.
    const inside=([x,z]:Point)=>[b.ring,...holes].reduce((odd,ring)=>ring.reduce((odd,[u,v],i)=>{
      const [p,q]=ring[(i+1)%ring.length]
      return (v>z)!==(q>z) && x<u+(z-v)/(q-v)*(p-u)?!odd:odd
    },odd),false)
    const [a,c]=b.ring, angle=Math.atan2(c[1]-a[1],c[0]-a[0]), u=Math.cos(angle), v=Math.sin(angle)
    const fits=([x,z]:Point,w:number,d:number)=>[[-1,-1],[1,-1],[1,1],[-1,1]].every(([s,t])=>
      inside([x+s*w/2*u-t*d/2*v,z+s*w/2*v+t*d/2*u]))
    const spot=():Point=>{
      const {triangle:[p,q,r]}=faces[Math.floor(rand()*faces.length)]
      const s=rand(), t=rand(), m=Math.sqrt(s)
      return [p[0]*(1-m)+q[0]*m*(1-t)+r[0]*m*t,p[1]*(1-m)+q[1]*m*(1-t)+r[1]*m*t]
    }
    // The LiDAR measured the other roofs: a stair tower there would be in the wrong place.
    const tall=b.source!=='LiDAR'
    const put=(w:number,d:number,h:number,color:THREE.Color,cap?:THREE.Color,into=fixtures)=>{
      for (let k=0;k<6;k++) {
        const p=spot()
        if (!fits(p,w+.6,d+.6)) continue
        box(into,[p[0],eave,p[1]],[w,h,d],angle,color)
        if (cap) box(into,[p[0],eave+h,p[1]],[w+.3,.14,d+.3],angle,cap)
        return p
      }
    }
    if (tall && area>110 && b.h>8) put(3.6,3,2.45,wall,look.deck,details)
    if (mobile || area<60 || look.family==='capannone' && area<300) return
    for (let k=Math.floor(rand()*3);k>0;k--) put(1.1,.8,.8,tank[Math.floor(rand()*tank.length)])
    if (tall && area>220 && b.h>8 && look.family!=='capannone' && rand()<.3) {
      // An open attic frame.
      const p=spot(), w=5+rand()*3, d=3.5+rand()
      if (!fits(p,w,d)) return
      const at=(s:number,t:number):Point=>[p[0]+s*w/2*u-t*d/2*v,p[1]+s*w/2*v+t*d/2*u]
      for (const s of [-1,0,1]) for (const t of [-1,1]) box(fixtures,[at(s,t)[0],eave,at(s,t)[1]],[.22,2.4,.22],angle,look.slab)
      for (let s=-1;s<=1;s+=.5) box(fixtures,[at(s,0)[0],eave+2.4,at(s,0)[1]],[.16,.14,d+.4],angle,look.slab)
    }
  } else if (!mobile && tile && area>55 && rand()<.45) {
    const face=faces.find(({triangle:t})=>Math.abs(signedArea(t))>6)
    if (!face) return
    const x=face.triangle.reduce((s,p)=>s+p[0],0)/3, z=face.triangle.reduce((s,p)=>s+p[1],0)/3
    const height=lift(planes,[x,z])
    if (height<=.5) return
    const angle=Math.atan2(planes[0][1],planes[0][0])
    box(fixtures,[x,eave+height-.3,z],[.55,1.05,.42],angle,wall)
    box(fixtures,[x,eave+height+.75,z],[.7,.12,.56],angle,cover)
  }
}
