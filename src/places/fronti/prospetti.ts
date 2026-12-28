import * as THREE from 'three'
import { box, quad, tri, type Facades, type Vec, type Wall } from '../../buildings.ts'
import { facadeGroup, Mason, type Front } from '../../corso/palazzo.ts'
import type { Side } from '../../corso/types.ts'
import { dist, random, type Ground, type Point } from '../../geo.ts'
import { angolo, seta, sud } from './schede.ts'
import { plaster } from './intonaco.ts'

const color=(value:string)=>new THREE.Color(value)

function face(a:Point,b:Point,side:Side & {wall:string}):Front {
  const length=dist(a,b)
  return {points:[a,b],length,at:[0,length],normals:[[(a[1]-b[1])/length,(b[0]-a[0])/length]],
    side,look:side,plain:false,yard:false}
}

function build(m:Mason,f:Front,ground:Ground,foot:number,level:number,shops:number,floors:number,top:number,flat=false) {
  const floor=(top-level-shops)/floors
  m.front(f,{ground:shops,street:level,floor,floors,roof:{kind:flat?'flat':'gable'}},level,top,ground,random(92),foot)
  if (!shops) for (const batch of [m.skin.panels,m.skin.shell]) m.panel(batch,f,0,f.length,foot,level,0,color(f.look.wall),.76)
  return floor
}

// The footprint can span several houses. Close each one separately under the measured roof planes.
function sections({a,b}:Wall,cuts:number[],tops:number[],width:number,m:Mason) {
  const length=dist(a,b), split=length-width
  const at=(s:number):Point=>[a[0]+(b[0]-a[0])*s/length,a[1]+(b[1]-a[1])*s/length]
  const x=cuts.map(t=>t*length)
  function height(s:number) {
    const k=x.findIndex((v,i)=>i>0 && v>=s)
    return tops[k-1]+(tops[k]-tops[k-1])*(s-x[k-1])/(x[k]-x[k-1])
  }
  return (right:boolean,side:Side & {wall:string})=>{
    const start=right?split:0, end=right?length:split
    const f=face(at(start),at(end),side), [nx,nz]=f.normals[0]
    const profile=[start,...x.filter(s=>s>start && s<end),end]
    const top=Math.min(...profile.map(height)), wall=color(side.wall)
    for (let i=1;i<profile.length;i++) {
      const l=profile[i-1],r=profile[i],p=height(l),q=height(r)
      if (Math.max(p,q)-top<.001) continue
      const point=(s:number,y:number)=>m.point(f,s-start,y,0)
      quad(m.skin.walls,point(l,top),point(r,top),point(r,q),point(l,p),wall,[nx,0,nz])
    }
    return {f,top}
  }
}

function planter(m:Mason,f:Front,s:number,y:number,out:number,width:number,high:number) {
  const [nx,nz]=f.normals[0], angle=Math.atan2(-nx,nz), rand=random(Math.round(100*s))
  const {details}=m.skin
  box(details,m.point(f,s,y,out),[width,.23,.32],angle,color('#845640'))
  const n=Math.ceil(width/(m.detail?.17:.44)), step=width/n
  for (let i=0;i<n;i++) {
    const x=s-width/2+(i+.5)*step, h=high*(.56+.51*rand()), d=out+.13*(rand()-.5)
    const tint=color(rand()<.4?'#405337':rand()<.5?'#5c6936':'#33462b')
    const base=m.point(f,x,y+.13,d), tip=m.point(f,x+step*(rand()-.5),y+.23+h,d+.04)
    const ring=Array.from({length:5},(_,k)=>{
      const a=k*Math.PI*.4
      return m.point(f,x+step*.91*Math.cos(a),y+.24+h*(.12+rand()*.45),d+.27*Math.sin(a))
    })
    ring.forEach((v,k)=>{
      const w=ring[(k+1)%ring.length], normal:Vec=[v[0]+w[0]-2*base[0],0,v[2]+w[2]-2*base[2]]
      tri(details,[v,w,tip],tint,normal)
      tri(details,[v,w,base],tint,normal)
    })
  }
}

