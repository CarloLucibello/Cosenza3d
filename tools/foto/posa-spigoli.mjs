// Finds the camera of a photograph from its straight edges and those of the city, with no point clicked. Pure functions.
import { applica, inversa, omografiaDaPosa, ottica, parete } from './geometria.mjs'
import { colline, occupato, spigoli, visibili } from './spigoli.mjs'

const rad = Math.PI / 180, CANALI = 12, LATO = 300
const FOCALI = [24, 31, 38, 45, 52, 59, 66, 73]
// How far the compass and the tilt of a phone are usually off, in degrees, and how far from the compass to look.
const BUSSOLA = 12, GRAVITA = 1.8, VENTAGLIO = 24, SMENTITA = 2.5

/** One score per orientation and pixel: how much more likely an edge of the city is to fall there than anywhere else in this photo. */
function mappa(segmenti, [w, h], lato, sigma) {
  const k = lato / Math.max(w, h), W = Math.ceil(w * k), H = Math.ceil(h * k), out = new Float32Array(CANALI * W * H), far = 6 * sigma
  for (let c = 0; c < CANALI; c++) {
    const d = new Float32Array(W * H).fill(1e6), centre = c * Math.PI / CANALI
    for (const [x0, y0, x1, y1] of segmenti) {
      let turn = Math.abs(Math.atan2(y1 - y0, x1 - x0) - centre) % Math.PI
      turn = Math.min(turn, Math.PI - turn)
      if (turn > 13 * rad) continue
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * k) + 1
      for (let i = 0; i <= n; i++) {
        const u = Math.floor((x0 + (x1 - x0) * i / n) * k), v = Math.floor((y0 + (y1 - y0) * i / n) * k)
        if (u >= 0 && v >= 0 && u < W && v < H) d[v * W + u] = 0
      }
    }
    for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
      const i = v * W + u
      if (u) d[i] = Math.min(d[i], d[i - 1] + 1)
      if (v) { d[i] = Math.min(d[i], d[i - W] + 1); if (u) d[i] = Math.min(d[i], d[i - W - 1] + 1.41); if (u < W - 1) d[i] = Math.min(d[i], d[i - W + 1] + 1.41) }
    }
    for (let v = H - 1; v >= 0; v--) for (let u = W - 1; u >= 0; u--) {
      const i = v * W + u
      if (u < W - 1) d[i] = Math.min(d[i], d[i + 1] + 1)
      if (v < H - 1) { d[i] = Math.min(d[i], d[i + W] + 1); if (u < W - 1) d[i] = Math.min(d[i], d[i + W + 1] + 1.41); if (u) d[i] = Math.min(d[i], d[i + W - 1] + 1.41) }
    }
    // Match: half of the edges are really drawn in the photo, within `sigma`. Otherwise the distance is that of a random pixel.
    const bins = Math.ceil(far) + 1, chance = new Float64Array(bins).fill(1e-4)
    for (const v of d) chance[Math.min(bins - 1, Math.floor(v))]++
    const total = chance.reduce((a, b) => a + b), match = Array.from({ length: bins }, (_, i) => Math.exp(-i / sigma)), sum = match.reduce((a, b) => a + b)
    const score = match.map((m, i) => Math.log(.5 + .5 * (m / sum) / (chance[i] / total)))
    // Among windows there is always a line at hand: only what stands out from the surroundings counts.
    const sum2 = new Float64Array((W + 1) * (H + 1)), R = Math.round(lato * .07)
    for (let v = 0; v < H; v++) for (let u = 0, row = 0; u < W; u++) { row += score[Math.min(bins - 1, Math.floor(d[v * W + u]))]; sum2[(v + 1) * (W + 1) + u + 1] = sum2[v * (W + 1) + u + 1] + row }
    for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
      const a = Math.max(0, u - R), b = Math.min(W, u + R + 1), e = Math.max(0, v - R), f = Math.min(H, v + R + 1)
      const mean = (sum2[f * (W + 1) + b] - sum2[e * (W + 1) + b] - sum2[f * (W + 1) + a] + sum2[e * (W + 1) + a]) / ((b - a) * (f - e))
      out[c * W * H + v * W + u] = score[Math.min(bins - 1, Math.floor(d[v * W + u]))] - Math.max(0, mean)
    }
  }
  return { out, W, H, k }
}

