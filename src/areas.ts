// An area with `parts` is the union of its parts: x, z, width and depth are then its bounding box.
export type Area = { x:number, z:number, width:number, depth:number, parts?:Area[] }
export const oldTown:Area={x:0,z:0,width:1000,depth:1000}
export const corso:Area={x:-375,z:-975,width:750,depth:1050}
export const center:Area={x:-125,z:-500,width:1250,depth:2000,parts:[oldTown,corso]}
export const west:Area={x:-1980,z:-2190,width:2280,depth:1140}
export const city:Area={x:-1310,z:-1130,width:3620,depth:3260}
export const oldTownTile:Area={...oldTown,width:1500,depth:1500}
export const corsoTile:Area={x:-375,z:-1095,width:1230,depth:1290}
export const centerTile:Area={x:-120,z:-495,width:1740,depth:2490,parts:[oldTownTile,corsoTile]}
export const westTile:Area={x:-1980,z:-2220,width:2880,depth:1800}
export const cityTile:Area={x:-1335,z:-1185,width:4170,depth:3870}

/** Distance from the edge, positive inside. */
export function inset(area:Area,x:number,z:number):number {
  if (!area.parts) return Math.min(area.width/2-Math.abs(x-area.x),area.depth/2-Math.abs(z-area.z))
  return Math.max(...area.parts.map(part=>inset(part,x,z)))
}
export function contains(area:Area,x:number,z:number,margin=0) {
  return inset(area,x,z)>=-margin
}
