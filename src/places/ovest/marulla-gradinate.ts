import * as THREE from 'three'
import { makeBatch, tri, up } from '../../buildings.ts'
import { mix, random, type Ground, type Obstacle } from '../../geo.ts'
import type { Frame, Kit, P2, P3 } from '../kit.ts'
import { oval } from './pista.ts'

// Foot and crest of the stands, from the 2009 LiDAR (scripts/ovest.py).
export type Terraces = { r0:number[], h0:number[], r1:number[], h1:number[] }

/** Sectors of the ring with a level walkway between the last row of the south curve and the wall around the stadium. */
export const southWalkway=[35,61] as const

const blue=[84,130,165], coral=[210,122,126], green=[68,164,143], ivory=[237,234,222]
const palettes=[
  [blue,blue,coral,blue,coral,blue],
  [coral,blue,coral,coral,blue,coral],
  [blue,green,coral,blue,green],
  [blue,blue,[59,89,132]],
  [green,green,[81,159,137]],
  [ivory,ivory,[206,215,217]]
]
const seatWidth=8, rowHeight=16, repeat=16, width=seatWidth*repeat, height=rowHeight*palettes.length

function seatTexture() {
  const rgba=new Uint8Array(width*height*4), rand=random(847)
  for (const [row,palette] of palettes.entries()) for (let seat=0;seat<repeat;seat++) {
    const color=palette[seat%palette.length], variation=.92+.18*rand()
    for (let y=0;y<rowHeight;y++) for (let x=0;x<seatWidth;x++) {
      const shoulder=y>=13?1:0
      const inside=x>shoulder && x<seatWidth-1-shoulder && y>=1 && y<15
      const i=4*((row*rowHeight+y)*width+seat*seatWidth+x)
      const shade=variation*(x===1 || x===seatWidth-2 || y<3?.78:.90+.18*y/14)
      for (let c=0;c<3;c++) rgba[i+c]=Math.min(255,color[c]*shade)
      rgba[i+3]=inside?255:0
    }
  }
  const map=new THREE.DataTexture(rgba,width,height)
  map.colorSpace=THREE.SRGBColorSpace
  map.wrapS=THREE.RepeatWrapping
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.magFilter=THREE.LinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

export function seating() {
  const batch=makeBatch(), white=new THREE.Color(0xffffff)
  const pitch=.48*repeat
  const draw=(q:[P3,P3,P3,P3], start:number, span:number, palette:number, facing:P3)=>{
    const u0=start/pitch, u1=(start+span)/pitch, v0=palette*rowHeight/height, v1=v0+rowHeight/height
    tri(batch,[q[0],q[1],q[2]],white,facing,[[u0,v0],[u1,v0],[u1,v1]])
    tri(batch,[q[0],q[2],q[3]],white,facing,[[u0,v0],[u1,v1],[u0,v1]])
  }
  function row(a:P3,b:P3,c:P3,d:P3, start:number, palette:number, left=0, right=0, backHeight=.34) {
    const length=Math.hypot(b[0]-a[0],b[2]-a[2]), span=length-left-right
    const point=(p:P3,q:P3,t:number,h=0):P3=>[mix(p[0],q[0],t),mix(p[1],q[1],t)+h,mix(p[2],q[2],t)]
    const front=point(a,d,.15,.046), outerFront=point(b,c,.15,.046)
    const heel=point(a,d,.68,.07), outerHeel=point(b,c,.68,.07)
    const l=left/length, r=1-right/length, offset=start+left
    draw([point(front,outerFront,l),point(front,outerFront,r),point(heel,outerHeel,r),point(heel,outerHeel,l)],offset,span,palette,up)
    const top=point(a,d,.93,backHeight), outerTop=point(b,c,.93,backHeight)
    draw([point(heel,outerHeel,l),point(heel,outerHeel,r),point(top,outerTop,r),point(top,outerTop,l)],
      offset,span,palette,[a[0]-d[0],0,a[2]-d[2]])
  }
  function mesh() {
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(batch.positions,3))
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uv,2))
    geometry.computeVertexNormals()
    const object=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({map:seatTexture(),alphaTest:.27,side:THREE.DoubleSide}))
    object.name='Seggiolini del Marulla'
    object.receiveShadow=true
    return object
  }
  return {row,mesh}
}

export type Seating = ReturnType<typeof seating>

const letters=[
  '111 111 111 111 1001 111 010',
  '100 101 100 100 1101 001 101',
  '100 101 111 111 1101 010 111',
  '100 101 001 100 1011 100 101',
  '111 111 111 111 1001 111 101'
]

const stairs=[1,5,9,13,17,22,26,30,36,43,48,54,60,64,69,74,79,84,89,94,100,106,113,119,125]
const aisle=(t:number)=>t===113?2.15:stairs.includes(t%128)?.83:0
const rows=19, walkway=6, gallery=12
const profile=(width:number[],rise:number[])=>{
  const stops=(d:number[])=>d.reduce<number[]>((a,n)=>[...a,a.at(-1)!+n],[0])
  const normalise=(d:number[])=>stops(d).map(n=>n/d.reduce((s,k)=>s+k,0))
  return {run:normalise(width),rise:normalise(rise)}
}
const weights=(across:number,under:number)=>Array.from({length:rows},(_,k)=>k===walkway?across:k===gallery?under:1)
const straight=profile(weights(2.4,1),weights(.16,1))
const curved=profile(weights(1.9,1.9),weights(.2,3.8))
// To the south low walls part three equal tiers, with no gallery under the upper one.
const south=profile(weights(1.6,1.6),weights(2.2,2.2))

