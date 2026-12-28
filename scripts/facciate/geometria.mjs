// Geometry of one wall seen in one photograph. No imports: the command line, the tests and the review page share it.
// A wall point is [s, y]: metres from the left end as seen from the street, absolute height. Pixels are those of the original file.

const rad = Math.PI / 180
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const times = (m, [x, y, z = 1]) => [0, 3, 6].map(i => m[i] * x + m[i + 1] * y + m[i + 2] * z)

export function parete({ da, a }) {
  const lunghezza = Math.hypot(a[0] - da[0], a[1] - da[1])
  const asse = [(a[0] - da[0]) / lunghezza, 0, (a[1] - da[1]) / lunghezza]
  const fuori = [-asse[2], 0, asse[0]] // towards the street
  const punto = ([s, y], out = 0) => [da[0] + asse[0] * s + fuori[0] * out, y, da[1] + asse[2] * s + fuori[2] * out]
  const coordinate = p => {
    const v = sub(p, [da[0], 0, da[1]])
    return { s: dot(v, asse), y: p[1], out: dot(v, fuori) }
  }
  return { lunghezza, asse, fuori, punto, coordinate }
}

/** The camera of the game: Euler angles in the order YXZ, square pixels, optical centre in the middle of the frame. */
export function ottica({ pose: [x, y, z, azimut, inclinazione], fov, roll = 0 }, [w, h]) {
  const [ay, ax, az] = [-azimut, inclinazione, roll].map(v => v * rad)
  const [a, b, c, d, e, f] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
  const right = [c * e + d * f * b, a * f, c * f * b - d * e], up = [d * e * b - c * f, a * e, d * f + c * e * b], back = [a * d, -b, a * c]
  const fuoco = h / 2 / Math.tan(fov * rad / 2), centro = [x, y, z]
  const matrice = v => {
    const depth = -dot(v, back)
    return [fuoco * dot(v, right) + w / 2 * depth, -fuoco * dot(v, up) + h / 2 * depth, depth]
  }
  const pixel = p => {
    const [u, v, depth] = matrice(sub(p, centro))
    return depth > 0 ? [u / depth, v / depth] : null
  }
  const raggio = ([u, v]) => {
    const p = (u - w / 2) / fuoco, q = -(v - h / 2) / fuoco
    return [0, 1, 2].map(i => right[i] * p + up[i] * q - back[i])
  }
  return { centro, fuoco, matrice, pixel, raggio }
}

/** Wall → pixel homography of a camera, optionally for the parallel plane `out` metres in front of the wall. */
export function omografiaDaPosa(camera, size, muro, out = 0) {
  const { centro, matrice } = ottica(camera, size), { asse, punto } = parete(muro)
  const [i, j, k] = [asse, [0, 1, 0], sub(punto([0, 0], out), centro)].map(matrice)
  return [0, 1, 2].flatMap(r => [i[r], j[r], k[r]])
}

export function inversa([a, b, c, d, e, f, g, h, i]) {
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C
  if (!(Math.abs(det) > 0)) throw new Error('Omografia degenere')
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / det)
}
export const applica = (H, p) => { const [x, y, w] = times(H, p); return [x / w, y / w] }

function risolvi(A, b) {
  const n = b.length, m = A.map((row, i) => [...row, b[i]])
  for (let i = 0; i < n; i++) {
    let k = i
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[k][i])) k = r
    if (Math.abs(m[k][i]) < 1e-12) return null
    ;[m[i], m[k]] = [m[k], m[i]]
    for (let r = 0; r < n; r++) if (r !== i) {
      const f = m[r][i] / m[i][i]
      for (let c = i; c <= n; c++) m[r][c] -= f * m[i][c]
    }
  }
  return m.map((row, i) => row[n] / row[i])
}

/** Damped least squares on pixel residuals, two per point. Points further off than `soglia` pixels weigh less, and a second pass leaves out those that stay far
 *  from the rest: one wrong click cannot drag the solution. Its distance still shows among the residuals. */
