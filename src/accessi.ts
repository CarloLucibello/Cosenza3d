import * as THREE from 'three'
import { city, contains } from './areas.ts'
import { box, down, geometry, makeBatch, quad, up, type Batch, type Vec } from './buildings.ts'
import { coverCourts, coverReader } from './coperto.ts'
import { spatialIndex } from './flight.ts'
import { dist, type Ground, type Obstacle, type Point } from './geo.ts'
import { weather } from './materials.ts'
import { collectEntrances, type Entrance } from './palazzi.ts'
import { stradaVicina } from './prospetto.ts'
import type { Plant } from './vegetation.ts'
import { tooSteep } from './walk/footway.ts'
import { trunkIndex } from './walk/surface.ts'

export { collectEntrances }
type Survey=ReturnType<typeof collectEntrances>

type Surface={
  ground:Ground,sidewalk:Ground,structures:Obstacle[],barriers:Obstacle[],furniture:Obstacle[],plants:Plant[],mobile:boolean,covered:Uint8Array
}
type Step={from:number,to:number,top:number}
type Ramp={door:Entrance,row:Entrance[],steps:Step[]}
type Observer=(survey:Survey,ramps:Ramp[],treads:Obstacle[])=>void
let observe:Observer|undefined
export function osservaAccessi(fn?:Observer) { observe=fn }

export function approach({at:[x,z],normal:[nx,nz]}:Entrance) {
  return (t:number,s=0):Point=>[x+t*nx+s*nz,z+t*nz-s*nx]
}

// Work from the lower end. A section can shorten to keep the run above a convex bank.
export function flight(level:number,depth:number,profile:(d:number)=>number):Step[] {
  const end=profile(depth), up=end>level
  const gap=up?.11:.2
  const height=end+gap-level
  const n=Math.ceil(Math.abs(height)/.186)
  if (n<1 || n>17) return []
  const rise=height/n, max=Math.min(.46,(depth-.58)/n)
  for (let pitch=max;pitch>.249;pitch-=.015) {
    const landing=up?depth-n*max:depth-n*pitch
    const steps=[{from:0,to:landing,top:level}]
    for (let j=1;j<=n;j++)
      steps.push({from:steps[j-1].to,to:j===n?depth:landing+j*pitch,top:level+j*rise})
    if (steps.every(({from,to,top})=>top-profile(up?to:from)>.006)) return steps
  }
  return []
}

function plan(door:Entrance,half:number,shared:boolean,floor:Ground,sidewalk:Ground) {
  const at=approach(door), street=stradaVicina(at(2),18)
  if (!street) return []
  const [x,z]=door.at,[nx,nz]=door.normal
  const d=dist(door.at,street.at)
  const cos=((street.at[0]-x)*nx+(street.at[1]-z)*nz)/(d||1)
  if (cos<.84) return []
  const verge=(d-street.width/2-Math.sqrt(Math.max(0,1-cos*cos))*half-.08)/cos
  if (verge<1 || verge>12) return []
  let depth=verge
  for (let t=.4;t<verge;t+=.15) if (Number.isFinite(sidewalk(...at(t)))) {
    depth=t
    break
  }
  const level=door.level+.045, profile=(t:number)=>floor(...at(t))
  const delta=Math.abs(level-profile(depth)), high=door.level-profile(.55)>.36
  const grade=delta/depth
  if (depth>=1.15 && depth<=8 && delta>=.56 && grade>=(high || shared ? .28 : .34) && grade<=.62) {
    const steps=flight(level,depth,profile)
    if (steps.length) return steps
  }
  // Where a whole flight will not fit, bridge just the drop at the door.
  if (high) {
    for (let d=.85;d<=Math.min(depth,1.65);d+=.1) {
      const steps=flight(level,d,profile)
      if (steps.length) return steps
    }
  }
  return []
}

