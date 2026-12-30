import * as THREE from 'three'
import { up } from '../../buildings.ts'
import { mix, type Ground, type Obstacle } from '../../geo.ts'
import { inside } from '../../corso/bilotti.ts'
import { frame, type Frame, type Kit, type P2, type P3 } from '../kit.ts'
import { postRing, southWalkway, type Terraces } from './marulla-gradinate.ts'
import { beam } from './marulla-tribune.ts'
import { oval } from './pista.ts'

// Lines and levels from the 2009 LiDAR, checked on the AGEA 2024 orthophoto, which also gives the stretch hidden by trees to the south-east.
// Gates and turnstiles are placed by eye on the aerial photo in docs/places/marulla.md.

// Distance of the wall from the centre of the curve, one value per sector.
const wallRadius=[77.8,79.3,80.4,79.8,79.3,78.9,78.6,78.6,78.3,78.1,78,78,78,78.1,77.8,77.9,78,78.3,78.7,79.1,79.7,80,80.3,80.7,81.7,82.3,81.6]
const gatehouses=[36.69,42.4,48.18,53.74,59.47], gateHalf=2.4
const wallHeight=2.85, fenceHeight=2.95

const street:P2[]=[
  [-2538,-2338.5],[-2545.6,-2337.5],[-2544.1,-2306.1],[-2538,-2240.3],[-2535.2,-2220.5],[-2532.4,-2208.7],[-2527.5,-2193.5],[-2520.5,-2176.9],[-2509.7,-2148.9],
  [-2506.3,-2141.6],[-2502.9,-2136.6],[-2494.8,-2127.7],[-2484.9,-2118],[-2474.9,-2111.3],[-2462.8,-2104.7],[-2447.5,-2100.1],
  [-2440.5,-2099.2],[-2434,-2100.6],[-2410.2,-2109.6],[-2396,-2115.6],[-2377.1,-2122.8],[-2358.5,-2130.4],[-2341,-2137],[-2334,-2143.2],[-2329.8,-2148.4],
  [-2325.4,-2156.2],[-2317.8,-2174.7],[-2315.6,-2184.5],[-2313.6,-2198.4],[-2313.7,-2210.4],[-2315.4,-2224.3],[-2317.1,-2234.1],
  [-2321.9,-2255.5],[-2326.4,-2268.7],[-2333.3,-2291.6],[-2339.5,-2312.8],[-2348.3,-2333.5],[-2360,-2327.5],[-2371,-2321.5]
]
const northWest:P2[]=[[-2532.5,-2340.8],[-2512,-2342.6],[-2500,-2344]]
// Fences that split the yards beside the covered stands.
const yards:P2[][]=[[[-2508.6,-2147],[-2492.6,-2158.5]],[[-2343.5,-2190],[-2315.4,-2186]]]
type Opening={at:P2,width:number,kind:'gate'|'turnstiles'}
const openings:Opening[]=[
  {at:[-2446,-2099.9],width:5.6,kind:'gate'},{at:[-2432.2,-2101.3],width:4.8,kind:'gate'},{at:[-2424.8,-2104.1],width:4.4,kind:'turnstiles'},
  {at:[-2358.5,-2130.4],width:4.8,kind:'gate'},{at:[-2352.2,-2132.8],width:4.4,kind:'turnstiles'}
]

const distance=(a:P2,b:P2)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const between=(a:P2,b:P2,t:number):P2=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
export const bar=(a:P2,b:P2,half:number):P2[]=>{
  const k=half/distance(a,b), n:P2=[(a[1]-b[1])*k,(b[0]-a[0])*k]
  return [[a[0]+n[0],a[1]+n[1]],[b[0]+n[0],b[1]+n[1]],[b[0]-n[0],b[1]-n[1]],[a[0]-n[0],a[1]-n[1]]]
}

/** Frame with u along the barrier and v towards the outside of the stadium. */
function facing(at:P2,a:P2,b:P2,centre:P2) {
  let nx=a[1]-b[1], nz=b[0]-a[0]
  if (nx*(at[0]-centre[0])+nz*(at[1]-centre[1])<0) { nx=-nx; nz=-nz }
  return frame(...at,Math.atan2(nz,nx)*180/Math.PI)
}

