import * as THREE from 'three'
import type { BuildingPart } from '../../buildings.ts'
import { random } from '../../geo.ts'
import { addPlants, kinds, plant } from '../../vegetation.ts'
import type { Bush } from '../../cespugli.ts'
import { frame, offset, type P2, type P3 } from '../kit.ts'
import type { Draw } from './cimitero-comune.ts'

/**
 * Greco mausoleum: an octagonal chapel of cream stucco with a pointed portal, a rose window and a Lombard frieze, by Francesco Jerace. The LiDAR gives the
 * plan, the 10.6 m of the cornice, the low roof and the two cypresses in front, which put the façade to the east-north-east. The rest is read on the photograph,
 * 122 pixels to the metre. x runs along the façade from its middle, to the right of who looks at it; h is the height above the ground.
 */
const f0 = frame(996, -318, 67), FRONT = 2.05, MIDDLE = -1.6
const cream = 'smooth:e4d8c9', light = 'smooth:eee4d6', shade = 'smooth:cfc2b1', moss = 'smooth:bdb78c', deep = 'smooth:15161a', iron = 'smooth:23252b'

export function mausoleum(b: BuildingPart, { kit, obstacles, ground, mobile }: Draw, bushes: Bush[]) {
  const g = Math.min(...[[FRONT, -3], [FRONT, 3], [FRONT + 1, 0]].map(([u, v]) => ground(...f0.p2(u, MIDDLE + v)))), rand = random(911)
  // `out` metres before the façade, h above the ground.
  const p = (x: number, h: number, out = 0): P3 => f0.p3(FRONT + out, g + h, MIDDLE - x), at2 = (x: number, out: number): P2 => f0.p2(FRONT + out, MIDDLE - x)
  const ahead: P3 = (() => { const [a, c] = [p(0, 0, 1), p(0, 0, 0)]; return [a[0] - c[0], 0, a[2] - c[2]] })(), right: P3 = (() => { const [a, c] = [p(1, 0), p(0, 0)]; return [a[0] - c[0], 0, a[2] - c[2]] })()
  const rect = (m: string, x0: number, x1: number, h0: number, h1: number, out: number) => kit.face(m, ahead, p(x0, h0, out), p(x1, h0, out), p(x1, h1, out), p(x0, h1, out))
  const block = (m: string, x0: number, x1: number, h0: number, h1: number, o0: number, o1: number) => {
    rect(m, x0, x1, h0, h1, o1)
    for (const [h, s] of [[h0, -1], [h1, 1]]) kit.face(m, [0, s, 0], p(x0, h, o0), p(x1, h, o0), p(x1, h, o1), p(x0, h, o1))
    for (const [x, s] of [[x0, -1], [x1, 1]]) kit.face(m, right.map(v => v * s) as P3, p(x, h0, o0), p(x, h0, o1), p(x, h1, o1), p(x, h1, o0))
  }
  const HALF = 2.54, WIDE = 3.5, body: P2[] = [[HALF, 0], [WIDE, -.95], [WIDE, -5.2], [HALF, -6.1], [-HALF, -6.1], [-WIDE, -5.2], [-WIDE, -.95], [-HALF, 0]].map(([x, o]) => at2(x, o))
  const TOP = 10.6, low = (x: number, z: number) => ground(x, z) - .8
  // Walls: the front one is cut by the door and by the rose.
  const door = .8, spring = 3.6, arch = (w: number, rise: number, n: number): P2[] => {
    const c = (rise * rise - w * w) / (2 * w), R = w + c, end = Math.acos(c / R)
    const side = Array.from({ length: n + 1 }, (_, i): P2 => { const a = end * i / n; return [R * Math.cos(a) - c, spring + R * Math.sin(a)] })
    return [...side, ...side.slice(0, -1).reverse().map(([x, h]): P2 => [-x, h])]
  }
  const rise = (w: number) => 1.03 + (w - door) * (1.9 - 1.03) / (1.65 - door), n = mobile ? 5 : 12
  body.forEach((a, i) => { if (i !== 7) kit.wall(cream, a, body[(i + 1) % 8], low, g + TOP, signed(body)) })
  {
    const outline = [[-HALF, -.8], [-door, -.8], [-door, spring], ...arch(door, 1.03, n).reverse(), [door, -.8], [HALF, -.8], [HALF, TOP], [-HALF, TOP]] as P2[]
    const v = outline.map(q => new THREE.Vector2(...q))
    for (const t of THREE.ShapeUtils.triangulateShape(v, [])) kit.face(cream, ahead, ...t.map(i => p(...outline[i])))
  }
  // Roof: eight low slopes.
  const eave = offset(body, .42), apex = f0.p3(FRONT - 3.05, g + 12.1, MIDDLE)
  eave.forEach((a, i) => { const c = eave[(i + 1) % 8]; kit.face('plaster:8f887b', [0, 1, 0], [a[0], g + TOP + .02, a[1]], [c[0], g + TOP + .02, c[1]], apex) })
  // Courses that run around the chapel: foot of dark stone, dado with moss on it, mouldings, the two cornices.
  const around = (m: string, h0: number, h1: number, o: number) => kit.band(m, body, g + h0, g + h1, o)
  // Below the sill of the columns the front has the door in it: there the courses are two short pieces.
  for (const [m, h0, h1, o] of [['smooth:4b4b4d', -.3, .43, .16], [cream, .43, 1.48, .11], [moss, .43, .5, .15], [light, 1.48, 1.58, .17], [moss, 1.58, 1.61, .15], [light, 1.61, 1.72, .08]] as [string, number, number, number][]) {
    const r = offset(body, o)
    for (let i = 0; i < 7; i++) { const a = r[i], c = r[i + 1]; kit.wall(m, a, c, m === 'smooth:4b4b4d' ? low : g + h0, g + h1, signed(body)); if (h0 >= 0) kit.face(m, [0, 1, 0], [a[0], g + h1, a[1]], [c[0], g + h1, c[1]], [body[i + 1][0], g + h1, body[i + 1][1]], [body[i][0], g + h1, body[i][1]]) }
    for (const s of [-1, 1]) { const [a, c] = [s * (door + .02), s * (HALF + o * .41)].sort((x, y) => x - y); block(m, a, c, h0, h1, 0, o) }
  }
  around(light, 6.3, 6.36, .1); around(shade, 6.36, 6.74, .06); around(light, 6.74, 6.82, .16); around(light, 6.82, 6.92, .22); around(light, 7.22, 7.3, .07)
  if (mobile) around(light, 9.95, TOP, .4)
  else for (const [h0, h1, o] of [[9.93, 10, .08], [10, 10.14, .13], [10.14, 10.22, .22], [10.22, 10.34, .27], [10.34, 10.42, .4], [10.42, TOP, .46]]) around(light, h0, h1, o)

  // Portal: rings of moulding from the hood to the jambs, each [half width, distance from the wall].
  const mould: [number, number][] = mobile ? [[1.65, .02], [1.5, .13], [1.32, .05], [1, .05], [.9, .12], [door, .02], [door, -.4]]
    : [[1.66, 0], [1.65, .1], [1.6, .14], [1.53, .12], [1.5, .05], [1.46, .05], [1.44, .1], [1.39, .13], [1.34, .1], [1.32, .03], [1.02, .03], [1, .1], [.96, .13], [.91, .1], [.89, .03], [.86, .03], [door, 0], [door, -.4]]
  for (let k = 1; k < mould.length; k++) {
    const [[w, o], [z, q]] = [mould[k - 1], mould[k]], [a, c] = [arch(w, rise(w), n), arch(z, rise(z), n)]
    for (let i = 1; i < a.length; i++) {
      const m = k > 1 && Math.abs(o - q) < .001 ? shade : light, mid = [(a[i][0] + a[i - 1][0]) / 2, (a[i][1] + a[i - 1][1]) / 2 - spring]
      const facing: P3 = w === z ? [-right[0] * mid[0], -mid[1], -right[2] * mid[0]] : [ahead[0], (q - o) * mid[1] * 3, ahead[2]]
      kit.face(m, facing, p(a[i - 1][0], a[i - 1][1], o), p(a[i][0], a[i][1], o), p(c[i][0], c[i][1], q), p(c[i - 1][0], c[i - 1][1], q))
    }
  }
  for (const s of [-1, 1]) {
    kit.face(shade, right.map(v => -v * s) as P3, p(s * door, 0, 0), p(s * door, 0, -.4), p(s * door, spring, -.4), p(s * door, spring, 0))
    const [a, c] = [s * .74, s * 1.72].sort((x, y) => x - y)
    block(light, a, c, spring - .1, spring - .02, 0, .2); block(light, a - .03, c + .03, spring - .02, spring + .06, 0, .25)
    if (!mobile) for (let x = a + .03; x < c; x += .07) block(light, x, x + .035, spring - .14, spring - .1, 0, .22)
    // Two slender columns with leafy capitals on a low pedestal.
    block(cream, a, c, .5, 1.72, 0, .1)
    for (const x of [s * .97, s * 1.5]) column(x, 1.72, spring - .1, .078, .1)
  }
  function column(x: number, h0: number, h1: number, r: number, out: number, m = light) {
    const H = h1 - h0, [cx, , cz] = p(x, 0, out), sides = mobile ? 6 : 12
    const outline: [number, number][] = [[r * 1.5, 0], [r * 1.5, .04], [r * 1.25, .06], [r * 1.35, .1], [r, .13], [r * .95, H - .27], [r * 1.2, H - .25], [r * 1.05, H - .22], [r * 1.25, H - .1], [r * 1.75, H - .02], [r * 1.75, H]]
    kit.add(m, new THREE.LatheGeometry(outline.map(([a, y]) => new THREE.Vector2(a, y)), sides), new THREE.Matrix4().makeTranslation(cx, g + h0, cz))
    if (!mobile) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; lump(m, [cx + Math.cos(a) * r * 1.5, g + h1 - .13 + (i % 2) * .05, cz + Math.sin(a) * r * 1.5], .032, .05) }
  }
  function lump(m: string, [x, y, z]: P3, r: number, tall: number) { kit.add(m, new THREE.SphereGeometry(1, 5, 4), new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(r, tall, r))) }

  if (!mobile) {
    // Vines and flowers carved in the band of the arch, a head at its top, a putto at each foot.
    const band = arch(1.17, rise(1.17), 26)
    for (let i = 1; i < band.length - 1; i++) {
      const [x, h] = band[i], [a, c] = [band[i - 1], band[i + 1]], l = Math.hypot(c[0] - a[0], c[1] - a[1]), across: P2 = [(c[1] - a[1]) / l, -(c[0] - a[0]) / l], side = i % 2 ? 1 : -1
      lump(light, p(x + across[0] * .07 * side, h + across[1] * .07 * side, .045), .05 + .025 * rand(), .05 + .02 * rand())
      for (let k = 0; k < 3; k++) { const t = rand() * 6.28, r = .06 + .05 * rand(); lump(light, p(x + Math.cos(t) * r, h + Math.sin(t) * r, .04), .018 + .015 * rand(), .024 + .014 * rand()) }
      if (i % 2) kit.add(light, new THREE.TorusGeometry(.06, .013, 4, 9, 4.4).rotateZ(rand() * 6), turned(p(x - across[0] * .05 * side, h - across[1] * .05 * side, .045)))
    }
    lump(light, p(0, spring + rise(1.17) - .02, .06), .085, .12); kit.add(light, new THREE.TorusGeometry(.15, .025, 5, 16), turned(p(0, spring + rise(1.17) - .02, .05)))
    for (const s of [-1, 1]) { const x = s * 1.17; lump(light, p(x, spring + .42, .08), .055, .07); lump(light, p(x, spring + .24, .07), .07, .13); lump(light, p(x + s * .05, spring + .09, .06), .08, .09); for (const k of [-1, 1]) lump(light, p(x + k * .08, spring + .27, .09), .028, .08) }
  }
  function turned(q: P3) { return new THREE.Matrix4().makeRotationY(Math.atan2(ahead[0], ahead[2])).setPosition(...q) }

  // Iron gate: rows of rings and lozenges below, bars with pointed heads, a rail, lobed tracery in the arch.
  {
    const back = -.36, outline = [[-door, 0], [door, 0], [door, spring], ...arch(door, 1.03, n)] as P2[], v = outline.map(q => new THREE.Vector2(...q))
    for (const t of THREE.ShapeUtils.triangulateShape(v, [])) kit.face(deep, ahead, ...t.map(i => p(...outline[i], back - .25)))
    kit.face('smooth:b9b5ad', [0, 1, 0], p(-door - .1, .33, -.4), p(door + .1, .33, -.4), p(door + .1, .33, .3), p(-door - .1, .33, .3)); rect('smooth:c9c5bd', -door - .1, door + .1, -.2, .33, .3)
    const bar = (x0: number, x1: number, h0: number, h1: number, o = back) => rect(iron, x0, x1, h0, h1, o + .02)
    for (const x of [-door + .03, 0, door - .03]) bar(x - .035, x + .035, .33, spring, back + .02)
    for (const h of [.36, .62, 1.0, 1.24, 1.5, 3.12, 3.42, 3.6]) bar(-door, door, h - .025, h + .025, back + .02)
    rect('smooth:2b2e35', -door, door, 3.14, 3.4, back + .01)
    if (!mobile) {
      const loop = (x: number, h: number, r: number, t = .014, tall = 1) => kit.add(iron, new THREE.TorusGeometry(r, t, 4, 12).scale(1, tall, 1), turned(p(x, h, back + .03)))
      for (let i = 0; i < 12; i++) { const x = -door + .1 + i * (2 * door - .2) / 11; loop(x, .49, .055); loop(x, 1.37, .055); loop(x, .81, .062, .014, 2.4) }
      for (let i = 0; i <= 12; i++) { const x = -door + .06 + i * (2 * door - .12) / 12; bar(x - .012, x + .012, 1.5, 3.12); if (i < 12) loop(x + .06, 2.93, .055, .011, 1.8) }
      for (let i = 0; i < 7; i++) { const t = Math.PI * (i + .5) / 7; loop(.5 * Math.cos(t), spring + .1 + .56 * Math.sin(t), .13, .022) }
      loop(0, spring + .33, .19, .018); bar(-.02, .02, spring + .1, spring + .62, back + .03); bar(-.13, .13, spring + .36, spring + .4, back + .03)
    } else for (let i = 1; i < 6; i++) bar(-door + i * door / 3 - .02, -door + i * door / 3 + .02, .33, 4.2)
  }

  // Rose window: rings of stone around a pierced disc, blue glass behind it.
  {
    const h = 8.28, ring = (points: [number, number][], m: string) => kit.add(m, new THREE.LatheGeometry(points.map(([r, o]) => new THREE.Vector2(r, o)), mobile ? 16 : 40).rotateX(Math.PI / 2), turned(p(0, h, 0)))
    ring((mobile ? [[1, 0], [.95, .13], [.86, .05], [.7, .1], [.6, .03], [0, .03]] : [[1.01, 0], [1, .09], [.96, .13], [.89, .11], [.87, .05], [.81, .05], [.79, .08], [.74, .08], [.72, .04], [.67, .04], [.65, .09], [.6, .11], [.56, .07], [.54, .02], [0, .02]] as [number, number][]).reverse() as [number, number][], light)
    const disc = (x: number, y: number, r: number, m: string, o: number) => kit.add(m, new THREE.CircleGeometry(r, mobile ? 8 : 18), turned(p(x, h + y, o)))
    disc(0, 0, .2, 'smooth:6f86ad', .03)
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, c = a + Math.PI / 6
      disc(.29 * Math.cos(c), .29 * Math.sin(c), .1, 'smooth:5d7399', .028)
      if (!mobile) {
        disc(.47 * Math.cos(a), .47 * Math.sin(a), .046, deep, .03)
        for (const [x, y, r] of [[.29 * Math.cos(c), .29 * Math.sin(c), .115], [.47 * Math.cos(a), .47 * Math.sin(a), .058]]) kit.add(light, new THREE.TorusGeometry(r, .016, 4, 14), turned(p(x, h + y, .035)))
        lump(light, p(.235 * Math.cos(a), h + .235 * Math.sin(a), .05), .035, .035)
      }
    }
    if (!mobile) { kit.add(light, new THREE.TorusGeometry(.2, .018, 4, 20), turned(p(0, h, .035))); rect('smooth:c3cfe0', -.012, .012, h - .17, h + .17, .034); rect('smooth:c3cfe0', -.17, .17, h - .012, h + .012, .034) }
    for (const s of [-1, 1]) { column(s * 1.27, 7.42, 8.44, .062, .07); block(light, s * 1.27 - .17, s * 1.27 + .17, 8.44, 8.52, 0, .18) }
    // Raised frame of the panel.
    for (const s of [-1, 1]) block(light, Math.min(s * 1.84, s * 1.9), Math.max(s * 1.84, s * 1.9), 7.72, 9.44, 0, .04)
    block(light, -1.9, 1.9, 9.44, 9.5, 0, .05)
  }

  // Label moulding that steps down beside the arch, the plaque of bronze with its ribbon and palms.
  for (const s of [-1, 1]) {
    const [a, c] = [s * 1.42, s * HALF].sort((x, y) => x - y)
    block(light, a, c, 5.7, 5.82, 0, .1); block(light, Math.min(s * 1.36, s * 1.5), Math.max(s * 1.36, s * 1.5), 5.7, 6.24, 0, .1)
  }
  block(light, -1.5, 1.5, 6.14, 6.27, 0, .1)
  block(light, -.23, .23, 5.62, 6.16, 0, .07); rect('smooth:33322f', -.165, .165, 5.7, 6.08, .085)
  if (!mobile) {
    lump('smooth:4a4843', p(0, 5.9, .09), .08, .1)
    for (const s of [-1, 1]) {
      kit.add(light, new THREE.TorusGeometry(.12, .035, 5, 10, 4).rotateZ(s > 0 ? -.8 : 1), turned(p(s * .2, 6.2, .06)))
      // Palms: a stalk that bends up and outwards, leaflets on both sides.
      for (let i = 0; i < 14; i++) {
        const t = i / 13, x = s * (.2 + .95 * t), h = 5.6 + .1 * t + .17 * t * t, l = .2 * (1 - .55 * t)
        for (const k of [-1, 1]) { const d: P2 = [s * l * .8, k * l * .75], w = .022; kit.face(light, ahead, p(x, h - w, .05), p(x + d[0] * .5, h + d[1] * .5 - w, .075), p(x + d[0], h + d[1], .04), p(x + d[0] * .5, h + d[1] * .5 + w, .075)) }
      }
      for (let i = 0; i < 5; i++) lump(light, p(s * (.25 + .13 * i), 5.5 + .035 * Math.sin(i * 2.2), .05), .07, .03)
    }
  }
  if (!mobile) {
    // Little hanging arches under the label and under the great cornice, leaves on the frieze.
    const pendant = (e: Edge, s: number, h: number, r: number) => { kit.add(light, new THREE.TorusGeometry(r, .022, 4, 7, Math.PI), e.place(s, h, .035)); kit.add(light, new THREE.CylinderGeometry(.03, .045, .07, 6), e.place(s - r, h - .03, .04)) }
    type Edge = { length: number, place: (s: number, h: number, out: number) => THREE.Matrix4 }
    const edges: Edge[] = [0, 7, 6].map(i => {
      const a = body[(i + 1) % 8], c = body[i], l = Math.hypot(c[0] - a[0], c[1] - a[1]), t: P2 = [(c[0] - a[0]) / l, (c[1] - a[1]) / l], turn = Math.atan2(-t[1], t[0])
      const o: P2 = [Math.sin(turn), Math.cos(turn)], out = (o[0] * ahead[0] + o[1] * ahead[2]) > 0 ? 1 : -1
      return { length: l, place: (s, h, d) => new THREE.Matrix4().makeRotationY(turn).setPosition(a[0] + t[0] * s + o[0] * d * out, g + h, a[1] + t[1] * s + o[1] * d * out) }
    })
    for (const e of edges) {
      const count = Math.round(e.length / .28), step = e.length / count
      for (let i = 0; i < count; i++) { pendant(e, step * (i + .5), 9.72, step * .42); pendant(e, step * (i + .5), 9.72, step * .22) }
      const leaves = Math.round(e.length / .15)
      for (let i = 0; i < leaves; i++) {
        kit.add(light, new THREE.SphereGeometry(1, 5, 4).scale(.055, .13, .045), e.place(e.length * (i + .5) / leaves, 6.56 + (i % 2) * .03, .08))
        kit.add(shade, new THREE.BoxGeometry(.05, .05, .05), e.place(e.length * (i + .5) / leaves, 6.27, .1))
      }
    }
    const front = edges[1], middle = front.length / 2
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) pendant(front, middle + s * (.52 + .27 * i), 6.02, .11); for (let i = 0; i < 4; i++) pendant(front, middle + s * (1.62 + .27 * i), 5.58, .11) }
    lump(light, p(0, 6.56, .12), .075, .11)
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) lump(light, p(s * (.12 + .06 * i), 6.6 - .02 * i, .1), .035, .09 - .01 * i)
  }
  // The two cypresses in front, where the LiDAR has them. The one on the left hides half of the façade.
  addPlants(([[5.6, .9, 178, 44], [4.1, -5.9, 143, 36]] as const).map(([u, v, tall, crown]) => { const [x, z] = f0.p2(u, v), tree = plant(x, ground(x, z) - .1, z, kinds.cypress, tall, rand, 1, crown); return tree }))
  // Corner shafts on carved corbels.
  for (const [i, x, out] of [[7, -HALF, 0], [0, HALF, 0], [6, -WIDE, -.95], [1, WIDE, -.95]]) {
    const [cx, cz] = offset(body, .06)[i], sides = mobile ? 6 : 12
    kit.add(shade, new THREE.LatheGeometry([[0, 0], [.05, .02], [.05, .08], [.1, .14], [.13, .26], [.22, .36], [.25, .44], [.27, .46], [.27, .52], [.13, .56], [.085, .62], [.08, 2.35], [.11, 2.38], [.095, 2.42], [.14, 2.66], [.17, 2.7], [.17, 2.76], [0, 2.76]].map(([r, y]) => new THREE.Vector2(r, y)), sides), new THREE.Matrix4().makeTranslation(cx, g + 2.75, cz))
    if (!mobile) for (let k = 0; k < 9; k++) { const a = k * 2 * Math.PI / 9; lump(shade, [cx + Math.cos(a) * .19, g + 3.03 + (k % 2) * .07, cz + Math.sin(a) * .19], .05, .075) }
    void x; void out
  }
  // Joints of the ashlar, and the damp that rises on the dado.
  if (!mobile) {
    for (let h = 2.05; h < 9.6; h += .42) {
      const w = h < 3.6 ? 1.8 : h < 5.6 ? Math.max(.1, 1.72 * Math.sqrt(Math.max(0, 1 - ((h - 3.6) / 1.98) ** 2)) + .05) : h < 7.3 ? 9 : 1.95
      for (const s of [-1, 1]) if (w < HALF) rect('smooth:cbbfae', ...[s * w, s * HALF].sort((a, c) => a - c) as [number, number], h, h + .012, .004)
    }
    for (let i = 0; i < 26; i++) { const x = (rand() < .5 ? -1 : 1) * (.95 + rand() * 1.5), w = .03 + rand() * .12, h = .5 + rand() * .5; rect(rand() < .5 ? 'smooth:cfc7a8' : 'smooth:d6ccb6', x, x + w, .5, h, .116) }
    for (const [i, s] of [[0, 1], [6, -1]] as const) { const a = offset(body, .116)[i], c = offset(body, .116)[(i + 1) % 8], q = (t: number, h: number): P3 => [a[0] + (c[0] - a[0]) * t, g + h, a[1] + (c[1] - a[1]) * t]; for (let k = 0; k < 9; k++) { const t = rand() * .85, w = .05 + rand() * .1, top = .8 + rand() * .65; kit.face(rand() < .5 ? 'smooth:aeaa7c' : 'smooth:c2ba95', [ahead[0] + right[0] * s, 0, ahead[2] + right[2] * s], q(t, .5), q(t + w, .5), q(t + w * .9, top), q(t + w * .1, top)) } }
  }
  // Lower room behind the chapel, only known from the LiDAR.
  const rear = [[2, -6], [2, -9.6], [-2, -9.6], [-2, -6]].map(([x, o]) => at2(x, o)) as P2[]
  kit.walls(cream, rear, low, g + 7); kit.cap('plaster:8f887b', offset(rear, .15), g + 7.08); kit.walls(light, offset(rear, .15), g + 6.85, g + 7.08)

  // Mossy ground behind a kerb, two white planters beside the door.
  const yard = [at2(-3.9, .1), at2(3.9, .1), at2(3.9, 1.7), at2(-3.9, 1.7)], h = g + .13
  kit.prism('stone:8b8549', yard, g - .6, h); const edge = [at2(-3.9, 1.7), at2(3.9, 1.7), at2(3.9, 1.95), at2(-3.9, 1.95)]; kit.prism('stone:b0aca4', edge, g - .6, h + .01)
  obstacles.push({ ring: [yard[0], yard[1], edge[2], edge[3]], top: h, tread: true })
  for (const [x, plant] of [[-1.72, .5], [1.72, .95]]) {
    const pot = [at2(x - .5, .3), at2(x + .5, .3), at2(x + .5, .72), at2(x - .5, .72)]
    kit.walls('smooth:d8d4c4', pot, h, h + .46); kit.walls('smooth:e3dfd1', offset(pot, .03), h + .42, h + .5); kit.cap('plaster:5b4a38', pot, h + .44); kit.cap('smooth:e3dfd1', offset(pot, .03), h + .5, [offset(pot, -.04)])
    bushes.push({ ring: offset(pot, plant > .6 ? -.12 : -.04), base: h + .42, height: plant, round: true, color: 0x5f7742 })
    obstacles.push({ ring: pot, top: h + .5 })
  }
  obstacles.push({ ring: body, top: g + 12.1, edificio: b.edificio }, { ring: rear, top: g + 7.1, edificio: b.edificio })
}

const signed = (r: P2[]) => Math.sign(r.reduce((s, a, i) => { const c = r[(i + 1) % r.length]; return s + a[0] * c[1] - c[0] * a[1] }, 0))
