import type { BuildingPart } from '../../buildings.ts'
import type { Ground, Obstacle } from '../../geo.ts'
import { lift, planeHeight, roofBreaks, roofTriangles, type Plane } from '../../roofs.ts'
import type { Kit, P2, P3 } from '../kit.ts'

/** Rear wings and courtyard buildings: outlines and roof planes measured on the LiDAR, with the walls and tiles of the palace. */
export function rear(k: Kit, ground: Ground, parts: BuildingPart[], obstacles: Obstacle[]) {
  for (const b of parts) {
    if (!b.roof) continue
    const [[x0, z0]] = b.ring
    const eave = Math.min(...b.ring.map(([x, z]) => lift(b.roof!, [x - x0, z - z0])))
    const planes = b.roof.map(([a, c, d]): Plane => [a, c, d - a * x0 - c * z0 - eave])
    const bottom = Math.min(...b.ring.map(([x, z]) => ground(x, z))) - 1.2
    const cw = b.ring.reduce((s, p, i) => { const q = b.ring[(i + 1) % b.ring.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0) > 0 ? 1 : -1
    b.ring.forEach((a, i) => {
      const c = b.ring[(i + 1) % b.ring.length], len = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (len < .5) return
      const out: P3 = [(c[1] - a[1]) * cw, 0, (a[0] - c[0]) * cw]
      const cuts = roofBreaks(a, c, planes), spot = (t: number): P2 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]
      for (let j = 0; j < cuts.length - 1; j++) {
        if (cuts[j + 1] - cuts[j] < 1e-3) continue
        const p = spot(cuts[j]), q = spot(cuts[j + 1])
        const yp = eave + lift(planes, spot(cuts[j] + (cuts[j + 1] - cuts[j]) * .001)), yq = eave + lift(planes, spot(cuts[j + 1] - (cuts[j + 1] - cuts[j]) * .001))
        k.face('cream', out, [p[0], bottom, p[1]], [q[0], bottom, q[1]], [q[0], yq, q[1]], [p[0], yp, p[1]])
      }
      const bays = Math.floor(len / 3.6)
      for (let n = 0; n < bays; n++) {
        const m = spot((n + .5) / bays), a2 = spot((n + .5) / bays - .55 / len), c2 = spot((n + .5) / bays + .55 / len)
        for (let y = ground(...m) + 1.3; y + 1.7 < eave + lift(planes, m) - .6; y += 3.5) k.panel('glass', a2, c2, y, y + 1.7, [out[0], out[2]], .07)
      }
    })
    let top = -Infinity
    for (const { plane, triangle } of roofTriangles(b.ring, b.holes ?? [], planes)) {
      const pts = triangle.map((p): P3 => [p[0], eave + planeHeight(plane, p), p[1]])
      top = Math.max(top, ...pts.map(p => p[1]))
      k.face('roof', [0, 1, 0], ...pts)
    }
    obstacles.push({ ring: b.ring, top: top + .3 })
  }
}
