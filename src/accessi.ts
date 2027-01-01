import * as THREE from 'three'
import { city, contains } from './areas.ts'
import { box, down, geometry, makeBatch, quad, up, type Batch, type Vec } from './buildings.ts'
import type { GroundKind } from './classi.ts'
import { coverCourts, coverReader } from './coperto.ts'
import { spatialIndex } from './ostacoli.ts'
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
  drawn?:Ground // the near terrain as drawn, which can stand off `ground` between its nodes
  groundKind?:(x:number,z:number)=>GroundKind,wet?:(x:number,z:number)=>boolean
  /** The stepped lanes, drawn with the steps of the doors: they give way to those. */
  lanes?:(taken:Ground,sector:(x:number,z:number)=>Batch)=>Obstacle[]
  paths?:Obstacle[] // receives the paved paths, to keep clear of what is placed later
}
type Step={from:number,to:number,top:number}
type Arrivo={to:number,tipo:'marciapiede'|'strada'}
type Path={from:number,half:number,ends:[Arrivo,Arrivo,Arrivo]}
type Ramp={door:Entrance,row:Entrance[],steps:Step[],path?:Path}
type Observer=(survey:Survey,ramps:Ramp[],treads:Obstacle[])=>void
let observe:Observer|undefined
export function osservaAccessi(fn?:Observer) { observe=fn }

export function approach({at:[x,z],normal:[nx,nz]}:Entrance) {
  return (t:number,s=0):Point=>[x+t*nx+s*nz,z+t*nz-s*nx]
}

export function accessDestination(at:ReturnType<typeof approach>,after:number,before:number,sidewalk:Ground,s=0):Arrivo|undefined {
  const kind=(t:number)=>{
    const p=at(t,s)
    if (Number.isFinite(sidewalk(...p))) return 'marciapiede'
    if ((stradaVicina(p,12)?.distance??Infinity)<=.04) return 'strada'
  }
  const here=kind(after)
  if (here) return {to:after,tipo:here}
  const n=Math.ceil((before-after)/.12)
  for (let i=1;i<=n;i++) {
    let b=after+(before-after)*i/n
    const tipo=kind(b)
    if (!tipo) continue
    let a=after+(before-after)*(i-1)/n
    for (let j=0;j<5;j++) {
      const m=(a+b)*.5
      if (kind(m)) b=m
      else a=m
    }
    return {to:b,tipo:kind(b)!}
  }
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

function* plans(door:Entrance,half:number,shared:boolean,floor:Ground,sidewalk:Ground) {
  const at=approach(door), street=stradaVicina(at(2),18)
  if (!street) return
  const [x,z]=door.at,[nx,nz]=door.normal
  const d=dist(door.at,street.at)
  const cos=((street.at[0]-x)*nx+(street.at[1]-z)*nz)/(d||1)
  if (cos<.84) return
  const verge=(d-street.width/2-Math.sqrt(Math.max(0,1-cos*cos))*half-.08)/cos
  if (verge<1 || verge>12) return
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
    if (steps.length) yield steps
  }
  // Where a whole flight will not fit, bridge just the drop at the door.
  if (high) {
    for (let i=0;i<9;i++) {
      const d=.85+i/10
      if (d>depth) break
      const steps=flight(level,d,profile)
      if (steps.length) yield steps
    }
  }
}

// The width of the door that the shader draws in its bay.
const leaf=({type,width}:Entrance)=>type==='F'?width-.7:type==='E' || type==='O'?1.7:Math.min(1.7,Math.max(1.25,width*.5))

