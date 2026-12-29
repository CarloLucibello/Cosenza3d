import { city, contains } from './areas.ts'
import { carPose, Cloud, crowded, models, type Parking } from './auto.ts'
import type { GroundKind } from './classi.ts'
import { dist, type Point } from './geo.ts'
import type { Spot } from './instances.ts'
import type { Entrance } from './palazzi.ts'
import { stradaVicina } from './prospetto.ts'

type Site=Parking & {
  free:(x:number,z:number)=>boolean
  surface?:(x:number,z:number)=>GroundKind
}
export type Move={before:Point,after:Point,detection?:number,doors:Entrance[]}

type Threshold=Point & {door:Entrance}
const position=({matrix:{elements:m}}:Spot):Point=>[m[12],m[14]]
const step=.2, limit=12, shift=step*limit

// The shortest shift first. On ties, slide along the frontage.
const offsets:Point[]=[]
for (let i=0;i<=limit;i++) for (let j=-limit;j<=limit;j++) {
  if ((i || j) && i*i+j*j<=limit*limit) offsets.push([i*step,j*step])
}
const cost=([out,along]:Point)=>out*out+along*along
offsets.sort((a,b)=>cost(a)-cost(b))

function body(car:Spot) {
  const m=car.matrix.elements, model=car.model??0, front=Math.atan2(m[2],m[0])
  const c=Math.cos(front),s=Math.sin(front), {L,W}=models[model],a=L/2,b=W/2
  const extent=(u:number,v:number)=>a*Math.abs(c*u+s*v)+b*Math.abs(c*v-s*u)
  function touches([x,z]:Point,[u,v]:Point,r:number) {
    const dx=u-x,dz=v-z
    return Math.max(0,Math.abs(c*dx+s*dz)-a)**2+Math.max(0,Math.abs(c*dz-s*dx)-b)**2<r*r
  }
  // Space between the inner edge of the body and the lane reserved for through traffic.
  function margin(point:Point) {
    const road=stradaVicina(point,12)
    if (!road) return Infinity
    const u=point[0]-road.at[0],v=point[1]-road.at[1],d=Math.hypot(u,v)
    if (d<1) return -Infinity
    return road.distance-extent(u/d,v/d)+Math.min(2.2,road.width/2-1.6)
  }
  function fit([x,z]:Point,site:Site) {
    const matrix=carPose(x,z,front,site.ground)
    if (!matrix) return
    const n=Math.ceil(L/.4),k=Math.ceil(W/.4)
    for (let i=0;i<=n;i++) for (let j=0;j<=k;j++) {
      const u=L*i/n-a,v=W*j/k-b
      const px=x+u*c-v*s,pz=z+u*s+v*c
      if (!site.free(px,pz) || site.sidewalk(px,pz)>-Infinity || site.obstacle(px,pz)>-Infinity || site.walk(px,pz)<1.35) return
      const height=matrix.elements[13]+u*matrix.elements[1]+v*matrix.elements[9]
      if (Math.abs(site.ground(px,pz)-height)>.2) return
    }
    return matrix
  }
  return {front,model,extent,touches,margin,fit}
}

export function clearEntrances(spots:Spot[],detections:number[],entries:Entrance[],site:Site) {
  const doors=new Cloud<Threshold>(8),cars=new Cloud<Point & {car:Spot}>(10)
  for (const door of entries) {
    const {at:[x,z],normal:[nx,nz]}=door
    if (contains(city,x,z)) doors.add(Object.assign([x+.55*nx,z+.55*nz] as Point,{door}))
  }
  for (const car of spots) cars.add(Object.assign(position(car),{car}))
  const moves:Move[]=[]
  for (const [index,car] of spots.entries()) {
    const before=position(car), [x,z]=before
    const nearby:Threshold[]=[]
    doors.near(x,z,8,p=>{
      if (dist(before,p)<8) nearby.push(p)
      return false
    })
    if (!nearby.length) continue
    const {front,model,extent,touches,margin,fit}=body(car)
    const blocked=nearby.filter(p=>p.door.type!=='R' && touches(before,p,.46))
    if (!blocked.length || site.excluded(x,z)) continue
    const neighbors:Spot[]=[]
    // Index original positions even after a move. Account for both cars shifting.
    cars.near(x,z,7+2*shift,p=>{
      if (p.car!==car && dist(before,p)<7+2*shift) neighbors.push(p.car)
      return false
    })
    // A lateral gap at a jamb may already lead straight to the pavement.
    const narrows=(dx:number,dz:number)=>blocked.some(({door:{at:[u,v],normal:[nx,nz],width}})=>{
      const side=(x-u)*nz-(z-v)*nx
      return Math.abs(side)+width/2>extent(nz,-nx)+.85 && side*(dx*nz-dz*nx)<-1e-6
    })
    // Keep existing passages between cars open for the 45 cm pedestrian radius.
    const passages=neighbors.filter(other=>!crowded([other],x,z,front,model,.45))
    const room=Math.min(0,margin(before)), from=site.surface?.(x,z)
    // Reserve 2.2 m by 3 m in front of a garage, including room past the last walking probe.
    const garages=nearby.filter(p=>p.door.type==='R')
    const driveway=([a,b]:Point)=>garages.some(({door:{at:[u,v],normal:[nx,nz]}})=>
      Math.abs((a-u)*nx+(b-v)*nz-1.5)<extent(nx,nz)+1.5 &&
      Math.abs((a-u)*nz-(b-v)*nx)<extent(nz,-nx)+1.1)
    const [nx,nz]=blocked[0].door.normal
    for (const [out,along] of offsets) {
      const dx=out*nx+along*nz,dz=out*nz-along*nx
      const after:Point=[x+dx,z+dz]
      if (narrows(dx,dz) || nearby.some(p=>touches(after,p,.65)) || crowded(neighbors,...after,front,model)) continue
      if (crowded(passages,...after,front,model,.5) || driveway(after)) continue
      const to=site.surface?.(...after)
      if (to && to!==from && ['ignoto','erba','incolto','terra'].includes(to)) continue
      const gap=margin(after)
      if (gap===-Infinity || gap<room-.01 || !contains(city,...after) || site.excluded(...after)) continue
      const matrix=fit(after,site)
      if (!matrix) continue
      car.matrix=matrix
      moves.push({before,after,detection:detections[index],doors:blocked.map(p=>p.door)})
      break
    }
  }
  return moves
}
