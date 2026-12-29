import { clamp, rad } from './geo.ts'

/** Share of the travel without effect, so that a resting thumb moves nothing. */
const dead=.1
/** Within this angle of an axis, a lever with rails moves along that axis only. */
const rail=20*rad

/**
 * Speed along the two axes, from -1 to 1, for a thumb at `x`, `y` from the centre, in units of the travel.
 * With `rails` a sideways push does not climb and an upward push does not turn. Between them the two mix gradually.
 */
export function lever(x:number,y:number,rails=false) {
  const m=Math.hypot(x,y)
  if (m<=dead) return {x:0,y:0}
  const strength=clamp((m-dead)/(1-dead))**1.5
  if (!rails) return {x:x/m*strength,y:y/m*strength}
  const share=clamp((Math.atan2(Math.abs(y),Math.abs(x))-rail)/(Math.PI/2-2*rail))
  return {
    x:share===1?0:Math.sign(x)*Math.cos(share*Math.PI/2)*strength,
    y:share===0?0:Math.sign(y)*Math.sin(share*Math.PI/2)*strength
  }
}

/** Beyond the ring the lever accelerates. It takes a little less to stay there than to get there. */
export const boosted=(distance:number,already:boolean)=>distance>(already?1.2:1.4)
