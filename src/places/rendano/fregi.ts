import * as THREE from 'three'
import { geometry, makeBatch, tri } from '../../buildings.ts'
import { localPhoto } from '../foto.ts'
import type { Frame, P2, P3 } from '../kit.ts'

/** Riquadri di scripts/materiali/centro.mjs. Le sagome escludono il cielo e seguono i rilievi. */
export function fregi(f: Frame) {
  const batch = makeBatch(), white = new THREE.Color()
  const origin = f.p2(0, 0), front = f.p2(1, 0)
  const normal: P3 = [front[0] - origin[0], 0, front[1] - origin[1]]
  const panel = (tile: number, s: number, y: number, w: number, h: number, depth: number, outline: P2[]) => {
    const xyz = outline.map(([u, v]) => f.p3(depth, y + v * h, s + (.5 - u) * w))
    const uv = outline.map(([u, v]): P2 => [(128 * (tile % 2) + 4 + 120 * u) / 256, (96 * (1 - (tile >> 1)) + 4 + 88 * v) / 192])
    for (let i = 2; i < outline.length; i++) {
      const corners = [0, i - 1, i]
      tri(batch, corners.map(j => xyz[j]), white, normal, corners.map(j => uv[j]))
    }
  }
  const circle = (count: number) => Array.from({ length: count }, (_, i): P2 => {
    const a = i * Math.PI * 2 / count
    return [.5 + .5 * Math.cos(a), .5 + .5 * Math.sin(a)]
  })
  panel(0, 0, 286.76, 4.42, 3.68, -.08, [[.1, .08], [.9, .08], ...circle(24).slice(0, 13).map(([u, v]): P2 => [.5 + (u - .5) * .8, .5 + (v - .5) * .84])])
  for (const s of [-6.1, 0, 6.1]) panel(1, s, 281.55, 2.95, 2.03, -.06, circle(24).map(([u, v]): P2 => [.5 + (u - .5) * .44, .765 + (v - .5) * .46]))
  const mesh = new THREE.Mesh(geometry([batch]), new THREE.MeshLambertMaterial({ map: localPhoto('rendano-fregi') }))
  mesh.receiveShadow = true
  return mesh
}
