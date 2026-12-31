import * as THREE from 'three'
import { type Ground, type Obstacle, type Point, rad } from './geo.ts'
import { accendi, riflettori } from './lampade.ts'
import { treadTriangle } from './places/kit.ts'
import { ali, octagon } from './castle/ali.ts'
import { attrezzi, C } from './castle/attrezzi.ts'
import { Batch, type Vec } from './castle/batch.ts'
import { area, lerp, offset } from './castle/build.ts'
import { corte } from './castle/corte.ts'
import { alaNord, arcate, east, north, passaggio, portalBack } from './castle/nord.ts'
import { piazzale } from './castle/piazzale.ts'
import { salita } from './castle/salita.ts'
import { lamps, terraces } from './castle/terraces.ts'

export function addCastle(scene: THREE.Scene,ground: Ground):Obstacle[] {
  const origin:Point=[-78.62,346.31], yaw=11*rad, base=384 // courtyard floor, LiDAR
  const toWorld=([x,z]:Point):Point=>[origin[0]+x*Math.cos(yaw)+z*Math.sin(yaw),origin[1]-x*Math.sin(yaw)+z*Math.cos(yaw)]
  const b=new Batch(y=>.86+.14*THREE.MathUtils.smoothstep(y,-7,7)), solids:Obstacle[]=[]
  const k=attrezzi(b,ground,toWorld,base,solids), {gl,solid,walls,rng}=k
  const jitter=(v:number)=>(rng()-.5)*v

  // ---- foot of the walls: nearly upright on the ditch to the north, a rubble batter elsewhere ----------
  const plan:Point[]=[[-24.6,north],[-1,north],[-1,east],[18,east],[18,-25],[16,-21.5],[15.8,30.5],...octagon.slice(1),[12.4,35.3],[-22.4,35.3],[-22.6,22.1],[-24.4,-11.5],[-22.6,-12.6]]
  const [portalWest,portalEast]=passaggio
  const throughPortico=(ring:Point[]):Point[]=>{
    const edge=(x:number)=>{
      const index=ring.findIndex(([u,z],i)=>i>0 && z<=north && u>=x)
      const a=ring[index-1], b=ring[index]
      return {index, point:lerp(a,b,(x-a[0])/(b[0]-a[0]))}
    }
    const west=edge(portalWest), east=edge(portalEast)
    return [...ring.slice(0,west.index),west.point,[portalWest,portalBack],
      [portalEast,portalBack],east.point,...ring.slice(east.index)]
  }
  // Edge by edge, where the wall ends and how much its foot leans out: the LiDAR shows 70–76° on the slopes, the photographs an upright wall on the ditch.
  type Piede=[y:number,lean:number,rocks:number]
  const piede=(p:Point,q:Point):Piede=>{
    const m=lerp(p,q,.5)
    if (m[1]<east+.5) return [-.85,.05,0]
    if (m[1]<north+.5) return [-1.5,1.9,1]
    if (Math.hypot(m[0]-18,m[1]-36)<7) return [-1.3,.42,0]
    return [-.35,m[1]>35?.2:.3,0]
  }
  const mid:Point[]=[]
  {
    const s=Math.sign(area(plan)), n=plan.length, step=.95, feet=plan.map((p,i)=>piede(p,plan[(i+1)%n]))
    const en=plan.map((p,i):Point=>{const q=plan[(i+1)%n],l=Math.hypot(q[0]-p[0],q[1]-p[1]);return [(q[1]-p[1])/l*s,-(q[0]-p[0])/l*s]})
    type Column={top:Point,bottom:Point,y:number,floor:number,dir:Point,rocks:number}
    const columns:Column[]=[]
    const column=(top:Point,dir:Point,[y,lean,rocks]:Piede)=>{
      let t=.05
      while (t<8 && y-t/lean>gl(top[0]+dir[0]*t,top[1]+dir[1]*t)) t+=.05
      const bottom:Point=[top[0]+dir[0]*t,top[1]+dir[1]*t]
      columns.push({top,bottom,y,floor:Math.min(gl(...bottom)-.7,y-.3),dir,rocks})
    }
    plan.forEach((p,i)=>{
      const q=plan[(i+1)%n], before=plan[(i+n-1)%n], prev=en[(i+n-1)%n], next=en[i], a=feet[(i+n-1)%n], c=feet[i]
      const turn=(p[0]-before[0])*(q[1]-p[1])-(p[1]-before[1])*(q[0]-p[0])
      if (turn*s>0) {
        // convex corner: fan of directions around it, so the foot follows the ground instead of ending in a point
        const fan=Math.max(1,Math.ceil(Math.acos(Math.min(1,Math.max(-1,prev[0]*next[0]+prev[1]*next[1])))/(Math.PI/10)))
        for (let j=0;j<=fan;j++) {
          const t=j/fan, d:Point=lerp(prev,next,t), l=Math.hypot(...d)||1
          column(p,[d[0]/l,d[1]/l],[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,a[2]+(c[2]-a[2])*t])
        }
      } else { const m=1/Math.max(.5,1+prev[0]*next[0]+prev[1]*next[1]); column(p,[(prev[0]+next[0])*m,(prev[1]+next[1])*m],c) }
      const count=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/step))
      for (let j=1;j<count;j++) column(lerp(p,q,j/count),next,c)
    })
    const rows=Math.max(3,Math.ceil(Math.max(...columns.map(c=>c.y-c.floor))/1.8))
    const grid=columns.map((c,i)=>Array.from({length:rows+1},(_,r)=>{
      const t=r/rows, edge=r===0||r===rows, p=lerp(c.top,c.bottom,t), push=edge?0:jitter(.2+.7*c.rocks)
      const tint=new THREE.Color(C.wall).lerp(new THREE.Color(0xc4bdac),t).lerp(new THREE.Color(0xb9b2a3),columns[i].rocks).lerp(new THREE.Color(0x7f8462),columns[i].rocks?rng()**2*.8:r>=rows-1?rng()*.4:rng()*.06)
      return {at:[p[0]+c.dir[0]*push,c.y+(c.floor-c.y)*t+(edge?0:jitter(.22+.35*c.rocks)),p[1]+c.dir[1]*push] as Vec,color:tint.getHex()}
    }))
    grid.forEach((col,i)=>{
      const next=grid[(i+1)%grid.length], out:Vec=[columns[i].dir[0],.3,columns[i].dir[1]]
      for (let r=0;r<rows;r++) { const q=[col[r],next[r],next[r+1],col[r+1]]; b.face('rubble',q.map(v=>v.color),out,...q.map(v=>v.at)) }
    })
    columns.forEach(c=>mid.push(lerp(c.top,c.bottom,.5)))
  }
  solid(throughPortico(mid),.6)

  alaNord(k)
  corte(k)
  ali(k)
  piazzale(k)
  terraces(b,gl,solid,toWorld,base)
  for (const [x,y,z] of lamps(b,gl,solid)) {
    const [wx,wz]=toWorld([x,z])
    accendi('globe',[wx,base+y,wz],{radius:14})
  }
  riflettori(offset(plan,2.6).map(toWorld),ground,{step:8,radius:10,strength:.62})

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
      b.face('cobble',0xd2cdc2,[0,1,0],tip,p,q)
      b.face('cobble',0x8f8f8d,[0,1,0],p,r,s,q)
      b.face('cobble',0xd2cdc2,[0,1,0],r,a,c,s)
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
        walls('rubble',0xe4ded0,ring,p=>gl(...p)-.45,p=>p===a.edge||p===a.outer?a.h:c.h)
        b.face('rubble',0xe4ded0,[0,1,0],v(a.edge,a.h),v(c.edge,c.h),v(c.outer,c.h),v(a.outer,a.h))
        solid(ring,Math.max(a.h,c.h))
      }
    }
  }
  road([[50.3,61.9],[46.5,55.8],[43.2,50.43],[41.97,48.15],[41.15,44.65],[36.4,-9.6],[33.4,-49.7],[23.7,-65.9],[10,-76.3],[3.6,-86.7],[-.5,-88.6],[-3.6,-88.2],[-5.6,-85.9]],4.9,.95,[-1])
  salita(k)

  const group=b.flush()
  group.name='Castello normanno-svevo'
  group.position.set(origin[0],base,origin[1])
  group.rotation.y=yaw
  for (const [u] of arcate) {
    const light=new THREE.PointLight(0xffe0b7,.55,6,2)
    light.position.set(-u,3.05,-34.5)
    group.add(light)
  }
  scene.add(group)
  return solids
}