/** Pitch and roll that make the nearly vertical edges of the photo vertical, for a given lens. */
export function verticali(segmenti, [w, h], fov) {
  const f = h / 2 / Math.tan(fov * rad / 2)
  const list = segmenti.map(([x0, y0, x1, y1]) => {
    const p = [(x0 - w / 2) / f, -(y0 - h / 2) / f, -1], q = [(x1 - w / 2) / f, -(y1 - h / 2) / f, -1]
    const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(...n)
    return { n: n.map(v => v / l), l: Math.hypot(x1 - x0, y1 - y0) / Math.max(w, h) }
  })
  let best = null
  for (const start of [-24, -12, 0, 12, 24, 36]) for (const lean of [-3, 3]) {
    let inc = start * rad, roll = lean * rad
    for (const limit of [9, 6, 4, 2.5, 1.5, 1.5, 1.5]) {
      // up = (sin roll · cos inc, cos roll · cos inc, −sin inc) in the axes of the camera
      const up = (i, r) => [Math.sin(r) * Math.cos(i), Math.cos(r) * Math.cos(i), -Math.sin(i)]
      const e = 1e-4, u = up(inc, roll), a = up(inc + e, roll), b = up(inc, roll + e), s = Math.sin(limit * rad)
      let A = 1e-4, B = 0, C = 1e-4, D = 0, E = 0
      for (const { n, l } of list) {
        const r = n[0] * u[0] + n[1] * u[1] + n[2] * u[2]
        if (Math.abs(r) > s) continue
        const da = (n[0] * a[0] + n[1] * a[1] + n[2] * a[2] - r) / e, db = (n[0] * b[0] + n[1] * b[1] + n[2] * b[2] - r) / e
        A += l * da * da; B += l * da * db; C += l * db * db; D -= l * da * r; E -= l * db * r
      }
      const det = A * C - B * B
      inc += Math.max(-.2, Math.min(.2, (D * C - B * E) / det)); roll += Math.max(-.1, Math.min(.1, (A * E - B * D) / det))
    }
    if (Math.abs(roll) > 9 * rad || Math.abs(inc) > 50 * rad) continue
    const u = [Math.sin(roll) * Math.cos(inc), Math.cos(roll) * Math.cos(inc), -Math.sin(inc)]
    const support = list.reduce((s, { n, l }) => s + (Math.abs(n[0] * u[0] + n[1] * u[1] + n[2] * u[2]) < 1.2 * rad ? l : 0), 0) * Math.exp(-((roll / (4 * rad)) ** 2) / 2)
    if (!best || support > best.support) best = { inclinazione: inc / rad, roll: roll / rad, support }
  }
  return best
}

function valuta(pezzi, camera, size, { out, W, H, k }) {
  const { pose: [, , , azimut, inclinazione], roll, fov } = camera, [w, h] = size
  const [ay, ax, az] = [-azimut, inclinazione, roll].map(v => v * rad), [a, b, c, d, e, f] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
  const F = h / 2 / Math.tan(fov * rad / 2) * k, cu = w / 2 * k, cv = h / 2 * k, N = W * H
  const r0 = (c * e + d * f * b) * F, r1 = a * f * F, r2 = (c * f * b - d * e) * F, u0 = (d * e * b - c * f) * F, u1 = a * e * F, u2 = (d * f + c * e * b) * F, b0 = -a * d, b1 = b, b2 = -a * c
  // An edge is one coincidence, however long: its pieces are averaged, and a short one counts less. Distant corners that crowd in one
  // place are one coincidence too.
  const posti = new Map()
  let edge = -1, sum = 0, length = 0, weight = 0, tall = false
  const place = [0, 0]
  const chiudi = () => {
    if (length) {
      const share = Math.min(1, length / Math.max(W, H) / .06) * weight, key = tall ? Math.floor(place[0] / length / W * 70) : 1000 + Math.floor(place[0] / length / W * 24) * 100 + Math.floor(place[1] / length / H * 40), old = posti.get(key)
      if (old) { old[0] += sum / length * share; old[1] += share } else posti.set(key, [sum / length * share, share])
    }
    sum = length = place[0] = place[1] = 0
  }
  for (let i = 0; i < pezzi.length; i += 8) {
    if (pezzi[i + 7] !== edge) { chiudi(); edge = pezzi[i + 7]; weight = pezzi[i + 6]; tall = pezzi[i] === pezzi[i + 3] && pezzi[i + 2] === pezzi[i + 5] }
    const [x, y, z, X, Y, Z] = [pezzi[i], pezzi[i + 1], pezzi[i + 2], pezzi[i + 3], pezzi[i + 4], pezzi[i + 5]]
    const p = b0 * x + b1 * y + b2 * z, q = b0 * X + b1 * Y + b2 * Z
    if (p < .5 || q < .5) continue
    const s = (r0 * x + r1 * y + r2 * z) / p + cu, t = cv - (u0 * x + u1 * y + u2 * z) / p, S = (r0 * X + r1 * Y + r2 * Z) / q + cu, T = cv - (u0 * X + u1 * Y + u2 * Z) / q
    const mu = (s + S) / 2, mv = (t + T) / 2
    if (!(mu >= 0 && mv >= 0 && mu < W && mv < H)) continue
    const l = Math.min(20, Math.hypot(S - s, T - t))
    let turn = Math.atan2(T - t, S - s)
    if (turn < 0) turn += Math.PI
    sum += l * out[(Math.round(turn * CANALI / Math.PI) % CANALI) * N + Math.floor(mv) * W + Math.floor(mu)]
    length += l
    place[0] += mu * l
    place[1] += mv * l
  }
  chiudi()
  let total = 0
  for (const [v, share] of posti.values()) total += v / share * Math.min(2, share)
  return [total, posti.size]
}

