import { smooth } from '../numeri.ts'

const cos = Math.cos(11 * Math.PI / 180), sin = Math.sin(11 * Math.PI / 180), base = 384
const local = (x: number, z: number) => [(x + 78.62) * cos - (z - 346.31) * sin, (x + 78.62) * sin + (z - 346.31) * cos]
const along = (table: readonly (readonly number[])[], z: number, k: number) => {
  const i = Math.max(1, Math.min(table.length - 1, table.findIndex(([q]) => q > z) + table.length * Number(z >= table.at(-1)![0]))), p = table[i - 1], q = table[i]
  return p[k] + (q[k] - p[k]) * Math.min(1, Math.max(0, (z - p[0]) / (q[0] - p[0])))
}

/** Last stretch of the road: z, centre of the carriageway, height of the LiDAR, from the courtyard. */
export const asse = [[-86, -5.6, -9.9], [-82, -5, -9.7], [-80, -4.6, -9.5], [-78, -4.3, -9.1], [-76, -4.05, -8.7], [-74, -3.98, -8.2], [-72, -4.02, -7.8], [-70, -4.14, -7.2], [-68, -4.29, -6.55], [-66, -4.44, -6.05], [-64, -4.6, -5.5], [-62, -4.75, -5.05], [-60, -4.9, -4.6], [-58, -5.05, -4], [-56, -5.2, -3.8], [-54.5, -5.3, -3.75]] as const
export const half = 4.6
export const carreggiata = (z: number) => ({ x: along(asse, z, 1), y: along(asse, z, 2) })
/** Ditch in front of the portico: z and height. The rocks at the foot of the wall are part of the model. */
const fossato = [[-48.6, -3.4], [-46.5, -3.9], [-41, -4.1], [-39, -4], [-35.4, -3.3]] as const

/**
 * Three places where the survey of 2008 is no longer true, or too coarse. The ditch: the footbridge replaced an earth ramp, and
 * the photographs show it dug again, as deep as on either side. The road, level across. The lawn, flat up to its curb.
 */
const luoghi: { peso: (x: number, z: number) => number, quota: (z: number) => number }[] = [
  { peso: (x, z) => Math.min((x + 14.5) / 2.5, (-1.5 - x) / 2.5, (z + 49.8) / 1.5, (-34.6 - z) / .8), quota: z => along(fossato, z, 1) },
  { peso: (x, z) => Math.min((half + 1.8 - Math.abs(x - carreggiata(z).x)) / 1.5, (z + 87) / 1.5, (-53.5 - z) / 1.5), quota: z => carreggiata(z).y - .12 },
  { peso: (x, z) => Math.min((x + 15.4) / .4, (3.5 - x) / .4, (z + 13) / .4, (18.6 - z) / .4), quota: () => -.05 },
]

export function castleGround(x: number, z: number, terrain: number): number {
  if (x < -130 || x > -60 || z < 250 || z > 372) return terrain
  const [a, b] = local(x, z)
  for (const { peso, quota } of luoghi) {
    const t = peso(a, b)
    if (t > 0) return terrain + (Math.min(terrain, base + quota(b)) - terrain) * smooth(t)
  }
  return terrain
}
export const besideCastle = (x: number, z: number) => {
  if (x < -130 || x > -60 || z < 250 || z > 372) return false
  const [a, b] = local(x, z)
  return luoghi.some(({ peso }) => peso(a, b) > 0)
}
