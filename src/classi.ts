import { classTile, contains, type Area } from './areas.ts'

/** What covers the ground, as written by scripts/suolo-classi.py. 'ignoto' is inside a building footprint. */
export const groundKinds=['ignoto','asfalto','lastre','cemento','ghiaia','terra','erba','incolto'] as const
export type GroundKind=typeof groundKinds[number]

/**
 * The raster of the classes: one byte per square of `step` metres, rows from north to south, from the north-west corner of a sheet.
 * Bits 3 to 6 hold the distance from the nearest wall. Codes 9–12 also mark woodland. Bit 7 marks sports turf.
 */
export const gridOf=({x,z,width,depth}:Area)=>({
  step:2, west:x-width/2, north:z-depth/2, columns:Math.ceil(width/2), rows:Math.ceil(depth/2)
})
export const classGrid=gridOf(classTile)
export type GroundSheet={tile:Area,classes?:Uint8Array}

/** Match the order of the terrain meshes: original tiles first, then the last of the extensions at this point. */
export function extraByte(sheets:GroundSheet[],x:number,z:number) {
  for (let k=sheets.length-1;k>=0;k--) {
    const {tile,classes}=sheets[k]
    if (!classes || !contains(tile,x,z)) continue
    if (contains(classTile,x,z)) return
    const {west,north,step,columns,rows}=gridOf(tile)
    const i=Math.min(columns-1,Math.floor((x-west)/step)), j=Math.min(rows-1,Math.floor((z-north)/step))
    return classes[i+columns*j]
  }
}

/** Reads the raster at a point, in metres. */
export function groundReader(classes:Uint8Array,sheets:GroundSheet[]=[]) {
  const {step,west,north,columns,rows}=classGrid
  return (x:number,z:number):GroundKind=>{
    const value=extraByte(sheets,x,z)
    if (value!==undefined) return groundKinds[value&7]
    const i=Math.floor((x-west)/step), j=Math.floor((z-north)/step)
    return i<0 || j<0 || i>=columns || j>=rows ? 'ignoto' : groundKinds[classes[i+columns*j]&7] ?? 'ignoto'
  }
}

export const woodlandWallOffset=4, woodlandWallStart=5+woodlandWallOffset
const wallCode=(byte:number)=>(byte>>3)&15
export const isWoodland=(byte:number)=>wallCode(byte)>=woodlandWallStart

/** Signed distance in metres from the wall of the nearest house (negative inside), read from the byte of a square. */
export const wallDistance=(byte:number)=>{
  const code=wallCode(byte), v=code>=woodlandWallStart ? code-woodlandWallOffset : code
  return v<=4 ? -(.2+.4*(4-v)) : (v-5)*.25
}
