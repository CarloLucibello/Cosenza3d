import { random } from './geo.ts'
import { tileRect } from './foglie.ts'

type V=[number,number,number]
const add=(a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const mul=(a:V,k:number):V=>[a[0]*k,a[1]*k,a[2]*k]
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const length=(a:V)=>Math.hypot(a[0],a[1],a[2])
const unit=(a:V):V=>{ const l=length(a)||1; return [a[0]/l,a[1]/l,a[2]/l] }
const mix=(a:number,b:number,t:number)=>a+(b-a)*t

/** Template of a crown: vertices in metres of a reference tree. Parts: 0 wood, 1 inner volume, 2 leaf cards. */
export type Crown={
  position:number[], normal:number[], uv:number[], anchor:number[], aux:number[], part:number[], index:number[]
}

/** Reference height and crown radius of the template of each kind, in metres: an instance scales them to its own. */
export const reference:readonly (readonly [number,number])[]=[[10,4],[12,4.4],[10,1.3],[5,2.4],[15,2],[9,3.8],[1.4,.8],[3,.8],[10,2.5]]
const L=(c:V,r:V,n:number,shade=1,size=1)=>({c,r,n,shade,size})
type Lobe=ReturnType<typeof L>
type Limb={path:V[],r0:number,r1:number}
type Mode='out'|'flat'|'up'|'down'|'hang'
type Cards={tiles:number[],size:[number,number],mode:Mode,roll:number,drop?:number}
type Species={
  trunk?:{r:number,top:number,taper:number,flare:number,wobble:number,twist?:number}
  limbs:Limb[], lobes:Lobe[], cards:Cards, core?:{c:V,r:V}, dense?:number, inner?:number
}

/** Directions on the sphere that avoid the lower pole, where nothing grows towards the ground. */
function direction(rand:()=>number,lower=.5):V {
  for (;;) {
    const y=rand()*2-1, a=rand()*Math.PI*2, r=Math.sqrt(1-y*y)
    if (y<-.35 && rand()<lower) continue
    return [Math.cos(a)*r,y,Math.sin(a)*r]
  }
}

function species(kind:number,rand:()=>number):Species {
  const ring=(n:number,from:number)=>Array.from({length:n},(_,i)=>from+i*Math.PI*2/n+(rand()-.5)*.5)
  const limb=(base:V,angle:number,reach:number,rise:number,r0:number,r1:number,sag=0):Limb=>{
    const tip:V=[Math.cos(angle)*reach,base[1]+rise,Math.sin(angle)*reach]
    base=[base[0],base[1]-.25,base[2]]
    const mid:V=[tip[0]*.3,base[1]+rise*.8+sag,tip[2]*.3]
    return {path:[base,mid,tip],r0,r1}
  }
  if (kind===0) {
    const angles=ring(5,rand()*6), limbs:Limb[]=[], lobes:Lobe[]=[]
    angles.forEach((a,i)=>{
      const reach=1.8+rand()*.8, rise=2.7+rand()*1.2
      limbs.push(limb([0,2+i*.14,0],a,reach,rise,.13,.04))
      lobes.push(L([Math.cos(a)*(reach+.2),2+i*.14+rise+.2,Math.sin(a)*(reach+.2)],[2.1,1.7,2.1],32,.85+rand()*.3))
    })
    limbs.push({path:[[0,2.3,0],[.05,5.4,0],[0,7.6,.05]],r0:.15,r1:.05})
    lobes.push(L([0,8.1,0],[2.2,1.9,2.2],36,1.1))
    return {trunk:{r:.25,top:2.6,taper:.5,flare:.55,wobble:.1},limbs,lobes,cards:{tiles:[0,1,0,1,2,3],size:[.8,1.5],mode:'out',roll:3.1},dense:1.7}
  }
  if (kind===1) {
    const angles=ring(6,rand()*6), limbs:Limb[]=[], lobes:Lobe[]=[]
    angles.forEach((a,i)=>{
      const reach=2.4+rand()*.9, top=9.7+rand()*.8
      limbs.push(limb([0,7.6+i*.1,0],a,reach,top-7.6,.12,.05,.6))
      lobes.push(L([Math.cos(a)*(reach+.2),top+.1,Math.sin(a)*(reach+.2)],[2,.75,2],22,.9+rand()*.2))
    })
    lobes.push(L([0,11.1,0],[2.6,.8,2.6],26,1.1))
    limbs.push({path:[[0,7.6,0],[0,9.4,0],[0,11,0]],r0:.15,r1:.06})
    return {trunk:{r:.3,top:8,taper:.48,flare:.5,wobble:.5},limbs,lobes,cards:{tiles:[8,9],size:[1.5,2.1],mode:'flat',roll:1.4},dense:1.4}
  }
  if (kind===2) {
    // A dense narrow flame, wide at the foot and ending in a point: the scales cover it down to a metre from the ground.
    const lobes:Lobe[]=[]
    for (let i=0;i<8;i++) {
      const y=1.3+i*1.05, t=y/10, profile=Math.pow(1-t,.62)*(.55+.45*Math.min(1,t/.35)), r=Math.max(.22,1.05*profile)
      lobes.push(L([(rand()-.5)*.1,y,(rand()-.5)*.1],[r,.95,r],i===7?14:26,.9+rand()*.2))
    }
    return {trunk:{r:.1,top:1.4,taper:.7,flare:.3,wobble:.02},limbs:[],lobes,cards:{tiles:[10,11],size:[.55,.85],mode:'up',roll:.25},core:{c:[0,5.4,0],r:[.7,4.4,.7]},dense:1.9,inner:.3}
  }
  if (kind===3) {
    const angles=ring(3,rand()*6), limbs:Limb[]=[], lobes:Lobe[]=[]
    angles.forEach((a,i)=>{
      const reach=1.1+rand()*.6, rise=1.7+rand()*.7
      limbs.push(limb([0,1.5,0],a,reach,rise,.1,.035,.1))
      lobes.push(L([Math.cos(a)*(reach+.15),1.5+rise+.2,Math.sin(a)*(reach+.15)],[1.35,.95,1.35],28,.9+rand()*.2))
    })
    lobes.push(L([0,3.9,0],[1.3,.9,1.3],24,1.1))
    limbs.push({path:[[0,1.25,0],[.1,2.9,0],[0,3.7,0]],r0:.1,r1:.04})
    return {trunk:{r:.22,top:1.5,taper:.5,flare:.5,wobble:.05,twist:.7},limbs,lobes,cards:{tiles:[6,7],size:[.8,1.3],mode:'out',roll:3.1},dense:2}
  }
  if (kind===4) {
    const lobes:Lobe[]=[]
    for (let i=0;i<8;i++) {
      const y=3+i*1.5, t=y/15, profile=Math.pow(1-t,.42)*(.62+.38*Math.min(1,t/.3)), r=Math.max(.3,1.6*profile)
      lobes.push(L([(rand()-.5)*.3,y,(rand()-.5)*.3],[r,1.4,r],i===7?16:22,.9+rand()*.2))
    }
    return {trunk:{r:.24,top:4,taper:.6,flare:.5,wobble:.08},limbs:[],lobes,cards:{tiles:[13],size:[.8,1.2],mode:'up',roll:.5},core:{c:[0,8,0],r:[.65,5.3,.65]},dense:1.6}
  }
  if (kind===5) {
    const angles=ring(5,rand()*6), limbs:Limb[]=[], lobes:Lobe[]=[]
    angles.forEach(a=>{
      const reach=2+rand()*.8, rise=1.7+rand()*.8
      limbs.push(limb([0,2.2,0],a,reach,rise,.14,.05,.4))
      lobes.push(L([Math.cos(a)*(reach+.4),2.2+rise+.4,Math.sin(a)*(reach+.4)],[1.6,1.7,1.6],26,.9+rand()*.2))
    })
    lobes.push(L([0,6.3,0],[1.8,1.5,1.8],24,1.1))
    limbs.push({path:[[0,2.3,0],[0,4.2,0],[0,5.7,0]],r0:.15,r1:.05})
    return {trunk:{r:.3,top:2.6,taper:.5,flare:.6,wobble:.2},limbs,lobes,cards:{tiles:[14],size:[1.5,2],mode:'down',roll:.3}}
  }
  if (kind===6) {
    const limbs:Limb[]=[], lobes:Lobe[]=[]
    ring(4,rand()*6).forEach(a=>{
      limbs.push({path:[[0,0,0],[Math.cos(a)*.2,.35,Math.sin(a)*.2],[Math.cos(a)*.4,.7,Math.sin(a)*.4]],r0:.025,r1:.01})
      lobes.push(L([Math.cos(a)*.42,.72,Math.sin(a)*.42],[.55,.45,.55],11,.85+rand()*.3))
    })
    lobes.push(L([0,.9,0],[.6,.45,.6],10,1.1))
    return {limbs,lobes,cards:{tiles:[12,1,12,4],size:[.5,.75],mode:'out',roll:3.1}}
  }
  if (kind===8) {
    // A fir or young cedar: tiers of hanging sprays that shorten up to the tip, the same pyramid as the far crowns in src/vegetation.ts.
    const lobes:Lobe[]=[]
    for (let i=0;i<9;i++) {
      const y=2.5+i*.85, reach=2.5*Math.pow(1-(y-2)/8,.8), r=Math.max(.1,reach-.6)
      lobes.push(L([(rand()-.5)*.15,y,(rand()-.5)*.15],[r,.45,r],Math.round(9+12*r),.9+rand()*.2,.45+.22*reach))
    }
    return {trunk:{r:.2,top:9.3,taper:.85,flare:.4,wobble:.03},limbs:[],lobes,cards:{tiles:[8,9],size:[1.1,1.7],mode:'hang',roll:.3},core:{c:[0,4.8,0],r:[.65,3.4,.65]},dense:2.3}
  }
  return {limbs:[],lobes:[L([0,1.2,0],[.45,1.3,.45],16)],cards:{tiles:[15],size:[.8,1.2],mode:'up',roll:.3}}
}

class Mesh {
  position:number[]=[]; normal:number[]=[]; uv:number[]=[]; anchor:number[]=[]; aux:number[]=[]; part:number[]=[]; index:number[]=[]
  vertex(p:V,n:V,uv:[number,number],anchor:V,aux:V,part:number) {
    this.position.push(...p); this.normal.push(...n); this.uv.push(...uv); this.anchor.push(...anchor); this.aux.push(...aux); this.part.push(part)
    return this.position.length/3-1
  }
  get size() { return this.position.length/3 }
}

/** A tube along a path: radii per point, with a closed end at the tip. Wood has aux = (trunk 0 | limb 1, 0, 0). */
function tube(mesh:Mesh,path:V[],radii:number[],sides:number,limb:boolean) {
  const base=mesh.size, frames:V[][]=[]
  path.forEach((p,i)=>{
    const t=unit(sub(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)]))
    const ref:V=Math.abs(t[2])>.95?[1,0,0]:[0,0,1]
    const a=unit(cross(t,ref))
    frames.push([a,cross(t,a)])
  })
  path.forEach((p,i)=>{
    const [a,b]=frames[i]
    for (let k=0;k<sides;k++) {
      const q=k/sides*Math.PI*2, n:V=add(mul(a,Math.cos(q)),mul(b,Math.sin(q)))
      mesh.vertex(add(p,mul(n,radii[i])),n,[k/sides,i/(path.length-1)],p,[limb?1:0,0,0],0)
    }
  })
  for (let i=0;i<path.length-1;i++) for (let k=0;k<sides;k++) {
    const k1=(k+1)%sides, a=base+i*sides+k, b=base+i*sides+k1, c=base+(i+1)*sides+k, d=base+(i+1)*sides+k1
    mesh.index.push(a,c,b,b,c,d)
  }
  // The tip is closed by a cone, so that a trunk ending in a fork shows no hole.
  const last=path[path.length-1], tip=mesh.vertex(add(last,mul(unit(sub(last,path[path.length-2])),radii[radii.length-1]*.8)),unit(sub(last,path[path.length-2])),[0,1],last,[limb?1:0,0,0],0)
  for (let k=0;k<sides;k++) mesh.index.push(base+(path.length-1)*sides+k,tip,base+(path.length-1)*sides+(k+1)%sides)
}

