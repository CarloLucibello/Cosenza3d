import * as THREE from 'three'
import { box, mitre, outline, overhang, quad, ridges, signedArea, tileUV, tri, up, type Batch, type Building, type Sector, type Shape, type Vec, type Wall } from './buildings.ts'
import { random, type Ground, type Point } from './geo.ts'
import { lift, planeHeight, roofBreaks } from './roofs.ts'

// The generic buildings of the western district: blocks of flats of the 1970s–90s, houses and sheds.
const palette=(...hex:string[])=>hex.map(c=>new THREE.Color(c))
type Family='mattoni'|'intonaco'|'fasce'|'nastro'|'tapparelle'|'casa'|'capannone'
type Ledge={ every:number, wide:number, depth:number, solid:boolean }
type Look={
  family:Family, row:number, bay:number, storey:number
  // Colour of the textured wall and of the plain parts.
  paint:THREE.Color, wall:THREE.Color
  slab:THREE.Color, rail:THREE.Color, ledge:Ledge|null
  ground:'shops'|'garage'|'homes'
  // Chance drawn once per house: tiles cover the pitched planes where it is below the share seen from above.
  chance:number, tiled:number, height:number
  tile:THREE.Color, sheet:THREE.Color, deck:THREE.Color
}

const pastel=palette('#ecbcab','#f3d68f','#c8dab5','#f1e5c6','#eac6a2','#f3e8d0','#e5ad93','#dde2d3','#f6e0ae','#d8c0a0','#efc9c0','#d9dc8e')
const creams=palette('#efe4cb','#f3ead6','#e9d8b8','#eedfc0')
const pale=palette('#e9e7e1','#dedcd5','#e4e0d6','#d5d6d4','#f0ede6')
const homes=palette('#ead7ae','#e8c6ac','#f0e8d6','#d9b48e','#e9d39b','#d3d6c4','#e6e2da','#d8a58c','#cfc4b0')
const sheds=palette('#cfccc4','#bdbbb6','#ddd8cb','#b9c0c4','#d8cdb8')
const brick=palette('#ffffff','#f0e2da','#fff0e0','#e6d8d2'), brickSolid=new THREE.Color('#9c6450')
const white=new THREE.Color('#e7e3d9'), dark=palette('#4a4845','#5b4638','#3e5148','#6a6a68')
const tiles=palette('#c49c86','#b79380','#cc9a7c','#b9a08b','#a98d7d','#c3a993','#bd8b74')
const sheets=palette('#a3a19b','#7f7d78','#c9c5bb','#6c6d6d','#91897b','#b9bdbf','#8b8d90','#87695c')
const decks=palette('#aaa499','#99938a','#b5afa3','#88847c','#a08c7c','#b3afa6')
const iron=new THREE.Color('#4b4845'), tank=palette('#d9d8d2','#8fa0ab','#b9b6ae')
// Share of tiled roofs among the pitched ones, below each height, as counted on the 2025 aerial view.
type Shares=[number,number][]
const western:Shares=[[9,.45],[13,.8],[18,.7],[25,.55],[Infinity,.25]]
export const eastern:Shares=[[9,.75],[13,.83],[18,.9],[25,.55],[Infinity,.25]]
const rows:Record<Family,number>={mattoni:0,intonaco:1,fasce:2,nastro:3,tapparelle:4,casa:5,capannone:6}

export const houseKey=(b:Building)=>b.id.split(':')[0]+':'+(b.look??'')

export function westLooks(data:Building[],shares=western) {
  const sizes=new Map<string,{area:number,height:number}>()
  for (const b of data) {
    if (b.ring.length<3) continue
    const size=sizes.get(houseKey(b))??{area:0,height:0}, area=Math.abs(signedArea(b.ring))
    size.area+=area
    // Stair towers and other small parts do not make a house tall.
    if (area>25) size.height=Math.max(size.height,b.h)
    sizes.set(houseKey(b),size)
  }
  const looks=new Map<string,Look>()
  for (const [key,{area,height}] of sizes) {
    let state=2166136261
    for (let i=0;i<key.length;i++) state=Math.imul(state^key.charCodeAt(i),16777619)
    const rand=random(state)
    const choose=(list:THREE.Color[])=>list[Math.floor(rand()*list.length)].clone()
    const pick=rand()
    const family:Family=height<8 && area>400?'capannone':height<11 || area<150?'casa':
      pick<.2?'mattoni':pick<.55?'intonaco':pick<.71?'fasce':pick<.8?'nastro':'tapparelle'
    const wall=family==='mattoni'?brickSolid.clone():choose(family==='intonaco'?pastel:family==='fasce'?creams:
      family==='casa'?homes:family==='capannone'?sheds:pale)
    const paint=family==='mattoni'?choose(brick):wall.clone()
    const ledge:Ledge|null=
      family==='mattoni'?{every:1,wide:1,depth:1.25,solid:true}:
      family==='intonaco'?rand()<.35?{every:1,wide:1,depth:1.05,solid:rand()<.45}:{every:rand()<.5?2:3,wide:1,depth:1.1,solid:rand()<.55}:
      family==='fasce'?{every:3,wide:2,depth:1.05,solid:rand()<.65}:
      family==='tapparelle'?{every:rand()<.5?2:3,wide:1,depth:.95,solid:rand()<.5}:
      family==='casa'?{every:3,wide:1,depth:.8,solid:rand()<.4}:null
    const ground=rand()
    looks.set(key,{
      family,row:rows[family],height,paint,wall,ledge,
      bay:family==='casa'?3.2:family==='capannone'?5:family==='nastro'?3.8:3.4,
      storey:3+rand()*.25,
      slab:family==='mattoni' || family==='fasce' || rand()<.6?white.clone():rand()<.6?wall.clone().lerp(white,.45):wall.clone().multiplyScalar(.8),
      rail:choose(dark),
      ground:family==='casa'?ground<.35?'garage':'homes':ground<.6?'shops':ground<.82?'garage':'homes',
      chance:rand(),tiled:shares.find(([top])=>height<top)![1],tile:choose(tiles),sheet:choose(sheets),deck:choose(decks)
    })
  }
  return looks
}