/**
 * How well the skyline of the model follows the lower edge of the sky. A house of the model against the sky of the photo is nearly
 * impossible; the photo above the model may be a tree, a lamp post or a taller house.
 */
export function cielo(profilo, camera, [w, h], { y: bordo, albero }) {
  const { pose: [, , , azimut, inclinazione], roll, fov } = camera, [ay, ax, az] = [-azimut, inclinazione, roll].map(v => v * rad), [a, b, c, d, e, f] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
  const F = h / 2 / Math.tan(fov * rad / 2), n = profilo.length, cols = bordo.length, sigma = .016 * h
  const half = Math.atan(Math.tan(fov * rad / 2) * w / h) * 1.5 + .1, from = Math.floor((azimut * rad - half) * n / (2 * Math.PI)), to = Math.ceil((azimut * rad + half) * n / (2 * Math.PI))
  let total = 0, seen = 0, last = -1
  for (let i = from; i <= to; i += 2) {
    const k = ((i % n) + n) % n, t = (i + .5) * 2 * Math.PI / n, x = Math.sin(t), z = -Math.cos(t), y = b < 0 ? Math.min(profilo[k], (a - .08) / -b) : profilo[k]
    const depth = -(a * d * x - b * y + a * c * z)
    if (depth < .05) continue
    const u = ((c * e + d * f * b) * x + a * f * y + (c * f * b - d * e) * z) * F / depth + w / 2, j = Math.floor(u / w * cols)
    if (j < 0 || j >= cols || j === last) continue
    last = j
    const raw = Math.max(0, Math.min(h, h / 2 - ((d * e * b - c * f) * x + a * e * y + (d * f + c * e * b) * z) * F / depth))
    // A strip of sky a few pixels high at the top of the frame is as good as none.
    const v = raw < .015 * h ? 0 : raw, edge = bordo[j] < .015 * h ? 0 : bordo[j], gap = v - edge // positive: the photo shows something above the model
    seen++
    if (v === 0 && edge === 0) total += .05
    else if (gap >= 0) total += Math.max(albero[j] ? -.3 : -.9, 1.9 - gap / sigma)
    else total += Math.max(-2.6, 1.9 + gap / sigma)
  }
  return (total - (cols - seen)) / cols
}

/** Share of the frame filled by the buildings of the subject. */
export function soggetto(davanti, sagome, { pose: [, , , azimut], fov }, [w, h]) {
  const n = davanti.length, half = Math.atan(Math.tan(fov * rad / 2) * w / h), from = Math.ceil((azimut * rad - half) * n / (2 * Math.PI)), to = Math.floor((azimut * rad + half) * n / (2 * Math.PI))
  let hit = 0
  for (let i = from; i <= to; i++) { const id = davanti[((i % n) + n) % n]; if (id && (sagome.has(id) || sagome.has(id.split(':')[0]))) hit++ }
  return hit / (to - from + 1)
}

function risolvi(A, b) {
  const n = b.length, m = A.map((row, i) => [...row, b[i]])
  for (let i = 0; i < n; i++) {
    let k = i
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[k][i])) k = r
    if (Math.abs(m[k][i]) < 1e-12) return null
    ;[m[i], m[k]] = [m[k], m[i]]
    for (let r = i + 1; r < n; r++) { const f = m[r][i] / m[i][i]; for (let c = i; c <= n; c++) m[r][c] -= f * m[i][c] }
  }
  const x = Array(n)
  for (let i = n - 1; i >= 0; i--) x[i] = (m[i][n] - m[i].slice(i + 1, n).reduce((s, v, j) => s + v * x[i + 1 + j], 0)) / m[i][i]
  return x
}

