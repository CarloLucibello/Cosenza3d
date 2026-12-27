import * as THREE from 'three'
import { Kit, type Frame, type P2, type P3 } from '../kit.ts'

// Shared pieces of the parish churches of the northern district.

/** Direction on the ground of the local step (du, dv). */
export const dir = (f: Frame, du: number, dv: number): P2 => {
  const [x, z] = f.p2(0, 0), [a, b] = f.p2(du, dv)
  return [a - x, b - z]
}

/** Solid between two quads listed in the same order, faces turned outwards. */
export function hull(kit: Kit, m: string, bottom: P3[], top: P3[]) {
  const mid = [...bottom, ...top].reduce((s, p) => s.map((v, i) => v + p[i] / 8) as P3, [0, 0, 0] as P3)
  const face = (q: P3[]) => kit.face(m, q.reduce((s, p) => s.map((v, i) => v + (p[i] - mid[i]) / 4) as P3, [0, 0, 0] as P3), ...q)
  face(bottom); face(top)
  for (let i = 0; i < 4; i++) face([bottom[i], bottom[(i + 1) % 4], top[(i + 1) % 4], top[i]])
}

/** Box with a section w x h from a to b. */
export function bar(kit: Kit, m: string, a: P3, b: P3, w: number, h = w) {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b)
  const matrix = new THREE.Matrix4().lookAt(p, q, new THREE.Vector3(0, 1, 0)).setPosition(p.clone().add(q).multiplyScalar(.5))
  kit.add(m, new THREE.BoxGeometry(w, h, p.distanceTo(q)), matrix)
}

export function column(kit: Kit, m: string, [x, z]: P2, y0: number, y1: number, r: number, segments = 8) {
  kit.add(m, new THREE.CylinderGeometry(r, r, y1 - y0, segments), new THREE.Matrix4().makeTranslation(x, (y0 + y1) / 2, z))
}

export const square = ([x, z]: P2, r: number): P2[] => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]
