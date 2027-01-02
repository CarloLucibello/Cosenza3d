// The edges of the city that a photograph can show: corners and eaves of the footprints, at the heights of the LiDAR, and what hides them.
import { ottica, parete } from './geometria.mjs'

const RAGGIO = 170 // metres around the camera
const SETTORI = 1440
const k = SETTORI / (2 * Math.PI)
// An edge through the back of the panorama can cross either end of the range of atan2.
const raggi = f => Float64Array.from({ length: 2 * SETTORI }, (_, i) => f((i - SETTORI + .5) / k))
const seno = raggi(Math.sin), coseno = raggi(Math.cos)

export const quotaTetto = (b, [x, z]) => b.roof ? Math.min(...b.roof.map(([a, c, d]) => a * (x - b.ring[0][0]) + c * (z - b.ring[0][1]) + d)) : undefined

/** Walls and corners of the buildings within `raggio` of a point. Heights are absolute. */
export function spigoli(edifici, ground, [cx, cz], raggio = RAGGIO + 130, conta = () => 1) {
  const muri = [], angoli = []
  for (const b of edifici) {
    const { ring } = b, n = ring.length
    if (n < 3 || !ring.some(([x, z]) => Math.hypot(x - cx, z - cz) < raggio)) continue
    const turn = Math.sign(ring.reduce((s, p, i) => { const q = ring[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1] }, 0)) || 1
    const mean = ring.reduce((s, p) => s + ground(...p), 0) / n
    const low = ring.map(p => ground(...p)), high = ring.map((p, i) => Math.max(low[i] + 2, quotaTetto(b, p) ?? mean + b.h))
    const lato = i => { const [a, c] = [ring[i], ring[(i + 1) % n]], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / l, (c[1] - a[1]) / l, l] }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [ux, uz, l] = lato(i), [vx, vz] = lato((i + n - 1) % n), bend = Math.abs(ux * vz - uz * vx), shared = !!b.party?.includes(i)
      if (l > .05) muri.push({ a: ring[i], b: ring[j], fuori: [uz * turn, -ux * turn], da: [low[i], low[j]], a_: [high[i], high[j]], comune: !!shared, id: b.id, peso: conta(b.id) })
      // Where two parts of one front meet at the same height there is nothing to see.
      const side = shared ? i : b.party?.includes((i + n - 1) % n) ? (i + n - 1) % n : -1, over = side < 0 ? null : b.over?.[b.party.indexOf(side)], flush = over != null && Math.abs(over - high[i]) < 1.5
      if (bend > .25 || side >= 0) angoli.push({ p: ring[i], da: low[i], a: high[i], peso: (flush ? .2 : 1) * conta(b.id) })
    }
  }
  return { muri, angoli }
}

/** Is a point inside one of the footprints? */
export const occupato = (edifici, [x, z]) => edifici.some(({ ring }) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > z) !== (ring[j][1] > z) && x < (ring[j][0] - ring[i][0]) * (z - ring[i][1]) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
  return hit
})

/** Slope of the hills beyond the houses, every degree around a point. */
export function colline(ground, [x, z], y) {
  return Float32Array.from({ length: 360 }, (_, i) => {
    const t = (i + .5) * Math.PI / 180, dx = Math.sin(t), dz = -Math.cos(t)
    let best = -.2
    for (let r = 160; r < 3200; r *= 1.06) best = Math.max(best, (ground(x + dx * r, z + dz * r) + 2 - y) / r)
    return best
  })
}

function intersezioni({ muri }, [x, y, z], bins) {
  const davanti = Array(SETTORI).fill(null), vicino = new Float32Array(SETTORI).fill(1e9)
  for (const m of muri) {
    const ax = m.a[0] - x, az = m.a[1] - z, bx = m.b[0] - x, bz = m.b[1] - z
    if (Math.min(ax * ax + az * az, bx * bx + bz * bz) > (RAGGIO + 110) ** 2) continue
    const t0 = Math.atan2(ax, -az), t1 = Math.atan2(bx, -bz)
    let d = t1 - t0
    if (d > Math.PI) d -= 2 * Math.PI
    if (d < -Math.PI) d += 2 * Math.PI
    const from = d >= 0 ? t0 : t0 + d, n0 = Math.ceil(from * k - .5), n1 = Math.floor((from + Math.abs(d)) * k - .5)
    const ex = bx - ax, ez = bz - az, incrocio = ax * ez - az * ex
    for (let n = n0; n <= n1; n++) {
      const dx = seno[n + SETTORI], dz = -coseno[n + SETTORI], det = dx * ez - dz * ex
      if (Math.abs(det) < 1e-9) continue
      const r = incrocio / det
      if (!(r > .3)) continue
      const at = (n + SETTORI) % SETTORI
      if (r < vicino[at]) { vicino[at] = r; davanti[at] = m.id }
      if (bins) {
        const u = (ax * dz - az * dx) / det
        bins[at].push(r, (m.a_[0] + (m.a_[1] - m.a_[0]) * Math.max(0, Math.min(1, u)) - y) / r)
      }
    }
  }
  return davanti
}