/** Moves a camera until the edges of the model lie on the nearest lines of the photo and its skyline on the edge of the sky. */
export function affina(start, { modello, monti, segmenti, size, orizzonte, ground, giri = 10, scartoFov = 5 }) {
  const [w, h] = size, px = Math.max(w, h) / 1000, cols = orizzonte.y.length
  const lines = segmenti.map(([a, b, c, d]) => { const l = Math.hypot(c - a, d - b); return { m: [(a + c) / 2, (b + d) / 2], u: [(c - a) / l, (d - b) / l], l } })
  let q = [...start.pose, start.roll, start.fov]
  const camera = q => ({ pose: q.slice(0, 5), roll: q[5], fov: q[6] }), eye = start.pose[1] - ground(start.pose[0], start.pose[2])
  const alti = lines.filter(({ u, l }) => Math.abs(u[1]) > .8 && l > 25 * px).sort((a, b) => b.l - a.l).slice(0, 60)
  for (let giro = 0; giro < giri; giro++) {
    const reach = (giro < 3 ? 45 : giro < 6 ? 25 : 12) * px, { pezzi, profilo } = visibili(modello, q.slice(0, 3), monti), view = ottica(camera(q), size), pairs = []
    for (let i = 0; i < pezzi.length; i += 8) {
      const P = [0, 1, 2].map(j => pezzi[i + j] + q[j]), Q = [0, 1, 2].map(j => pezzi[i + 3 + j] + q[j]), a = view.pixel(P), b = view.pixel(Q)
      if (!a || !b) continue
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (!(m[0] > 0 && m[1] > 0 && m[0] < w && m[1] < h) || l < 2 * px) continue
      let best = null, score = reach
      for (const line of lines) {
        const dx = m[0] - line.m[0], dy = m[1] - line.m[1], off = Math.abs(dy * line.u[0] - dx * line.u[1])
        if (off > score || Math.abs(dx * line.u[0] + dy * line.u[1]) > line.l / 2 + 12 * px || Math.abs((b[0] - a[0]) * line.u[1] - (b[1] - a[1]) * line.u[0]) > .16 * l) continue
        const cost = off + 6 * px * Math.min(1, 40 * px / line.l)
        if (cost < score) { score = cost; best = line }
      }
      if (best) pairs.push({ w: [0, 1, 2].map(j => (P[j] + Q[j]) / 2), n: [-best.u[1], best.u[0]], c: best.m, k: Math.min(1.5, Math.sqrt(l / (20 * px))) })
    }
    const sky = []
    for (let i = 0; i < profilo.length; i += 3) {
      const t = (i + .5) * 2 * Math.PI / profilo.length, r = 60, W = [q[0] + Math.sin(t) * r, q[1] + profilo[i] * r, q[2] - Math.cos(t) * r], p = view.pixel(W)
      if (!p || p[0] < 0 || p[0] >= w) continue
      const j = Math.floor(p[0] / w * cols), v = orizzonte.y[j]
      if (v < 4 * px || orizzonte.albero[j] || Math.abs(p[1] - v) > reach * 1.3) continue
      sky.push({ t, s: profilo[i], v })
    }
    if (pairs.length + sky.length < 8) return null
    const residui = q => {
      const view = ottica(camera(q), size), f = h / 2 / Math.tan(q[6] * rad / 2), out = []
      for (const { w: W, n, c, k } of pairs) { const p = view.pixel(W); out.push(p ? k * ((p[0] - c[0]) * n[0] + (p[1] - c[1]) * n[1]) / px / 4 : 5) }
      // The skyline moves with the camera through the houses it belongs to: here only the rotation follows it, the corners do the rest.
      for (const { t, s, v } of sky) { const p = view.pixel([q[0] + Math.sin(t) * 60, q[1] + s * 60, q[2] - Math.cos(t) * 60]); out.push(p ? .5 * (p[1] - v) / px / 4 : 5) }
      const [i, r] = [q[4] * rad, q[5] * rad], up = [Math.sin(r) * Math.cos(i), Math.cos(r) * Math.cos(i), -Math.sin(i)]
      for (const { m, u } of alti) {
        const a = [(m[0] - w / 2) / f, -(m[1] - h / 2) / f, -1], d = [u[0], -u[1], 0], n = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]], l = Math.hypot(...n), e = Math.asin((n[0] * up[0] + n[1] * up[1] + n[2] * up[2]) / l) / rad
        out.push(Math.max(-3, Math.min(3, e / .8)) * .7)
      }
      out.push((q[1] - ground(q[0], q[2]) - eye) / .25, q[5] / 2, (q[6] - start.fov) / scartoFov, (q[0] - start.pose[0]) / 4, (q[2] - start.pose[2]) / 4)
      return out
    }
    const r = residui(q), step = [.02, .02, .02, .01, .01, .01, .02], J = step.map((e, i) => { const p = [...q]; p[i] += e; return residui(p).map((v, k) => (v - r[k]) / e) })
    const weight = r.map(v => 1 / Math.max(1, Math.abs(v))), A = J.map((a, i) => J.map((b, j) => a.reduce((s, v, k) => s + v * b[k] * weight[k], 0) + (i === j ? 1e-3 : 0))), d = risolvi(A, J.map(a => -a.reduce((s, v, k) => s + v * r[k] * weight[k], 0)))
    if (!d || !d.every(Number.isFinite)) return null
    const cap = [2, .5, 2, 4, 4, 2, 5]
    q = q.map((v, i) => v + Math.max(-cap[i], Math.min(cap[i], d[i])))
    if (!(q[6] > 12 && q[6] < 95) || Math.hypot(q[0] - start.pose[0], q[2] - start.pose[2]) > 12) return null
  }
  return camera(q)
}

