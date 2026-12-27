import * as THREE from 'three'
import { makeBatch, tri, type Batch, type Building } from '../../buildings.ts'
import { random, type Ground, type Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, frame, paint, type Frame, type P2, type P3 } from '../kit.ts'
import { oval, stadium, track } from './pista.ts'

const id='3492258727714c79-0', cx=-2430.62, cz=-2243.5
const up:P3=[0,1,0]

function pitch(kit:Kit,f:Frame,y:number,obstacles:Obstacle[]) {
  track(kit,f,y)
  southWorks(kit,f,y,obstacles)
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

// Rectilinear barriers and bare ground represent the south end visible in the 2026 site photos.
function southWorks(kit:Kit,f:Frame,y:number,obstacles:Obstacle[]) {
  const line=-58.5, half=32, back=-73
  const edge=Array.from({length:25},(_,i)=>oval(f,52,i+36))
  const footprint=[f.p2(line,-half),f.p2(back,-half),...edge.reverse(),f.p2(back,half),f.p2(line,half)]
  kit.cap('works',footprint,y+.2)
  for (const [a,b] of [
    [f.p2(line,-half),f.p2(line,half)],
    [f.p2(line,-half),f.p2(back,-half)],
    [f.p2(line,half),f.p2(back,half)]
  ]) fenceRun(kit,a,b,y,obstacles)
}

function fenceRun(kit:Kit,a:P2,b:P2,y:number,obstacles:Obstacle[]) {
  const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz), nx=-dz/length, nz=dx/length
  const point=(t:number):P2=>[a[0]+dx*t,a[1]+dz*t]
  const out:P2=[nx,nz], step=2.2, count=Math.ceil(length/step)
  for (let i=0;i<count;i++) {
    const p0=point(i/count), p1=point((i+1)/count), offset=.08
    const ring:P2[]=[[p0[0]+nx*offset,p0[1]+nz*offset],[p1[0]+nx*offset,p1[1]+nz*offset],
      [p1[0]-nx*offset,p1[1]-nz*offset],[p0[0]-nx*offset,p0[1]-nz*offset]]
    kit.panel('fence',p0,p1,y+.2,y+2.2,out,0)
    for (let rib=1;rib<=5;rib++) for (const side of [-1,1]) {
      const h=y+.2+rib/3
      kit.panel('fenceRib',p0,p1,h,h+.035,[side*nx,side*nz],.025)
    }
    obstacles.push({ring,top:y+2.35})
  }
  for (let i=0;i<=count;i++) {
    const [x,z]=point(i/count), r=.065
    kit.prism('fencePost',[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]],y+.18,y+2.35)
  }
}

const letters=[
  '111 111 111 111 1001 111 010',
  '100 101 100 100 1101 001 101',
  '100 101 111 111 1101 010 111',
  '100 101 001 100 1011 100 101',
  '111 111 111 111 1001 111 101'
]

// Foot and top of the stands in each of the 128 sectors of the ring, from the LiDAR of 2009 (scripts/ovest.py):
// radius and height above sea level.
type Terraces = { r0:number[], h0:number[], r1:number[], h1:number[] }