/** Nearest building in plan, every quarter degree. */
export const edificiDavanti = (modello, camera) => intersezioni(modello, camera)

/** What a point sees: pieces of edge, eight numbers each (two ends relative to the camera, a weight and the number of the edge), the slope of the skyline and the
 *  nearest building every quarter of a degree. */
export function visibili(modello, camera, monti) {
  const { muri, angoli } = modello, [x, y, z] = camera
  const bins = Array.from({ length: SETTORI }, () => []), davanti = intersezioni(modello, camera, bins)
  const libero = (px, py, pz) => {
    const r = Math.hypot(px, pz), list = bins[((Math.floor(Math.atan2(px, -pz) * k) % SETTORI) + SETTORI) % SETTORI], slope = (py - .25) / r
    for (let i = 0; i < list.length; i += 2) if (list[i] < r - 1.2 && list[i + 1] > slope) return false
    return true
  }
  const out = []
  let numero = 0
  const pezzi = (a, b, peso) => {
    numero++
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), near = Math.max(4, Math.min(Math.hypot(a[0], a[2]), Math.hypot(b[0], b[2]))), n = Math.max(1, Math.min(24, Math.ceil(l / Math.max(.9, near * .035))))
    let [x, y, z] = a
    for (let i = 1; i <= n; i++) {
      const u = a[0] + (b[0] - a[0]) * i / n, v = a[1] + (b[1] - a[1]) * i / n, w = a[2] + (b[2] - a[2]) * i / n
      if (libero((x + u) / 2, (y + v) / 2, (z + w) / 2)) out.push(x, y, z, u, v, w, peso, numero)
      x = u
      y = v
      z = w
    }
  }
  for (const { p: [px, pz], da, a, peso } of angoli) {
    const dx = px - x, dz = pz - z
    if (dx * dx + dz * dz < RAGGIO ** 2) pezzi([dx, da + 1 - y, dz], [dx, a - y, dz], peso)
  }
  for (const m of muri) {
    if (m.comune) continue
    const o = .4, a = [m.a[0] + m.fuori[0] * o - x, m.a_[0] - .15 - y, m.a[1] + m.fuori[1] * o - z], b = [m.b[0] + m.fuori[0] * o - x, m.a_[1] - .15 - y, m.b[1] + m.fuori[1] * o - z]
    // Eaves of the walls turned away from the camera are behind the house.
    if (a[0] * m.fuori[0] + a[2] * m.fuori[1] >= 0 || Math.min(Math.hypot(a[0], a[2]), Math.hypot(b[0], b[2])) > RAGGIO) continue
    pezzi(a, b, m.peso)
  }
  const profilo = Float32Array.from(bins, (list, n) => {
    let best = monti ? monti[Math.floor(n * 360 / SETTORI)] : -.2
    for (let i = 1; i < list.length; i += 2) if (list[i] > best) best = list[i]
    return best
  })
  return { pezzi: Float32Array.from(out), profilo, davanti }
}

/** A side of a footprint as the wall of a record: left to right from the street, from the pavement to the eaves. */
export function muroDi(b, i, ground) {
  const { ring } = b, n = ring.length, p = ring[i], q = ring[(i + 1) % n]
  const turn = Math.sign(ring.reduce((s, a, k) => { const c = ring[(k + 1) % n]; return s + a[0] * c[1] - c[0] * a[1] }, 0)), fuori = [(q[1] - p[1]) * turn, -(q[0] - p[0]) * turn]
  const [da, a] = (q[0] - p[0]) * fuori[1] - (q[1] - p[1]) * fuori[0] > 0 ? [p, q] : [q, p]
  const tetto = p => b.roof ? quotaTetto(b, p) : ring.reduce((s, r) => s + ground(...r), 0) / n + b.h
  const round = v => +v.toFixed(2)
  return { da, a, basso: round(Math.min(ground(...p), ground(...q))), alto: round((tetto(p) + tetto(q)) / 2) }
}

/** The side of these footprints that fills most of the frame, seen from in front. */
export function latoInquadrato(edifici, camera, size, ground) {
  let best = null
  for (const b of edifici) b.ring.forEach((_, i) => {
    if (b.party?.includes(i)) return
    const muro = muroDi(b, i, ground), { lunghezza, punto, coordinate } = parete(muro), view = ottica(camera, size)
    const front = coordinate(camera.pose), slant = Math.hypot(front.s - Math.max(0, Math.min(lunghezza, front.s)), front.out)
    if (lunghezza < 5 || front.out < 1 || front.out / slant < .25) return
    let seen = 0
    for (let k = 0; k < 20; k++) for (const g of [.3, .8]) { const p = view.pixel(punto([(k + .5) / 20 * lunghezza, muro.basso + g * (muro.alto - muro.basso)])); if (p && p[0] > 0 && p[0] < size[0] && p[1] > 0 && p[1] < size[1]) seen++ }
    const area = seen / 40 * lunghezza * (muro.alto - muro.basso) * front.out / slant ** 3
    if (!best || area > best.area) best = { sagoma: b.id, lato: i, muro, area }
  })
  return best
}