export function terraces(kit:Kit,f:Frame,ground:Ground,data:Terraces,seats:Seating,obstacles:Obstacle[]) {
  const {r0,h0,r1,h1}=data, size=r0.length, centre=f.p2(0,0), along=new Array<number>(rows).fill(0)
  const shape=Array.from({length:size},(_,t)=>{
    const turn=Math.min(t%64-32,64-t%64), w=THREE.MathUtils.clamp(turn/3,0,1), curve=t<64?south:curved
    return {
      radii:straight.run.map((x,k)=>mix(r0[t],r1[t],mix(x,curve.run[k],w))),
      levels:straight.rise.map((x,k)=>mix(h0[t],h1[t],mix(x,curve.rise[k],w))+.12)
    }
  })
  const foot=(t:number,k:number)=>oval(f,shape[t%size].radii[k],t)
  const y=(t:number,k:number)=>shape[t%size].levels[k]
  const p=(t:number,k:number,h:number):P3=>{ const [x,z]=foot(t,k); return [x,h,z] }
  for (let t=0;t<size;t++) {
    const next=t+1, onCurve=t%64>=33 && t%64<63
    const north=t>=97, greenSector=t>=113 && t<125
    for (let k=0;k<rows;k++) {
      const a=p(t,k,y(t,k+1)), b=p(next,k,y(next,k+1))
      const c=p(next,k+1,b[1]), d=p(t,k+1,a[1])
      const floor=(j:number)=>k?y(j,k):ground(...foot(j,0))-.25
      const facing:P3=[centre[0]-a[0],0,centre[1]-a[2]]
      const e=p(t,k,floor(t)), g=p(next,k,floor(next))
      kit.face('concrete',up,a,b,c,d)
      const landing=k===gallery && onCurve
      if (landing && north && t%3===1 && !aisle(t)) galleryWall(kit,[e,g,b,a],facing)
      else kit.face(landing || onCurve && !north && k===walkway?'fascia':k===0?'foot':'concrete',facing,e,g,b,a)
      const start=along[k], length=Math.hypot(b[0]-a[0],b[2]-a[2])
      along[k]+=length
      if (k===walkway || landing || k>=gallery && (t>=33 && t<=35 || t>=60 && t<=63)) continue
      const letter=k<=16 && k>=2 && letters[Math.floor((16-k)/3)][t-2]==='1'
      const palette=letter?5:greenSector?4:t<32 && Math.floor(t/4)%2===0?1:0
      seats.row(a,b,c,d,start+k*.29,palette,aisle(t),aisle(next),onCurve?.37:.34)
    }
    const a=foot(t,rows), b=foot(next,rows), top=Math.max(y(t,rows),y(next,rows))
    const outward:[number,number]=[a[0]-centre[0],a[1]-centre[1]]
    const outside:P3=[outward[0],0,outward[1]], open=t>=southWalkway[0] && t<southWalkway[1]
    if (!open) kit.face(t>=34 && t<63?'sandWall':'rear',outside,p(t,rows,ground(...a)-.35),p(next,rows,ground(...b)-.35),
      p(next,rows,y(next,rows)),p(t,rows,y(t,rows)))
    if (onCurve && !open) {
      const front=foot(t,rows-1), end=foot(next,rows-1)
      const low=Math.min(y(t,rows),y(next,rows))-.12
      kit.prism(t<64?'sandWall':'rear',[a,b,end,front],low,top+.75,'fascia')
      if (t%4===0) obstacles.push({ring:[...Array.from({length:5},(_,i)=>foot(t+i,rows)),
        ...[4,3,2,1,0].map(i=>foot(t+i,rows-1))],top:Math.max(...[0,1,2,3,4].map(i=>y(t+i,rows)))+.75})
    }
    if (onCurve || t%64<31) {
      const step=onCurve?gallery:walkway, level=Math.max(y(t,step+1),y(next,step+1))
      const start=foot(t,step), end=foot(next,step)
      kit.panel('guard',start,end,level+.76,level+.82,[-outward[0],-outward[1]],0)
      kit.prism('guard',postRing(start,.04),level,level+.84)
    }
  }
  for (let t=0;t<size;t+=8) for (const [from,to] of [[0,walkway],[walkway,gallery],[gallery,rows]]) {
    const nodes=Array.from({length:9},(_,i)=>t+i)
    const ring=[...nodes.map(i=>foot(i,to)),...nodes.reverse().map(i=>foot(i,from))]
    obstacles.push({ring,top:Math.max(...nodes.map(i=>y(i,to)))})
  }
}

function galleryWall(kit:Kit,[a,b,c,d]:P3[],facing:P3) {
  const p=(t:number,h:number,inset=0):P3=>{
    const n=inset/Math.hypot(facing[0],facing[2]), low=mix(a[1],b[1],t), high=mix(d[1],c[1],t)
    return [mix(a[0],b[0],t)-n*facing[0],mix(low,high,h),mix(a[2],b[2],t)-n*facing[2]]
  }
  for (const [x0,x1,y0,y1] of [[0,.22,0,1],[.78,1,0,1],[.22,.78,.85,1],[.22,.78,0,.1]])
    kit.face('fascia',facing,p(x0,y0),p(x1,y0),p(x1,y1),p(x0,y1))
  kit.face('opening',facing,p(.22,.1,.18),p(.78,.1,.18),p(.78,.85,.18),p(.22,.85,.18))
}

export function postRing([x,z]:P2,r:number):P2[] { return [[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]] }