// The rows rise from the foot to the top in `rows` regular steps. A tread is as high as the end of the slope that
// it covers, so that it never goes under the ground, which the data keeps lower under the stands.
function terraces(kit:Kit,f:Frame,ground:Ground,{r0,h0,r1,h1}:Terraces,obstacles:Obstacle[]) {
  const rows=16, bands=4, groups=16
  const seats=makeBatch(), white=new THREE.Color(0xffffff), along=new Array<number>(rows).fill(0)
  const rand=random(847), shift=Array.from({length:rows},()=>rand())
  const radius=(t:number,j:number)=>r0[t%128]+(r1[t%128]-r0[t%128])*j/rows
  const tread=(t:number,k:number)=>h0[t%128]+(h1[t%128]-h0[t%128])*(k+1)/rows+.1
  const point=(t:number,j:number,y:number):P3=>{
    const [x,z]=oval(f,radius(t,j),t)
    return [x,y,z]
  }
  const low=(t:number,j:number)=>{
    const [x,z]=oval(f,radius(t,j),t)
    return ground(x,z)-.3
  }
  const heights=(t:number,k:number)=>k<0?low(t,0):tread(t,k)
  for (let t=0;t<128;t++) {
    const east=t>=2 && t<30
    for (let k=0;k<rows;k++) {
      const aisle=t%8===0 || k===rows/2
      const column=t-2, letter=east && k>=1 && k<11 && letters[Math.floor((10-k)/2)][column]==='1'
      const m=letter?'white':aisle?'concrete':t>=112 && t<120?'green':(Math.floor(t/8)+Math.floor(k/(rows/2)))%3===0?'blue':'red'
      const a=point(t,k,tread(t,k)), b=point(t+1,k,tread(t+1,k)), c=point(t+1,k+1,tread(t+1,k)), d=point(t,k+1,tread(t,k))
      const e=point(t,k,heights(t,k-1)), g=point(t+1,k,heights(t+1,k-1))
      const facing:P3=[cx-a[0],0,cz-a[2]]
      if (t>=32 && t<64) {
        const from=along[k]+shift[k], to=from+Math.hypot(b[0]-a[0],b[2]-a[2])/4
        along[k]+=to-from
        if (!aisle) {
          const surfaces:[P3[],P3][]=[[[a,b,c,d],up]]
          if (k) surfaces.push([[e,g,b,a],facing])
          else kit.face('rear',facing,e,g,b,a)
          for (const [q,n] of surfaces) {
            tri(seats,[q[0],q[1],q[2]],white,n,[[from,0],[to,0],[to,1]])
            tri(seats,[q[0],q[2],q[3]],white,n,[[from,0],[to,1],[from,1]])
          }
          continue
        }
      }
      kit.face(m,up,a,b,c,d)
      kit.face(m,facing,e,g,b,a)
    }
    // The outer side: a wall down to the ground, high on the north curve and short elsewhere.
    const a=point(t,rows,tread(t,rows-1)), b=point(t+1,rows,tread(t+1,rows-1))
    kit.face('concrete',[a[0]-cx,0,a[2]-cz],a,b,point(t+1,rows,low(t+1,rows)),point(t,rows,low(t,rows)))
  }
  for (let g=0;g<groups;g++) for (let band=0;band<bands;band++) {
    const from=band*rows/bands, to=(band+1)*rows/bands, t0=g*8
    const outer=Array.from({length:9},(_,i)=>oval(f,radius(t0+i,to),t0+i))
    const inner=Array.from({length:9},(_,i)=>oval(f,radius(t0+i,from),t0+i)).reverse()
    const top=Math.max(...Array.from({length:9},(_,i)=>tread(t0+i,to-1)))
    obstacles.push({ring:[...outer,...inner],top})
  }
  return seats
}

// The seats of the Bergamini section mix blue and coral plastic in each row.
function seatMesh(batch:Batch) {
  const width=128, height=32, pixels=new Uint8Array(width*height*4)
  const colors=[[49,84,119],[58,94,130],[190,104,101],[52,90,125],[60,96,129],[49,85,121],[203,117,112],[55,89,123]]
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const u=x%16, seat=u>=1 && u<=14 && y>=5 && y<=28
    const color=seat?colors[Math.floor(x/16)]:[145,139,131]
    const tint=seat && (u===1 || u===14 || y===5)?.78:seat && y>=25?1.12:1
    const i=4*(y*width+x)
    pixels[i]=color[0]*tint; pixels[i+1]=color[1]*tint; pixels[i+2]=color[2]*tint; pixels[i+3]=255
  }
  const map=new THREE.DataTexture(pixels,width,height)
  map.colorSpace=THREE.SRGBColorSpace
  map.wrapS=THREE.RepeatWrapping
  map.minFilter=THREE.LinearMipmapLinearFilter; map.magFilter=THREE.LinearFilter
  map.generateMipmaps=true; map.anisotropy=4; map.needsUpdate=true
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(batch.positions,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uv,2))
  geometry.computeVertexNormals()
  const mesh=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({map}))
  mesh.name='Sedili curva sud'; mesh.castShadow=mesh.receiveShadow=true
  return mesh
}

// Roofs of the covered stands in the frame of the pitch (u to the north end, v to the east), with their height
// above it and the line of their columns: measured on the LiDAR surface of 2009.
const roofs=[
  {outline:[[56,-90],[44,-94.5],[11,-98.5],[-24,-97.5],[-56,-92.5],[-58,-84],[-56,-70],[-34,-72],[0,-74],[22,-74],[52,-69],[56,-78]],
    height:21.35, material:'roof', closed:true, column:(u:number)=>-97.6+6*(u/57)**2},
  {outline:[[53,69.5],[48,67.5],[27,72.5],[-2.5,74.5],[-28,72.5],[-54,67.5],[-56,76.5],[-27,82.5],[23,82.5],[45,77.5],[52,78.5]],
    height:11.45, material:'white', closed:false, column:(u:number)=>81.6-8*(u/57)**2}
] as const

