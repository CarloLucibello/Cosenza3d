import { cityTile } from './areas.ts'

/** What covers the ground, as written by scripts/suolo-classi.py. 'ignoto' keeps the orthophoto. */
export const groundKinds=['ignoto','asfalto','lastre','cemento','ghiaia','terra','erba','incolto'] as const
export type GroundKind=typeof groundKinds[number]

/** The raster of the classes: one byte per square of `step` metres, rows from north to south, from the north-west corner of `cityTile`. */
export const classGrid={
  step:2, west:cityTile.x-cityTile.width/2, north:cityTile.z-cityTile.depth/2,
  columns:Math.ceil(cityTile.width/2), rows:Math.ceil(cityTile.depth/2)
}

/** Reads the raster at a point, in metres. */
export function groundReader(classes:Uint8Array) {
  const {step,west,north,columns,rows}=classGrid
  return (x:number,z:number):GroundKind=>{
    const i=Math.floor((x-west)/step), j=Math.floor((z-north)/step)
    return i<0 || j<0 || i>=columns || j>=rows ? 'ignoto' : groundKinds[classes[i+columns*j]&7] ?? 'ignoto'
  }
}
