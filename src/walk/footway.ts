import type { Ground } from '../geo.ts'

// Leave no cracks between adjacent treads after rounding the outlines to centimetres.
export const treadMargin=.01
export const tooSteep=(floor:Ground,x:number,z:number,y=floor(x,z))=>Math.hypot(floor(x+.2,z)-y,floor(x,z+.2)-y)>.16

export type Parts={
  inside:(x:number,z:number)=>boolean, blocked:Ground, deck:Ground, floor:Ground, ground:Ground, banks:Ground,
  trunk:(x:number,z:number)=>boolean, steps:Ground, sidewalk:Ground
}

/** Height of the surface that carries whoever walks, or -Infinity where they cannot stand: `blocked` and `banks` are the tops of what stands in the way. */
export function footway({inside,blocked,deck,floor,ground,banks,trunk,steps,sidewalk}:Parts):Ground {
  return (x,z)=>{
    if(!inside(x,z) || blocked(x,z)>-Infinity) return -Infinity
    const h=deck(x,z)
    if(h>-Infinity) return h
    const y=floor(x,z)
    if(banks(x,z)>-Infinity || y>ground(x,z)+.01 || trunk(x,z)) return -Infinity
    // Whoever stands on a step does not feel the slope of the ground under it.
    const tread=steps(x,z)
    if(tread<=y && tooSteep(floor,x,z,y)) return -Infinity
    return Math.max(y,tread,sidewalk(x,z))
  }
}