function cooler(m:Mason,f:Front,s:number,y:number) {
  m.slab(f,s-.37,s+.37,y,y+.49,.36,color('#d6d3c7'))
  if (m.detail) for (let i=1;i<8;i++) m.panel(m.skin.details,f,s-.29,s+.12,y+.055*i,y+.055*i+.025,.37,color('#706e69'))
}

export function riformaSud(ground:Ground,mobile:boolean):Record<string,Facades> {
  return {'af5804e473d043e9-0:18':{0:(wall,foot,cuts,tops)=>{
    const m=new Mason(!mobile), part=sections(wall,cuts,tops,sud.width,m)
    const {f,top}=part(true,sud.side), level=ground(...wall.b)
    const floor=build(m,f,ground,foot,level,sud.ground,2,top)
    plaster(m,f,foot,top,'stone')
    m.slab(f,0,f.length,top-.24,top-.13,.39,color('#6b5041'))
    const {f:left,top:eave}=part(false,{wall:'#deb872',base:'#bca47d',shops:'GG',rows:['WWW','SSS'],
      storeys:[{},{wall:'#a4543d'}],trim:'#d6c6a9',shutters:'#694632',frames:'#745b4b',glass:'#646a65',rollers:['013','010']})
    build(m,left,ground,foot,level,sud.ground,2,eave)
    m.slab(left,0,left.length,level+sud.ground+floor-.17,level+sud.ground+floor,.18,color('#a75d40'))
    for (const s of [.1,f.length*.51,f.length-.13]) m.slab(f,s-.055,s+.055,level-.65,top-.12,.13,color('#6c5a47'))
    const first=level+sud.ground
    cooler(m,f,f.length*.72,first+floor+.33)
    cooler(m,f,f.length-.66,first-.92)
    planter(m,f,1.05,first+floor+.28,.5,1.16,.52)
    planter(m,f,f.length-1.42,first+.32,.53,1.36,.41)
    return facadeGroup(m,mobile,true)
  }}}
}

export function lungocrati(ground:Ground,mobile:boolean):Record<string,Facades> {
  return {'e889794ae8544514-0:3':{22:(wall,foot,cuts,tops)=>{
    const m=new Mason(!mobile), part=sections(wall,cuts,tops,seta.width,m)
    const {f,top}=part(true,seta.side), level=Math.max(foot,top-4*seta.floor)
    const floor=build(m,f,ground,foot,level,0,4,top)
    plaster(m,f,foot,top,'seta')
    const {f:left,top:eave}=part(false,{wall:'#c8b188',rows:['WWWWWWW','WWWWWWB','WWWWWWB'],
      shutters:'#755f47',rail:'bars',railColor:'#392f25',balconyOut:.51,balconyWidth:1.75})
    build(m,left,ground,foot,foot,0,3,eave,true)
    const frame=color('#625547')
    for (const s of [.14,f.length-.15]) m.slab(f,s-.06,s+.06,foot,top-.14,.13,frame)
    for (let i=1;i<4;i++) {
      const y=level+i*floor
      for (const s of [.62,1.66,4.24,5.25,7.63,8.5,11.46]) {
        m.slab(f,s-.07,s+.07,y-.34,y-.18,.06,frame)
      }
    }
    const upper=level+3*floor, blind=color('#887261')
    m.panel(m.skin.details,f,6.79,7.92,upper+.82,top-.49,.39,blind)
    m.slab(f,4.08,8.05,top-.55,top-.42,.74,frame)
    for (const s of [4.15,5.48,6.76,7.94]) {
      const [x,,z]=m.point(f,s,0,.62)
      m.post(x,z,upper+.03,top-.5,f.normals[0])
    }
    for (let i=0;i<12;i++) m.panel(m.skin.details,f,5.46+i*.21,5.67+i*.21,top-.81,top-.52,.72,color(i%2?'#76624e':'#cec2ac'))
    m.panel(m.skin.details,f,9.42,11.06,upper+1.36,top-.58,.54,blind)
    const middle=level+2*floor
    cooler(m,f,10.36,middle+.13)
    if (m.detail) {
      for (let i=1;i<=3;i++) m.panel(m.skin.details,f,9.86,10.84,middle+i*.52,middle+i*.52+.06,-.12,color('#dad7cd'))
      const [nx,nz]=f.normals[0], y=middle+1.21
      const rim=(i:number)=>m.point(f,11.63+Math.cos(i*Math.PI/6)*.31,y+Math.sin(i*Math.PI/6)*.34,.44)
      m.slab(f,11.58,11.66,y-.38,y-.07,.42,frame)
      for (let i=0;i<12;i++) tri(m.skin.details,[m.point(f,11.63,y,.31),rim(i),rim(i+1)],color('#ebe6d6'),[nx,0,nz])
    }
    planter(m,f,2.4,level+floor+.33,.44,.53,.42)
    planter(m,f,5.96,level+floor+.4,.44,1.12,.36)
    planter(m,f,10.78,level+floor+.2,.44,.4,.27)
    return facadeGroup(m,mobile,true)
  }}}
}

