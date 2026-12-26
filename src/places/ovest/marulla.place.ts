import * as THREE from 'three'
import type { Building } from '../../buildings.ts'
import { type Ground, type Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, frame, offset, paint, type Frame, type P2, type P3 } from '../kit.ts'
import { oval, stadium, track } from './pista.ts'

const id='3492258727714c79-0', cx=-2430.62, cz=-2243.5
const up:P3=[0,1,0]

function pitch(kit:Kit,f:Frame,y:number,obstacles:Obstacle[]) {
  track(kit,f,y)
  for (let i=-8;i<8;i+=2) kit.cap('stripe',f.rect(i*6.5625,(i+1)*6.5625,-34,34),y+.14)
  const width=.09
  const mark=(u:number,v:number,du:number,dv:number)=>
    kit.cap('white',f.rect(u-du,u+du,v-dv,v+dv),y+.19)
  function arc(u:number,side:number,half:number) {
    const p=(a:number,r:number)=>f.p3(u+side*r*Math.cos(a),y+.19,r*Math.sin(a))
    for (let i=-24;i<24;i++) {
      const a=i*half/24, b=(i+1)*half/24
      kit.face('white',up,p(a,9.06),p(b,9.06),p(b,9.24),p(a,9.24))
    }
  }
  arc(0,1,Math.PI)
  mark(0,0,width,34)
  for (const s of [-1,1]) {
    mark(0,s*34,52.5,width)
    mark(s*52.5,0,width,34)
    for (const [depth,half] of [[16.5,20.16],[5.5,9.16]]) {
      mark(s*(52.5-depth),0,width,half)
      for (const t of [-1,1]) mark(s*(52.5-depth/2),t*half,depth/2,width)
    }
    mark(s*41.5,0,.18,.18)
    arc(s*41.5,-s,Math.acos(5.5/9.15))
    const post=52.5*s
    for (const v of [-3.66,3.66]) {
      const ring=f.rect(post-.08,post+.08,v-.08,v+.08)
      kit.prism('white',ring,y,y+2.58)
      obstacles.push({ring,top:y+2.58})
    }
    kit.prism('white',f.rect(post-.08,post+.08,-3.74,3.74),y+2.48,y+2.62)
    obstacles.push({ring:f.rect(post+s*1.9,post+s*2,-3.74,3.74),top:y+2.52})
    for (let v=-3.6;v<3.7;v+=.46)
      kit.face('white',up,f.p3(post,y+2.52,v),f.p3(post,y+2.52,v+.04),
        f.p3(post+s*2,y+.16,v+.04),f.p3(post+s*2,y+.16,v))
  }
}

const letters=[
  '111 111 111 111 1001 111 010',
  '100 101 100 100 1101 001 101',
  '100 101 111 111 1101 010 111',
  '100 101 001 100 1011 100 101',
  '111 111 111 111 1001 111 101'
]

const inside=(ring:P2[],[x,z]:P2)=>ring.reduce((on,[ax,az],i)=>{
  const [bx,bz]=ring[(i+1)%ring.length]
  return (az>z)!==(bz>z) && x<ax+(bx-ax)*(z-az)/(bz-az) ? !on : on
},false)

// The terraces are part of the ground, which follows the LiDAR surface here: the seats are painted on it.
function seats(kit:Kit,f:Frame,ground:Ground,y:number,site:Building) {
  // The outline of the footprint is a few metres off the stands: a margin on both sides.
  const outer=offset(site.ring,3), pitch=(site.holes??[]).map(h=>offset(h,-3))
  const step=1.08, first=49
  for (let row=0;first+row*step<92;row++) {
    const r=first+row*step
    for (let t=0;t<128;t++) {
      const corners=[[t,r],[t+1,r],[t+1,r+step],[t,r+step]].map(([k,d])=>oval(f,d,k))
      const x=corners.reduce((s,c)=>s+c[0],0)/4, z=corners.reduce((s,c)=>s+c[1],0)/4
      if (!inside(outer,[x,z]) || pitch.some(h=>inside(h,[x,z])) || ground(x,z)<y+.2) continue
      const aisle=t%8===0 || row%14===13
      const letter=t>=2 && t<30 && row>=15 && row<25 && letters[Math.floor((24-row)/2)][t-2]==='1'
      const m=letter?'white':aisle?'concrete':t>=116 && t<124?'green':Math.floor(t/8)%3===0?'blue':'red'
      kit.face(m,up,...corners.map(([px,pz]):P3=>[px,ground(px,pz)+.12,pz]))
    }
  }
}