// Where no flight fits: one or two low steps before the door, if the ground falls little enough and stays under them.
function frontSteps(door:Entrance,{floor,drawn,free,others}:{floor:Ground,drawn:Ground,free:(p:Point)=>boolean,others:Survey['openings']}) {
  const at=approach(door), level=door.level+.045 // like the landings, under the sill that the shader draws
  // A step may not stand in front of another opening, around a corner or across a narrow lane.
  const covers=([x,z]:Point)=>others.some(({at:[u,v],normal:[nx,nz],width})=>{
    const t=(x-u)*nx+(z-v)*nz
    return t>-.2 && t<1.3 && Math.abs((x-u)*nz-(z-v)*nx)<width/2-.05
  })
  for (const margin of [.2,0]) for (const depths of [[.6],[.6,.3],[.3,.3]]) {
    const half=leaf(door)/2+margin, depth=depths.reduce((a,b)=>a+b), foot=floor(...at(depth+.14))
    const rise=(level-foot)/(depths.length+1)
    let to=0
    const steps=depths.map((d,i)=>({from:to,to:to+=d,top:level-(i+1)*rise}))
    // 55 cm out, where the threshold is measured, one stands within a step of it. Packing rounds the heights.
    if (rise<.08 || rise>.186 || door.level-steps.find(s=>s.to>=.55)!.top>.35) continue
    const treads=steps.flatMap(({from,to,top})=>Array.from({length:4},(_,k)=>from+(to-from)*k/3).flatMap(t=>
      Array.from({length:9},(_,j)=>({top,t,side:j===0 || j===8 || t===depth,p:at(t,half*(j/4-1))}))))
    // Ground climbing across the front may not cover a tread by more than 3 cm, which would leave a wedge.
    if (treads.some(({top,t,side,p})=>Math.max(floor(...p),drawn(...p))-top>.03 || side && top-floor(...p)>.35 ||
          t>=.49 && (!free(p) || covers(p) || (stradaVicina(p,12)?.distance??Infinity)<.08))) continue
    return {half,steps}
  }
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

function partsOf(row:Entrance[],door:Entrance,half:number,steps:Step[]) {
  const [landing]=steps
  const parts=row.map(entry=>({entry,step:{...landing,top:entry.level+.045},span:row.length>1?entry.width/2:half}))
  for (const step of steps.slice(1)) parts.push({entry:door,step,span:half})
  return parts
}

function flightFits(steps:Step[],parts:ReturnType<typeof partsOf>,at:ReturnType<typeof approach>,half:number,
                    ground:Ground,floor:Ground,blocked:(x:number,z:number)=>boolean) {
  for (const {entry,step:{from,to,top},span} of parts) {
    const point=approach(entry), n=Math.ceil(span/.34), m=Math.ceil((to-from)/.32)
    for (let j=-n;j<=n;j++) for (let k=0;k<=m;k++) {
      const p=point(Math.max(.49,from+(to-from)*k/m),span*j/n)
      const gap=top-floor(...p)
      if (blocked(...p) || gap<-.09 || gap>1.3) return false
    }
  }
  const {to,top}=steps.at(-1)!
  if (Math.abs(top-floor(...at(to+.14)))>.31) return false
  if ([.02,.15,.28,.41].some(t=>{
    const p=at(to+t)
    return !contains(city,...p) || blocked(...p) || tooSteep(ground,...p)
  })) return false
  return [-half,half].every(s=>(stradaVicina(at(to,s),12)?.distance??0)>=0)
}

function pathPoint(at:ReturnType<typeof approach>,{from,half,ends}:Path,lane:number,t:number):Point {
  return at(from+(ends[lane].to-from)*t,(lane-1)*half)
}

function pathBeside(at:ReturnType<typeof approach>,last:Step,width:number,{ground,sidewalk,groundKind,wet}:Surface,
                    blocked:(x:number,z:number)=>boolean):Path|undefined {
  if (!groundKind) return
  const from=last.to, half=Math.min(.62,width)
  if (half<.39) return
  const a=accessDestination(at,from,from+5,sidewalk,-half)
  const b=accessDestination(at,from,from+5,sidewalk)
  const c=accessDestination(at,from,from+5,sidewalk,half)
  if (!a || !b || !c || a.tipo!==b.tipo || b.tipo!==c.tipo) return
  const ends:[Arrivo,Arrivo,Arrivo]=[a,b,c]
  const depth=ends.map(end=>end.to-from)
  if (Math.min(...depth)<.42 || Math.max(...depth)-Math.min(...depth)>.95) return
  const path={from,half,ends}
  let unpaved=0, startSamples=0, startUnpaved=0
  const n=Math.ceil(Math.max(...depth)/.16)
  for (let i=0;i<=n;i++) {
    const samples=ends.map((_,lane)=>pathPoint(at,path,lane,i/n))
    for (const [lane,p] of samples.entries()) {
      const g=ground(...p), previous=ground(...pathPoint(at,path,lane,Math.max(0,i-1)/n))
      const kind=groundKind(...p)
      const loose=kind==='terra' || kind==='ghiaia' || kind==='erba' || kind==='incolto'
      if (loose) unpaved++
      if (i*depth[lane]/n<=.4) {
        startSamples++
        if (loose) startUnpaved++
      }
      if (!contains(city,...p) || blocked(...p) || wet?.(...p) || tooSteep(ground,...p) ||
          Math.abs(g-previous)>.4*depth[lane]/n) return
    }
    if (Math.abs(ground(...samples[0])-ground(...samples[2]))>.32*2*half) return
  }
  if (unpaved*2<ends.length*(n+1) || startUnpaved*2<startSamples) return
  for (const [lane,end] of ends.entries()) {
    const p=at(end.to+.05,(lane-1)*half), y=sidewalk(...p)
    if (end.tipo==='marciapiede' && (!Number.isFinite(y) || Math.abs(y-ground(...p))>.30) ||
        blocked(...p) || wet?.(...p)) return
  }
  return path
}

const face=new THREE.Color('#ada698'), stone=new THREE.Color('#d6cebb'), riser=new THREE.Color('#afa89c')
const rim=new THREE.Color('#dad4c7'), joint=new THREE.Color('#7b7467'), iron=new THREE.Color('#534f47')
const pathStone=new THREE.Color('#afa99b'), pathSeam=new THREE.Color('#817a70')
const worn={stone,face,riser,rim,joint}

function buildPath(out:Batch,at:ReturnType<typeof approach>,path:Path,ground:Ground) {
  const count=Math.ceil(Math.max(...path.ends.map(({to})=>to-path.from))/.48)
  const section=(t:number)=>path.ends.map((_,lane):Vec=>{
    const [x,z]=pathPoint(at,path,lane,t)
    return [x,ground(x,z)+.025,z]
  })
  const strip=(a:Vec[],b:Vec[],color:THREE.Color)=>{
    for (let k=0;k<2;k++) quad(out,a[k],a[k+1],b[k+1],b[k],color,up)
  }
  let a=section(0)
  for (let i=1;i<=count;i++) {
    const b=section(i/count)
    if (i===count) strip(a,b,pathStone)
    else {
      const seam=section((i-.018)/count)
      strip(a,seam,pathStone)
      strip(seam,b,pathSeam)
    }
    a=b
  }
}

const grey=new THREE.Color('#93908a')
const light=({r,g,b}:THREE.Color)=>.2126*r+.7152*g+.0722*b
// A grey stone for the front steps, no paler than the wall beside it. Worn nosings and dark risers keep them readable in shade.
function tint(wall:THREE.Color):typeof worn {
  const tread=grey.clone().multiplyScalar(Math.min(1,light(wall)/light(grey)))
  const side=tread.clone().multiplyScalar(.75)
  return {stone:tread,face:side,riser:side,rim:tread.clone().multiplyScalar(1.15),joint:tread.clone().multiplyScalar(.6)}
}

function buildStep(out:Batch,{normal:[nx,nz]}:Entrance,ring:Point[],top:number,bottom:number,inward:boolean,outward:boolean,
                   {stone,face,riser,rim,joint}=worn) {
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

const origine=({id,lato,campata}:Entrance):Obstacle['origine']=>({tipo:'accesso',parte:id,lato,campata})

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
        obstacles.push({ring,top:Math.max(y(from),y(t)),edificio:door.edificio,origine:origine(door)})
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
  const {ground,drawn=ground,sidewalk,structures,barriers,furniture,plants,mobile,covered}=surface
  survey.finish()
  const occupied=spatialIndex([...structures,...barriers,...furniture],.47), paved=coverReader(covered)
  const floor:Ground=(x,z)=>Math.max(ground(x,z),sidewalk(x,z))
  const trees=trunkIndex(city,plants)
  const blocked=(x:number,z:number)=>paved(x,z) || trees(x,z) || occupied(x,z)>-Infinity
  const sectors=new Map<number,Batch>(), obstacles:Obstacle[]=[]
  const sector=(x:number,z:number)=>{
    const key=Math.floor(x/250)+32*Math.floor(z/250)
    if (!sectors.has(key)) sectors.set(key,makeBatch())
    return sectors.get(key)!
  }
  const ramps:Ramp[]=[]
  const paths:{ramp:Ramp,path:Path,out:Batch}[]=[]
  const alone:Entrance[]=[]
  for (const row of rows(survey.entries)) {
    const door=row.find(e=>'PQFOE'.includes(e.type))??row[Math.floor(row.length/2)]
    const [x,z]=door.at
    if (!contains(city,x,z)) continue
    const at=approach(door), half=Math.min(door.width/2-.05,row.length>1?1.05:.82)
    let built=false
    for (const steps of plans(door,half,row.length>1,floor,sidewalk)) {
      const parts=partsOf(row,door,half,steps)
      if (!flightFits(steps,parts,at,half,ground,floor,blocked)) continue
      const [landing]=steps,last=steps.at(-1)!
      const ramp:Ramp={door,row,steps}
      ramps.push(ramp)
      const out=sector(x,z)
      const path=pathBeside(at,last,half,surface,blocked)
      if (path) paths.push({ramp,path,out})
      coverCourts(covered,parts.map(({entry,step,span})=>({origin:entry.at,axis:entry.normal,rects:[[step.from,step.to,-span,span]]})))
      for (const {entry,step:{from,to,top},span} of parts) {
        const point=approach(entry),ring=[point(from,-span),point(from,span),point(to,span),point(to,-span)]
        const bottom=Math.min(...ring.map(p=>ground(...p)),top-.2)-.18
        buildStep(out,entry,ring,top,bottom,from>0 && last.top>landing.top,from===0 || to===last.to || last.top<landing.top)
        obstacles.push({ring,top,tread:true,edificio:entry.edificio,origine:origine(entry)})
      }
      if (row.length===1 || landing.to>.9) handrails(out,obstacles,door,half,steps,mobile)
      built=true
      break
    }
    if (!built) alone.push(...row)
  }
  const stepsAt=spatialIndex(obstacles,0)
  for (const {ramp,path,out} of paths) {
    const at=approach(ramp.door), length=Math.min(...path.ends.map(({to})=>to-path.from))
    const n=Math.ceil(length/.16)
    if (Array.from({length:n},(_,i)=>(i+1)/n).some(t=>path.ends.some((_,lane)=>stepsAt(...pathPoint(at,path,lane,t))>-Infinity))) continue
    ramp.path=path
    buildPath(out,at,path,ground)
    coverCourts(covered,[{origin:ramp.door.at,axis:ramp.door.normal,rects:[[path.from,path.from+length,-path.half,path.half]]}])
    surface.paths?.push({ring:[at(path.from,-path.half),at(path.from,path.half),at(path.ends[2].to,path.half),at(path.ends[0].to,-path.half)],top:Infinity})
  }
  // Front steps come last, and leave the flights as they are.
  const free=(p:Point)=>contains(city,...p) && !blocked(...p) && stepsAt(...p)===-Infinity
  for (const door of alone) {
    const at=approach(door)
    // Only doors, portals, halls and porticoes whose threshold is left high.
    if (!'PQFOE'.includes(door.type) || door.level-floor(...at(.55))<=.36) continue
    const others=survey.openings.filter(v=>{ const d=dist(v.at,door.at); return d>.01 && d<4 })
    const front=frontSteps(door,{floor,drawn,free,others})
    if (!front) continue
    const {half,steps}=front, out=sector(...door.at), look=tint(door.tone)
    ramps.push({door,row:[door],steps})
    coverCourts(covered,[{origin:door.at,axis:door.normal,rects:steps.map(({from,to})=>[from,to,-half,half])}])
    for (const {from,to,top} of steps) {
      const ring=[at(from,-half),at(from,half),at(to,half),at(to,-half)]
      buildStep(out,door,ring,top,Math.min(...ring.map(p=>Math.min(ground(...p),drawn(...p))),top-.2)-.18,false,true,look)
      obstacles.push({ring,top,tread:true,edificio:door.edificio,origine:origine(door)})
    }
  }
  const stepped=surface.lanes?.(spatialIndex(obstacles,0),sector) ?? []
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
  return [...obstacles,...stepped]
}
