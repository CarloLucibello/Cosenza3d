import { Cloud, footprint } from './auto.ts'
import type { Ground, Point } from './geo.ts'
import type { Spot } from './instances.ts'

/** Axis of the row from the first separator to the last. Cars stand across it. */
export type StallRow={x:number,z:number,dx:number,dz:number,length:number,half:number,pitch:number}
type Car=Point & {ux:number,uz:number,a:number,b:number}

/** A gap of at least one stripe between rows, measured along either rectangle's axes. */
function separate(a:StallRow,b:StallRow) {
  const u=b.x+b.dx*b.length/2-a.x-a.dx*a.length/2, v=b.z+b.dz*b.length/2-a.z-a.dz*a.length/2
  const c=Math.abs(a.dx*b.dx+a.dz*b.dz), s=Math.abs(a.dx*b.dz-a.dz*b.dx)
  const gap=(p:StallRow,q:StallRow)=>Math.abs(u*p.dx+v*p.dz)>p.length/2+c*q.length/2+s*q.half+.11 ||
    Math.abs(v*p.dx-u*p.dz)>p.half+c*q.half+s*q.length/2+.11
  return gap(a,b) || gap(b,a)
}

function paved(row:StallRow,ground:Ground,clear:(x:number,z:number)=>boolean) {
  const {x,z,dx,dz,length,half,pitch}=row
  for (let i=0;i<=Math.round(2*length/pitch);i++) {
    const s=i*pitch/2, u=x+s*dx, v=z+s*dz
    const y=ground(u,v)
    for (const t of [-half,-half/2,0,half/2,half]) {
      const a=u-t*dz,b=v+t*dx
      if (!clear(a,b) || Math.abs(ground(a,b)-y)>.12*Math.abs(t)) return false
    }
    if (i && Math.abs(ground(u-pitch/2*dx,v-pitch/2*dz)-y)>.06*pitch) return false
  }
  return true
}

/** Fit a regular row through two observed cars. Check all intervening bodies, including cars facing the other way. */
function fit(a:Car,b:Car,neighbors:Car[]) {
  const u=b[0]-a[0], v=b[1]-a[1], span=Math.hypot(u,v)
  if (span<4.6 || span>24) return
  const dx=u/span, dz=v/span
  if (Math.abs(dx*a.ux+dz*a.uz)>.14 || Math.abs(dx*b.ux+dz*b.uz)>.14) return
  const count=Math.round(span/2.6)+1, pitch=span/(count-1)
  if (pitch<2.3 || pitch>3.1) return
  const length=count*pitch, x=a[0]-dx*pitch/2, z=a[1]-dz*pitch/2
  const cars:Car[]=[], occupied=new Set<number>()
  let half=2.4
  for (const car of neighbors) {
    const p=car[0]-x, q=car[1]-z, s=p*dx+q*dz, t=Math.abs(q*dx-p*dz)
    const c=Math.abs(dx*car.ux+dz*car.uz), h=Math.abs(dz*car.ux-dx*car.uz)
    const width=car.a*c+car.b*h, depth=car.b*c+car.a*h
    if (s<-width-.09 || s>length+width+.09 || t>2.7+depth+.09) continue
    const index=Math.floor(s/pitch), edge=Math.abs(s-(index+.5)*pitch)
    if (s<0 || s>length || c>.14 || t>.55 || edge+width+.09>pitch/2 || occupied.has(index)) return
    occupied.add(index)
    half=Math.max(half,t+depth+.09)
    cars.push(car)
  }
  if (half>2.7 || cars.length<3 || cars.length<count-1) return
  return {row:{x,z,dx,dz,half,length,pitch},cars}
}

/** Only the cars read on the orthophoto and kept in the game can establish a row. */
export function stalls(spots:Spot[],ground:Ground,clear:(x:number,z:number)=>boolean) {
  const grid=new Cloud<Car>(12), cars:Car[]=[]
  for (const spot of spots) {
    const m=spot.matrix.elements, n=Math.hypot(m[0],m[2])
    const car=Object.assign([m[12],m[14]] as Point,{ux:m[0]/n,uz:m[2]/n,...footprint(spot)})
    grid.add(car)
    cars.push(car)
  }
  const rows:StallRow[]=[], used=new Set<Car>()
  for (const a of cars) {
    if (used.has(a) || !clear(a[0],a[1])) continue
    const near:Car[]=[]
    grid.near(a[0],a[1],29,p=>{
      if (Math.hypot(a[0]-p[0],a[1]-p[1])<29) near.push(p)
      return false
    })
    const fits=near.map(b=>fit(a,b,near)).filter(f=>f!==undefined)
    for (const {row,cars} of fits.sort((p,q)=>q.cars.length-p.cars.length)) {
      if (cars.some(c=>used.has(c)) || !paved(row,ground,clear) || rows.some(r=>!separate(r,row))) continue
      rows.push(row)
      for (const car of cars) used.add(car)
      break
    }
  }
  return rows
}