export function netting() {
  const size=64, rgba=new Uint8Array(size*size*4)
  for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
    const wire=i%8<2 || j%8<2
    rgba.set([255,255,255,wire?245:0],4*(j*size+i))
  }
  const map=new THREE.DataTexture(rgba,size,size)
  map.colorSpace=THREE.SRGBColorSpace
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.repeat.set(19.2,19.2)
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.magFilter=THREE.LinearFilter
  map.generateMipmaps=true
  map.anisotropy=8
  map.needsUpdate=true
  return new THREE.MeshLambertMaterial({color:0x6d7578,map,transparent:true,depthWrite:false,side:THREE.DoubleSide})
}

export function enclosure(kit:Kit,f:Frame,ground:Ground,stands:Terraces,obstacles:Obstacle[]) {
  const centre=f.p2(0,0), rows=stands.r1.map((r,t)=>oval(f,r-1.5,t))
  // What leans on the stands goes on, in the direction of its last stretch, until it is under the rows: no gap is left to slip through.
  const lean=(from:P2,to:P2)=>{
    const step=.25/distance(from,to)
    let end=to
    for (let k=1;!inside(end,rows);k+=step) {
      if (k>8) throw new Error('Il recinto non raggiunge le gradinate')
      end=between(from,to,k)
    }
    return end
  }
  perimeterWall(kit,f,ground,centre,obstacles)
  crestWalkway(kit,f,ground,stands,obstacles)
  fence(kit,[...street,lean(street.at(-2)!,street.at(-1)!)],ground,centre,obstacles,openings)
  fence(kit,[...northWest,lean(northWest.at(-2)!,northWest.at(-1)!)],ground,centre,obstacles)
  for (const line of yards) fence(kit,line,ground,centre,obstacles)
  northStairs(kit,ground,centre,lean,obstacles)
}

function wallPoint(f:Frame,t:number) {
  const s=THREE.MathUtils.clamp(t-southWalkway[0],0,wallRadius.length-1), k=Math.min(Math.floor(s),wallRadius.length-2)
  return oval(f,mix(wallRadius[k],wallRadius[k+1],s-k),t)
}

function perimeterWall(kit:Kit,f:Frame,ground:Ground,centre:P2,obstacles:Obstacle[]) {
  const half=gateHalf*32/(Math.PI*79), ends=[southWalkway[0]+.17,...gatehouses.flatMap(t=>[t-half,t+half]),southWalkway[1]-.02]
  for (let s=0;s<ends.length;s+=2) {
    const [from,to]=[ends[s],ends[s+1]], count=Math.max(1,Math.round((to-from)*7.9/4))
    const nodes=Array.from({length:count+1},(_,i)=>wallPoint(f,mix(from,to,i/count)))
    // The top goes down in steps, one every three panels.
    for (let i=0;i<count;i+=3) {
      const group=nodes.slice(i,i+4), top=Math.max(...group.map(p=>ground(...p)))+wallHeight
      for (let j=1;j<group.length;j++) {
        const a=group[j-1], b=group[j], ring=bar(a,b,.14), base=Math.min(ground(...a),ground(...b))
        const outward:P2=[(a[0]+b[0])/2-centre[0],(a[1]+b[1])/2-centre[1]]
        kit.prism('sandWall',ring,base-.4,top)
        kit.panel('rear',a,b,base-.2,top,[-outward[0],-outward[1]],.15)
        kit.panel('concrete',a,b,base-.2,base+.42,outward,.165)
        kit.prism('works',bar(a,b,.2),top,top+.1)
        obstacles.push({ring,top:top+.1})
      }
      for (const p of group) kit.prism('sandWall',postRing(p,.21),ground(...p)-.4,top)
    }
  }
  for (const t of gatehouses) gatehouse(kit,facing(wallPoint(f,t),wallPoint(f,t-.2),wallPoint(f,t+.2),centre),ground,obstacles)
}