const svolta = (a, b) => ((a - b + 540) % 360) - 180
/** How many usual errors a camera is from each thing the phone recorded: place, heading, tilt and lens. */
export function dissensi({ pose: [x, , z, azimut, inclinazione], fov }, { centro, azimutBussola, noti }) {
  return [Math.hypot(x - centro[0], z - centro[1]) / Math.max(3, noti.precisione / 1.5), svolta(azimut, azimutBussola) / BUSSOLA, (inclinazione - noti.inclinazione) / GRAVITA, (fov - noti.fov) / (noti.scarto / 1.5)].map(Math.abs)
}

const scarto = (a, b) => [Math.hypot(a.pose[0] - b.pose[0], a.pose[2] - b.pose[2]), Math.abs(svolta(a.pose[3], b.pose[3]))]
export function distinte(list, metri, quante) {
  const out = []
  for (const c of list.sort((a, b) => b.punteggio - a.punteggio)) {
    if (out.length >= quante) break
    if (!out.some(e => { const [d, t] = scarto(e, c); return d < metri && t < 8 })) out.push(c)
  }
  return out
}

/**
 * Everything the search needs about one photo. `centro` is a point near the subject, `sagome` the footprints of the subject if known,
 * `ground` the terrain, `raggio` how far the photographer can stand, `altezze` the heights of the camera above the ground to try.
 * `noti` is what the phone recorded with the shot, `{ fov, scarto, inclinazione, precisione }`, on top of `azimutBussola` and a `centro` from
 * its GPS: the search starts there, pays for every step away and ignores `sagome`, since a shot of a series often frames the neighbours instead.
 */
