import * as THREE from 'three'
import { random } from '../geo.ts'
import type { Frame } from '../places/kit.ts'

/**
 * Elmo dei Bruzi (Mimmo Paladino): a bronze shell with a flared brim, open under a nose slit between two almond eyes. The outline is read on the
 * photograph of 2024, the face on one of the same basin from the west. Metres from its axis and from its lip; `turn` is measured from the face.
 */
const HEIGHT = 1.46, RADIUS = .96, SLIT = .7, FACE = .24
const outline: [h: number, r: number][] = [[0.0, 1], [0.028, 1], [0.092, 0.965], [0.194, 0.912], [0.323, 0.872], [0.444, 0.842], [0.591, 0.822], [0.776, 0.8], [0.979, 0.742], [1.1, 0.682], [1.238, 0.575], [1.34, 0.44], [1.418, 0.26], [1.451, 0.12], [1.46, 0]]

function radius(h: number) {
  let i = 1
  while (i < outline.length - 1 && outline[i][0] < h) i++
  const at = (k: number) => outline[Math.max(0, Math.min(outline.length - 1, k))], [a, b, c, d] = [at(i - 2), at(i - 1), at(i), at(i + 1)], t = (h - b[0]) / (c[0] - b[0])
  // Near the top the curve turns level: a straight piece is closer to it than a cubic one.
  if (i > outline.length - 3) return RADIUS * (b[1] + (c[1] - b[1]) * t)
  const m0 = (c[1] - a[1]) / (c[0] - a[0] || 1) * (c[0] - b[0]), m1 = (d[1] - b[1]) / (d[0] - b[0] || 1) * (c[0] - b[0])
  return RADIUS * ((2 * t ** 3 - 3 * t ** 2 + 1) * b[1] + (t ** 3 - 2 * t ** 2 + t) * m0 + (3 * t ** 2 - 2 * t ** 3) * c[1] + (t ** 3 - t ** 2) * m1)
}
/** Half of the width of the slit, as an angle. The cheek pieces part again at the bottom. */
function slit(h: number) {
  if (h >= SLIT) return 0
  const top = Math.sqrt(Math.max(0, 1 - Math.max(0, (h - (SLIT - .13)) / .13) ** 2)), half = .118 * top + .1 * Math.max(0, 1 - h / .3) ** 2
  return half / radius(h)
}

/** Smooth noise on the shell, the same at both ends of the turn. */
function lumps(seed: number, across: number, up: number) {
  const rand = random(seed), grid = Array.from({ length: across * (up + 1) }, rand), ease = (t: number) => t * t * (3 - 2 * t)
  return (turn: number, h: number) => {
    const u = ((turn / (2 * Math.PI)) % 1 + 1) % 1 * across, v = Math.min(.999, Math.max(0, h / HEIGHT)) * up, i = Math.floor(u), j = Math.floor(v), [s, t] = [ease(u - i), ease(v - j)]
    const g = (a: number, b: number) => grid[a % across + across * b]
    return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t - .5
  }
}