function gatehouse(kit:Kit,g:Frame,ground:Ground,obstacles:Obstacle[]) {
  const front=1.2, back=-2.4, ring=g.rect(-gateHalf,gateHalf,back,front), low=(x:number,z:number)=>ground(x,z)-.4
  const y=Math.max(...ring.map(p=>ground(...p))), eave=y+3.4, ridge=y+3.95
  const [x,z]=g.p2(0,0), [nx,nz]=g.p2(0,1), out:P2=[nx-x,nz-z]
  for (const s of [-1,1]) kit.prism('rear',g.rect(Math.min(s*gateHalf,s*2),Math.max(s*gateHalf,s*2),back,front),low,eave)
  kit.prism('rear',g.rect(-2,2,.55,.95),y+2.75,eave)
  kit.roof('gateRoof','rear',g,[-gateHalf,gateHalf,back,front],eave,ridge,{over:.22})
  for (const s of [-1,1]) {
    const [a,b]=s<0?[-1.98,-.02]:[.02,1.98]
    kit.prism('fence',g.rect(a,b,.68,.74),y+.06,y+2.75)
    for (const u of [a+.06,(a+b)/2,b-.06]) kit.panel('steel',g.p2(u-.04,.74),g.p2(u+.04,.74),y+.06,y+2.75,out,.03)
    for (const h of [.1,1.35,2.63]) kit.panel('steel',g.p2(a,.74),g.p2(b,.74),y+h,y+h+.08,out,.025)
  }
  kit.cap('works',ring,y+.05)
  obstacles.push({ring,top:ridge})
}

function crestWalkway(kit:Kit,f:Frame,ground:Ground,{r1,h1}:Terraces,obstacles:Obstacle[]) {
  const [first,last]=southWalkway
  const edge=(t:number,wall:boolean):P3=>{ const [x,z]=wall?wallPoint(f,t):oval(f,r1[t],t); return [x,h1[t]+.12,z] }
  for (let t=first;t<last;t++) kit.face('works',up,edge(t,false),edge(t+1,false),edge(t+1,true),edge(t,true))
  for (const [t,next] of [[first,first+1],[last,last-1]]) {
    const a=edge(t,false), b=edge(t,true), c=edge(next,false)
    kit.face('rear',[a[0]-c[0],0,a[2]-c[2]],[a[0],ground(a[0],a[2])-.5,a[2]],[b[0],ground(b[0],b[2])-.5,b[2]],b,a)
  }
  for (let t=first;t<last;t+=4) {
    const nodes=Array.from({length:Math.min(4,last-t)+1},(_,i)=>t+i)
    const ring=[...nodes.map(i=>edge(i,false)),...[...nodes].reverse().map(i=>edge(i,true))].map(([x,,z]):P2=>[x,z])
    obstacles.push({ring,top:Math.max(...nodes.map(i=>h1[i]))+.12})
  }
}

function fence(kit:Kit,line:P2[],ground:Ground,centre:P2,obstacles:Obstacle[],gaps:Opening[]=[]) {
  const stops=line.reduce<number[]>((all,p,i)=>[...all,i?all[i-1]+distance(line[i-1],p):0],[])
  const at=(s:number)=>{
    const i=Math.max(1,stops.findIndex(d=>d>=s-1e-6))
    return between(line[i-1],line[i],(s-stops[i-1])/(stops[i]-stops[i-1]))
  }
  const along=(p:P2)=>{
    let best=Infinity, where=0
    for (let s=0;s<stops.at(-1)!;s+=.1) { const d=distance(at(s),p); if (d<best) { best=d; where=s } }
    return where
  }
  const cuts=gaps.map(gap=>({...gap,s:along(gap.at)})).sort((a,b)=>a.s-b.s)
  let from=0
  for (const cut of [...cuts,null]) {
    // A run ends at every corner of the line, so that the panels keep to it.
    const to=cut?cut.s-cut.width/2:stops.at(-1)!
    const corners=[from,...stops.filter(s=>s>from+.6 && s<to-.6),to]
    for (let i=1;i<corners.length;i++) panels(kit,at(corners[i-1]),at(corners[i]),ground,obstacles)
    if (!cut) break
    from=cut.s+cut.width/2
    const a=at(to), b=at(from), g=facing(between(a,b,.5),a,b,centre), half=distance(a,b)/2
    if (cut.kind==='gate') gate(kit,g,half,ground,obstacles)
    else turnstiles(kit,g,half,ground,obstacles)
  }
}