export function prepara({ segmenti, size, orizzonte, edifici, ground, centro, sagome = [], muro, raggio = muro ? 95 : 120, passo = muro ? 2.5 : 3, altezze = [1.6], note = [], vani = [], pesoCielo = 50, pesoSoggetto = 10, pesoTrama = 20, azimutBussola, centroGPS = false, noti, lenteExif }) {
  const lato = muro && parete(muro)
  if (muro) centro = [0, 1].map(i => (muro.da[i] + muro.a[i]) / 2)
  const vicini = edifici.filter(b => b.ring.some(p => Math.hypot(p[0] - centro[0], p[1] - centro[1]) < raggio + 5)), target = new Set(noti ? [] : sagome), mio = id => id && (target.has(id) || target.has(id.split(':')[0]))
  const modello = spigoli(edifici, ground, centro, raggio + 170, id => mio(id) ? 2 : 1), [w, h] = size, monti = colline(ground, centro, ground(...centro) + 1.6)
  const nota = () => {
    const v = verticali(segmenti, size, noti.fov)
    return { fov: noti.fov, inclinazione: noti.inclinazione, roll: 0, ...v && Math.abs(v.inclinazione - noti.inclinazione) < 4 && Math.abs(v.roll) < 5 && v }
  }
  const orienta = focali => focali.map(fov => ({ fov, ...verticali(segmenti, size, fov) })).filter(l => l.support)
  let lenti = noti ? [nota()] : lenteExif ? orienta([0, -1.5, 1.5].map(k => lenteExif.fov + k * lenteExif.scarto).filter(v => v >= 14 && v <= 92)) : []
  if (!lenti.length) {
    lenteExif = undefined
    lenti = orienta(FOCALI)
  }
  const sensori = camera => noti ? dissensi(camera, { centro, azimutBussola, noti })
    : lenteExif ? [Math.abs(camera.fov - lenteExif.fov) / lenteExif.scarto] : []
  const accordo = camera => -sensori(camera).reduce((s, d) => s + d * d, 0) / 2
  const favore = (davanti, camera) => lato ? pesoSoggetto * 4 * (Math.min(.5, inquadrato(camera)) / .5 - 1) : target.size ? pesoSoggetto * (Math.min(.35, soggetto(davanti, target, camera, size)) / .35 - 1) : 0
  const maps = {}, image = lato => maps[lato] ??= mappa(segmenti, size, lato, lato === LATO ? 2.2 : 2.6)
  // Whoever photographs a wall stands in front of it, not grazing it.
  const davantiAlMuro = ([x, z]) => { if (!lato) return true; const { s, out } = lato.coordinate([x, 0, z]), beside = Math.max(0, -s, s - lato.lunghezza); return out > 2 && beside < 2.5 * out }
  /** Share of the wall inside the frame, in five points at two heights. */
  const inquadrato = camera => { if (!lato) return 1; const view = ottica(camera, size); let n = 0; for (const f of [.1, .3, .5, .7, .9]) for (const g of [.3, .8]) { const p = view.pixel(lato.punto([f * lato.lunghezza, muro.basso + g * (muro.alto - muro.basso)])); if (p && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h) n++ } return n / 10 }
  const tratti = segmenti.map(([a, b, c, d]) => ({ m: [(a + c) / 2, (b + d) / 2], u: [c - a, d - b], l: Math.min(.12, Math.hypot(c - a, d - b) / Math.max(w, h)) })).sort((a, b) => b.l - a.l).slice(0, 700)
  /** How much of the drawing inside the wall is level or upright once straightened: windows, cornices, string courses. From about 0, by chance, to 1. */
  const trama = camera => {
    if (!lato) return 0
    const view = ottica(camera, size), f = view.fuoco, corners = [[0, muro.basso], [lato.lunghezza, muro.basso], [lato.lunghezza, muro.alto], [0, muro.alto]].map(p => view.matrice(lato.punto(p).map((v, i) => v - view.centro[i])))
    if (corners.some(c => c[2] < .3)) return -.5
    const poly = corners.map(([x, y, d]) => [x / d, y / d]), turn = Math.sign(poly.reduce((s, p, i) => { const q = poly[(i + 1) % 4]; return s + p[0] * q[1] - q[0] * p[1] }, 0))
    const fughe = [[0, 1, 0], lato.asse].map(view.matrice)
    let hit = 0, all = 0
    for (const { m, u, l } of tratti) {
      if (!poly.every((p, i) => { const q = poly[(i + 1) % 4]; return turn * ((q[0] - p[0]) * (m[1] - p[1]) - (q[1] - p[1]) * (m[0] - p[0])) >= 0 })) continue
      let best = 90
      for (const [x, y, d] of fughe) { const a = x - m[0] * d, b = y - m[1] * d; best = Math.min(best, Math.abs(Math.asin(Math.min(1, Math.abs(a * u[1] - b * u[0]) / (Math.hypot(a, b) * Math.hypot(...u) || 1)))) / rad) }
      hit += l * Math.exp(-((best / 1.1) ** 2) / 2)
      all += l
    }
    return all > .3 ? (hit / all - .08) / .92 : -.2
  }
  /** Openings of the wall already read on another photo should fall on windows of this one: they stop the camera from sliding along the front. */
  const ritrovate = camera => {
    if (!lato || !note.length || !vani.length) return 0
    const view = ottica(camera, size)
    let sum = 0, seen = 0
    for (const { s, y, larghezza } of note) {
      const p = view.pixel(lato.punto([s, y])), q = view.pixel(lato.punto([s + larghezza, y]))
      if (!p || !q || p[0] < 0 || p[1] < 0 || p[0] > w || p[1] > h) continue
      const wide = Math.max(4, Math.hypot(q[0] - p[0], q[1] - p[1]))
      let best = 9
      for (const [u, v] of vani) best = Math.min(best, Math.hypot(u - p[0], (v - p[1]) * .7) / wide)
      sum += Math.exp(-((best / .45) ** 2) / 2)
      seen++
    }
    return seen < 3 ? -1 : (sum / seen - .15) / .85 * Math.min(1, seen / 5)
  }
  const punti = []
  for (let x = centro[0] - raggio; x <= centro[0] + raggio; x += passo) for (let z = centro[1] - raggio; z <= centro[1] + raggio; z += passo)
    if (Math.hypot(x - centro[0], z - centro[1]) <= raggio && davantiAlMuro([x, z])) for (const alt of altezze) punti.push([x, alt, z])
  /** Best camera at one point of the grid, null inside a house or where the subject is out of sight. */
  const griglia = ([x, alt, z]) => {
    if (occupato(vicini, [x, z])) return null
    const y = ground(x, z) + alt, { pezzi, profilo, davanti } = visibili(modello, [x, y, z], monti), bearing = Math.atan2(centro[0] - x, z - centro[1]) / rad, dist = Math.hypot(x - centro[0], z - centro[1])
    if (target.size && !davanti.some(mio)) return null
    let best = null
    for (const { fov, inclinazione, roll } of lenti) {
      const half = Math.atan(Math.tan(fov * rad / 2) * w / h) / rad, reach = noti ? VENTAGLIO : azimutBussola != null ? 40 : centroGPS || dist < 12 ? 180 : half + 4, step = noti ? 2.4 : Math.max(1.2, fov / 26)
      for (let t = -reach; t <= reach; t += step) {
        const camera = { pose: [x, y, z, (azimutBussola ?? bearing) + t, inclinazione], roll, fov }, alto = pesoCielo * cielo(profilo, camera, size, orizzonte) + favore(davanti, camera) + 40 * ritrovate(camera) + accordo(camera)
        if (best && alto + 30 < best.punteggio) continue
        const total = alto + valuta(pezzi, camera, size, image(LATO))[0]
        if (!best || total > best.punteggio) best = { ...camera, punteggio: total }
      }
    }
    return best
  }
  const giudica = (camera, scena = visibili(modello, camera.pose, monti)) => {
    const { pezzi, profilo, davanti } = scena, [edges] = valuta(pezzi, camera, size, image(640)), sky = pesoCielo * cielo(profilo, camera, size, orizzonte), favor = favore(davanti, camera)
    const disegno = pesoTrama * trama(camera), vista = 40 * ritrovate(camera), alt = camera.pose[1] - ground(camera.pose[0], camera.pose[2]), fuori = altezze.reduce((d, v) => Math.min(d, Math.abs(alt - v)), 1e9)
    const naturale = -((fuori / .8) ** 2) / 2 - ((camera.roll / 3) ** 2) / 2 + (noti || lenteExif ? accordo(camera) : -(((Math.max(0, 28 - camera.fov) + Math.max(0, camera.fov - 78)) / 6) ** 2))
    return { ...camera, ...(noti || lenteExif) && { dissenso: Math.max(...sensori(camera)) }, punteggio: edges + sky + favor + naturale + disegno + vista, spigoli: edges, cielo: sky, soggetto: favor, trama: disegno, note: vista, naturale }
  }
  /** Climbs from a camera to the best one nearby: least squares on the lines, then small random steps on the score itself. */
  const rifinisci = (start, giri = 260) => {
    let scena = visibili(modello, start.pose, monti), best = giudica(start, scena), seed = 7
    const caso = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gauss = () => (caso() + caso() + caso() + caso() - 2) * 1.7
    const prova = c => {
      if (!c || !davantiAlMuro([c.pose[0], c.pose[2]]) || occupato(vicini, [c.pose[0], c.pose[2]])) return false
      // Changing only the orientation or the lens leaves the visible edges and skyline unchanged.
      const [x, y, z] = c.pose, p = best.pose
      const vista = x === p[0] && y === p[1] && z === p[2] ? scena : visibili(modello, c.pose, monti)
      const g = giudica(c, vista)
      if (!(g.punteggio > best.punteggio)) return false
      best = g
      scena = vista
      return true
    }
    prova(linee(start))
    let k = 1
    for (let i = 0; i < giri; i++) {
      const p = [...best.pose], one = i % 3 ? Math.floor(caso() * 7) : -1, d = (noti ? [1.6, .2, 1.6, 1.6, .6, .6, .5] : [1.6, .2, 1.6, 1.6, 1, .6, 3]).map((v, j) => one < 0 || one === j ? v * k * gauss() : 0)
      // Moving sideways and turning back keeps the subject in place: the two are searched together.
      const c = { pose: p.map((v, j) => v + d[j]), roll: best.roll + d[5], fov: Math.max(14, Math.min(92, best.fov + d[6])) }
      c.pose[1] += ground(c.pose[0], c.pose[2]) - ground(p[0], p[2])
      k = prova(c) ? Math.min(1.5, k * 1.25) : Math.max(.06, k * .985)
      if (i && i % 150 === 0) prova(linee(best))
    }
    return best
  }
  const linee = start => affina(start, { modello, monti, segmenti, size, orizzonte, ground, scartoFov: noti && noti.scarto / 1.5 })
  return { modello, monti, punti, griglia, giudica, rifinisci, linee, passo, ...noti ? { quante: 8, passi: [120, 400], finali: 4 } : { quante: 24, passi: [240, 900] } }
}