// Roofs of the covered stands in the frame of the pitch (u to the north end, v to the east), with their height
// above it and the line of their columns: measured on the LiDAR surface of 2009.
const roofs=[
  {outline:[[56,-90],[44,-94.5],[11,-98.5],[-24,-97.5],[-56,-92.5],[-58,-84],[-56,-70],[-34,-72],[0,-74],[22,-74],[52,-69],[56,-78]],
    height:21.35, material:'roof', column:(u:number)=>-97.6+6*(u/57)**2},
  {outline:[[53,69.5],[48,67.5],[27,72.5],[-2.5,74.5],[-28,72.5],[-54,67.5],[-56,76.5],[-27,82.5],[23,82.5],[45,77.5],[52,78.5]],
    height:11.45, material:'white', column:(u:number)=>81.6-8*(u/57)**2}
] as const

function covers(kit:Kit,f:Frame,y:number,ground:Ground,obstacles:Obstacle[]) {
  for (const {outline,height,material,column} of roofs) {
    const ring=outline.map(([u,v])=>f.p2(u,v)), top=y+height
    kit.prism('steel',ring,top-.7,top-.1,material)
    kit.cap('steel',ring,top-.7,[],true)
    obstacles.push({ring,top})
    for (let u=-48;u<=48;u+=8) {
      const v=column(u), post=f.rect(u-.3,u+.3,v-.3,v+.3)
      kit.prism('steel',post,(x,z)=>ground(x,z)-.5,top-.7)
      obstacles.push({ring:post,top})
    }
  }
}

function build(ground:Ground,buildings:Building[]) {
  const f=frame(cx,cz,-12), y=ground(cx,cz), kit=new Kit(), obstacles:Obstacle[]=[]
  const site=buildings.find(b=>b.id===id)!
  pitch(kit,f,y,obstacles)
  seats(kit,f,ground,y,site)
  kit.cap('apron',site.holes![0],y+.086,[stadium(f,43.8)])
  covers(kit,f,y,ground,obstacles)
  for (const u of [-86,86]) for (const v of [-67,67]) {
    const [x,z]=f.p2(u,v), mast=frame(x,z,Math.atan2(cx-x,z-cz)*180/Math.PI)
    const base=ground(x,z)-.4, top=y+42
    kit.add('steel',new THREE.CylinderGeometry(.34,.78,top-base,10).translate(x,(base+top)/2,z))
    const head=mast.rect(-.6,.6,-3.7,3.7)
    kit.prism('steel',head,top-1.55,top+1.55)
    for (let i=-4;i<=4;i++) for (let j=-1;j<=1;j++) {
      const v=i*.8, h=top+j*.94
      kit.panel('white',mast.p2(.6,v-.32),mast.p2(.6,v+.32),h-.37,h+.37,[cx-x,cz-z])
    }
    obstacles.push({ring:head,top:top+1.55})
  }
  const object=kit.build({
    lawn:paint(0x3f793d,'smooth'),stripe:paint(0x4c883e,'smooth'),white:paint(0xfaf8ef,'smooth'),track:paint(0x8d9397),
    apron:paint(0x617740),concrete:paint(0xc0b8a7),roof:paint(0x959995),steel:paint(0x505664,'smooth'),
    red:paint(0xad3f43,'smooth'),blue:paint(0x274670,'smooth'),green:paint(0x458378,'smooth')
  })
  return {object,obstacles}
}

export default {name:'Stadio San Vito-Gigi Marulla',replace:[id],build} satisfies Place
