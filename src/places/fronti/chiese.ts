import { Group } from 'three'
import type { Facades } from '../../buildings.ts'
import type { Ground, Obstacle } from '../../geo.ts'
import { joinModels } from '../../join.ts'
import { FacadeKit, facciata, intonaco } from '../facciata.ts'
import { paint, type P2, type P3 } from '../kit.ts'
import { fronte } from './storici.ts'

// The front of the church of Piazza Cenisio is one curve, convex towards the square, through the three surveyed sides
// (0:4 sides 7 and 8, 0:1 side 0): C3D-102EAAFD foto 7, C3D-1E7686B6 foto 6. A quadratic curve through the middle of the broken line, 0.15 m inside it.
const CURVA: P2[] = [[-191.14, -323.52], [-191.22, -333.81], [-191.61, -335.03], [-194.66, -344.56]]
const TRATTI = CURVA.slice(1).map((q, i) => Math.hypot(q[0] - CURVA[i][0], q[1] - CURVA[i][1]))
const TOTALE = TRATTI.reduce((s, l) => s + l, 0)
const TAGLI = TRATTI.reduce((t, l) => [...t, t.at(-1)! + l / TOTALE], [0])
const curva = (() => {
  let resto = TOTALE / 2, i = 0
  while (resto > TRATTI[i]) resto -= TRATTI[i++]
  const [p, q] = [CURVA[i], CURVA[i + 1]], t = resto / TRATTI[i], m: P2 = [p[0] + (q[0] - p[0]) * t - .15, p[1] + (q[1] - p[1]) * t]
  const [a, d] = [CURVA[0], CURVA[3]], c: P2 = [2 * m[0] - (a[0] + d[0]) / 2, 2 * m[1] - (a[1] + d[1]) / 2]
  return (u: number): P2 => [0, 1].map(j => (1 - u) ** 2 * a[j] + 2 * u * (1 - u) * c[j] + u * u * d[j]) as P2
})()

