import * as THREE from 'three'
import { type Ground, type Obstacle, type Point, rad, random } from './geo.ts'
import { treadTriangle } from './places/kit.ts'
import { terraces, lamps } from './castle/terraces.ts'
import { Batch, type Vec } from './castle/batch.ts'
import { arch, area, frame, lerp, offset, rect, tools, type Frame, type UV } from './castle/build.ts'

const C={
  wall:0xf9f5ed, light:0xfffaf2, talus:0xe4ded0, ash:0xf3eedd, tower:0xf7f0da, dark:0x2d2924, glass:0x3b4a54,
  iron:0x72756f, steel:0xa8acaa, grey:0x9fa09f, grass:0x7a8c4b, path:0xb8ad98, lift:0xe3d6b7,
  tile:0xccab93, tileOld:0xc2a38d, moss:0x728050,
}

export function addCastle(scene: THREE.Scene,ground: Ground):Obstacle[] {
  const origin:Point=[-78.62,346.31], yaw=11*rad, base=384 // courtyard floor, LiDAR
  const toWorld=([x,z]:Point):Point=>[origin[0]+x*Math.cos(yaw)+z*Math.sin(yaw),origin[1]-x*Math.sin(yaw)+z*Math.cos(yaw)]
  const gl=(x:number,z:number)=>ground(...toWorld([x,z]))-base
  const b=new Batch(y=>.86+.14*THREE.MathUtils.smoothstep(y,-7,7))
  const {walls,cap,prism,box,fbox,flat,slab}=tools(b)
  const solids:Obstacle[]=[]
  const solid=(ring:Point[],top:number,tread?:true)=>solids.push({ring:ring.map(toWorld),top:base+top,...(tread?{tread}:{})})
  const rng=random(1953)
  const jitter=(v:number)=>(rng()-.5)*v
  const ring4=(a:Point,c:Point,thick:number):Point[]=>{
    const l=Math.hypot(c[0]-a[0],c[1]-a[1]), n:Point=[-(c[1]-a[1])/l*thick/2,(c[0]-a[0])/l*thick/2]
    return [[a[0]+n[0],a[1]+n[1]],[c[0]+n[0],c[1]+n[1]],[c[0]-n[0],c[1]-n[1]],[a[0]-n[0],a[1]-n[1]]]
  }
  /** Frame on the outer face of the edge p-q, with u growing from p towards q. */
  const facing=(p:Point,q:Point,centre:Point)=>{
    const l=Math.hypot(q[0]-p[0],q[1]-p[1])
    let n:Point=[(q[1]-p[1])/l,-(q[0]-p[0])/l]
    if ((p[0]+q[0]-2*centre[0])*n[0]+(p[1]+q[1]-2*centre[1])*n[1]<0) n=[-n[0],-n[1]]
    const F=frame(p,n)
    return F.d[0]*(q[0]-p[0])+F.d[1]*(q[1]-p[1])>0?{F,len:l}:{F:frame(q,n),len:l}
  }

  // ---- opening helpers --------------------------------------------------------------------------
  function opening(F:Frame,u:number,y:number,w:number,h:number,o:{arch?:0|1|2,glass?:number,frame?:number,rim?:number}={}) {
    const kind=o.arch??0, rim=o.rim??.2
    const shape=(w:number,h:number,y:number):UV[]=>kind?arch(u,y,w,h,kind===2):[[u-w/2,y],[u+w/2,y],[u+w/2,y+h],[u-w/2,y+h]]
    if (kind) flat(F,'ashlar',o.frame??C.ash,shape(w+2*rim,h+rim,y-.1),.08)
    else fbox(F,'ashlar',o.frame??C.ash,u-w/2-rim,u+w/2+rim,y-rim,y+h+rim,-.05,.1)
    flat(F,'plain',o.glass??C.dark,shape(w,h,y),.115)
  }
  /** Recessed blind arch, a darker panel with a stone ring. */
  function niche(F:Frame,u:number,y:number,w:number,h:number) {
    flat(F,'ashlar',C.ash,arch(u,y,w+.7,h+.35,false),.05)
    flat(F,'rubble',0xb9ae9a,arch(u,y+.05,w,h,false),.08)
  }
  /** Band of cut stone around an arch whose hole is already in the wall. */
  function archRing(F:Frame,u:number,y:number,w:number,h:number,thick:number,pointed=false) {
    const inner=arch(u,y,w,h,pointed), outer=arch(u,y,w+2*thick,h+thick,pointed)
    for (let i=0;i<inner.length-1;i++) flat(F,'ashlar',C.ash,[inner[i],inner[i+1],outer[i+1],outer[i]],.05)
  }
  /** Vertical strip of cut stone on a wall corner or pier. */
  const quoin=(F:Frame,u:number,y0:number,y1:number,w=.8)=>fbox(F,'ashlar',C.ash,u-w/2,u+w/2,y0,y1,0,.1)
  const crenels=(F:Frame,u0:number,u1:number,top:(u:number)=>number,o0:number,o1:number,h=1,color=C.wall,key:'rubble'|'ashlar'='rubble')=>{
    for (let u=u0;u+.95<=u1;u+=1.8) {
      if (rng()<.18) continue
      const y=top(u+.45)
      fbox(F,key,color,u,u+.95,y-.3,y+h-rng()*.25,o0,o1)
    }
  }
  function bar(a:Vec,c:Vec,t=.035,color=C.iron) {
    const d=new THREE.Vector3(c[0]-a[0],c[1]-a[1],c[2]-a[2]).normalize()
    const axis=Math.abs(d.y)>.95?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)
    const h=new THREE.Vector3().crossVectors(d,axis).normalize().multiplyScalar(t)
    const v=new THREE.Vector3().crossVectors(h,d).normalize().multiplyScalar(t)
    const corner=(p:Vec,i:number):Vec=>{const s=[[1,1],[-1,1],[-1,-1],[1,-1]][i];return [p[0]+h.x*s[0]+v.x*s[1],p[1]+h.y*s[0]+v.y*s[1],p[2]+h.z*s[0]+v.z*s[1]]}
    for (let i=0;i<4;i++) {
      const j=(i+1)%4, mid:Vec=[(corner(a,i)[0]+corner(a,j)[0])/2-a[0],(corner(a,i)[1]+corner(a,j)[1])/2-a[1],(corner(a,i)[2]+corner(a,j)[2])/2-a[2]]
      b.face('plain',color,mid,corner(a,i),corner(a,j),corner(c,j),corner(c,i))
    }
  }
  /** Steel handrail on posts, level or following a slope from height ya to yc. */
  function railing(a:Point,c:Point,ya:number,h=1,step=3,yc=ya,
    bars:readonly (readonly [number,number])[]=[[.45,.035],[1,.035]], post=.04, color=C.iron) {
    const n=Math.max(1,Math.round(Math.hypot(c[0]-a[0],c[1]-a[1])/step))
    for (let i=0;i<=n;i++) { const p=lerp(a,c,i/n), y=ya+(yc-ya)*i/n; bar([p[0],y,p[1]],[p[0],y+h,p[1]],post,color) }
    for (const [k,r] of bars) bar([a[0],ya+h*k,a[1]],[c[0],yc+h*k,c[1]],r,color)
  }

  // ---- mound: battered rubble base around the whole plan -----------------------------------------
  const north=-35.6
  const portalWest=-7.6, portalEast=-4.7, portalBack=-32.5
  const throughPortico=(ring:Point[]):Point[]=>{
    const edge=(x:number)=>{
      const index=ring.findIndex(([u,z])=>z<=north && u>=x)
      const a=ring[index-1], b=ring[index]
      return {index, point:lerp(a,b,(x-a[0])/(b[0]-a[0]))}
    }
    const west=edge(portalWest), east=edge(portalEast)
    return [...ring.slice(0,west.index),west.point,[portalWest,portalBack],
      [portalEast,portalBack],east.point,...ring.slice(east.index)]
  }
  const plan:Point[]=[[-24.2,north],[-.3,north],[-.3,-36.3],[19.2,-36.3],[19.2,-20.2],[16.7,-20.2],[15.7,30.5],[19.5,30.9],[22.9,33.7],[22.8,38.9],[19.4,41.5],[15.1,41.2],[12.7,39.3],[12.4,35.5],[-22.8,35.5],[-22.8,22.1],[-23.7,-12.3],[-24.1,-28.6]]
  const cordon=-.15
  const mid:Point[]=[]
  {
    const s=Math.sign(area(plan)), n=plan.length
    const en=plan.map((p,i):Point=>{const q=plan[(i+1)%n],l=Math.hypot(q[0]-p[0],q[1]-p[1]);return [(q[1]-p[1])/l*s,-(q[0]-p[0])/l*s]})
    type Column={top:Point,bottom:Point,floor:number,dir:Point}
    const columns:Column[]=[]
    // The face leans 20° from the vertical (the LiDAR shows 70–76° on the walls) and stops where it meets the ground.
    const lean=.36, step=.85
    const reach=(top:Point,dir:Point)=>{
      let t=.2
      while (t<8 && cordon-t/lean>gl(top[0]+dir[0]*t,top[1]+dir[1]*t)) t+=.1
      return Math.max(.5,t)
    }
    const column=(top:Point,dir:Point)=>{
      const t=reach(top,dir), bottom:Point=[top[0]+dir[0]*t,top[1]+dir[1]*t]
      columns.push({top,bottom,floor:gl(...bottom)-.7,dir})
    }
    plan.forEach((p,i)=>{
      const q=plan[(i+1)%n], prev=en[(i+n-1)%n], next=en[i]
      const count=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/step))
      const before=plan[(i+n-1)%n]
      const turn=(p[0]-before[0])*(q[1]-p[1])-(p[1]-before[1])*(q[0]-p[0])
      if (turn*s>0) {
        // convex corner: fan of directions around it, so the foot follows the ground instead of ending in a point
        const angle=Math.acos(Math.min(1,Math.max(-1,prev[0]*next[0]+prev[1]*next[1])))
        const fan=Math.max(1,Math.ceil(angle/(Math.PI/10)))
        for (let k=0;k<=fan;k++) {
          const d:Point=[prev[0]+(next[0]-prev[0])*k/fan,prev[1]+(next[1]-prev[1])*k/fan], l=Math.hypot(...d)||1
          column(p,[d[0]/l,d[1]/l])
        }
      } else column(p,(()=>{const m=1/Math.max(.5,1+prev[0]*next[0]+prev[1]*next[1]);return [(prev[0]+next[0])*m,(prev[1]+next[1])*m] as Point})())
      for (let k=1;k<count;k++) column(lerp(p,q,k/count),next)
    })
    const rows=Math.max(3,Math.ceil(Math.max(...columns.map(c=>cordon-c.floor))/1.8))
    const vertex=(c:Column,r:number)=>{
      const t=r/rows, edge=r===0||r===rows
      const p=lerp(c.top,c.bottom,t), push=edge?0:jitter(.3)
      const y=cordon+(c.floor-cordon)*t+(edge?0:jitter(.22))
      const tint=new THREE.Color(0xf2ebdb).lerp(new THREE.Color(0xb3ab98),t).lerp(new THREE.Color(C.moss),r>=rows-1?rng()*.4:rng()*.06)
      return {at:[p[0]+c.dir[0]*push,y,p[1]+c.dir[1]*push] as Vec,color:tint.getHex()}
    }
    const grid=columns.map(c=>Array.from({length:rows+1},(_,r)=>vertex(c,r)))
    grid.forEach((col,i)=>{
      const next=grid[(i+1)%grid.length]
      for (let r=0;r<rows;r++) {
        const q=[col[r],next[r],next[r+1],col[r+1]]
        const out:Vec=[columns[i].dir[0],.9,columns[i].dir[1]]
        b.face('rubble',q.map(v=>v.color),out,...q.map(v=>v.at))
      }
    })
    columns.forEach(c=>mid.push(lerp(c.top,c.bottom,.5)))
    const band=offset(plan,.22)
    const side=(p:Point,q:Point)=>{
      const s=Math.sign(area(band))
      b.face('ashlar',C.ash,[(q[1]-p[1])*s,0,-(q[0]-p[0])*s],[p[0],cordon-.25,p[1]],[q[0],cordon-.25,q[1]],[q[0],cordon+.55,q[1]],[p[0],cordon+.55,p[1]])
    }
    for (let i=0;i<band.length;i++) {
      const j=(i+1)%band.length
      const spans=i===0?[[0,(portalWest-plan[0][0])/(plan[1][0]-plan[0][0])],[(portalEast-plan[0][0])/(plan[1][0]-plan[0][0]),1]]:[[0,1]]
      for (const [t0,t1] of spans) {
        const p=lerp(band[i],band[j],t0),q=lerp(band[i],band[j],t1)
        const ip=lerp(plan[i],plan[j],t0),iq=lerp(plan[i],plan[j],t1)
        side(p,q)
        b.face('ashlar',C.ash,[0,1,0],[ip[0],cordon+.55,ip[1]],[iq[0],cordon+.55,iq[1]],[q[0],cordon+.55,q[1]],[p[0],cordon+.55,p[1]])
      }
    }
  }
  solid(throughPortico(mid),.6)

  // ---- courtyard ----------------------------------------------------------------------------------
  const yard:Point[]=[[-23.3,-12.3],[3.4,-12.3],[3.4,22.1],[-22.8,22.1]]
  cap('soil',C.grass,yard,0)
  cap('ashlar',C.path,rect(.9,3.4,-12.3,22.1),.04)
  for (const z of [-11.6,21.4]) box('ashlar',C.ash,-22.6,.9,0,.4,z-.2,z+.2)
  box('ashlar',C.ash,.6,1,0,.4,-11.8,21.6)
  box('ashlar',C.ash,-22.9,-22.5,0,.4,-12,22)

  {
    box('plain',0x6a5a45,-1.9,-1.5,0,2.4,-9.4,-9)
    b.mesh('plain',0x6f8a3c,new THREE.IcosahedronGeometry(1.9,0).scale(1,.85,1).translate(-1.7,3.6,-9.2))
  }

  // ---- tile roofs ---------------------------------------------------------------------------------
  const over=.35
  /** Two-pitch roof; the ridge can lie off-centre and the south eave can differ from the north one. */
  function gable(x0:number,x1:number,z0:number,z1:number,eave:number,ridge:number,color:number,zm=(z0+z1)/2,eaveS=eave) {
    const eN=eave-over*(ridge-eave)/(zm-z0), eS=eaveS-over*(ridge-eaveS)/(z1-zm)
    b.face('roof',color,[0,1,.4],[x0-over,eN,z0-over],[x1+over,eN,z0-over],[x1+over,ridge,zm],[x0-over,ridge,zm])
    b.face('roof',color,[0,1,-.4],[x0-over,eS,z1+over],[x1+over,eS,z1+over],[x1+over,ridge,zm],[x0-over,ridge,zm])
    for (const [x,s] of [[x0,-1],[x1,1]]) b.face('rubble',C.wall,[s,0,0],[x,eave,z0],[x,eaveS,z1],[x,ridge,zm])
    box('roof',0xb59d89,x0-over,x1+over,ridge-.05,ridge+.22,zm-.2,zm+.2)
  }
  function shed(x0:number,x1:number,z0:number,z1:number,low:number,high:number,color:number) {
    const drop=over*(high-low)/(x1-x0)
    b.face('roof',color,[-.3,1,0],[x0-over,low-drop,z0-over],[x0-over,low-drop,z1+over],[x1,high,z1+over],[x1,high,z0-over])
    for (const [z,s] of [[z0,-1],[z1,1]]) b.face('rubble',C.wall,[0,0,s],[x0,low,z],[x1,low,z],[x1,high,z])
  }

  // ---- north wing: west block, portico block, tower with the two large windows ---------------------
  prism('rubble',C.wall,rect(-24.2,-12.3,north,-12.3),-.6,10.2)
  shed(-24.2,-12.3,north,-12.3,10.2,13.2,C.tileOld)
  const front=frame([-.3,north],[0,-1])
  const gateArch=(u:number)=>arch(u,0,2.9,5.25)
  slab('rubble',C.wall,front,[[0,-.6],[12,-.6],[12,10.4],[0,10.4]],[2.05,5.85,9.65].map(gateArch),3.1)
  prism('rubble',C.wall,rect(-12.3,3.4,north+3.1,-12.3),-.6,10.4)
  gable(-12.3,3.4,north,-12.3,10.4,13.4,C.tile)
  for (const u of [2.05,5.85,9.65]) {
    flat(front,'plain',0xa39989,arch(u,0,2.9,3.85),-3.05)
    const w=u===5.85 ? .57 : .48, sill=u===5.85 ? 6.14 : 6.42
    fbox(front,'ashlar',0xd1aa8f,u-w-.135,u+w+.135,sill-.09,8.75,-.02,.1)
    fbox(front,'plain',0x8097ae,u-w,u+w,sill,8.7,.1,.11)
    for (const x of [u-w,u,u+w]) fbox(front,'plain',0xa7aeb0,x-.022,x+.022,sill,8.7,.11,.14)
    for (let i=0;i<8;i++) {
      const y=sill+.035+.119*i
      fbox(front,'plain',0xabb5b8,u-w,u+w,y-.014,y+.014,.11,.14)
    }
    fbox(front,'ashlar',C.ash,u-.85,u+.85,8.9,9.15,-.02,.14)
  }
  for (const u of [0,12]) fbox(front,'ashlar',C.ash,u-.45,u+.45,-.3,10.4,0,.1)
  for (const u of [3.95,7.75]) { quoin(front,u,-.3,3.9,.9); fbox(front,'ashlar',C.ash,u-.6,u+.6,3.8,4.15,0,.14) }
  for (const u of [2.05,5.85,9.65]) {
    archRing(front,u,0,2.9,5.25,.32)
    const spring=5.25-2.9/2, stoneEnd=north+.68, steps=14
    for (let j=0;j<steps;j++) {
      const t0=Math.PI*j/steps, t1=Math.PI*(j+1)/steps
      const radius=2.9/2-.06
      const p=(t:number,z:number):Vec=>[-.3-u+Math.cos(t)*radius,spring+Math.sin(t)*radius,z]
      const n:Vec=[-Math.cos((t0+t1)/2),-Math.sin((t0+t1)/2),0]
      b.face('ashlar',0xded7c7,n,p(t0,north+.05),p(t1,north+.05),p(t1,stoneEnd),p(t0,stoneEnd))
      b.face('plain',0xbfb8aa,n,p(t0,stoneEnd),p(t1,stoneEnd),p(t1,portalBack-.03),p(t0,portalBack-.03))
    }
    const x=-.3-u,z=-34.5
    bar([x,3.32,z],[x,4.7,z],.011)
    box('plain',C.iron,x-.15,x+.15,3.21,3.32,z-.15,z+.15)
    box('plain',C.iron,x-.094,x+.094,2.94,2.99,z-.094,z+.094)
    box('plain',0xe8ac62,x-.078,x+.078,2.99,3.21,z-.078,z+.078)
    for (const a of [-1,1]) for (const c of [-1,1])
      bar([x+a*.093,2.99,z+c*.093],[x+a*.139,3.21,z+c*.139],.012)
  }
  fbox(front,'plain',0x564f44,1.14,2.02,.02,2.45,-3.04,-3)
  fbox(front,'plain',0x746856,10.36,10.78,.02,.78,-3.04,-3)
  flat(front,'ashlar',0xb09a83,arch(5.85,2.78,1.88,3.83),-3.01)
  fbox(front,'ashlar',C.ash,4.75,6.95,.02,2.88,-3.2,-3.03)
  fbox(front,'plain',0xd1c7b1,4.91,6.79,.15,2.66,-3.02,-2.96)
  for (const x of [-12.3,-.3]) fbox(frame([x,north],[0,-1]),'ashlar',C.ash,-.5,.5,-.3,10.4,0,.12)
  // tower block under a pitch rising to the south, terrace to its east
  const terrace=10.3
  prism('rubble',C.wall,rect(-.3,6.6,-36.3,-22.6),-.6,11.3,{key:'ashlar',color:C.grey})
  prism('rubble',C.wall,rect(6.6,19.2,-36.3,-20.2),-.6,terrace,{key:'ashlar',color:C.grey})
  gable(-.3,6.6,-36.3,-22.6,11.3,15.6,C.tile,-24.5,12.9)
  for (const [p,q] of [[[6.6,-35.85],[18.75,-35.85]],[[18.75,-35.85],[18.75,-20.65]]] as [Point,Point][]) prism('rubble',C.wall,ring4(p,q,.9),terrace-.1,terrace+.6,{key:'ashlar',color:C.ash})
  const tower=facing([-.3,-36.3],[19.2,-36.3],[9,-28])
  for (const u of [4.3,11.3]) {
    opening(tower.F,u,6.6,1.9,2.4,{glass:C.glass,rim:.14})
    opening(tower.F,u,2.4,1.2,3.1,{arch:2})
  }
  const nec=facing([19.2,-36.3],[19.2,-20.2],[9,-28])
  for (const u of [3.5,9.5]) opening(nec.F,u,6.6,1.8,2.4,{glass:C.glass,rim:.14})
  opening(nec.F,6.5,2.4,1.1,3,{arch:2})
  fbox(frame([19.2,-36.3],[1,0]),'ashlar',C.ash,-.5,.5,-.3,terrace,0,.14)
  fbox(frame([-.3,-36.3],[0,-1]),'ashlar',C.ash,-.9,.9,-.3,11.3,0,.14)
  const westFace=facing([-24.1,north],[-24.1,-12.3],[-10,-22])
  for (const u of [5,14.5]) opening(westFace.F,u,5.6,.9,1.9,{rim:.16})
  const nwFace=facing([-24.2,north],[-12.3,north],[-18,-22])
  for (const u of [3.4,8.9]) opening(nwFace.F,u,5.6,.9,1.9,{rim:.16})
  fbox(frame([-24.2,north],[0,-1]),'ashlar',C.ash,-.5,.5,-.3,9.9,0,.14)
  // courtyard face of the north wing
  const cf=facing([-23.3,-12.3],[3.4,-12.3],[-10,-24])
  opening(cf.F,7.5,.1,1.5,3.4,{arch:2,rim:.22})
  opening(cf.F,13.1,2.4,1.1,3.2,{arch:2,rim:.22})
  opening(cf.F,22.2,.1,2.4,3.6,{arch:2,rim:.3})
  opening(cf.F,18.4,6,.9,2,{rim:.16})
  solid(rect(-24.2,-20.2,north,-12.3),11.4)
  solid(rect(-20.2,-12.3,north,-12.3),13.4)
  const northWing=rect(-12.3,3.4,north,-12.3)
  solids.push({ring:northWing.map(toWorld),top:base+13.6,overhead:true})
  solid(throughPortico(northWing),10.4)
  solid(rect(-.3,6.6,-36.3,-22.6),15.8)
  solid(rect(6.6,19.2,-36.3,-20.2),terrace+.8)

  // ---- east range: terrace over the long wall ----------------------------------------------------
  const east:Point[]=[[3.4,-20.2],[16.7,-20.2],[15.7,30.5],[3.4,30.5]]
  const deck=9.3
  prism('rubble',C.wall,east,-.6,deck,{key:'ashlar',color:C.grey})
  const range=facing([15.7,30.5],[16.7,-20.2],[8,5])
  for (const [a,c] of [[[16.7,-20.2],[15.7,30.5]],[[3.4,-20.2],[3.4,30.5]]] as [Point,Point][]) {
    const s=Math.sign(a[0]-8)
    const p0:Point=[a[0]-s*.45,a[1]], p1:Point=[c[0]-s*.45,c[1]]
    prism('rubble',C.wall,ring4(p0,p1,.9),deck-.1,deck+.6,{key:'ashlar',color:C.ash})
    railing([p0[0],p0[1]+.2],[p1[0],p1[1]-.2],deck+.6,1)
  }
  for (const [u,w,h] of [[2.3,2.6,6.1],[8.4,2.3,6.6],[13.2,2.4,5.8],[20.7,2.7,6.6],[27.3,2.4,6.2],[32.3,2.3,5.9],[39.6,2.6,6.4],[45.3,2.4,6]]) {
    niche(range.F,u,1.5,w,h)
    if (u<40||u>44) opening(range.F,u,1.5+h-1.9,.55,1.6,{rim:.14})
  }
  for (const [u,y,w,h] of [[5.4,2,2.4,2.8],[17,.5,3,2.2],[24,4.5,2.2,2.6],[35.6,3.2,2.6,2.4],[42.6,.6,2.8,2],[48.2,5.5,2,1.8]]) {
    flat(range.F,'banded',C.light,[[u-w/2,y],[u+w/2,y],[u+w/2,y+h],[u-w/2,y+h]],.04)
  }
  const westRange=facing([3.4,-12.3],[3.4,22.1],[8,5])
  for (const u of [3,10,17,25.5]) opening(westRange.F,u,2.6,1.2,3.3,{arch:2,rim:.22})
  for (const u of [6.5,21.5]) opening(westRange.F,u,.1,1.6,3.3,{arch:1,rim:.25})
  solid(east,deck+1.6)
  // skylight and utilities on the terrace
  const lid=deck+.25
  b.face('plain',C.glass,[0,1,0],[7.8,lid,4],[12.4,lid,4],[12.4,lid,16],[7.8,lid,16])
  for (let i=0;i<5;i++) box('plain',C.iron,7.8,12.4,lid,lid+.12,3.94+3*i,4.06+3*i)
  for (const [a,c] of [[[7.8,4],[12.4,16]],[[12.4,4],[7.8,16]]] as [Point,Point][])
    prism('plain',0xb7b6ac,ring4(a,c,.14),lid+.11,lid+.23)
  box('plain',C.iron,7.6,7.8,deck,lid+.15,4,16); box('plain',C.iron,12.4,12.6,deck,lid+.15,4,16)
  box('plain',C.grey,5.4,6.6,deck,deck+.9,-3,-1.6)

  // ---- south wing, lift tower, ruined banded wall --------------------------------------------------
  const south=rect(-22.8,12.4,22.1,35.5)
  prism('rubble',C.wall,south,-.6,9.5,{key:'ashlar',color:C.grey})
  const sw=facing([-22.8,35.5],[12.4,35.5],[-5,26])
  for (const u of [6,12.6,19,25.5,31.5]) opening(sw.F,u,5.5,.8,1.8,{rim:.16})
  for (const u of [10,24]) opening(sw.F,u,2.2,.7,1.7,{rim:.16})
  quoin(sw.F,.45,-.3,9.5,.9)
  const wf=facing([-22.8,22.1],[-22.8,35.5],[-5,26])
  for (const u of [5,11]) opening(wf.F,u,4.5,.8,1.8,{rim:.16})
  quoin(wf.F,wf.len-.45,-.3,9.5,.9)
  for (const [p,q] of [[[-22.3,22.6],[12,22.6]],[[-22.3,35],[12,35]],[[-22.3,22.6],[-22.3,35]]] as [Point,Point][]) prism('rubble',C.wall,ring4(p,q,.9),9.4,10,{key:'ashlar',color:C.ash})
  solid(south,10.2)
  // lift
  box('plain',C.lift,-5.6,-1.8,-.6,14.4,19.1,22.9,{color:C.grey})
  const lift=frame([-1.8,19.1],[0,-1])
  flat(lift,'plain',C.glass,[[.9,1.8],[2.1,1.8],[2.1,12.4],[.9,12.4]],.04)
  fbox(lift,'plain',C.grey,-.1,3.9,14.2,14.7,-.1,.1)
  box('ashlar',C.ash,-5.7,-1.7,14.3,14.63,19,23)
  box('plain',C.grey,-5.5,-1.9,14.63,14.69,19.2,22.8)
  box('plain',C.dark,-4.47,-2.97,9.18,11.55,22.89,22.96)
  box('plain',C.iron,-3.75,-3.69,9.18,11.55,22.95,22.98)
  solid(rect(-5.7,-1.7,19,23),14.7)
  // roofless ruin: stone and brick bands, arches, jagged crest
  {
    const F=frame([3.2,15.8],[0,-1])
    const crest:UV[]=[]
    for (let u=17;u>=0;u-=.9) crest.push([u,u<4.6||u>13.6?4.2+rng()*1.8:6+rng()*2.4])
    const holes=[arch(4.8,0,3,4.9),arch(10.8,0,2.6,3.8),[[7.3,4.2],[8.2,4.2],[8.2,5.6],[7.3,5.6]] as UV[]]
    slab('banded',C.light,F,[[0,-.6],[17,-.6],...crest,[0,5.4]],holes,1.15)
    for (const h of holes) flat(F,'plain',0x4d4337,h,-1.1)
    solid(rect(-13.8,3.2,15.8,17),8.5)
  }

  // ---- octagonal tower -----------------------------------------------------------------------------
  const octagon:Point[]=[[15.7,30.5],[19.5,30.9],[22.9,33.7],[22.8,38.9],[19.4,41.5],[15.1,41.2],[12.7,39.3],[12.4,35]]
  prism('ashlar',C.tower,octagon,-.6,9.2,{key:'ashlar',color:C.tower})
  prism('ashlar',C.tower,offset(octagon,.28),8.75,9.6,{key:'ashlar',color:C.tower})
  prism('ashlar',C.tower,offset(octagon,.02),9.6,10.1,{key:'ashlar',color:C.grey})
  for (const k of [2,4,5]) {
    const t=facing(octagon[k],octagon[(k+1)%8],[17.7,36])
    opening(t.F,t.len/2,6.2,.4,1.5,{rim:.1})
  }
  solid(octagon,10.2)

  // ---- west parapet of the courtyard ---------------------------------------------------------------
  {
    const a:Point=[-23.3,-12.3], c:Point=[-22.8,22.1]
    const len=Math.hypot(c[0]-a[0],c[1]-a[1]), n=Math.ceil(len/1.5)
    for (let i=0;i<n;i++) {
      const p=lerp(a,c,i/n), q=lerp(a,c,(i+1)/n)
      prism('rubble',C.light,ring4(p,q,.95),-.6,1.5+rng()*.5)
    }
    solid(ring4(a,c,1),2.3)
  }

  // ---- entrance: walkway over the ditch, stone landing and steps ------------------------------------
  {
    const x0=-7.45, x1=-4.85, g0=gl(-6.15,-50), landing=-44, deck=0
    const count=Math.ceil((deck-g0)/.17), run=.32, boardStart=-41.6
    box('rubble',C.wall,x0-.4,x1+.4,g0-1,deck,landing,boardStart,{key:'ashlar',color:C.grey})
    solid(rect(x0-.4,x1+.4,landing,boardStart),deck,true)
    for (let j=0;j<count-1;j++) {
      const top=deck-(j+1)*.17
      const z0=landing-(j+1)*run,z1=landing-j*run
      box('ashlar',C.ash,x0,x1,g0-1,top,z0,z1)
      solid(rect(x0,x1,z0,z1),top,true)
    }
    const boardEnd=-35.55, surface=deck+.025
    box('plain',0x737671,x0,x1,deck-.22,deck,boardStart,boardEnd)
    const gap=.017, boards=16, length=(boardEnd-boardStart-gap*(boards-1))/boards
    for (let i=0;i<boards;i++) {
      const start=boardStart+i*(length+gap)
      box('plain',i%3===0?0xb19982:0xbda993,x0,x1,deck,surface,start,start+length)
    }
    for (const x of [x0,x1]) box('plain',0x8e928e,x-.04,x+.04,deck-.28,deck+.04,boardStart,boardEnd)
    box('ashlar',C.path,x0,x1,deck,surface,boardEnd,portalBack)
    const rails=[[.13,.009],[.31,.009],[.49,.009],[.67,.009],[.85,.009],[1,.029]] as const
    for (const x of [x0,x1]) {
      const upper:Point=[x,landing], end:Point=[x,boardEnd], lower:Point=[x,landing-count*run]
      railing(upper,end,surface,1,1,surface,rails,.022,C.steel)
      solid(ring4(upper,end,.05),surface+1)
      railing(upper,lower,surface,1,1.8,deck-count*.17,rails,.022,C.steel)
      solid(ring4(lower,upper,.05),surface+1)
    }
    for (const x of [-9.95,-2.35]) {
      const a:Point=[x-1.43,north+.11], c:Point=[x+1.43,north+.11]
      railing(a,c,surface,1,1.45,surface,rails,.022,C.steel)
      solid(ring4(a,c,.05),surface+1)
    }
    solid(rect(x0,x1,boardStart,portalBack),surface,true)
  }
  const lowest=(a:Point,c:Point,n=10)=>Math.min(...Array.from({length:n+1},(_,i)=>gl(...lerp(a,c,i/n))))
  const [ax0,ax1,az0,az1]=[6.7,15.2,-57.4,-44.6], top=1.2, annex=rect(ax0,ax1,az0,az1)
  {
    prism('rubble',C.wall,annex,lowest([ax0,az0],[ax1,az1])-1.6,top,{key:'ashlar',color:C.grey})
    for (const [x0,x1,z0,z1] of [[ax0,ax0+.6,az0,az1],[ax1-.6,ax1,az0,az1],[ax0+.6,ax1-.6,az0,az0+.6],[ax0+.6,ax1-.6,az1-.6,az1]]) box('rubble',C.wall,x0,x1,top,top+.65,z0,z1,{key:'ashlar',color:C.ash})
    box('plain',C.grey,8.4,12.4,top,top+.6,az0+1.8,az0+4.2)
    const ae=facing([ax1,az0],[ax1,az1],[13,-53])
    opening(ae.F,6.4,gl(ax1,-51)+.1,1.4,2.9,{arch:2,rim:.22})
    for (const u of [2.4,10.4]) opening(ae.F,u,top-4.9,.45,1.5,{rim:.12})
    for (const u of [.4,12.3]) quoin(ae.F,u,gl(ax1,-51)-.5,top,.7)
    const an=facing([ax0,az0],[ax1,az0],[13,-53])
    for (const u of [2.5,5.8]) opening(an.F,u,gl(11,az0)+2.6,.45,1.5,{rim:.12})
    for (const u of [.4,8]) quoin(an.F,u,gl(11,az0)-.5,top,.7)
    box('rubble',C.wall,ax1-1.3,ax1,lowest([14,-44.6],[14,-37])-1.6,-.6,-44.6,-37,{key:'ashlar',color:C.grey})
    solid(annex,top+.7)
    solid(rect(ax1-1.3,ax1,-44.6,-37),-.6)
  }

  // ---- forecourt: gate wall, ruined corner, cobbled approach with its retaining walls -----------------
  {
    const gateX=-7.7, gate=gl(gateX,-59.6), L=29.7, gateU=7.7-gateX
    const F=frame([7.7,-59.6],[0,-1])
    const us:number[]=[]
    for (let u=0;u<L;u+=1.2) us.push(u)
    us.push(L)
    const tops=us.map(u=>{
      const x=7.7-u
      if (Math.abs(u-gateU)<3.6) return gate+5
      return gl(x,-59.6)+3.5-(rng()<.25?.25+rng()*.7:rng()*.15)-Math.max(0,u-24)*.3
    })
    const topAt=(u:number)=>{const i=Math.min(us.length-2,Math.max(0,us.findIndex(v=>v>u)-1));return tops[i]+(tops[i+1]-tops[i])*(u-us[i])/(us[i+1]-us[i])}
    const low=lowest([7.7,-59.6],[-22,-59.6],20)-1.6
    slab('rubble',C.light,F,[[0,low],[L,low],...us.map((u,i):UV=>[u,tops[i]]).reverse()],[arch(gateU,gate,3.2,3.9,true)],1)
    fbox(F,'ashlar',C.ash,gateU-2.1,gateU-1.4,gate,gate+3.7,-.1,.14)
    fbox(F,'ashlar',C.ash,gateU+1.4,gateU+2.1,gate,gate+3.7,-.1,.14)
    crenels(F,0,L-2.5,topAt,-.65,0,1)
    const wallTop=(u0:number,u1:number)=>Math.max(...us.map((u,i)=>u>=u0&&u<=u1?tops[i]:-99))+1
    solid(rect(-22,-9.3,-60.3,-58.5),wallTop(L-12.7,L))
    solid(rect(-6,7.7,-60.3,-58.5),wallTop(0,13.7))
    const W=frame([-22,-59.6],[-1,0]), WL=22.1
    const wus:number[]=[]
    for (let u=0;u<WL;u+=1.3) wus.push(u)
    wus.push(WL)
    const wtops=wus.map(u=>gl(-22,-59.6+u)+2.9-(rng()<.3?.3+rng()*.8:rng()*.2)-u*.03)
    const wlow=lowest([-22,-59.6],[-22,-37.5])-1.4
    slab('rubble',C.light,W,[[0,wlow],[WL,wlow],...wus.map((u,i):UV=>[u,wtops[i]]).reverse()],[],1)
    crenels(W,1,WL-3,u=>{const i=Math.min(wus.length-2,Math.max(0,wus.findIndex(v=>v>u)-1));return wtops[i]},-.65,0,1)
    solid(rect(-22.6,-21,-59.6,-37.5),Math.max(...wtops)+1)
    const corner=lowest([-24.2,-61.6],[-19.8,-57.6])-1.6, h=gl(-22,-59.6)
    box('rubble',C.wall,-24.2,-22,corner,h+4.4,-61.6,-57.6)
    box('rubble',C.wall,-22,-19.8,corner,h+3.4,-61.6,-57.6)
    for (const [x,z] of [[-24.2,-61.6],[-23.4,-58.4],[-22.2,-61.6]]) box('rubble',C.wall,x,x+.9,h+4.4,h+5.3-rng()*.4,z,z+.9)
    solid(rect(-24.2,-19.8,-61.6,-57.6),h+5.3)
  }

  terraces(b,gl,solid,toWorld,base)
  lamps(b,gl,solid)

  // ---- approach road: cobbles with two dark stripes, low rubble walls, as in the photographs --------------
  function road(line:Point[],width:number,stripe:number,walled:(-1|1)[],wallSkip:(p:Point)=>boolean=()=>false) {
    const pts:Point[]=[]
    line.forEach((p,i)=>{
      if (!i) return pts.push(p)
      const q=line[i-1], n=Math.max(1,Math.ceil(Math.hypot(p[0]-q[0],p[1]-q[1])/1.6))
      for (let k=1;k<=n;k++) pts.push(lerp(q,p,k/n))
    })
    const side=(i:number,off:number):Point=>{
      const a=pts[Math.max(0,i-1)], c=pts[Math.min(pts.length-1,i+1)], l=Math.hypot(c[0]-a[0],c[1]-a[1])
      return [pts[i][0]-(c[1]-a[1])/l*off,pts[i][1]+(c[0]-a[0])/l*off]
    }
    const profile=(offset:number)=>{
      const heights=pts.map((_,i)=>gl(...side(i,offset)))
      return heights.map((height,i)=>{
        const at=(d:number)=>heights[Math.max(0,Math.min(i+d,heights.length-1))]
        const mean=(at(-2)+2*at(-1)+3*height+2*at(1)+at(2))/9
        return Math.max(height+.055,mean+.16)
      })
    }
    const absolute=([u,y,v]:Vec):Vec=>{
      const [x,z]=toWorld([u,v])
      return [x,base+y,z]
    }
    const row=(offset:number)=>profile(offset).map((y,i):Vec=>{
      const [u,v]=side(i,offset)
      return [u,y,v]
    })
    const middle=row(0)
    // Split each half of the carriageway just once for collision. Inlay the two stripes on those planes.
    const blend=(a:Vec,c:Vec,t:number):Vec=>[a[0]+t*(c[0]-a[0]),a[1]+t*(c[1]-a[1]),a[2]+t*(c[2]-a[2])]
    const pave=(tip:Vec,a:Vec,c:Vec,outer:boolean)=>{
      solids.push(treadTriangle(absolute(tip),absolute(a),absolute(c)))
      const centre=outer?1-2*stripe/width:2*stripe/width, half=.44/width
      const p=blend(tip,a,centre-half), q=blend(tip,c,centre-half)
      const r=blend(tip,a,centre+half), s=blend(tip,c,centre+half)
      b.face('cobble',0xeee7d7,[0,1,0],tip,p,q)
      b.face('cobble',0x938e82,[0,1,0],p,r,s,q)
      b.face('cobble',0xeee7d7,[0,1,0],r,a,c,s)
    }
    for (const sign of [-1,1]) {
      const edge=row(sign*width/2)
      for (let i=1;i<pts.length;i++) {
        pave(middle[i-1],edge[i-1],edge[i],false)
        pave(edge[i],middle[i-1],middle[i],true)
      }
    }
    for (const sgn of walled) {
      const grade=profile(sgn*width/2)
      const wall=pts.map((_,i)=>{
        const edge=side(i,sgn*width/2), outer=side(i,sgn*(width/2+.63))
        const h=grade[i]+(sgn<0?.65:.55)
        return {edge,outer,h}
      })
      const v=([x,z]:Point,y:number):Vec=>[x,y,z]
      for (let i=1;i<wall.length;i++) {
        const a=wall[i-1], c=wall[i]
        if (wallSkip(a.edge)||wallSkip(c.edge)) continue
        const ring=[a.edge,c.edge,c.outer,a.outer]
        walls('rubble',C.talus,ring,p=>gl(...p)-.45,p=>p===a.edge||p===a.outer?a.h:c.h)
        b.face('rubble',C.talus,[0,1,0],v(a.edge,a.h),v(c.edge,c.h),v(c.outer,c.h),v(a.outer,a.h))
        solid(ring,Math.max(a.h,c.h))
      }
    }
  }
  road([[50.3,61.9],[46.5,55.8],[43.2,50.43],[41.97,48.15],[41.15,44.65],[36.4,-9.6],[33.4,-49.7],[23.7,-65.9],[10,-76.3],[3.6,-86.7],[-.5,-89.4],[-3.6,-89.6],[-6.8,-87.5]],4.9,.95,[-1])
  road([[-6.8,-87.5],[-7.9,-54.5],[-7.9,-48.4]],3.5,.7,[-1,1],p=>p[1]>-61)

  const group=b.flush()
  group.name='Castello normanno-svevo'
  group.position.set(origin[0],base,origin[1])
  group.rotation.y=yaw
  for (const u of [2.05,5.85,9.65]) {
    const light=new THREE.PointLight(0xffe0b7,.55,6,2)
    light.position.set(-.3-u,3.05,-34.5)
    group.add(light)
  }
  scene.add(group)
  return solids
}