function panels(kit:Kit,a:P2,b:P2,ground:Ground,obstacles:Obstacle[]) {
  const count=Math.max(1,Math.round(distance(a,b)/2.4)), out:P2=[b[1]-a[1],a[0]-b[0]]
  for (let i=0;i<count;i++) {
    const p=between(a,b,i/count), q=between(a,b,(i+1)/count), y=Math.max(ground(...p),ground(...q))
    kit.prism('works',bar(p,q,.12),Math.min(ground(...p),ground(...q))-.4,y+.16)
    kit.panel('net',p,q,y+.16,y+fenceHeight,out,0)
    for (const h of [.2,1.5,fenceHeight-.07]) kit.prism('steel',bar(p,q,.02),y+h,y+h+.05)
    for (const node of i===count-1?[p,q]:[p]) kit.prism('steel',postRing(node,.035),ground(...node)-.1,y+fenceHeight+.05)
    obstacles.push({ring:bar(p,q,.12),top:y+fenceHeight+.05})
  }
}

function gate(kit:Kit,g:Frame,half:number,ground:Ground,obstacles:Obstacle[]) {
  const y=Math.max(ground(...g.p2(-half,0)),ground(...g.p2(half,0))), [x,z]=g.p2(0,0), [nx,nz]=g.p2(0,1), out:P2=[nx-x,nz-z]
  for (const s of [-1,1]) kit.prism('steel',postRing(g.p2(s*half,0),.06),y-.4,y+3.35)
  for (const h of [2.72,3.25]) kit.prism('steel',g.rect(-half,half,-.04,.04),y+h,y+h+.08)
  for (const s of [-1,1]) {
    const a=s<0?-half+.12:.03, b=s<0?-.03:half-.12, n=Math.round((b-a)/.15)
    for (const h of [.1,1.25,2.55]) kit.prism('steel',g.rect(a,b,-.025,.025),y+h,y+h+.06)
    for (const u of [a,b]) kit.prism('steel',postRing(g.p2(u,0),.03),y+.08,y+2.62)
    for (let i=1;i<n;i++) kit.panel('bars',g.p2(mix(a,b,i/n)-.014,0),g.p2(mix(a,b,i/n)+.014,0),y+.12,y+2.58,out,0)
  }
  for (let u=-half+.2;u<half;u+=.2) kit.panel('bars',g.p2(u-.012,0),g.p2(u+.012,0),y+2.8,y+3.25,out,0)
  obstacles.push({ring:g.rect(-half,half,-.12,.12),top:y+3.33})
}

/** Two full-height turnstiles beside a cabinet with the ticket readers, as in the photo of 2008. */
function turnstiles(kit:Kit,g:Frame,half:number,ground:Ground,obstacles:Obstacle[]) {
  const y=Math.max(ground(...g.p2(-half,0)),ground(...g.p2(half,0))), [x,z]=g.p2(0,0), [nx,nz]=g.p2(0,1), out:P2=[nx-x,nz-z]
  kit.prism('works',g.rect(-half,half,-.95,.95),y-.4,y+.06)
  kit.prism('fence',g.rect(-half+.1,half-.1,-.8,.8),y+2.28,y+2.42)
  kit.prism('fence',[g.p2(-.5,-.25),g.p2(-.25,-.5),g.p2(.25,-.5),g.p2(.5,-.25),g.p2(.5,.25),g.p2(.25,.5),g.p2(-.25,.5),g.p2(-.5,.25)],y+.06,y+2.28)
  for (const s of [-1,1]) {
    // The readers are on the two slanted faces, each towards its own passage.
    const face=(t:number)=>g.p2(s*mix(.27,.48,t),mix(.48,.27,t)), [fx,fz]=g.p2(s,1), slant:P2=[fx-x,fz-z]
    kit.panel('reader',face(0),face(1),y+1.1,y+1.65,slant,.012)
    kit.panel('white',face(.2),face(.8),y+1.5,y+1.58,slant,.018)
    kit.panel('redWall',face(.6),face(.8),y+1.33,y+1.39,slant,.018)
  }
  kit.panel('net',g.p2(-half,0),g.p2(half,0),y+2.42,y+fenceHeight,out,0)
  kit.prism('steel',g.rect(-half,half,-.03,.03),y+fenceHeight-.02,y+fenceHeight+.05)
  for (const u of [-half/3,half/3]) kit.prism('steel',postRing(g.p2(u,0),.03),y+2.42,y+fenceHeight+.05)
  for (const s of [-1,1]) {
    const post=s*(half-.16), pole=s*1.2
    for (const v of [-.72,.72]) kit.prism('steel',postRing(g.p2(post,v),.045),y,y+2.28)
    kit.prism('steel',postRing(g.p2(pole,0),.05),y+.06,y+2.28)
    for (let h=.28;h<2.2;h+=.2) {
      for (const angle of [.52,2.62,4.71]) {
        beam(kit,'tube',g.p3(pole,y+h,0),g.p3(pole+.62*Math.cos(angle),y+h,.62*Math.sin(angle)),.04)
      }
      beam(kit,'tube',g.p3(post,y+h,-.72),g.p3(post,y+h,.72),.04)
    }
  }
  obstacles.push({ring:g.rect(-half,half,-.8,.8),top:y+2.42},{ring:g.rect(-half,half,-.12,.12),top:y+fenceHeight})
}

