import * as THREE from 'three'
import { type Ground, type Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, frame, paint, type Frame, type P3 } from '../kit.ts'
import { oval, stadium, track } from './pista.ts'

const cx=-2430.62, cz=-2243.5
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

function grandstands(kit:Kit,f:Frame,y:number,obstacles:Obstacle[]) {
  const rows=28, radius=(row:number)=>48+row*1.08, height=(row:number)=>y+2.1+row*.48
  const ring=(row:number)=>stadium(f,radius(row))
  const p=(t:number,row:number,h:number):P3=>{
    const [x,z]=oval(f,radius(row),t)
    return [x,h,z]
  }
  kit.cap('apron',ring(0),y+.086,[stadium(f,43.8)])
  kit.walls('concrete',ring(0),y,height(0),true)
  for (let row=0;row<rows;row++) {
    const h=height(row)
    if (row%4===0) obstacles.push({ring:ring(row+4),holes:[ring(row)],top:height(row+4)})
    for (let t=0;t<128;t++) {
      const step=t%8===0 || row===13
      const letter=t>=2 && t<30 && row>=15 && row<25 && letters[Math.floor((24-row)/2)][t-2]==='1'
      const block=Math.floor(t/8)+Math.floor(row/14)
      const m=letter?'white':step?'concrete':t>=98 && t<106?'green':block%3===0?'blue':'red'
      const a=p(t,row,h), b=p(t+1,row,h), c=p(t+1,row+1,h), d=p(t,row+1,h)
      kit.face(m,up,a,b,c,d)
      kit.face(m,[cx-d[0],0,cz-d[2]],c,d,p(t,row+1,h+.48),p(t+1,row+1,h+.48))
    }
  }
  const top=height(rows), outside=ring(rows)
  kit.walls('concrete',outside,y-1.6,top)
  kit.band('steel',outside,top-.7,top,.64)
  kit.band('concrete',outside,y+5.4,y+5.8,.7)
  kit.band('concrete',outside,top,top+.86,.2)
  kit.walls('concrete',outside,top,top+.86,true)
  for (let i=0;i<128;i++) {
    const a=outside[i], b=outside[(i+1)%128]
    const normal:[number,number]=[a[0]-cx,a[1]-cz]
    kit.panel('dark',a,b,y+6.6,y+9.3,normal,.1)
    if (i%2===0) kit.panel('gate',a,b,y+.15,y+4.4,normal,.11)
    if (i%4===0) {
      const buttress=[oval(f,78,i),oval(f,80,i),oval(f,80,i+.26),oval(f,78,i+.26)]
      kit.prism('concrete',buttress,y-1.2,top)
      obstacles.push({ring:buttress,top})
    }
  }
  const press=f.rect(-51,51,-82,-75)
  kit.prism('concrete',press,y-1,top+4)
  for (const side of [-1,1]) {
    const v=side===1?-75:-82, [x,z]=f.p2(0,side)
    for (let u=-50;u<50;u+=5) {
      kit.panel('dark',f.p2(u,v),f.p2(u+4.6,v),top+.2,top+3.45,[x-cx,z-cz])
      if (side<0) {
        kit.panel('gate',f.p2(u+.4,v),f.p2(u+4,v),y+.1,y+4.5,[x-cx,z-cz])
        for (const h of [6,10.5])
          kit.panel('dark',f.p2(u+.13,v),f.p2(u+4.61,v),y+h,y+h+2.5,[x-cx,z-cz])
      }
    }
  }
  for (let u=-54;u<54;u+=6) {
    const outer=-86+5*(u/54)**2
    const roof=f.rect(u,u+6,outer,outer+28)
    kit.prism('roof',roof,top+4.6,top+5.45)
    kit.cap('steel',roof,top+4.6,[],true)
    kit.prism('steel',f.rect(u,u+.32,outer,outer+28),top+5.45,top+5.73)
    kit.prism('steel',f.rect(u,u+.32,-78,-77),y,top+4.65)
    obstacles.push({ring:roof,top:top+5.73})
  }
}

function build(ground:Ground) {
  const f=frame(cx,cz,-12), y=ground(cx,cz), kit=new Kit(), obstacles:Obstacle[]=[]
  pitch(kit,f,y,obstacles)
  grandstands(kit,f,y,obstacles)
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
    dark:paint(0x27323b,'smooth'),gate:paint(0x394659),red:paint(0xad3f43,'smooth'),
    blue:paint(0x274670,'smooth'),green:paint(0x458378,'smooth')
  })
  return {object,obstacles}
}

export default {name:'Stadio San Vito-Gigi Marulla',replace:['3492258727714c79-0'],build} satisfies Place