export function chiese(ground: Ground, obstacles: Obstacle[], mobile: boolean): Record<string, Facades> {
  const materials = {
    mattone: intonaco(0xcdb68c, false), fuga: paint(0xbb9c72, 'smooth'), pietra: paint(0xc7bdae, 'stone'),
    avorio: intonaco(0xe8cdb3, false), calce: paint(0xeee4cd), zoccolo: paint(0xb4a38d), coppi: paint(0xa9613f, 'smooth'),
    ferro: paint(0x454143, 'smooth'), vetro: paint(0x343032, 'smooth'), legno: paint(0x5c4235, 'smooth'),
    noce: paint(0x804d34, 'smooth'), ottone: paint(0xa7885d, 'smooth'),
    travertino: paint(0xe9e3d5), cemento: paint(0x9d9a93, 'smooth'), scalini: paint(0xb0aca3, 'stone'),
  }
  const cenisio = fronte.bind(null, ground, mobile, 'Piazza Cenisio', materials, 'mattone')
  const fianco = cenisio(({ wall, near }) => {
    const { width, block, panel } = wall
    const passo = width / 4
    for (let i = 0; i <= 4; i++) {
      const x = (i - 2) * passo
      block('pietra', x, -1, .56, 17.2, .27)
      if (i === 4) continue
      const u = x + passo / 2
      panel('ferro', u, 2.45, .96, 12.74, .04)
      for (let j = 0; j < 8; j++) near.panel('vetro', u, 2.52 + j * 1.58, .77, 1.45, .065)
      for (const y of [5.47, 10.77]) near.block('pietra', u, y, passo - .54, .12, .09)
    }
  })
  const risvolto = cenisio(({ wall, base }) => wall.panel('ferro', 0, 244.23 - base, wall.width, .89, .04))
  // Retaining wall of the forecourt along the lane, in front of the north flank (C3D-102EAAFD foto 6 and 7, C3D-1E7686B6 foto 7): about 35 m long,
  // 2.5 m high in white travertine. At its east end a portal: two piers 1.5 m wide and 3.5 m high joined by a lintel, the opening 10 m wide;
  // further on a gap of 2.3 m with steps. Positions come from the ground of the photos (+-3 m), lengths and heights from the notes.
  const muro = (k: FacadeKit) => {
    const da: P2 = [-179.3, -359.1], u: P2 = [-.945, .33], pos = (s: number): P2 => [da[0] + u[0] * s, da[1] + u[1] * s]
    const tratto = (s0: number, s1: number, thick: number) => {
      const f = facciata(k, pos(s0), pos(s1), 0), w = s1 - s0, ring = f.footprint(0, w, thick / 2, -thick / 2)
      const heights = ring.map(q => ground(...q))
      return { f, w, ring, low: Math.min(...heights), high: Math.max(...heights), thick }
    }
    const piece = (s0: number, s1: number, h: number, thick: number) => {
      const { f, w, ring, low, high } = tratto(s0, s1, thick)
      f.block('travertino', 0, low - .4, w, high - low + .4 + h, thick / 2, -thick / 2)
      obstacles.push({ ring, top: high + h })
    }
    for (const s of [0, 11.8]) piece(s - .75, s + .75, 3.5, .9)
    {
      const { f, ring, high } = tratto(.75, 11.05, .9)
      f.block('travertino', 0, high + 2.6, 10.3, .9, .45, -.45)
      obstacles.push({ ring, top: high + 3.5, overhead: true })
    }
    const fine = 12.55 + 22.95
    for (let s = 12.55; s < fine;) {
      if (s >= 21.3 && s < 23.6) {
        // In the game the ground is level on both sides: two low steps up and down again, which people can walk over.
        for (const [thick, rise] of [[1.4, .15], [.7, .3]]) {
          const { f, w, ring, low, high } = tratto(21.3, 23.6, thick)
          f.block('travertino', 0, low - .3, w, high - low + .3 + rise, thick / 2, -thick / 2)
          obstacles.push({ ring, top: high + rise, tread: true })
        }
        s = 23.6
        continue
      }
      const e = Math.min(s + 3.6, s < 21.3 ? 21.3 : fine)
      piece(s, e, 2.5, .6)
      s = e
    }
  }
  // North flank, C3D-102EAAFD foto 5 and 6: a grey concrete frame with a tall window on two levels next to the front, then three bays of yellow brick
  // crossed by grey bands, separated by grey pilasters with an eaves of their own. The eaves step down bay after bay; the roof stays as it was.
  const fiancoNord = cenisio(({ wall, near, base, tops }) => {
    const { width, block, panel } = wall, T = tops[0] - base, X = (s: number) => s - width / 2
    const piers: [number, number, number][] = [[.9, 3.6, .4], [7.2, 8.6, 1.4], [12.2, 13.6, 2.4]]
    for (const [a, b, drop] of piers) {
      block('cemento', X((a + b) / 2), -1, b - a, T + 1 - drop - .5, .5)
      block('cemento', X((a + b) / 2), T - drop - .5, b - a + .3, .5, .95, -.1)
    }
    for (const [a, b] of [[3.6, 7.2], [8.6, 12.2], [13.6, width]]) {
      for (const y of [T - 4.2, T - 7.4, T - 10.6]) panel('cemento', X((a + b) / 2), y, b - a - .2, .42, .03)
    }
    const c = X(2.25)
    for (const [y0, y1] of [[T - 15.3, T - 8.3], [T - 7.3, T - 1.8]]) {
      near.panel('vetro', c, Math.max(y0, 3.2), 1, y1 - Math.max(y0, 3.2), .56)
      for (const x of [-.5, .5]) near.panel('ferro', c + x, Math.max(y0, 3.2), .07, y1 - Math.max(y0, 3.2), .58)
      near.panel('ferro', c, y1 - .07, 1.07, .07, .58)
    }
  })
  // The steps fan out along the whole curved front, 16 of them, each the curve pushed out by a depth that shrinks towards the door:
  // 7.9 m deep at the south end and 9.8 m at the north end (AGEA 2024 orthophoto, C3D-102EAAFD foto 7). The sill is at 236.33 m (the door),
  // the risers 17.5 cm, so the lowest tread stands 30 cm over the square at the south end.
  const scalinata = (k: FacadeKit) => {
    const N = 16, PASSI = 24, soglia = 236.33, alzata = .175, fondo = 232.9
    const profondita = (u: number) => u < .53 ? 7.9 : 7.9 + (u - .53) / .47 * 1.9
    const su = Array.from({ length: PASSI + 1 }, (_, j) => j / PASSI)
    const lungo = su.map(u => {
      const [p, q] = [curva(Math.max(0, u - .01)), curva(Math.min(1, u + .01))], l = Math.hypot(q[0] - p[0], q[1] - p[1])
      return { c: curva(u), o: [-(q[1] - p[1]) / l, (q[0] - p[0]) / l] as P2, u }
    })
    for (let i = 0; i < N; i++) {
      const y = soglia - (N - 1 - i) * alzata
      const fuori = lungo.map(({ c, o, u }): P2 => {
        const d = i === N - 1 ? profondita(u) / N + .3 : profondita(u) * (N - i) / N
        return [c[0] + o[0] * d, c[1] + o[1] * d]
      })
      const dentro = lungo.map(({ c, o }): P2 => [c[0] - o[0] * .05, c[1] - o[1] * .05])
      const ring = [...dentro, ...fuori.reverse()]
      k.prism('scalini', ring, fondo, y)
      obstacles.push({ ring, top: y, tread: true })
    }
  }
  // The curve is drawn in strips about 1.2 m wide, each from the foot to the roof line of its own side: the dark course, the stone coping,
  // the joints and the courses of brick follow it. Piece 0, 1, 2 = 0:4 side 7, 0:4 side 8, 0:1 side 0. The portal stands at the fold, as before.
  const curvo = (pezzo: number, ingresso = false): Facades[number] => {
    const build: Facades[number] = ({ a, b }, foot, cuts, tops) => {
      const k = new FacadeKit(mobile), near = k.details, len2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
      const quota = ([x, z]: P2) => {
        const t = Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / len2))
        const i = Math.max(1, cuts.findIndex(c => c >= t)), c = (t - cuts[i - 1]) / ((cuts[i] - cuts[i - 1]) || 1)
        return tops[i - 1] + (tops[i] - tops[i - 1]) * Math.min(1, Math.max(0, c))
      }
      const n = Math.max(1, Math.round((TAGLI[pezzo + 1] - TAGLI[pezzo]) * TOTALE / 1.2))
      const pts = Array.from({ length: n + 1 }, (_, i) => curva(TAGLI[pezzo] + (TAGLI[pezzo + 1] - TAGLI[pezzo]) * i / n))
      const y3 = (p: P2, y: number): P3 => [p[0], y, p[1]]
      pts.slice(1).forEach((q, i) => {
        const p = pts[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]), o: P2 = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l], o3: P3 = [o[0], 0, o[1]]
        const tp = quota(p), tq = quota(q), f = (r: P2, d: number): P2 => [r[0] + o[0] * d, r[1] + o[1] * d]
        k.face('mattone', o3, y3(p, foot), y3(q, foot), y3(q, tq), y3(p, tp))
        k.panel('ferro', p, q, 244.23, 245.12, o, .08)
        k.face('pietra', o3, y3(f(p, .17), tp - .35), y3(f(q, .17), tq - .35), y3(f(q, .17), tq), y3(f(p, .17), tp))
        k.face('pietra', [0, -1, 0], y3(p, tp - .35), y3(q, tq - .35), y3(f(q, .17), tq - .35), y3(f(p, .17), tp - .35))
        near.panel('fuga', [p[0] - o[1] * .024, p[1] + o[0] * .024], [p[0] + o[1] * .024, p[1] - o[0] * .024], foot, tp - .4, o, .065)
        if (!mobile) for (let y = foot; y < Math.min(tp, tq) - .5; y += .286) near.panel('fuga', p, q, y, y + .011, o, .018)
      })
      if (ingresso) {
        const { block, footprint } = facciata(k, [b[0] + .17, b[1] + 1], [b[0] - .17, b[1] - 1], 235.25)
        scalinata(k)
        block('pietra', 0, 1.07, 4.18, 7.33, .3, -.65)
        for (const x of [-1.95, 1.95]) block('calce', x, 1.08, .31, 7.3, .61, .26)
        block('calce', 0, 8.06, 4.26, .36, .65, .26)
        block('vetro', 0, 1.085, 3.59, 6.96, .33, .29)
        for (const x of [-.85, .85]) {
          block('noce', x, 1.09, 1.67, 6.85, .35, .32)
          for (let j = 0; j < 4; j++) {
            const y = 1.25 + j * 1.69
            block('legno', x, y, 1.46, 1.45, .38, .35)
            block('noce', x, y + .08, 1.3, 1.29, .41, .38)
          }
        }
        for (const x of [-.15, .15]) block('ottone', x, 2.25, .048, .46, .47, .4)
        muro(k)
        block('ferro', 0, 20.25, .12, 1.82, .02, -.18)
        block('ferro', 0, 21.41, 1.08, .11, .02, -.18)
        obstacles.push({ ring: footprint(0, 1.08, .02, -.18), top: 257.32 })
      }
      const group = new Group().add(k.build(materials))
      joinModels(group)
      group.name = 'Piazza Cenisio'
      return group
    }
    build.parapet = true
    return build
  }
  const giovanni = fronte(ground, mobile, 'San Giovanni Gerosolimitano', materials, 'avorio', ({ wall, near, base }) => {
    const { panel, footprint, block, relief, width } = wall
    for (const s of [-1, 1]) {
      const x = width / 2 * s
      relief('avorio', [[0, 5.86], [x, 5.86], [x, 8.16], [0, 9.68]], .03, -.26)
      relief('coppi', [[1.32*s, 9.11], [x, 7.95], [x, 8.16], [1.32*s, 9.32]], .22, -.26)
    }
    obstacles.push({ ring: footprint(0, width, .22, -.26), top: base + 9.32 })
    block('zoccolo', 0, -1.2, width, 1.8, .06)
    // Three low, wide steps, the lowest as wide as the pilasters (C3D-60BA0E48, foto 20).
    for (let i = 0; i < 3; i++) {
      const y = .13 * (i + 1), d = 1.7 - i * .5, w = [5.6, 4.3, 3.5][i]
      block('pietra', 0, -.5, w, .5 + y, d)
      obstacles.push({ ring: footprint(0, w, d), top: base + y, tread: true })
    }
    block('calce', 0, .45, 3.64, 4.36, .12)
    panel('vetro', 0, .48, 2.12, 3.72, .14)
    for (const s of [-1, 1]) {
      panel('legno', s * .49, .48, .96, 3.62, .16)
      block('calce', s * 1.55, .28, .51, 4.42, .27)
      near.block('calce', s * 1.55, .21, .66, 1, .33)
      near.block('calce', s * 1.55, 4.46, .71, .21, .34)
      near.block('ottone', s * .11, 1.61, .04, .31, .22, .15)
    }
    block('avorio', 0, 4.77, 3.7, .83, .17)
    for (const [y, w, h, d] of [[4.7, 3.93, .12, .33], [5.41, 3.94, .12, .34], [5.53, 4.21, .13, .45]])
      block('calce', 0, y, w, h, d)
    near.oval('ottone', 0, 5.09, .16, .22, .2)
    block('pietra', 0, 5.66, 1.84, 1.97, .14)
    near.oval('pietra', 0, 7.57, .92, .17, .15)
    panel('calce', 0, 5.66, 1.54, 1.84, .16)
    panel('vetro', 0, 5.66, 1.5, 1.13, .18)
    for (const x of [-.38, 0, .38]) near.panel('legno', x, 5.66, .05, 1.13, .21)
    near.panel('legno', 0, 6.23, 1.5, .05, .21)

    // Bell gable above the portal. The outer jambs are tied into the sloping roof.
    block('avorio', 0, 9.5, 2.74, .2, .27, -.53)
    for (const x of [-1.22, 0, 1.22]) block('avorio', x, x ? 9.2 : 9.59, .3, x ? 1.88 : 1.49, .27, -.53)
    for (const x of [-.61, .61]) {
      const arc = (u: number) => 10.32 + Math.sqrt(Math.max(0, .46**2 - u*u))
      for (let i = 0; i < 10; i++) {
        const l = -.46 + i * .092, r = l + .092
        relief('avorio', [[x + l, arc(l)], [x + r, arc(r)], [x + r, 10.84], [x + l, 10.84]], .27, -.53)
      }
      block('ferro', x, 10.32, .93, .06, -.15, -.27)
      block('ferro', x, 10.08, .055, .4, -.15, -.27)
      relief('ottone', [[x - .27, 9.76], [x + .27, 9.76], [x + .15, 10.2], [x - .15, 10.2]], .02, -.42)
      near.oval('ferro', x, 9.74, .06, .08, -.13)
    }
    for (const x of [-1.22, 0, 1.22]) block('avorio', x, 10.32, .3, .52, .27, -.53)
    relief('avorio', [[-1.42, 10.84], [1.42, 10.84], [0, 12.01]], .27, -.54)
    near.panel('vetro', 0, 11.01, .19, .42, .29)
    obstacles.push({ ring: footprint(0, 2.84, .27, -.54), top: base + 12.01 })
  })
  return {
    '2a56f99cdc284d85-0:4': { 4: fianco, 5: risvolto, 6: risvolto, 7: curvo(0), 8: curvo(1, true) },
    '2a56f99cdc284d85-0:1': { 0: curvo(2) },
    '2a56f99cdc284d85-0:2': { 2: risvolto, 3: fiancoNord },
    'e889794ae8544514-1': { 3: giovanni },
  }
}
