import type { UV } from './build.ts'

const W = 2048, H = 1024
/** Rectangles of scripts/materiali/castello.mjs: x, y, width and height in pixels, then the part of the wall they show, from left to right as one faces it. */
const riquadri = {
  nord: [4, 4, 948, 528, .9, 24.6, -.6, 12.6],
  corte: [960, 4, 1038, 520, -22.6, 3.35, 0, 13],
  torre: [4, 540, 358, 480, -7.9, 1.05, -.9, 11.1],
  rudere: [370, 540, 1182, 438, 1.05, 20.75, -.1, 7.2],
  ottagonoE: [1560, 540, 212, 480, 0, 5.2, -1.6, 10.2],
  ottagonoSE: [1780, 540, 174, 480, 0, 4.28, -1.6, 10.2],
} as const
export type Riquadro = keyof typeof riquadri

/** Texture coordinates of a point of the wall in the sheet of the rectified fronts. */
export function sullaTavola(nome: Riquadro, [s, q]: UV): UV {
  const [x, y, w, h, s0, s1, y0, y1] = riquadri[nome], clamp = (t: number) => Math.min(1, Math.max(0, t))
  return [(x + clamp((s - s0) / (s1 - s0)) * w) / W, 1 - (y + (1 - clamp((q - y0) / (y1 - y0))) * h) / H]
}
