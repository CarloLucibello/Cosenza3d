export type Area = { x:number, z:number, width:number, depth:number }
export const center:Area={x:0,z:0,width:1000,depth:1000}
export const west:Area={x:-1980,z:-2190,width:2280,depth:1140}
export const oldTownTile:Area={...center,width:1500,depth:1500}
export const westTile:Area={x:-1980,z:-2220,width:2880,depth:1800}

export function contains(area:Area,x:number,z:number,margin=0) {
  return Math.abs(x-area.x)<=area.width/2+margin && Math.abs(z-area.z)<=area.depth/2+margin
}
