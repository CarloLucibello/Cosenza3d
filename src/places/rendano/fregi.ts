import * as THREE from 'three'
import { geometry, makeBatch, tri } from '../../buildings.ts'
import { localPhoto } from '../foto.ts'
import type { Frame, P2, P3 } from '../kit.ts'

/** Riquadri di scripts/materiali/centro.mjs. Le sagome escludono il cielo e seguono i rilievi. */
export function fregi(f: Frame, quota: (h: number) => number) {
  const batch = makeBatch(), white = new THREE.Color()
  const origin = f.p2(0, 0), front = f.p2(1, 0)
  const normal: P3 = [front[0] - origin[0], 0, front[1] - origin[1]]
  const panel = (tile: number, s: number, y: number, w: number, h: number, depth: number, outline: P2[]) => {
    const xyz = outline.map(([u, v]) => f.p3(depth, quota(y + v * h), s + (.5 - u) * w))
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
  panel(0, 0, 18.18, 4.65, 3.28, .24, [[0, 0], [1, 0], ...circle(24).slice(0, 13)])
  for (const sign of [-1, 1]) {
    panel(3, sign * 3.23, 18.4, 1.36, .86, .14, [[0, 0], [1, 0], [1, 1], [0, 1]])
    for (let i = 0; i < 5; i++) panel(2, sign * (4.72 + i * 1.04), 18.34, .94, .78, .115, circle(16))
  }
  for (const s of [-6.1, 0, 6.1]) {
    panel(1, s, 14.37, 2.92, 1.25, .16, [[0, 0], [1, 0], [1, 1], [0, 1]])
  }
  const mesh = new THREE.Mesh(geometry([batch]), new THREE.MeshLambertMaterial({ map: localPhoto('rendano-fregi') }))
  mesh.receiveShadow = true
  return mesh
}