// A row of shops has a common landing, stepped at the joints between bays.
function rows(entries:Entrance[]) {
  const groups:Entrance[][]=[]
  for (const door of entries) {
    const row=groups.at(-1), last=row?.at(-1)
    if (row && last && last.normal===door.normal && Math.abs(last.level-door.level)<.28 &&
        dist(last.at,door.at)<(last.width+door.width)*.5+.01) row.push(door)
    else groups.push([door])
  }
  return groups
}

const face=new THREE.Color('#ada698'), stone=new THREE.Color('#d6cebb'), riser=new THREE.Color('#afa89c')
const rim=new THREE.Color('#dad4c7'), joint=new THREE.Color('#7b7467'), iron=new THREE.Color('#534f47')
function buildStep(out:Batch,{normal:[nx,nz]}:Entrance,ring:Point[],top:number,bottom:number,inward:boolean,outward:boolean) {
  const [a,b,c,d]=ring.map(([x,z]):Vec=>[x,top,z])
  const width=dist(ring[0],ring[1]), slabs=Math.max(1,Math.round(width/.94))
  const shift=([x,y,z]:Vec,s:number):Vec=>[x+s*nz,y,z-s*nx]
  for (let i=0;i<slabs;i++) {
    const lo=i*width/slabs, hi=(i+1)*width/slabs
    if (i) quad(out,shift(a,lo-.007),shift(a,lo),shift(d,lo),shift(d,lo-.007),joint,up)
    const end=i===slabs-1?width:hi-.007
    quad(out,shift(a,lo),shift(a,end),shift(d,end),shift(d,lo),stone,up)
  }
  const side=(p:Vec,q:Vec,color:THREE.Color,normal:Vec)=>{
    const at=([x,,z]:Vec,y:number):Vec=>[x,y,z]
    const u=at(p,top-.036),v=at(q,top-.036)
    quad(out,p,q,v,u,rim,normal)
    quad(out,u,v,at(q,bottom),at(p,bottom),color,normal)
  }
  side(a,d,face,[-nz,0,nx])
  side(b,c,face,[nz,0,-nx])
  if (inward) side(a,b,riser,[-nx,0,-nz])
  if (outward) side(d,c,riser,[nx,0,nz])
}

function handrails(out:Batch,obstacles:Obstacle[],door:Entrance,half:number,steps:Step[],mobile:boolean) {
  const landing=steps[0],last=steps.at(-1)!
  if (half<.75 || Math.abs(last.top-landing.top)<1.65) return
  const at=approach(door), [nx,nz]=door.normal
  const first=landing.to+.18, end=last.from+.10, bays=Math.ceil((end-first)/1.45)
  const y=(t:number)=>steps[1].top+.93+(last.top-steps[1].top)*(t-first)/(end-first)
  // Keep the narrow gaps at rail ends identical before and after packing.
  const corner=(t:number,s:number):Point=>{
    const [x,z]=at(t,s)
    return [Math.round(x*100)/100,Math.round(z*100)/100]
  }
  for (const s of [half-.055,.055-half]) {
    const point=(t:number,u:number,h:number):Vec=>{
      const [x,z]=at(t,s+u)
      return [x,y(t)+h,z]
    }
    for (let i=0;i<=bays;i++) {
      const t=first+(end-first)*i/bays, [x,z]=at(t,s)
      const base=steps.find(step=>step.to>=t)!.top
      box(out,[x,base,z],[.04,y(t)-.01-base,.04],Math.atan2(nz,nx),iron)
      if (i) {
        const from=first+(end-first)*(i-1)/bays
        const ring=[corner(from,s-.025),corner(from,s+.025),corner(t,s+.025),corner(t,s-.025)]
        obstacles.push({ring,top:Math.max(y(from),y(t))})
      }
    }
    for (const h of mobile?[0]:[0,-.4]) {
      const beam=(t:number)=>[point(t,-.024,h),point(t,.024,h),point(t,.024,h-.046),point(t,-.024,h-.046)]
      const [a,b,c,d]=beam(first-.025), [e,f,g,j]=beam(end+.025)
      quad(out,a,b,f,e,iron,up)
      quad(out,c,d,j,g,iron,down)
      quad(out,b,c,g,f,iron,[nz,0,-nx])
      quad(out,a,d,j,e,iron,[-nz,0,nx])
      quad(out,a,b,c,d,iron,[-nx,0,-nz])
      quad(out,e,f,g,j,iron,[nx,0,nz])
    }
  }
}

