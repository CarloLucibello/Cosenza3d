import type { Frame, Kit, P2 } from '../kit.ts'

export const straight = 42.2, inner = 36.5, lane = 1.22, lanes = 6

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

export function track(kit:Kit,f:Frame,base:number) {
  const inside=stadium(f,inner), outside=stadium(f,inner+lane*lanes)
  kit.cap('track',outside,base+.14,[inside])
  kit.cap('lawn',inside,base+.11)
  for (let n=0;n<=lanes;n++) {
    const r=inner+n*lane
    kit.cap('white',stadium(f,r+.045),base+.17,[stadium(f,r-.045)])
  }
}