// Seats under the west roof, between the measured stand and the rear wall. The laser cannot see them: their slope is assumed.
function upperTier(kit:Kit,f:Frame,y:number,obstacles:Obstacle[],back:(u:number)=>number) {
  const rows=14, low=4.6, high=15.4, front=(u:number)=>-75.2+4.4*(u/52)**2
  const line=(u:number,k:number)=>front(u)+(back(u)-front(u))*k/rows
  const level=(k:number)=>y+low+(high-low)*k/rows
  for (let u=-52;u<52;u+=2) for (let k=0;k<rows;k++) {
    const p=(s:number,j:number,h:number)=>f.p3(s,h,line(s,j)), h=level(k+1)
    const aisle=(u+52)%16===0 || k===7, m=aisle?'concrete':(Math.floor((u+52)/16)+Math.floor(k/7))%2?'blue':'red'
    kit.face(m,up,p(u,k,h),p(u+2,k,h),p(u+2,k+1,h),p(u,k+1,h))
    const [ax,,az]=p(u,k,h)
    kit.face(m,[cx-ax,0,cz-az],p(u,k,k?level(k):y),p(u+2,k,k?level(k):y),p(u+2,k,h),p(u,k,h))
  }
  for (const u of [-52,52]) for (let k=0;k<rows;k++) {
    const p=(j:number,h:number)=>f.p3(u,h,line(u,j)), a=f.p3(0,0,0), b=f.p3(Math.sign(u),0,0)
    kit.face('concrete',[b[0]-a[0],0,b[2]-a[2]],p(k,y-.5),p(k+1,y-.5),p(k+1,level(k+1)),p(k,level(k+1)))
  }
  for (let u=-52;u<52;u+=26) for (let k=0;k<rows;k+=7) {
    const corner=(s:number,j:number)=>f.p2(s,line(s,j)), across=[0,1,2].map(i=>u+13*i)
    obstacles.push({ring:[...across.map(s=>corner(s,k)),...across.reverse().map(s=>corner(s,k+7))],top:level(k+7)})
  }
}

function covers(kit:Kit,f:Frame,y:number,ground:Ground,obstacles:Obstacle[]) {
  for (const {outline,height,material,closed,column} of roofs) {
    const ring=outline.map(([u,v])=>f.p2(u,v)), top=y+height
    kit.prism('steel',ring,top-.7,top-.1,material)
    kit.cap('steel',ring,top-.7,[],true)
    obstacles.push({ring,top})
    for (let u=-48;u<=48;u+=8) {
      const v=column(u), post=f.rect(u-.3,u+.3,v-.3,v+.3)
      kit.prism('steel',post,(x,z)=>ground(x,z)-.5,top-.7)
      obstacles.push({ring:post,top})
    }
    if (closed) upperTier(kit,f,y,obstacles,column)
    // The tribune is closed behind, as the photos show, on the line of the columns.
    if (closed) for (let u=-56;u<56;u+=4) {
      const a=f.p2(u,column(u)+.4), b=f.p2(u+4,column(u+4)+.4)
      const base=Math.min(ground(...a),ground(...b))-.5, inward:P2=[cx-a[0],cz-a[1]]
      kit.panel('rear',a,b,base,top-.7,[a[0]-cx,a[1]-cz],0)
      kit.panel('rear',a,b,base,top-.7,inward,0)
    }
  }
}

function build(ground:Ground,buildings:Building[],mobile=false) {
  const f=frame(cx,cz,-12), y=ground(cx,cz), kit=new Kit(), obstacles:Obstacle[]=[]
  const site=buildings.find(b=>b.id===id)! as Building & { stands:Terraces }
  pitch(kit,f,y,obstacles)
  const seats=terraces(kit,f,ground,site.stands,obstacles)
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
  const steel=paint(0x505664,'smooth'), fence=paint(0x858986,'smooth')
  fence.side=THREE.DoubleSide
  const fenceRib=paint(0xa6aaa6,'smooth')
  fenceRib.side=THREE.DoubleSide
  const object=kit.build({
    lawn:paint(0x3f793d,'smooth'),stripe:paint(0x4c883e,'smooth'),white:paint(0xfaf8ef,'smooth'),track:paint(0x8d9397),works:paint(0x96948d),fence,fenceRib,
    apron:paint(0x617740),concrete:paint(0xc0b8a7),roof:paint(0x959995),steel,fencePost:steel,
    dark:paint(0x27323b,'smooth'),rear:paint(0x777a78),red:paint(0xad3f43,'smooth'),blue:paint(0x274670,'smooth'),green:paint(0x458378,'smooth')
  })
  for (const name of ['fenceRib','fencePost']) {
    const mesh=object.getObjectByName(name)!
    mesh.userData.range=mobile?300:700
    mesh.castShadow=false
  }
  object.add(seatMesh(seats))
  return {object,obstacles}
}

export default {name:'Stadio San Vito-Gigi Marulla',replace:[id],build} satisfies Place