// Outside stairs of the north curve: the two edges from the yard to the stand, at the start, at the upper flight and at the gallery.
const landing=235, gallery=236.8
const flights:[P2,P2][][]=[
  [[[-2362.3,-2355.8],[-2361.5,-2350]],[[-2378.5,-2353.2],[-2378,-2346]],[[-2388,-2352.4],[-2387.4,-2344.6]]],
  [[[-2358.3,-2341.7],[-2357.5,-2336.7]],[[-2371,-2339.2],[-2370,-2331.7]],[[-2379,-2336],[-2375.6,-2328.6]]],
  [[[-2532.5,-2315],[-2531.7,-2308.3]],[[-2525,-2315.8],[-2524.2,-2309.2]],[[-2513.4,-2317.4],[-2511.6,-2310.4]]],
  [[[-2530.8,-2305.8],[-2530,-2300]],[[-2524,-2306.5],[-2523.5,-2300]],[[-2511.4,-2306.6],[-2510.6,-2299.6]]]
]
// Outer edges of the two terraces that the stairs reach.
const galleries:P2[][]=[
  [[-2418.3,-2363.3],[-2404,-2360.6],[-2393.3,-2354],[-2387.6,-2348]],
  [[-2494.2,-2346.7],[-2503.3,-2337.5],[-2511.7,-2328.3],[-2515.8,-2318.3]]
]

function northStairs(kit:Kit,ground:Ground,centre:P2,lean:(from:P2,to:P2)=>P2,obstacles:Obstacle[]) {
  const block=(ring:P2[],top:number)=>{
    kit.prism('rear',ring,(x,z)=>Math.min(ground(x,z),top)-.4,top,'works')
    obstacles.push({ring,top,tread:true})
  }
  for (const [start,middle,top] of flights) {
    const end=top.map((p,side)=>lean(middle[side],p)) as [P2,P2]
    const edge=(from:[P2,P2],to:[P2,P2],s:number)=>[between(from[0],to[0],s),between(from[1],to[1],s)] as [P2,P2]
    const run=distance(start[0],middle[0]), foot=Math.max(ground(...start[0]),ground(...start[1]))
    const climb=(from:[P2,P2],to:[P2,P2],low:number,high:number)=>{
      const n=Math.ceil((high-low)/.17)
      for (let i=0;i<n;i++) {
        const a=edge(from,to,i/n), b=edge(from,to,(i+1)/n)
        block([a[0],b[0],b[1],a[1]],mix(low,high,(i+1)/n))
      }
    }
    // Where the yard is short the two flights share it, with a landing of at least a fifth in between.
    const lower=Math.min(.4,4.4/run), upper=1-Math.min(.4,3.4/run)
    const a=edge(start,middle,lower), b=edge(start,middle,upper)
    climb(start,a,foot,landing)
    block([a[0],b[0],b[1],a[1]],landing)
    climb(b,middle,landing,gallery)
    block([middle[0],end[0],end[1],middle[1]],gallery)
    for (const side of [0,1] as const) {
      for (const [p,q,y] of [[a[side],b[side],landing],[middle[side],end[side],gallery]] as [P2,P2,number][]) {
        kit.prism('guard',bar(p,q,.025),y+.98,y+1.03)
        for (let s=0;s<=1;s+=.25) kit.prism('guard',postRing(between(p,q,s),.025),y,y+1)
      }
      for (const [p,q,low,high] of [[start[side],a[side],foot,landing],[b[side],middle[side],landing,gallery]] as [P2,P2,number,number][])
        kit.quad('bars',[p[0],low+.98,p[1]],[q[0],high+.98,q[1]],[q[0],high+1.03,q[1]],[p[0],low+1.03,p[1]])
    }
  }
  for (const outer of galleries) block([...outer,...[...outer].reverse().map(p=>lean(p,between(p,centre,.03)))],gallery)
}
