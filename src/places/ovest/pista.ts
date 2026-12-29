import { sampleGrid, type Grid } from '../../numeri.ts'
import type { Obstacle } from '../../geo.ts'
import type { Frame, Kit, P2 } from '../kit.ts'

export const cx = -2600, cz = -2114, azimuth = 48
export const straight = 42.2, inner = 36.5, lane = 1.22, lanes = 6
const outer = inner + lanes * lane
export const hedgeRadius = outer + 1.35, pathRadius = hedgeRadius + 2.4

/** Keep the bank outside the hedge. A grid diagonal still reaches the track beyond one step. */
export function levelTrack(grid:Grid & {heights:Float32Array}) {
  const {x,z,step,cols,heights}=grid, base=sampleGrid(heights,grid)(cx,cz)
  const a=azimuth*Math.PI/180, s=Math.sin(a), c=Math.cos(a), radius=hedgeRadius+step, reach=straight+radius
  for (let j=Math.ceil((cz-reach-z)/step);j<=(cz+reach-z)/step;j++) {
    for (let i=Math.ceil((cx-reach-x)/step);i<=(cx+reach-x)/step;i++) {
      const k=j*cols+i, dx=x+i*step-cx, dz=z+j*step-cz
      const u=s*dx-c*dz, v=c*dx+s*dz
      const r=Math.hypot(Math.max(0,Math.abs(u)-straight),v)
      if (r>radius || heights[k]<=base+.1) continue
      heights[k]=Math.min(heights[k],r>outer+step ? base+.5 : base)
    }
  }
}

// Two straights and two semicircles. Each quarter has 32 subdivisions.
export function oval(f:Frame, radius:number, t:number):P2 {
  const sign=t%128<64?1:-1, k=t%64
  if (k<32) return f.p2(sign*straight*(1-k/16),sign*radius)
  const a=Math.PI*(k-32)/32
  return f.p2(-sign*(straight+radius*Math.sin(a)),sign*radius*Math.cos(a))
}

export function stadium(f:Frame, radius:number) {
  return Array.from({length:128},(_,i)=>oval(f,radius,i))
}

export function track(kit:Kit,f:Frame,base:number):Obstacle[] {
  const inside=stadium(f,inner), outside=stadium(f,outer), top=base+.14
  kit.cap('track',outside,top,[inside])
  kit.cap('lawn',inside,base+.11)
  for (let n=0;n<=lanes;n++) {
    const r=inner+n*lane
    kit.cap('white',stadium(f,r+.045),base+.17,[stadium(f,r-.045)])
  }
  return [{ring:outside,holes:[inside],top,tread:true},{ring:inside,top:base+.11,tread:true}]
}