export function addAccesses(scene:THREE.Scene,survey:Survey,surface:Surface):Obstacle[] {
  const {ground,sidewalk,structures,barriers,furniture,plants,mobile,covered}=surface
  survey.finish()
  const occupied=spatialIndex([...structures,...barriers,...furniture],.47), paved=coverReader(covered)
  const floor:Ground=(x,z)=>Math.max(ground(x,z),sidewalk(x,z))
  const trees=trunkIndex(city,plants)
  const blocked=(x:number,z:number)=>paved(x,z) || trees(x,z) || occupied(x,z)>-Infinity
  const sectors=new Map<number,Batch>(), obstacles:Obstacle[]=[]
  const ramps:Ramp[]=[]
  for (const row of rows(survey.entries)) {
    const door=row.find(e=>'PQFOE'.includes(e.type))??row[Math.floor(row.length/2)]
    const [x,z]=door.at
    if (!contains(city,x,z)) continue
    const at=approach(door), half=Math.min(door.width/2-.05,row.length>1?1.05:.82)
    const steps=plan(door,half,row.length>1,floor,sidewalk)
    if (!steps.length) continue
    const [landing]=steps,depth=steps.at(-1)!.to
    const parts=row.map(entry=>({entry,step:{...landing,top:entry.level+.045},span:row.length>1?entry.width/2:half}))
    for (const step of steps.slice(1)) parts.push({entry:door,step,span:half})
    let ok=true
    for (const {entry,step:{from,to,top},span} of parts) {
      const point=approach(entry), n=Math.ceil(span/.34), m=Math.ceil((to-from)/.32)
      for (let j=-n;j<=n && ok;j++) for (let k=0;k<=m;k++) {
        const p=point(Math.max(.49,from+(to-from)*k/m),span*j/n)
        const gap=top-floor(...p)
        if (blocked(...p) || gap<-.09 || gap>1.3) { ok=false;break }
      }
      if (!ok) break
    }
    const last=steps.at(-1)!
    if (!ok || Math.abs(last.top-floor(...at(depth+.14)))>.31) continue
    if ([.02,.15,.28,.41].some(t=>{
      const p=at(depth+t)
      return !contains(city,...p) || blocked(...p) || tooSteep(ground,...p)
    })) continue
    if ([-half,half].some(s=>(stradaVicina(at(depth,s),12)?.distance??0)<0)) continue
    ramps.push({door,row,steps})
    coverCourts(covered,parts.map(({entry,step,span})=>({origin:entry.at,axis:entry.normal,rects:[[step.from,step.to,-span,span]]})))
    const key=Math.floor(x/250)+32*Math.floor(z/250)
    if (!sectors.has(key)) sectors.set(key,makeBatch())
    const out=sectors.get(key)!
    for (const {entry,step:{from,to,top},span} of parts) {
      const point=approach(entry),ring=[point(from,-span),point(from,span),point(to,span),point(to,-span)]
      const bottom=Math.min(...ring.map(p=>ground(...p)),top-.2)-.18
      buildStep(out,entry,ring,top,bottom,from>0 && last.top>landing.top,from===0 || to===depth || last.top<landing.top)
      obstacles.push({ring,top,tread:true})
    }
    if (row.length===1 || landing.to>.9) handrails(out,obstacles,door,half,steps,mobile)
  }
  const material=weather(new THREE.MeshLambertMaterial({vertexColors:true}),'plaster')
  for (const out of sectors.values()) {
    const geo=geometry([out]),mesh=new THREE.Mesh(geo,material)
    geo.computeBoundingBox()
    mesh.name='Accessi'
    mesh.userData={zone:geo.boundingBox,range:mobile?85:150}
    mesh.receiveShadow=true
    scene.add(mesh)
  }
  observe?.(survey,ramps,obstacles)
  return obstacles
}