/** The best by the score and the best by single clues: the right camera may lead in only one of them before it is refined. */
function varie(list, metri, quante) {
  const by = f => distinte(list.map(c => ({ ...c, vero: c.punteggio, punteggio: f(c) })), metri, quante).map(({ vero, ...c }) => ({ ...c, punteggio: vero })), out = []
  for (const c of [by(c => c.punteggio), by(c => c.punteggio + (c.trama ?? 0)), by(c => c.punteggio + (c.spigoli ?? 0) - (c.trama ?? 0)), by(c => c.punteggio + (c.cielo ?? 0) - (c.trama ?? 0))].flat())
    if (!out.some(e => e.pose.every((v, i) => Math.abs(v - c.pose[i]) < .05))) out.push(c)
  return out
}

/** The four rounds of a search. Each is a map over a list, so that the caller may share it among threads. */
export function giri(p, quante = p.quante) {
  return [
    { lista: p.punti, passo: p.griglia, scegli: found => distinte(found, p.passo * 1.4, quante * 5) },
    { passo: c => { const d = p.linee(c); return [p.giudica(c), ...d ? [p.giudica(d)] : []] }, scegli: found => varie(found, 3, quante) },
    { passo: c => p.rifinisci(c, p.passi[0]), scegli: found => varie(found, 2, 6).slice(0, p.finali) },
    { passo: c => p.rifinisci(c, p.passi[1]), scegli: found => distinte(found, 1.5, 8) },
  ]
}