function ellipsoid(mesh:Mesh,centre:V,radii:V,detail:number,rand:()=>number,shadowOnly=false) {
  const {pos,faces}=icosphere(detail), base=mesh.size
  for (const p of pos) {
    const u=unit(p as V), bump=1+(rand()-.5)*.25, q=add(centre,[u[0]*radii[0]*bump,u[1]*radii[1]*bump,u[2]*radii[2]*bump])
    mesh.vertex(q,u,[0,0],q,[0,0,shadowOnly?1:0],1)
  }
  for (const f of faces) mesh.index.push(f[0]+base,f[1]+base,f[2]+base)
}

function cards(mesh:Mesh,sp:Species,lobe:Lobe,count:number,rand:()=>number,crown:V,strip:boolean) {
  const {tiles:list,size,mode,roll}=sp.cards
  for (let i=0;i<count;i++) {
    const dir=direction(rand,mode==='flat' || mode==='hang'?.9:.5)
    // Most cards sit in the outer shell and some beyond it, so that the outline is a fringe of sprays; a few fill the inside.
    const rho=rand()<(sp.inner??.22) ? .3+.45*rand() : .8+.3*Math.sqrt(rand())
    const p=add(lobe.c,[dir[0]*lobe.r[0]*rho,dir[1]*lobe.r[1]*rho,dir[2]*lobe.r[2]*rho])
    const outward=unit(add(dir,[(rand()-.5)*1.4,(rand()-.5)*1.4,(rand()-.5)*1.4]))
    let n:V, v:V
    if (mode==='flat') {
      n=unit([(rand()-.5)*.5,1,(rand()-.5)*.5])
      const yaw=Math.atan2(dir[2],dir[0])+(rand()-.5)*2
      v=unit(sub([Math.cos(yaw),.15,Math.sin(yaw)],mul(n,dot([Math.cos(yaw),.15,Math.sin(yaw)],n))))
    } else if (mode==='hang') {
      // Boughs that leave the trunk and hang: unlike flat cards, they are still seen from the side.
      const yaw=Math.atan2(dir[2],dir[0])+(rand()-.5), x=Math.cos(yaw)*Math.SQRT1_2, z=Math.sin(yaw)*Math.SQRT1_2
      n=[x,Math.SQRT1_2,z]; v=[x,-Math.SQRT1_2,z]
    } else if (mode==='up' || mode==='down') {
      n=unit([outward[0],outward[1]*.3,outward[2]]); v=unit(sub([0,1,0],mul(n,dot([0,1,0],n))))
      if (mode==='up') v=unit([v[0]+(rand()-.5)*.5,v[1],v[2]+(rand()-.5)*.5])
    } else {
      n=outward
      const up:V=[0,1,0], hint=Math.abs(n[1])>.95?[1,0,0] as V:up
      v=unit(sub(hint,mul(n,dot(hint,n))))
    }
    const u=unit(cross(v,n)), r=(rand()*2-1)*roll, cr=Math.cos(r), sr=Math.sin(r)
    const uu=add(mul(u,cr),mul(v,sr)), vv=sub(mul(v,cr),mul(u,sr)), nn=cross(uu,vv)
    // The normal is bent towards the outside of the crown, so that the leaves shade as one volume.
    const bent=unit(add(add(mul(dir,.5),mul(unit(sub(p,crown)),.4)),[0,.3,0]))
    const w=mix(size[0],size[1],rand())*.5*lobe.size, h=w*1.04, shade:V=[Math.max(0,Math.min(1,(rho-.3)/.8)),rand(),lobe.shade]
    const tile=list[Math.floor(rand()*list.length)], [u0,v0,u1,v1]=tileRect(tile)
    const centre=add(p,mul(vv,h*.2)), base=mesh.size
    // Two quads along the length, bent: the middle row is lifted off the plane and the tip leans the other way.
    const bend=(rand()-.5)*.7*h, rows=strip?[-1,0,1]:[-1,1]
    for (const row of rows) {
      const lift=strip?bend*(1-row*row)+bend*.5*Math.max(0,row):0, tv=mix(v0,v1,(row+1)/2)
      for (const side of [-1,1]) mesh.vertex(add(add(add(centre,mul(uu,side*w)),mul(vv,row*h)),mul(nn,lift)),bent,[side<0?u0:u1,tv],centre,shade,2)
    }
    for (let k=0;k<rows.length-1;k++) { const o=base+2*k; mesh.index.push(o,o+1,o+3,o,o+3,o+2) }
  }
}

