import * as THREE from 'three'
import { quad, type Facades, type Wall } from '../../buildings.ts'
import { facadeGroup, Mason, type Front } from '../../corso/palazzo.ts'
import type { Side } from '../../corso/types.ts'
import { dist, random, type Ground, type Point } from '../../geo.ts'
import { angolo, seta, sud, type DividedFront } from './schede.ts'
import { drawDetails } from './dettagli.ts'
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

function divided(spec:DividedFront,ground:Ground,mobile:boolean):Record<string,Facades> {
  return {[spec.id]:{[spec.index]:(wall,foot,cuts,tops)=>{
    const m=new Mason(!mobile), part=sections(wall,cuts,tops,spec.width,m)
    const {f,top}=part(true,spec.side)
    const level=spec.floor===undefined?ground(...wall.b):Math.max(foot,top-spec.floors*spec.floor)
    const floor=build(m,f,ground,foot,level,spec.ground,spec.floors,top)
    const levels={street:level,foot,roof:top,first:level+spec.ground,floor,floors:spec.floors}
    plaster(m,f,foot,top,spec.surface)
    if (spec.beforeNeighbour) drawDetails(m,f,levels,spec.beforeNeighbour)
    const {neighbour}=spec, {f:left,top:eave}=part(false,neighbour.side)
    build(m,left,ground,foot,neighbour.atFoot?foot:level,spec.ground,neighbour.floors,eave,neighbour.atFoot)
    if (spec.neighbourDetails) drawDetails(m,left,levels,spec.neighbourDetails)
    drawDetails(m,f,levels,spec.details)
    return facadeGroup(m,mobile,true)
  }}}
}

export function riformaSud(ground:Ground,mobile:boolean) {
  return divided(sud,ground,mobile)
}

export function lungocrati(ground:Ground,mobile:boolean) {
  return divided(seta,ground,mobile)
}

export function salita(a:Point,b:Point,ground:Ground,roof:number,floors:number,mobile:boolean) {
  const m=new Mason(!mobile), f=face(a,b,angolo.side)
  const street=ground(...b), first=street+angolo.ground, foot=Math.min(street,ground(...a))-1.7
  const floor=build(m,f,ground,foot,street,angolo.ground,floors,roof,true)
  drawDetails(m,f,{street,foot,roof,first,floor,floors},angolo.details)
  return facadeGroup(m,mobile,false)
}
