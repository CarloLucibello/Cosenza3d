import type * as THREE from 'three'
import type { Point } from './geo.ts'

/** What the generator of the façades tells to whoever hangs things on them. `t` runs from 0 at `a` to 1 at `b`, heights are absolute. */
export type Front={
  id:string, a:Point, b:Point, normal:Point, length:number
  side:'fronte'|'fianco'|'retro'
  era:number, use:string
  bays:number, floors:number, storey:number
  /** Top of the last storey and highest ground along the wall. */
  top:number, foot:number
  ground:'shops'|'garage'|'homes'
  /** Slabs that stick out, with their height and depth. */
  balconies:{from:number, to:number, y:number, depth:number}[]
  /** Windows and doors, where known. */
  openings:{from:number, to:number, low:number, high:number}[]
}

/** The signs of life on the façades: air conditioners, awnings, downpipes, dishes, plants. */
export function facadeDetails(_scene:THREE.Object3D,_fronts:Front[],_mobile:boolean) {}
