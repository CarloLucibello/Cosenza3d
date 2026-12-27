export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))

export type Grid = { x: number, z: number, cols: number, rows: number, step: number }

export function sampleGrid(data: Float32Array, {x: x0, z: z0, cols: size, rows, step}: Grid): (x: number, z: number) => number {
  return (x,z) => {
    const u = clamp((x-x0) / step, 0, size-1)
    const v = clamp((z-z0) / step, 0, rows-1)
    const column = Math.min(Math.floor(u),size-2), row = Math.min(Math.floor(v),rows-2)
    const i = row * size + column, tx = u-column, tz = v-row
    // Same diagonal as the triangles of the terrain.
    if (tx + tz <= 1) return data[i] * (1-tx-tz) + data[i+1]*tx + data[i+size]*tz
    return data[i+size+1]*(tx+tz-1) + data[i+1]*(1-tz) + data[i+size]*(1-tx)
  }
}
