import { mix, smooth } from './numeri.ts'
import type { Ground } from './geo.ts'
import { churchGround } from './sagrato.ts'
import { terraceGround } from './sanTommaso.ts'
import { castleGround } from './castle/terreno.ts'
import { quayGround } from './lungofiume.ts'
import { martireGround } from './martire.ts'

export const x0=-1353.9, z0=-2248.4, angle=106, length=110
const rad=Math.PI/180
export const sin=Math.sin(angle*rad), cos=Math.cos(angle*rad)

// Levels along the axis of the ramp, every 12 m from the roundabout, as the LiDAR shows them: the road in the
// trench, the two side roads, and the ground held by the retaining wall on the right, which ends at `wallEnd`.
const profile=[252.97,252.54,251.71,250.7,249.53,248.35,247.18,246,244.71,243.77]
const sides=[253.02,252.88,252.68,252.28,251.8,251.25,250.65,250.1,249.6,249.12,248.5]
const terrace=[256.6,257,257.7,257.6,257.55,257.35,256.4]
export const wall=13, wallEnd=68
const along=(levels:number[],u:number)=>{
  const t=Math.max(0,Math.min(u/12,levels.length-1.0001)), i=Math.floor(t)
  return mix(levels[i],levels[i+1],t-i)
}
const bedAt=(u:number)=>along(profile,u)
const axes=(x:number,z:number)=>[(x-x0)*sin-(z-z0)*cos,(x-x0)*cos+(z-z0)*sin]
const within=(t:number,low:number,high:number,fade:number)=>smooth(Math.min(1,Math.max(0,Math.min(t-low,high-t)/fade)))

// The 5 m survey spreads the trench and the wall over the side roads: here they get their level sections back.
// The other places with their own levels are the square of San Gaetano, three parts of the Castle and the street under the Ponte dei Pignatari.
export function rampGround(ground:Ground):Ground {
  return (x,z)=>{
    const [u,v]=axes(x,z)
    if (u<-8 || u>124 || v<-17 || v>22) {
      const street=terraceGround(x,z,ground(x,z))
      return martireGround(x,z,quayGround(x,z,castleGround(x,z,churchGround(x,z,street))))
    }
    const level=ground(x,z)
    if (v<wall) return mix(level,along(sides,u),within(u,-8,124,8)*within(v,-17,wall+4,4))
    return mix(level,along(terrace,u),within(u,-8,wallEnd+6,6)*within(v,wall-5,22,5))
  }
}
// Where the terrain mesh needs smaller cells to follow the wall.
export const besideWall=(x:number,z:number)=>{
  const [u,v]=axes(x,z)
  return u>-10 && u<wallEnd+10 && v>8 && v<21
}

// Lower only the terrain mesh under the ramp. The two side roads retain their original grade.
export function underpass(ground:Ground) {
  const bed=bedAt
  const height=(x:number,z:number,cut:boolean)=>{
    const [u,v]=axes(x,z)
    if (u>=0 && u<=(cut?length+6:length) && Math.abs(v)<(cut?10:4))
      return bed(u)-(cut ? .45 : 0)
    // Behind the retaining wall the mesh starts to rise only where the paving hides it.
    if (cut && u>-6 && u<wallEnd+4 && v>=wall-1 && v<wall+4)
      return v<wall+2.4 ? Math.min(ground(x,z),along(sides,u)-.3) : ground(x,z)-.3
    return ground(x,z)
  }
  const terrain:Ground=(x,z)=>height(x,z,true)
  const floor:Ground=(x,z)=>height(x,z,false)
  return {terrain,floor,bed}
}

