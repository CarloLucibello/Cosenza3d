import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import { frame, type Kit, type Frame, type P2 } from '../kit.ts'

export function monuments(k: Kit, ground: Ground, obstacles: Obstacle[]) {
  const base = (x: number, z: number) => ground(x, z) - 1
  const circle = (x: number, z: number, r: number, n = 8): P2[] =>
    Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * (i + 0.5) / n; return [x + r * Math.cos(a), z + r * Math.sin(a)] })
  const box = (m: string, f: Frame, u: number, v: number, du: number, dv: number, y0: number, y1: number) => {
    const r = f.rect(u - du / 2, u + du / 2, v - dv / 2, v + dv / 2)
    k.walls(m, r, y0, y1); k.cap(m, r, y1); k.cap(m, r, y0, [], true)
  }
  // Rounded limb or torso between two points of the local frame.
  const limb = (m: string, f: Frame, a: [number, number, number], b: [number, number, number], r0: number, r1 = r0) => {
    const p = new THREE.Vector3(...f.p3(...a)), q = new THREE.Vector3(...f.p3(...b)), d = q.clone().sub(p)
    const g = new THREE.CylinderGeometry(r1, r0, d.length(), 7)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
    k.add(m, g.translate(...p.add(q).multiplyScalar(0.5).toArray()))
  }
  const ball = (m: string, f: Frame, a: [number, number, number], r: number) => k.add(m, new THREE.SphereGeometry(r, 8, 6).translate(...f.p3(...a)))

  // Low round bed that follows the slope of the square.
  const kerb = (x: number, z: number, r: number) => {
    const ring = circle(x, z, r, 16), top = (px: number, pz: number) => ground(px, pz) + 0.35
    k.walls('stone', ring, base, top)
    ring.forEach((a, i) => { const b = ring[(i + 1) % 16]; k.face('stone', [0, 1, 0], [a[0], top(...a), a[1]], [b[0], top(...b), b[1]], [x, top(x, z), z]) })
  }

  // Bernardino Telesio: seated bronze on a granite pedestal and square steps, facing north-east.
  {
    const x = 280.7, z = 325.1, f = frame(x, z, 52), square = f.rect(-3, 3, -3, 3).map(p => ground(...p))
    kerb(x, z, 4.7)
    let y = Math.max(...square) + 0.1
    box('stone', f, 0, 0, 6, 6, Math.min(...square) - 1, y)
    for (const s of [5, 4]) { box('stone', f, 0, 0, s, s, y, y + 0.35); y += 0.35 }
    box('stone', f, 0, 0, 2.9, 2.6, y, y + 0.5); box('stone', f, 0, 0, 2.4, 2.1, y + 0.5, y + 2.8); box('stone', f, 0, 0, 2.8, 2.5, y + 2.8, y + 3.15)
    box('bronze', f, 1.21, 0, 0.05, 1.4, y + 1.1, y + 2.1)
    y += 3.15
    box('bronze', f, -0.25, 0, 1.4, 1.5, y, y + 0.25); box('bronze', f, -0.55, 0, 0.7, 1.2, y + 0.25, y + 1.15); box('bronze', f, -0.95, 0, 0.2, 1.3, y + 1.15, y + 2.1)
    limb('bronze', f, [-0.45, y + 1.1, 0], [-0.3, y + 2.3, 0], 0.55, 0.4)
    for (const v of [-0.33, 0.33]) {
      limb('bronze', f, [-0.3, y + 1.25, v], [0.5, y + 1.25, v], 0.3, 0.24)
      limb('bronze', f, [0.5, y + 1.3, v], [0.65, y + 0.2, v], 0.3, 0.2)
      limb('bronze', f, [-0.3, y + 2.1, v * 1.6], [0.25, y + 1.6, v * 1.3], 0.19, 0.13)
    }
    box('bronze', f, 0.45, 0, 0.45, 0.75, y + 1.55, y + 1.68)
    ball('bronze', f, [-0.2, y + 2.65, 0], 0.34)
    obstacles.push({ ring: circle(x, z, 4.9, 16), top: y + 3 })
  }

  // Monument to Italy, for the 1844 Bandiera expedition: white marble, woman holding a flag, iron railing.
  {
    const x = 296.2, z = 348.2, f = frame(x, z, 52), top = Math.max(...circle(x, z, 3.3).map(p => ground(...p))) + 0.15
    k.prism('stone', circle(x, z, 3.3), base, top)
    for (let i = 0; i < 12; i++) {
      const a = circle(x, z, 3.1, 6)[i % 6], b = circle(x, z, 3.1, 6)[(i + 1) % 6], t = i < 6 ? 0 : 0.5
      const px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t
      box('slate', frame(px, pz, 0), 0, 0, 0.12, 0.12, top, top + 1.1)
    }
    const rail = circle(x, z, 3.1, 6)
    rail.forEach((a, i) => {
      const b = rail[(i + 1) % 6]
      k.add('slate', new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(a[0], top + 1.05, a[1]), new THREE.Vector3(b[0], top + 1.05, b[1])), 1, 0.07, 4))
    })
    let y = top
    for (const r of [2.3, 1.85, 1.4]) { k.prism('stone', circle(x, z, r), y - 0.05, y + 0.3); y += 0.3 }
    box('marble', f, 0, 0, 1.7, 1.7, y, y + 0.4); box('marble', f, 0, 0, 1.35, 1.35, y + 0.4, y + 2.6); box('marble', f, 0, 0, 1.6, 1.6, y + 2.6, y + 2.85)
    box('marble', f, 0, 0, 0.9, 0.9, y + 2.85, y + 3.7)
    y += 3.7
    limb('marble', f, [0, y, 0], [0, y + 1.45, 0], 0.55, 0.28)
    limb('marble', f, [0, y + 1.3, 0], [0, y + 1.95, 0], 0.3, 0.26)
    ball('marble', f, [0, y + 2.25, 0], 0.26)
    limb('marble', f, [0, y + 1.8, -0.25], [0.35, y + 2.1, -0.6], 0.12)
    limb('slate', f, [0.35, y + 0.4, -0.6], [0.35, y + 3.3, -0.6], 0.06)
    limb('marble', f, [0.3, y + 3.2, -0.6], [0.05, y + 1.9, -0.75], 0.08, 0.28)
    obstacles.push({ ring: circle(x, z, 3.6), top: y + 3.35 })
  }
}
