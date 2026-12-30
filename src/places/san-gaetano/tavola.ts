import * as THREE from 'three'
import { localPhoto } from '../foto.ts'
import { paint } from '../kit.ts'
import type { Face } from './muro.ts'

const W = 1024, H = 488
/** Rectangles of scripts/materiali/gaetano.mjs: x, y, width and height in pixels, then the part of the wall they show. */
const riquadri = {
  portale: [2, 2, 348, 422, -2.61, 2.19, 243.98, 249.8],
  cornice: [2, 430, 348, 54, -2.36, 2.2, 249.76, 250.36],
  porta: [356, 2, 148, 290, -1.34, 1.14, 244.1, 248.95],
  mosaico: [356, 298, 148, 162, -1.03, .87, 250.4, 252.55],
  scrostato: [510, 2, 510, 266, -2.82, 2.82, 241.2, 244.15],
  cartello: [512, 274, 128, 84, -.31, .31, 245.14, 245.56],
} as const
export type Riquadro = keyof typeof riquadri

/** The photographs are for computers. Phones keep the average colour of each piece. */
export function materiali(mobile: boolean): Record<Riquadro, THREE.Material> {
  const media: Record<Riquadro, THREE.Material> = {
    portale: paint(0xcfc4b6, 'smooth'), cornice: paint(0xb9a596, 'smooth'), porta: paint(0x3a2b27, 'smooth'),
    mosaico: paint(0x9c8f86, 'smooth'), scrostato: paint(0x97938c), cartello: paint(0x2f5b3c, 'smooth'),
  }
  if (mobile) return media
  const foto = new THREE.MeshLambertMaterial({ map: localPhoto('gaetano') })
  return { portale: foto, cornice: foto, porta: foto, mosaico: foto, scrostato: foto, cartello: foto }
}

/** Puts on a mesh the part of the photograph that shows it. `specchio` turns it left to right. */
export function stendi(mesh: THREE.Mesh, nome: Riquadro, f: Face, specchio = false) {
  const [x, y, w, h, x0, x1, y0, y1] = riquadri[nome], [ox, oz] = f.at(0), [ex, ez] = f.at(1), p = mesh.geometry.getAttribute('position')
  const uv = new Float32Array(p.count * 2), clamp = (t: number) => Math.min(1, Math.max(0, t))
  for (let i = 0; i < p.count; i++) {
    const s = (p.getX(i) - ox) * (ex - ox) + (p.getZ(i) - oz) * (ez - oz), u = clamp(((specchio ? -s : s) - x0) / (x1 - x0)), v = clamp((p.getY(i) - y0) / (y1 - y0))
    uv[2 * i] = (x + u * w) / W
    uv[2 * i + 1] = 1 - (y + (1 - v) * h) / H
  }
  mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}