/** Indexed icosphere: 12, 42, 162 vertices for detail 0, 1, 2. */
export function icosphere(level:number) {
  const t=(1+Math.sqrt(5))/2
  const pos:number[][]=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]]
  let faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
    [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]
  for (let l=0;l<level;l++) {
    const cache=new Map<string,number>(), next:number[][]=[]
    const mid=(a:number,b:number)=>{
      const key=a<b?a+'_'+b:b+'_'+a
      if (!cache.has(key)) {
        cache.set(key,pos.length)
        pos.push(pos[a].map((v,i)=>(v+pos[b][i])/2))
      }
      return cache.get(key)!
    }
    for (const [a,b,c] of faces) {
      const ab=mid(a,b), bc=mid(b,c), ca=mid(c,a)
      next.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca])
    }
    faces=next
  }
  return { pos, faces }
}

/**
 * The crown of a kind as geometry in metres, for the reference size of `reference[kind]`: a tapering trunk, main limbs, thin twigs, a dark inner
 * volume and cards that carry sprays of leaves, grouped in lobes with gaps between them. `detail` below one thins cards and sides, for phones.
 */
export function crown(kind:number,detail:number,seed=0):Crown {
  const rand=random(5171+97*kind+seed), sp=species(kind,rand), mesh=new Mesh()
  const sides=detail<1?4:6
  if (sp.trunk) {
    const {r,top,taper,flare,wobble,twist=0}=sp.trunk, ts=detail<1?[0,.1,.4,1]:[0,.05,.15,.35,.65,1], path:V[]=[], radii:number[]=[]
    const bend=rand()*6.28
    for (const t of ts) {
      const w=wobble*t*t
      const a=bend+t*twist*Math.PI
      path.push([Math.cos(a)*w,t*top,Math.sin(a)*w])
      radii.push(r*mix(1,1-taper,t)*(1+flare*Math.pow(Math.max(0,1-t*7),2)))
    }
    path[0]=[path[0][0],-.15,path[0][2]]
    tube(mesh,path,radii,sides+3,false)
  }
  for (const {path,r0,r1} of sp.limbs) {
    const [a,b,c]=path, n=detail<1?3:5, points:V[]=[], radii:number[]=[]
    for (let i=0;i<n;i++) {
      const t=i/(n-1), u=1-t
      // The middle point is a control point: the limb leaves the trunk steeply and arches out.
      points.push(add(add(mul(a,u*u),mul(b,2*u*t)),mul(c,t*t)))
      radii.push(mix(r0,r1,t))
    }
    tube(mesh,points,radii,detail<1?4:6,true)
  }
  // Thin twigs from the lobes into their cards: seen through the gaps, they are what makes a crown look made of branches.
  const crownCentre=sp.lobes.reduce<V>((s,l)=>add(s,mul(l.c,1/sp.lobes.length)),[0,0,0])
  if (detail>=1 && kind!==2 && kind!==4) for (const lobe of sp.lobes) for (let k=0;k<2;k++) {
    const d=direction(rand,.8), base=add(lobe.c,mul([d[0]*lobe.r[0],d[1]*lobe.r[1],d[2]*lobe.r[2]],-.15)), tip=add(lobe.c,[d[0]*lobe.r[0]*.5,d[1]*lobe.r[1]*.5,d[2]*lobe.r[2]*.5])
    tube(mesh,[base,tip],[.03,.012],3,true)
  }
  if (sp.core) ellipsoid(mesh,sp.core.c,sp.core.r,detail<1?0:1,rand)
  else if (kind!==7) {
    // Seen from outside the cards are enough, but they let the sun through: this volume only stops it, in the shadow maps (aux z = 1).
    const lo=[0,1,2].map(i=>Math.min(...sp.lobes.map(l=>l.c[i]-l.r[i]))), hi=[0,1,2].map(i=>Math.max(...sp.lobes.map(l=>l.c[i]+l.r[i])))
    ellipsoid(mesh,[0,1,2].map(i=>(lo[i]+hi[i])/2) as V,[0,1,2].map(i=>.5*(hi[i]-lo[i])*.62) as V,detail<1?0:1,rand,true)
  }
  const total=sp.lobes.reduce((s,l)=>s+l.n,0), budget=Math.round(total*detail*(sp.dense??1.6))
  for (const lobe of sp.lobes) cards(mesh,sp,lobe,Math.max(3,Math.round(lobe.n*budget/total)),rand,crownCentre,detail>=1)
  return mesh
}