export function salita(a:Point,b:Point,ground:Ground,roof:number,floors:number,mobile:boolean) {
  const m=new Mason(!mobile), f=face(a,b,angolo.side)
  const level=ground(...b), first=level+angolo.ground
  const floor=build(m,f,ground,Math.min(level,ground(...a))-1.7,level,angolo.ground,floors,roof,true)
  const edge=f.length-5.19, warm=color('#966e5a'), plaster=color('#c3b397'), trim=color('#897363')
  m.slab(f,edge,f.length,first,roof,.12,warm)
  for (const s of [edge-.15,f.length-.12]) m.slab(f,s-.07,s+.07,first,roof,.16,plaster)
  m.slab(f,.08,.19,level+1.12,roof,.16,color('#695a49'))
  for (let i=0;i<floors;i++) {
    const y=first+i*floor
    m.panel(m.skin.details,f,0,edge,y-.16,y+.02,.11,trim)
    m.panel(m.skin.details,f,edge,f.length,y-.035,y+.01,.13,color('#785944'))
    for (const s of [6.75,12.4]) m.panel(m.skin.details,f,s-1.71,s+1.71,y-.11,y+.02,.97,color('#985f45'))
  }
  planter(m,f,12.4,first+.29,.77,2.88,.8)
  planter(m,f,12.86,first+floor+.27,.78,1.26,.68)
  planter(m,f,6.72,first+2*floor+.28,.81,.82,.39)
  // The tenant and the sign change between the two photographs.
  m.slab(f,11.45,f.length,first-1.03,first-.19,.18,color('#e5e3d8'))
  m.panel(m.skin.details,f,11.45,f.length,first-1.08,first-1.02,.18,trim)
  for (const s of [14.95,18.1]) m.slab(f,s-.055,s+.055,level+.13,first-1.05,.08,trim)
  if (m.detail) {
    for (let i=0;i<3;i++) {
      const x=15.04+i*1.04, y=level+1.08
      m.panel(m.skin.glass,f,x,x+.91,y,y+1.77,-.32,color(['#664838','#897059','#675951'][i]))
      m.panel(m.skin.details,f,x,x+.91,y,y+.11,-.27,plaster)
      for (let j=0;j<4;j++) {
        const s=x+.04+.22*j
        m.panel(m.skin.details,f,s,s+.17,y+.12,y+.32+.09*((i+j)%3),-.25,color(['#a36745','#d4b674','#a18e78'][i]))
      }
    }
  }
  return facadeGroup(m,mobile,false)
}
