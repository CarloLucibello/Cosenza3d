import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../../geo.ts'
import { radial } from '../../superfici.ts'
import { cespugli, type Bush } from '../../cespugli.ts'
import { pavement, type Slab } from '../../corso/paving.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'

const cx=-1381.1, cz=-2259.1
// Beds and hedge north and south of the ring, read on two photographs taken from the top of the western block: true to about two metres.
const NORTH:P2[]=[[-1387.5,-2269.9],[-1386,-2270.1],[-1384,-2271.9],[-1382.6,-2274.6],[-1382.1,-2276.7],[-1383.4,-2278.5],[-1385.5,-2280.4],[-1386.4,-2275.1]]
const SOUTH:P2[]=[[-1378.3,-2248.5],[-1379.1,-2246.6],[-1372.9,-2244],[-1373.7,-2245.8]]
const HEDGE:P2[]=[[-1389.4,-2270],[-1387.7,-2275.4],[-1386.7,-2280.8],[-1385.2,-2289],[-1383.6,-2299.5]]

function build(ground:Ground,_:unknown,mobile:boolean) {
  const kit=new Kit(), bushes:Bush[]=[], gravel:Slab[]=[], y=ground(cx,cz), rng=random(20241121), up:P3=[0,1,0]
  const circle=(r:number):P2[]=>Array.from({length:96},(_,i)=>
    [cx+Math.cos(i*Math.PI/48)*r,cz+Math.sin(i*Math.PI/48)*r])
  // The ground is not level here (about 0.7 m across the roundabout): the surfaces follow it.
  const lifted=(h:number)=>(x:number,z:number):P3=>[x,ground(x,z)+h,z]
  function disk(m:string,r:number,h:number,inner:number) {
    const at=lifted(h), rings=Math.max(1,Math.ceil((r-inner)/1.5))
    for (let k=0;k<rings;k++) for (let i=0;i<48;i++) {
      const p=(j:number,q:number)=>at(cx+Math.cos(j*Math.PI/24)*q,cz+Math.sin(j*Math.PI/24)*q)
      const a=inner+(r-inner)*k/rings, b=inner+(r-inner)*(k+1)/rings
      if (a===0) kit.face(m,up,p(i,b),p(i+1,b),p(0,0))
      else kit.face(m,up,p(i,a),p(i+1,a),p(i+1,b),p(i,b))
    }
  }
  const wheelKerbOuter=circle(10.5), wheelKerbInner=circle(10.06)
  const outer=lifted(.025), inner=lifted(.14)
  for (let i=0;i<wheelKerbOuter.length;i+=2) {
    const next=(i+2)%wheelKerbOuter.length
    kit.face('stone',up,outer(...wheelKerbOuter[i]),outer(...wheelKerbOuter[next]),
      inner(...wheelKerbInner[next]),inner(...wheelKerbInner[i]))
  }
  disk('paving',10.06,.14,5.25)
  disk('stone',5.25,.25,4.84)
  kit.walls('stone',circle(5.25),(x,z)=>ground(x,z)+.08,(x,z)=>ground(x,z)+.25)
  // Radial joints between the slabs of the two kerbs.
  if (!mobile) for (const [n,r0,r1,h0,h1] of [[132,10.06,10.5,.147,.032],[78,4.84,5.25,.257,.257]]) for (let i=0;i<n;i++) {
    const a=i*Math.PI*2/n, c=Math.cos(a), s=Math.sin(a), p=(q:number,h:number,d:number):P3=>{ const x=cx+c*q-s*d, z=cz+s*q+c*d; return [x,ground(x,z)+h,z] }
    kit.face('joint',up,p(r0,h0,-.014),p(r1,h1,-.014),p(r1,h1,.014),p(r0,h0,.014))
  }
  const garden=frame(cx,cz,106)
  const wave=(v:number)=>.38*Math.cos(.69*v)-.19*v
  gravel.push({ring:circle(4.86).filter((_,i)=>i%3===0),color:'#dddbd6',kind:'gravel',lift:.23})
  /** Blades around a foot: heather on the white stones, taller grass on the pink ones. */
  function plant([x,z]:P2,h:number,r:number,m='dark') {
    const n=mobile?4:7, a0=rng()*6
    for (let i=0;i<n;i++) {
      const a=a0+i*Math.PI*2/n, c=Math.cos(a), s=Math.sin(a), top=r*(1.5+rng()*.7), out=r*(.55+rng()*.5), w=r*.34
      const foot:P3=[x-s*w,h-.02,z+c*w], other:P3=[x+s*w,h-.02,z-c*w], tip:P3=[x+c*out,h+top,z+s*out]
      kit.face(m,[c,.4,s],foot,other,tip); kit.face(m,[-c,-.4,-s],foot,other,tip)
    }
  }
  function pink(v:number,side:number):P2 {
    const limit=Math.sqrt(4.8**2-v*v)
    return garden.p2(Math.max(-limit,Math.min(limit,wave(v)+side*1.52)),v)
  }
  const strip=Array.from({length:33},(_,i)=>-4.72+i*.295)
  gravel.push({ring:[...strip.map(v=>pink(v,-1)),...[...strip].reverse().map(v=>pink(v,1))],color:'#d5a493',kind:'gravel',lift:.25})
  for (let i=-6;i<=6;i++) for (let j=-6;j<=6;j++) {
    const u=i*.68+rng()*.26, v=j*.68+rng()*.26
    if (Math.hypot(u,v)>4.57 || (Math.abs(u-wave(v))<1.53 && (i%2 || j%2))) continue
    const p=garden.p2(u,v), grass=Math.abs(u-wave(v))<1.53
    plant(p,ground(...p)+.24,grass?.26+rng()*.1:.13+rng()*.09,grass?'straw':'dark')
  }
  // Mast with three lamps.
  kit.add('metal',new THREE.CylinderGeometry(.045,.08,8.5,8).translate(cx,y+4.4,cz))
  for (const a of [40,160,280]) {
    const arm=frame(cx,cz,a)
    kit.prism('metal',arm.rect(0,1,-.03,.03),y+8.54,y+8.6)
    kit.prism('metal',arm.rect(.85,1.4,-.13,.13),y+8.5,y+8.6)
  }
  const obstacles:Obstacle[]=[{ring:garden.rect(-.93,.93,-.2,.2),top:y+8.65},{ring:circle(5.25),top:y+2.02}]

  for (const angle of [18,106,210,298]) {
    const f=frame(cx,cz,angle)
    const near=ground(...f.p2(11.2,0))
    const r=4.6
    kit.prism('yellow',f.rect(r-.08,r+.08,-.09,.09),(x,z)=>ground(x,z)+.25,ground(...f.p2(r,0))+1.66)
    const front=f.p2(1,0), normal:P3=[front[0]-cx,0,front[1]-cz]
    const point=(v:number,h:number,d=.025)=>f.p3(r+.08+d,y+1.64+h,v)
    for (const [m,radius,depth] of [['stone',.38,0],['blue',.345,.012]] as const) {
      const disk=Array.from({length:24},(_,i)=>point(radius*Math.sin(i*Math.PI/12),radius*Math.cos(i*Math.PI/12),depth))
      kit.face(m,normal,...disk)
      if (m==='stone') kit.face('metal',[-normal[0],0,-normal[2]],...disk)
    }
    kit.face('white',normal,point(-.21,.09),point(.11,-.14),point(.17,-.05),point(-.15,.18))
    kit.face('white',normal,point(-.06,-.2),point(.23,-.19),point(.18,.1))
    const offset=angle===106?1.2:angle===18?0:1.75
    for (let i=0;i<5;i++) {
      const v=-offset-.77*i
      kit.face('white',up,f.p3(10.91,near+.09,v-.32),f.p3(10.91,near+.09,v+.32),f.p3(11.65,near+.09,v))
    }
    if (angle!==18) {
      const end=angle===106?24:angle===298?18:15
      const ring=[f.p2(10.78,-1.23),f.p2(end,0),f.p2(10.78,1.23),f.p2(10.55,0)]
      const island=ground(...f.p2((10.78+end)/2,0))
      kit.prism('stone',ring,(x,z)=>ground(x,z)-.1,island+.14)
      gravel.push({ring:[f.p2(10.95,-1.08),f.p2(end-.8,0),f.p2(10.95,1.08)],color:'#dddbd6',kind:'gravel',level:()=>island+.125})
      for (const side of [-1,1]) for (let u=10.95;u<end-1;u+=2.4) {
        const v=(d:number)=>side*1.23*(end-d)/(end-10.78)
        const p=f.p2(u,v(u)), q=f.p2(u+1.2,v(u+1.2))
        kit.panel('red',p,q,island-.04,island+.15,[p[0]-cx,p[1]-cz],.03)
      }
      for (let u=11.4;u<end-1;u+=1.3) plant(f.p2(u,0),island+.16,.19)
    }
  }
  for (const [u0,u1,v] of [[14,48,-10.9],[53,80,-10.9],[15,26,12.6]]) {
    for (let u=u0;u<u1;u+=3) {
      const ring=garden.rect(u,Math.min(u+3.05,u1),v-.6,v+.6), base=Math.min(...ring.map(p=>ground(...p)))
      bushes.push({ring,base,height:1.15+rng()*.12})
      obstacles.push({ring,top:base+1.1})
    }
  }
  HEDGE.slice(1).forEach((q,i)=>{
    const p=HEDGE[i], l=Math.hypot(q[0]-p[0],q[1]-p[1]), n=[-(q[1]-p[1])/l*.8,(q[0]-p[0])/l*.8]
    const ring:P2[]=[[p[0]+n[0],p[1]+n[1]],[q[0]+n[0],q[1]+n[1]],[q[0]-n[0],q[1]-n[1]],[p[0]-n[0],p[1]-n[1]]], base=Math.min(...ring.map(p=>ground(...p)))
    bushes.push({ring,base,height:2.4,color:i>2?0x7d8234:0x5b7038})
    obstacles.push({ring,top:base+2.3})
  })
  for (const [bed,count] of [[NORTH,9],[SOUTH,6]] as [P2[],number][]) {
    kit.walls('stone',bed,(x,z)=>ground(x,z)-.2,(x,z)=>ground(x,z)+.12)
    gravel.push({ring:bed,color:'#dddbd6',kind:'gravel',lift:.125})
    const c=bed.reduce((s,p)=>[s[0]+p[0]/bed.length,s[1]+p[1]/bed.length] as P2,[0,0] as P2)
    for (let i=0;i<count;i++) { const e=bed[i%bed.length], t=.35+rng()*.4, p:P2=[c[0]+(e[0]-c[0])*t,c[1]+(e[1]-c[1])*t]; plant(p,ground(...p)+.12,.2) }
  }
  const rail=frame(-1378,-2245,200)
  for (let u=0;u<26;u+=2.6) {
    const y=ground(...rail.p2(u,0))
    kit.prism('stone',rail.rect(u,u+.29,-.15,.15),y-.23,y+1.97)
    kit.prism('red',rail.rect(u,u+2.6,-.1,.1),y-.2,y+.46)
    kit.prism('green',rail.rect(u,u+2.6,-.06,.06),y+1.58,y+1.67)
    for (let i=1;i<13;i++) kit.prism('green',rail.rect(u+i*.2,u+i*.2+.046,-.036,.036),y+.46,y+1.59)
  }
  const gate=frame(-1378,-2245,110)
  for (let i=0;i<21;i++) {
    const p=gate.p2(i,0), level=ground(...p)
    if (i<6) {
      for (let j=0;j<5;j++)
        kit.prism('green',gate.rect(i+j*.2,i+j*.2+.061,-.045,.045),level,level+2.06)
      kit.prism('green',gate.rect(i,i+1,-.08,.08),level+1.97,level+2.1)
    } else kit.prism('red',gate.rect(i,i+1,-.12,.12),level-.18,level+1.02)
    if (i%3===0) kit.prism('stone',gate.rect(i-.16,i+.16,-.16,.16),level-.16,level+2.2)
  }
  // Phones do without the grain of the gravel, which would cost them a draw call.
  if (mobile) for (const {ring,lift=0,level=ground,color} of gravel) {
    const m=color==='#d5a493'?'pink':'pale', v=ring.map(p=>new THREE.Vector2(...p))
    for (const t of THREE.ShapeUtils.triangulateShape(v,[])) kit.face(m,up,...t.map((i):P3=>[ring[i][0],level(...ring[i])+lift+.01,ring[i][1]]))
  }
  const object=kit.build({
    green:paint(0x457850,'smooth'),red:paint(0xbb573e),
    paving:radial(paint(0x97948a,'smooth'),cx,cz),stone:paint(0xdcd8ce,'smooth'),joint:paint(0x8f8b80,'smooth'),white:paint(0xf4f3e8,'smooth'),pale:paint(0xd4d2cc,'smooth'),pink:paint(0xcf9f8e,'smooth'),
    dark:paint(0x3f4b38,'smooth'),straw:paint(0x9a9b4c,'smooth'),blue:paint(0x1558ae,'smooth'),
    metal:paint(0x353942,'smooth'),yellow:paint(0xeda91a,'smooth')
  })
  object.add(cespugli(bushes,mobile))
  if (!mobile) object.add(pavement(gravel,ground))
  return {object,obstacles}
}

export default {name:'Rotatoria di Città 2000',replace:[],build} satisfies Place