function minimizza(start, residui, passi, soglia = 3) {
  const p = discesa(start, residui, passi, soglia), r = residui(p)
  const far = r.map((_, k) => Math.hypot(r[k - k % 2], r[k - k % 2 + 1])), limit = Math.max(3 * soglia, 6 * [...far].sort((a, b) => a - b)[far.length >> 1])
  const keep = far.map(d => d < limit), left = keep.filter(Boolean).length
  return left === far.length || left < start.length + 2 ? p : discesa(p, q => residui(q).map((v, k) => keep[k] ? v : 0), passi, soglia)
}
function discesa(start, residui, passi, soglia) {
  let p = [...start], damping = 1e-3
  const costo = r => r.reduce((s, v) => { const a = Math.abs(v); return s + (a < soglia ? v * v : 2 * soglia * a - soglia * soglia) }, 0)
  let r = residui(p), best = costo(r)
  for (let n = 0; n < 200; n++) {
    const J = passi.map((h, i) => { const q = [...p]; q[i] += h; return residui(q).map((v, k) => (v - r[k]) / h) })
    const peso = r.map(v => Math.min(1, soglia / Math.max(1e-9, Math.abs(v))))
    const A = J.map((a, i) => J.map((b, j) => a.reduce((s, v, k) => s + v * b[k] * peso[k], 0) * (i === j ? 1 + damping : 1)))
    const step = risolvi(A, J.map(a => -a.reduce((s, v, k) => s + v * r[k] * peso[k], 0)))
    if (!step) break
    const q = p.map((v, i) => v + step[i]), next = residui(q), cost = costo(next)
    if (cost < best) {
      const gain = best - cost
      ;[p, r, best] = [q, next, cost]
      damping = Math.max(1e-9, damping / 4)
      if (gain < 1e-10 * (1 + best)) break
    } else if ((damping *= 6) > 1e9) break
  }
  return p
}

function normalizza(points) {
  const [cx, cy] = [0, 1].map(i => points.reduce((s, p) => s + p[i], 0) / points.length)
  const k = Math.SQRT2 / (points.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cy), 0) / points.length || 1)
  return { list: points.map(([x, y]) => [(x - cx) * k, (y - cy) * k]), T: [k, 0, -k * cx, 0, k, -k * cy, 0, 0, 1] }
}
export const prodotto = (a, b) => [0, 3, 6].flatMap(r => [0, 1, 2].map(c => a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6]))

/** Wall → pixel homography from at least four [s, y] ↔ pixel pairs, no three of them in line. */
export function omografia(coppie) {
  if (coppie.length < 4) throw new Error('Servono almeno quattro corrispondenze')
  const P = normalizza(coppie.map(c => c.muro)), Q = normalizza(coppie.map(c => c.pixel))
  const area = (a, b, c) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
  if (coppie.length === 4) for (const list of [P.list, Q.list]) for (let i = 0; i < 4; i++)
    if (area(...list.filter((_, k) => k !== i)) < 1e-2) throw new Error('Tre dei quattro punti sono allineati')
  const rows = [], rhs = []
  P.list.forEach(([x, y], i) => {
    const [u, v] = Q.list[i]
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y])
    rhs.push(u, v)
  })
  const A = Array.from({ length: 8 }, (_, i) => Array.from({ length: 8 }, (_, j) => rows.reduce((s, r) => s + r[i] * r[j], 0)))
  const h = risolvi(A, Array.from({ length: 8 }, (_, i) => rows.reduce((s, r, k) => s + r[i] * rhs[k], 0)))
  if (!h) throw new Error('Corrispondenze insufficienti: i punti sono allineati')
  const scale = Q.T[0]
  const fine = coppie.length > 4 ? minimizza(h, q => P.list.flatMap((p, i) => {
    const [u, v] = applica([...q, 1], p)
    return [(u - Q.list[i][0]) / scale, (v - Q.list[i][1]) / scale]
  }), Array(8).fill(1e-6)) : h
  const H = prodotto(prodotto(inversa(Q.T), [...fine, 1]), P.T)
  // The third component is the depth, up to a factor: positive in front of the camera, as in the homography of a pose.
  return times(H, coppie[0].muro)[2] < 0 ? H.map(v => -v) : H
}

/** Where the line of sight of a pixel meets the wall: [s, y] and the metres one pixel covers there. */
export function sulMuro(view, muro, pixel) {
  const { asse, fuori } = parete(muro), d = view.raggio(pixel), c = sub(view.centro, [muro.da[0], 0, muro.da[1]]), t = -dot(c, fuori) / dot(d, fuori)
  return t > 0 ? { s: dot(c, asse) + t * dot(d, asse), y: view.centro[1] + t * d[1], metri: t / view.fuoco } : null
}

/** How far, in pixels, the two ends of an edge are from one vertical (`verso` 's') or level (`verso` 'y') line, at `valore` metres if known. */
export function scartoRetta(view, muro, { pixel, verso, valore }) {
  const [a, b] = pixel.map(p => sulMuro(view, muro, p))
  if (!a || !b) return [1e4, 1e4]
  return valore === undefined ? [(a[verso] - b[verso]) / (a.metri + b.metri) * 2, 0] : [(a[verso] - valore) / a.metri, (b[verso] - valore) / b.metri]
}