// What the shaders of the walls and of the tiles make of a colour on average, compared with that of the plain blocks.
const plainWall=new THREE.Color(1.28,1.29,1.32), plainTile=new THREE.Color(.58,.43,.33)

/** Colours of the walls and of the roof of each house, for the plain block that stands for it from afar. */
export function blockColours(data:Building[],shares?:Shares) {
  const looks=westLooks(data,shares)
  return (b:Building)=>{
    const look=looks.get(houseKey(b))
    if (!look) return
    const tile=!b.flat && look.chance<look.tiled
    const roof=b.flat?look.deck:tile?look.tile.clone().multiply(plainTile):look.sheet
    return {wall:look.wall.clone().multiply(plainWall),roof}
  }
}

const cell=(column:number,row:number,floors:number):Point=>[column,32*row+8+floors]
const blank=cell(.5,6,.5)

function sheet(out:Batch,points:Vec[],color:THREE.Color,facing:Vec,uv:Point[]=points.map(()=>blank)) {
  for (let i=2;i<points.length;i++) tri(out,[points[0],points[i-1],points[i]],color,facing,[uv[0],uv[i-1],uv[i]])
}

export function westBuilding(sector:Sector,b:Building,look:Look,shape:Shape,mobile:boolean,ground:Ground) {
  const {walls,roofs,eaves,details,fixtures}=sector
  const {bottom,eave,kind,planes,faces}=shape, holes=b.holes??[]
  const {storey,paint,wall}=look, parapet=kind==='flat'?.85:0
  const slope=Math.max(...planes.map(([a,c])=>Math.hypot(a,c)))
  const tile=kind!=='flat' && look.chance<(slope>.2?look.tiled:.1)
  const cover=kind==='flat'?look.deck:tile?look.tile:look.sheet
  const ridge=cover.clone().multiplyScalar(tile?.82:1.12)
  const rand=random(Math.round(b.ring[0][0]*97+b.ring[0][1]*13))

  for (const {plane,triangle} of faces) {
    const points=triangle.map((p):Vec=>[p[0],eave+planeHeight(plane,p),p[1]])
    if (tile) tri(roofs,points,cover,up,triangle.map(p=>tileUV(p,plane)))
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
    const ledged=info.map(s=>!!look.ledge && !(mobile && look.family==='casa') && s.open && s.length>=(look.family==='casa'?5:look.family==='mattoni'?5.5:7.5) && b.h>=(look.family==='casa'?5.5:8))
    sides.forEach((side:Wall,i)=>{
      const {a,b:c,normal,shared}=side, {length,spot,cuts,tops,low,next,hidden,upper,joined}=info[i]
      if (length<.02 || joined) return
      const facing:Vec=[normal[0],0,normal[1]]
      const at=([x,z]:Point,y:number):Vec=>[x,y,z]
      const point=(t:number,y:number)=>at(spot(t),y)
      const color=shared && !upper?wall.clone().multiplyScalar(.82):wall
      for (let k=1;k<cuts.length;k++) {
        if (Math.max(tops[k-1],tops[k])<low+.02) continue
        sheet(walls,[point(cuts[k-1],low),point(cuts[k],low),point(cuts[k],tops[k]),point(cuts[k-1],tops[k-1])],color,facing)
      }
      const top=low-parapet, bays=Math.max(1,Math.round(length/look.bay))
      const column=4*Math.floor(rand()*2)
      // Textured wall from the lower to the upper height, over a span of bays.
      const face=(from:number,to:number,y0:number,y1:number,u0:number,u1:number,row:number,v0:number,v1:number,shade=paint)=>
        sheet(walls,[point(from,y0),point(to,y0),point(to,y1),point(from,y1)],shade,facing,
          [cell(u0,row,v0),cell(u1,row,v0),cell(u1,row,v1),cell(u0,row,v1)])
      const plain=(y0:number,y1:number,shade=color)=>{
        if (y1>y0+.02) sheet(walls,[point(0,y0),point(1,y0),point(1,y1),point(0,y1)],shade,facing)
      }
      if (shared && !upper || length<2) plain(hidden,low)
      else {
        const street=Math.min(ground(...a),ground(...c),ground(...spot(.5)))
        const base=upper?hidden:street-1.2
        // Storeys count down from the eaves; what is left at the bottom is the ground floor.
        const floors=upper?0:Math.max(0,Math.floor((top-street-2.8)/storey))
        const foot=upper?base:Math.max(street,top-floors*storey-4.6)
        const split=upper?base:Math.min(top,Math.max(foot+2.6,top-floors*storey))
        if (parapet) plain(top,low,wall)
        if (look.family==='capannone') {
          const head=Math.min(top,foot+4.6)
          plain(head,top,wall)
          if (!upper && head>foot+2) face(0,1,foot,head,column,column+bays,6,1,0)
          else plain(foot,head,wall)
          plain(base,foot,wall)
        } else {
          if (top>split+.05) face(0,1,split,top,column,column+bays,look.row,(top-split)/storey,0)
          if (!upper) {
            // The shops and the doors face the longer sides; blocks on pilotis have garages.
            const use=look.ground==='garage'?1:look.ground==='homes' || length<9?2:0
            const buried=foot-base<3?(split-base)/(split-foot):.98
            if (split>foot+1.5) face(0,1,buried>1?base:foot,split,0,bays,7,8*use+buried,8*use+.02,look.family==='mattoni'?wall.clone().lerp(white,.55):paint)
            if (buried<1 || split<=foot+1.5) plain(base,split>foot+1.5?foot:split,wall)
          }
        }
        if (ledged[i]) balconies(i,top,Math.min(floors,12),split,bays,facing)
        else if (!mobile && !upper && look.family!=='capannone' && look.ledge && length>2.6 && length<6 && floors>0 && rand()<.35) {
          for (let f=1;f<=floors;f++) ledge(i,.12,.88,top-f*storey,.7,facing)
        }
      }
      const exposed=!shared || next!=null && low>next+.6
      if (!exposed || kind==='flat' || mobile && !tile) return
      const trim=tile?look.slab:cover
      overhang(sides,i,cuts,planes,eave,hole,(corners,drop,plane)=>{
        const points=corners.map(([x,z],j):Vec=>[x,eave+planeHeight(plane,[x,z])+.03-drop[j],z])
        if (tile) for (const t of [[0,1,2],[0,2,3]]) tri(eaves,t.map(j=>points[j]),cover,up,t.map(j=>tileUV(corners[j],plane)))
        else sheet(walls,points,cover,up)
      },(p,q,r,s,soffit)=>{ if (!soffit) quad(fixtures,p,q,r,s,trim,facing) })
    })

    // One balcony of side `i` from l to r, fractions of its length; at the ends of the side it turns the corner.
    function ledge(i:number,l:number,r:number,y:number,depth:number,facing:Vec,solid=look.ledge!.solid) {
      const side=sides[i], {a,b:c,normal}=side, {spot,length}=info[i]
      const n=sides.length, before=(i+n-1)%n, after=(i+1)%n
      const wraps=look.ledge!.every===1
      const left=wraps && l===0 && ledged[before], right=wraps && r===1 && ledged[after]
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
      if (solid || mobile) {
        front(-.2,1,look.slab)
        if (!mobile) ends(-.2,1,look.slab)
      } else {
        front(-.2,.02,look.slab)
        front(.93,1.02,look.rail)
        ends(.93,1.02,look.rail)
        const posts=Math.max(1,Math.round((r-l)*length/1.8))
        for (let k=0;k<=posts;k++) {
          const t=k/posts, w=.025/Math.max(.5,(r-l)*length)
          const p=(s:number,h:number):Vec=>at([edge[0][0]+(edge[1][0]-edge[0][0])*s,edge[0][1]+(edge[1][1]-edge[0][1])*s],h)
          quad(fixtures,p(t-w,0),p(t+w,0),p(t+w,.98),p(t-w,.98),look.rail,facing)
        }
      }
    }

    function balconies(i:number,top:number,floors:number,split:number,bays:number,facing:Vec) {
      const {every,wide,depth}=look.ledge!
      const spans:Point[]=[]
      if (every===1) spans.push([0,1])
      else {
        const first=bays<=wide?0:Math.floor((bays-wide)%every/2)
        for (let j=first;j<bays;j+=every) spans.push([(j+.08)/bays,(Math.min(bays,j+wide)-.08)/bays])
      }
      for (let f=1;f<=floors;f++) {
        const y=top-f*look.storey
        if (y<split-.1) break
        // Houses have only a few.
        if (look.family==='casa' && f>1 && f<floors) continue
        for (const [l,r] of spans) if (r>l) ledge(i,l,r,y,depth,facing)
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
