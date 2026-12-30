import { mix, smooth } from './numeri.ts'

/** The Ponte dei Pignatari: end of its axis on the right bank and direction towards the left one, as in network.json. */
const x0=147.8, z0=-154.4, tx=-.8653, tz=.5013
/** On the left bank a street passes under the last span: its level, and how far along the axis it goes before the wall behind. */
const street=232.4, wall=47.6
/** The stairs from the bridge down to that street, along the houses downstream: from and to, across the axis, and their two levels. */
export const stairs={from:4.6,to:13.3,top:237.35,foot:street,near:wall,far:(w:number)=>50.85-(w-4.4)*.109}

const rise=(v:number,a:number,b:number)=>smooth((v-a)/(b-a))
export const alongBridge=(x:number,z:number)=>{ const dx=x-x0, dz=z-z0; return [dx*tx+dz*tz,dz*tx-dx*tz] as const }
export const fromBridge=(s:number,w:number)=>[x0+tx*s-tz*w,z0+tz*s+tx*w] as const
export const stairLevel=(w:number)=>mix(stairs.top,stairs.foot,Math.min(1,Math.max(0,(w-stairs.from)/(stairs.to-stairs.from))))

/**
 * The survey has a slope where the wall under the bridge and the stairs stand, because its nodes are 5 m apart. The LiDAR at 1 m finds the lower
 * street level up to the wall, and the upper one at the end of the bridge. The step is well inside the wall, the stairs and the houses, which hide
 * the cells of the mesh that climb it.
 */
export function quayGround(x:number,z:number,h:number) {
  const [s,w]=alongBridge(x,z)
  if (s<42.4 || s>60 || w<-22 || w>16) return h
  const upper=w<3.6 ? w<-3.6?h:Math.max(h,mix(237.2,h,rise(s,54,60))) : s<stairs.far(w)+1.2?stairLevel(w)-.1:h
  const step=w<-3.6?49.6-.11*w:49.3, low=rise(s,42.4,43)*(1-rise(s,step,step+.5))*rise(w,-22,-14)*(1-rise(w,14,16))
  return mix(mix(h,upper,rise(s,wall,wall+.4)*(1-rise(w,14,16))),street,low)
}
/** Where the terrain mesh needs smaller cells to follow them. */
export const besideQuay=(x:number,z:number)=>{ const [s,w]=alongBridge(x,z); return s>40 && s<56 && w>-22 && w<17 }