const LIBERI = ['x', 'y', 'z', 'azimut', 'inclinazione', 'roll', 'fov']
/** Refines a starting camera on world points at different depths and on the `rette` of a wall: corners, jambs, string courses. `liberi` limits what may change. */
export function affinaPosa(camera, size, coppie, liberi = LIBERI, rette = [], muro = null) {
  const all = [...camera.pose, camera.roll ?? 0, camera.fov], indici = liberi.map(k => LIBERI.indexOf(k))
  if (indici.includes(-1)) throw new Error('Parametri della posa: ' + LIBERI.join(', '))
  const misure = coppie.length * 2 + rette.reduce((n, r) => n + (r.valore === undefined ? 1 : 2), 0)
  if (misure < indici.length) throw new Error(`Con questi punti e rette si possono stimare al più ${misure} parametri`)
  const build = q => {
    const v = [...all]
    indici.forEach((k, i) => { v[k] = q[i] })
    return { pose: v.slice(0, 5), roll: v[5], fov: v[6] }
  }
  const q = minimizza(indici.map(k => all[k]), q => {
    const view = ottica(build(q), size)
    return [...coppie.flatMap(({ mondo, pixel }) => { const p = view.pixel(mondo); return p ? [p[0] - pixel[0], p[1] - pixel[1]] : [1e4, 1e4] }), ...rette.flatMap(r => scartoRetta(view, muro, r))]
  }, indici.map(k => k > 2 ? 1e-4 : 1e-3))
  return build(q)
}

/**
 * Moves a camera as little as possible so that some wall points fall on the pixels where somebody dragged them. One point turns the camera,
 * more of them move it too: every parameter resists in proportion to how well it is usually known.
 */
export function adattaPosa(camera, size, muro, maniglie) {
  const start = [...camera.pose, camera.roll ?? 0, camera.fov], cede = [2.5, .4, 2.5, 25, 18, 1.2, 5], { punto } = parete(muro), px = Math.max(...size) / 1000
  const build = v => ({ pose: v.slice(0, 5), roll: v[5], fov: Math.max(8, Math.min(120, v[6])) })
  const q = discesa(start.map(() => 0), d => {
    const view = ottica(build(start.map((v, i) => v + d[i] * cede[i])), size)
    return [...maniglie.flatMap(({ muro: p, pixel }) => { const at = view.pixel(punto(p)); return at ? [(at[0] - pixel[0]) / px, (at[1] - pixel[1]) / px] : [1e3, 1e3] }), ...d.map(v => v * .8)]
  }, start.map(() => 1e-5), 1e9)
  return build(start.map((v, i) => v + q[i] * cede[i]))
}

/** A wall read from left to right runs to the right in the photo too, unless the source mirrored it. */
export function specchiata(H, [s, y]) {
  const e = .01, [u, v] = applica(H, [s, y]), a = applica(H, [s + e, y]), b = applica(H, [s, y + e])
  return (a[0] - u) * (b[1] - v) - (a[1] - v) * (b[0] - u) > 0
}

/** Metres on the wall covered by one pixel around a point, along the wall and vertically: the finest detail the photo can settle. */
export function risoluzione(H, [s, y]) {
  const I = inversa(H), [u, v] = applica(H, [s, y])
  const span = (du, dv) => { const [a, b] = applica(I, [u + du, v + dv]); return [Math.abs(a - s), Math.abs(b - y)] }
  const [a, b] = [span(1, 0), span(0, 1)]
  return [Math.hypot(a[0], b[0]), Math.hypot(a[1], b[1])]
}

/** Distance from the wall of a point whose height is known, such as the outer edge of a balcony slab. */
export function sporgenza(camera, size, muro, pixel, y) {
  const { centro, raggio } = ottica(camera, size), d = raggio(pixel), t = (y - centro[1]) / d[1]
  if (!(t > 0)) return null
  return parete(muro).coordinate([0, 1, 2].map(i => centro[i] + d[i] * t))
}

/** Straightened view of the wall between two abscissas and two heights, `scala` pixels per metre. Outside the photo it stays transparent. */
export function raddrizza({ data, width, height }, H, { da, a, basso, alto, scala }) {
  const w = Math.max(1, Math.round((a - da) * scala)), h = Math.max(1, Math.round((alto - basso) * scala)), out = new Uint8ClampedArray(w * h * 4)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const [u, v, d] = times(H, [da + (i + .5) / scala, alto - (j + .5) / scala])
    if (!(d > 0)) continue
    const x = u / d - .5, y = v / d - .5, x0 = Math.floor(x), y0 = Math.floor(y)
    if (!(x0 >= 0 && y0 >= 0 && x0 < width - 1 && y0 < height - 1)) continue
    const fx = x - x0, fy = y - y0, k = (y0 * width + x0) * 4, o = (j * w + i) * 4
    for (let c = 0; c < 3; c++) out[o + c] = (data[k + c] * (1 - fx) + data[k + 4 + c] * fx) * (1 - fy) + (data[k + width * 4 + c] * (1 - fx) + data[k + width * 4 + 4 + c] * fx) * fy
    out[o + 3] = 255
  }
  return { data: out, width: w, height: h }
}