/** How far apart, in metres on the wall, two cameras place the same pixels of the photo. */
export function divario(a, b, muro, size) {
  const { lunghezza } = parete(muro), H = omografiaDaPosa(a, size, muro), I = inversa(omografiaDaPosa(b, size, muro)), list = []
  for (const u of [.1, .3, .5, .7, .9]) for (const v of [.3, .8]) {
    const p = [u * lunghezza, muro.basso + v * (muro.alto - muro.basso)], q = applica(H, p)
    if (q[0] > 0 && q[1] > 0 && q[0] < size[0] && q[1] < size[1]) { const [s, y] = applica(I, q); list.push(Math.hypot(s - p[0], y - p[1])) }
  }
  return list.length ? list.sort((x, y) => x - y)[list.length >> 1] : Infinity
}

/**
 * How far to trust the first camera: `sicura` when nothing somewhere else comes close and enough of the city is recognised in the photo.
 * Of a known wall it matters where its openings fall: two cameras that straighten it alike are one answer. `prove` leaves out what any wall would give.
 */
export function fiducia([prima, ...altre], muro, size) {
  if (!prima) return { livello: 'nessuna', margine: 0, prove: 0 }
  const rivale = altre.find(c => { if (!!c.specchiata !== !!prima.specchiata) return true; if (muro) return divario(prima, c, muro, size) > 1.2; const [d, t] = scarto(c, prima); return d > 8 || t > 10 })
  // A phone that says otherwise is right more often than a good match of lines.
  const smentita = prima.dissenso > SMENTITA
  const margine = prima.punteggio - (rivale?.punteggio ?? prima.punteggio - 30), prove = prima.spigoli + Math.max(-10, prima.cielo) + Math.max(0, prima.note)
  return { livello: smentita ? 'incerta' : margine > 7 && prove > 10 ? 'sicura' : margine > 3 && prove > 6 ? 'probabile' : 'incerta', margine: +margine.toFixed(1), prove: +prove.toFixed(1) }
}

/** Cameras that explain the photo, best first, on one thread. */
export function cerca(input, quante) {
  const p = prepara(input)
  let list
  for (const { lista, passo, scegli } of giri(p, quante)) list = scegli((lista ?? list).flatMap(c => passo(c) ?? []))
  return { ...p, candidate: list, fiducia: fiducia(list, input.muro, input.size) }
}
export { mappa, valuta, visibili }