export function elmo(f: Frame, u0: number, base: number, v0: number, mobile: boolean) {
  const across = mobile ? 34 : 128, up = mobile ? 13 : 46, broad = lumps(3, 7, 5), fine = lumps(11, 46, 22), streak = lumps(29, 90, 3), stain = lumps(41, 19, 9)
  const position: number[] = [], color: number[] = [], rand = random(77)
  const at = (turn: number, h: number, out = 0): number[] => {
    const shell = radius(Math.min(HEIGHT, h)), relief = .03 * broad(turn, h) + (mobile ? 0 : .013 * fine(turn, h)), r = Math.max(0, shell + relief * Math.min(1, 1.2 * shell / RADIUS) ** 2 + out)
    turn += FACE
    return f.p3(u0 + r * Math.sin(turn), base + h + (h < .3 ? .035 * (1 - h / .3) * Math.cos(2 * turn + .4) : 0), v0 + r * Math.cos(turn))
  }
  // Towards the crown the stains of one side run into those of the other.
  const dark = new THREE.Color('#33393d'), pale = new THREE.Color('#7f8685'), green = new THREE.Color('#74887f'), black = new THREE.Color('#0d0f10'), tint = new THREE.Color()
  const patina = (turn: number, h: number) => {
    const near = Math.min(1, radius(h) / RADIUS / .7), s = .36 + near * (.3 * streak(turn, h) + .5 * stain(turn, h) + .34 * fine(turn, h)) + .26 * (h / HEIGHT) ** 2
    tint.lerpColors(dark, pale, Math.max(0, Math.min(1, s)))
    // Verdigris where water stands: along the lip and under the seam.
    return tint.lerp(green, Math.max(0, Math.min(.6, .5 * (1 - h / .16) + .5 * stain(turn + 1, h))))
  }
  const triangle = (p: number[][], c: THREE.Color[] | THREE.Color) => { p.forEach((q, i) => { position.push(...q); const t = Array.isArray(c) ? c[i] : c; color.push(t.r, t.g, t.b) }) }
  const heights = Array.from({ length: up + 1 }, (_, j) => HEIGHT * (1 - (1 - j / up) ** 1.18))
  const grid = heights.map(h => Array.from({ length: across + 1 }, (_, i) => { const open = slit(h), turn = open + (2 * Math.PI - 2 * open) * i / across; return { p: at(turn, h), c: patina(turn, h).clone() } }))
  for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) {
    const [a, b, c, d] = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
    triangle([a.p, b.p, c.p], [a.c, b.c, c.c])
    if (j < up - 1) triangle([a.p, c.p, d.p], [a.c, c.c, d.c])
  }
  const shell = position.length
  // The lip and the edges of the slit have a thickness, then the dark inside.
  const inner = (turn: number, h: number) => at(turn, h, -.09), edge: [turn: number, h: number][] = []
  for (let i = 0; i <= across; i++) { const open = slit(0); edge.push([open + (2 * Math.PI - 2 * open) * i / across, 0]) }
  for (let i = 0; i < across; i++) {
    const [[s, h], [t, k]] = [edge[i], edge[i + 1]], [a, b, c, d] = [at(s, h), at(t, k), inner(t, k), inner(s, h)]
    a[1] -= .03; b[1] -= .03
    const lip = patina(s, 0).clone().multiplyScalar(.8)
    triangle([a, at(t, k), at(s, h)], lip); triangle([a, b, at(t, k)], lip); triangle([d, b, a], black); triangle([d, c, b], black)
  }
  for (const side of [1, -1]) for (let j = 0; j < up && heights[j] < SLIT; j++) {
    const [h, k] = [heights[j], Math.min(SLIT, heights[j + 1])], [s, t] = [side * slit(h), side * slit(k)], tone = patina(s, h).clone().multiplyScalar(1.12)
    const q = [at(s, h), at(t, k), at(t * .55, k, -.16), at(s * .55, h, -.16)]
    if (side > 0) { triangle([q[0], q[1], q[2]], tone); triangle([q[0], q[2], q[3]], tone) } else { triangle([q[0], q[2], q[1]], tone); triangle([q[0], q[3], q[2]], tone) }
  }
  // What shows through the slit is the unlit back of the shell.
  for (let j = 0; j < 4; j++) { const [h, k] = [SLIT * j / 4, SLIT * (j + 1) / 4], w = .3; triangle([f.p3(u0 - w, base + h, v0 + .45), f.p3(u0 - w, base + k, v0 + .45), f.p3(u0 + w, base + k, v0 + .45)], black); triangle([f.p3(u0 - w, base + h, v0 + .45), f.p3(u0 + w, base + k, v0 + .45), f.p3(u0 + w, base + h, v0 + .45)], black) }
  for (const side of [1, -1]) {
    const n = mobile ? 12 : 26, middle = side * .43, y = .575
    const ring = (k: number, out: number) => Array.from({ length: n }, (_, i) => {
      const a = i / n * 2 * Math.PI, w = .215 * k, tall = .1 * k
      return at(middle + side * w * Math.cos(a), y + tall * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** (Math.sin(a) > 0 ? 1.15 : .8) + .012 * Math.cos(a), out)
    })
    const [rim, crest, hole] = [ring(1.22, .002), ring(1.09, .022), ring(1, .006)], centre = at(middle, y, .004), lip = patina(middle, y).clone().multiplyScalar(1.1)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, turn = (p: number[][], c: THREE.Color) => triangle(side > 0 ? p : [p[0], p[2], p[1]], c)
      turn([rim[i], rim[j], crest[j]], lip); turn([rim[i], crest[j], crest[i]], lip); turn([crest[i], crest[j], hole[j]], lip); turn([crest[i], hole[j], hole[i]], lip)
      turn([hole[i], hole[j], centre], black)
    }
  }
  if (!mobile) {
    // The seams of the casting: a level one below the crown, others that wander down and across.
    const seam = (path: [turn: number, h: number][], width = .009) => {
      const wander = path.map(([t, h]): [number, number] => [t, Math.min(.985, h / 1.58) * HEIGHT]).flatMap(([t, h], i, path) => { const next = path[i + 1]; if (!next) return [[t, h]] as [number, number][]; const n = Math.max(2, Math.ceil(Math.hypot((next[0] - t) * .85, next[1] - h) / .07)); return Array.from({ length: n }, (_, k): [number, number] => [t + (next[0] - t) * k / n + (k ? (rand() - .5) * .04 : 0), h + (next[1] - h) * k / n + (k ? (rand() - .5) * .035 : 0)]) })
      for (let i = 1; i < wander.length; i++) {
        const [[s, h], [t, k]] = [wander[i - 1], wander[i]], r = radius(h), l = Math.hypot((t - s) * r, k - h) || 1, du = -(k - h) / l * width / Math.max(.2, r), dh = (t - s) * r / l * width
        const [a, b] = [at(s, h, .009), at(t, k, .009)], tone = patina(s, h).clone().multiplyScalar(1.22), under = tone.clone().multiplyScalar(.45)
        for (const sgn of [1, -1]) {
          const c = at(s + sgn * du, h + sgn * dh, .001), d = at(t + sgn * du, k + sgn * dh, .001)
          if (sgn > 0) { triangle([a, b, d], tone); triangle([a, d, c], tone) } else { triangle([a, d, b], under); triangle([a, c, d], under) }
        }
      }
    }
    seam(Array.from({ length: 13 }, (_, i): [number, number] => [i / 12 * 2 * Math.PI, 1.24 + .035 * Math.sin(i * 2.1)]).map((p, i, l) => i === 12 ? [2 * Math.PI, l[0][1]] : p))
    seam([[0, SLIT], [.05, .98], [-.04, 1.24], [.03, 1.45], [0, 1.57]])
    seam([[-.75, .99], [-.4, .93], [-.05, 1.0], [.35, .95], [.75, 1.03]])
    for (const [turn, from, to] of [[1.35, 1.24, 1.55], [2.05, .3, 1.24], [2.6, 1.24, 1.56], [3.3, .55, 1.24], [4.05, 1.24, 1.56], [4.35, .05, .5], [4.9, .9, 1.24], [5.4, 1.24, 1.55], [.75, .15, .5], [1.75, .02, .33], [-.62, .12, .46]]) seam([[turn, from], [turn + .12 * (rand() - .5), (from + to) / 2], [turn + .2 * (rand() - .5), to]])
    seam([[1.55, .84], [1.95, .9], [2.35, .82], [2.75, .86]]); seam([[1.6, .31], [2.05, .3], [2.45, .34]]); seam([[3.4, .88], [3.9, .84], [4.5, .9]]); seam([[3.5, .3], [3.95, .33], [4.35, .28]])
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  geometry.computeVertexNormals()
  // Rounded shell: the corners that share a place share the mean of the faces around it.
  const normal = geometry.getAttribute('normal'), sums = new Map<string, THREE.Vector3>(), key = (i: number) => [position[3 * i], position[3 * i + 1], position[3 * i + 2]].map(v => Math.round(v * 1000)).join()
  for (let i = 0; i < shell / 3; i++) { const k = key(i), n = new THREE.Vector3().fromBufferAttribute(normal, i); sums.set(k, (sums.get(k) ?? new THREE.Vector3()).add(n)) }
  for (const n of sums.values()) n.normalize()
  for (let i = 0; i < shell / 3; i++) { const n = sums.get(key(i))!; normal.setXYZ(i, n.x, n.y, n.z) }
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }))
  mesh.name = 'Elmo'; mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
