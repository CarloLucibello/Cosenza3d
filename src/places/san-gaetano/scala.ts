import { random, type Ground, type Obstacle } from '../../geo.ts'
import { accendi } from '../../lampade.ts'
import { edge, landing, leftWall, rise, treads } from '../../sagrato.ts'
import { addPlants, kinds, plant } from '../../vegetation.ts'
import { facciata, type FacadeKit } from '../facciata.ts'
import type { P2, P3 } from '../kit.ts'
import { tornito, type Face } from './muro.ts'

/** Steps, planters, lamp and pots before the church. The plan is read from three photographs: half a metre of doubt on the left side. */
export function scala(k: FacadeKit, f: Face, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  const near = k.details, rand = random(1602), sides = mobile ? 8 : 14, below = (x: number, z: number) => ground(x, z) - .3
  const at = ([x, d]: P2) => f.at(x, d), solid = (ring: P2[], top: number, tread = true) => obstacles.push({ ring, top, ...tread ? { tread: true as const } : {} })
  // The last two steps turn round the corner of the planter.
  const piede = (i: number): [P2, P2] => i <= 14 ? edge(i) : [[1.15 + .1 * (i - 14), 8.16 + .4 * (i - 14)], [6.75 + .3 * (i - 14), 5.65 + .32 * (i - 14)]]
  const [l0, r0] = piede(0), pianerottolo = [[-5.7, 0], [2.3, 0], r0, l0, [-3.5, 2.75]].map(p => at(p as P2))
  k.prism('granito', pianerottolo, below, landing)
  solid(pianerottolo, landing)
  for (let i = 1; i <= treads; i++) {
    const [a, b] = piede(i - 1), [c, d] = piede(i), ring = [a, b, d, c].map(at), top = landing - rise * i
    k.prism('granito', ring, (x, z) => Math.min(top - .2, below(x, z)), top)
    solid(ring, top)
  }

  // Planters step down on both sides: a concrete rim, then soil a hand below.
  const aiuola = (ring: P2[], top: number) => {
    const w = ring.map(at), c = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0])
    const dentro = ring.map(([x, d]) => { const l = Math.hypot(x - c[0], d - c[1]), t = 1 - .2 / l; return at([c[0] + (x - c[0]) * t, c[1] + (d - c[1]) * t]) })
    k.walls('cemento', w, below, top)
    k.cap('cemento', w, top, [dentro])
    k.walls('cemento', dentro, top - .12, top, true)
    k.cap('terra', dentro, top - .1)
    solid(w, top, false)
  }
  const house = (d: number) => leftWall(d) - .1
  for (let j = 0; j < 4; j++) {
    const [a] = piede(3 * j), [b] = piede(3 * j + 3), top = landing + .04 - .46 * j
    aiuola([[house(a[1]), a[1]], a, b, [Math.min(house(b[1]), b[0] - .05), b[1]]], top)
  }
  const base = [[house(7.38), 7.38], [.87, 7.38], [.6, 8.34], [house(8.34), 8.34]].map(p => at(p as P2))
  k.prism('granito', base, below, 242.05)
  solid(base, 242.05)
  const destra: [P2[], number][] = [
    [[[2.3, 0], [5.72, 0], [5.72, 2.2], [3.155, 2.75], [2.3, 2]], landing + .04], [[[3.155, 2.75], [5.72, 2.2], [5.8, 3.1], [4.01, 3.5]], 243.42],
    [[[4.01, 3.5], [5.8, 3.1], [6.3, 3.7], [4.865, 4.25]], 242.98], [[[4.865, 4.25], [6.3, 3.7], [6.62, 4.6], [5.72, 5]], 242.5],
  ]
  for (const [ring, top] of destra) aiuola(ring, top)
  const angolo = [[5.72, 5], [6.62, 4.6], [7.05, 5.85], [6.45, 5.75]].map(p => at(p as P2))
  k.prism('cemento', angolo, below, 242.06)
  solid(angolo, 242.06, false)

  // Lavender and rosemary on the right, mixed shrubs on the left.
  const verdi: [number, number, number, number][] = [
    [3.5, 1.5, landing, 7], [4.4, 1.3, landing, 9], [5.2, 1.5, landing, 9], [4.2, 2.85, 243.3, 10], [5, 2.75, 243.3, 11], [5.45, 2.9, 243.3, 9], [5.1, 3.7, 242.9, 11], [5.75, 3.5, 242.9, 10], [5.7, 4.4, 242.4, 8], [6.1, 4.2, 242.4, 7],
    [-2.3, 3.3, landing, 6], [-1.2, 3.35, landing, 8], [-1.8, 4.5, 243.4, 7], [-.8, 4.6, 243.4, 6], [-1.2, 5.6, 242.9, 6], [-.2, 5.9, 242.9, 5], [-.7, 6.75, 242.45, 6], [.2, 6.9, 242.45, 5],
  ]
  addPlants(verdi.map(([x, d, y, h]) => {
    const [u, v] = at([x, d]), p = plant(u, y - .08, v, kinds.shrub, h, rand, 1, h * .5), t = .8 + .4 * rand()
    // Lavender is greyer than the shrubs of the town.
    if (x > 2) p.splice(7, 3, .075 * t, .095 * t, .062 * t)
    return p
  }))

  // Rope handrails on iron posts.
  const corda = (punti: P3[]) => {
    for (const [x, y, z] of punti) near.prism('ferro', [[x - .02, z - .02], [x + .02, z - .02], [x + .02, z + .02], [x - .02, z + .02]], y - .95, y)
    for (let i = 1; i < punti.length; i++) {
      const [a, b] = [punti[i - 1], punti[i]], g = facciata(near, [a[0], a[2]], [b[0], b[2]], 0), w = g.width / 2
      for (const d of [.018, -.018]) g.relief('ferro', [[-w, a[1] - .045], [w, b[1] - .045], [w, b[1] - .005], [-w, a[1] - .005]], d)
    }
  }
  const palo = (p: P2, y: number): P3 => { const [x, z] = at(p); return [x, y + .95, z] }
  corda([0, 3, 6, 9, 12].map(i => palo([edge(i)[0][0] - .1, edge(i)[0][1]], landing - rise * i)))
  corda([0, 3, 6, 9].map(i => palo([edge(i)[1][0] + .1, edge(i)[1][1]], landing - rise * i)))
  corda([palo([-3.2, 2.65], landing), palo([-1.7, 2.65], landing), palo([-.5, 2.62], landing)])

  // Cast-iron lamp and the green sign of the church, on the last planters.
  const lampione = f.at(6.55, 5.35)
  accendi('globe', [lampione[0], 245.1, lampione[1]])
  tornito(k, 'ghisa', lampione, 242.06, [[.2, 0], [.2, .1], [.15, .14], [.15, .7], [.19, .76], [.12, .84], [.06, .95], [.05, 1.6], [.075, 1.64], [.045, 1.7], [.04, 2.75], [.09, 2.8], [.05, 2.86]], 8)
  tornito(k, 'vetroLampione', lampione, 244.92, [[.13, 0], [.22, .38]], 6)
  tornito(k, 'ghisa', lampione, 245.3, [[.26, 0], [.25, .04], [.12, .17], [.05, .2], [.03, .32], [0, .36]], 6)
  solid(f.footprint(6.55, .4, 5.55, 5.15), 245.6, false)
  const asta = f.at(5.62, 5.12), dir: P2 = f.at(5.62 + .84, 5.12 - .54), l = facciata(k, f.at(5.62 - .84, 5.12 + .54), dir, 0)
  tornito(k, 'ghisa', asta, 242.4, [[.035, 0], [.035, 3.18]], 6)
  l.panel('cartello', -.04, 245.14, .62, .42, .05)
  l.block('ghisa', -.04, 245.13, .64, .44, .045, .015)

  // Pots: a terracotta urn on the step by the house, two tall vases on the landing, round concrete tubs with yuccas on the square.
  tornito(k, 'cotto', at([-.19, 7.78]), 242.05, [[.2, 0], [.16, .06], [.1, .5], [.12, .56], [.27, .72], [.31, .86], [.27, .86]], sides)
  for (const p of [[-3.1, 2.35], [-1.9, 2.35]] as P2[]) tornito(k, 'coccio', at(p), landing, [[.2, 0], [.25, .5], [.22, .72], [.25, .78], [.2, .78]], sides)
  const yucca = (p: P2, y: number, alta: number, teste: [number, number, number, number][]) => {
    const [x, z] = p, foglie = mobile ? 22 : 54
    for (const [dx, dz, h, r] of teste) {
      const c: P3 = [x + dx, y + h, z + dz]
      tornito(k, 'fusto', [x + dx * .6, z + dz * .6], y - .05, [[.09, 0], [.06, h + .02]], 6)
      for (let i = 0; i < foglie; i++) {
        const w = i * 2.4 + rand() * .4, lean = 1.95 - 1.75 * i / foglie + rand() * .15, len = r * (.8 + rand() * .35), s = Math.sin(w), q = Math.cos(w), half = .03 * alta
        const point = (t: number, o: number): P3 => { const a = lean * (.62 + .5 * t), u = len * t * Math.sin(a); return [c[0] + q * u - s * o, c[1] + len * t * Math.cos(a), c[2] + s * u + q * o] }
        for (const n of [1, -1]) {
          near.face('foglieYucca', [q * .4 * n, n, s * .4 * n], point(0, -half * .7), point(0, half * .7), point(.5, half), point(.5, -half))
          near.face('foglieYucca', [q * .4 * n, n, s * .4 * n], point(.5, -half), point(.5, half), point(1, 0))
        }
      }
      // From afar the phones keep a plain tuft.
      if (mobile) tornito(k, 'chioma', [c[0], c[2]], c[1] - r * .45, [[.05, 0], [r * .6, r * .45], [r * .35, r * .95], [0, r * 1.2]], 6)
    }
  }
  const vasca = (p: P2, r: number, teste: [number, number, number, number][]) => {
    const w = at(p), y = ground(...w)
    tornito(k, 'cemento', w, y - .1, [[r * .86, 0], [r, .14], [r, .3], [r * .93, .36], [r * .93, .42], [r * 1.03, .5], [r * 1.03, .64], [r * .88, .68]], sides + 4)
    k.cap('terra', Array.from({ length: sides }, (_, i): P2 => [w[0] + r * .9 * Math.cos(2 * Math.PI * i / sides), w[1] + r * .9 * Math.sin(2 * Math.PI * i / sides)]), y + .56)
    yucca(w, y + .56, 1, teste)
    solid(Array.from({ length: 8 }, (_, i): P2 => [w[0] + r * Math.cos(Math.PI * i / 4), w[1] + r * Math.sin(Math.PI * i / 4)]), y + 1.1, false)
  }
  vasca([12, 5.62], .82, [[-.12, .05, .32, .62], [.2, -.1, .18, .5]])
  vasca([16.1, 14.5], .8, [[0, 0, .8, .68], [.4, .2, .1, .42], [-.4, .25, .08, .42]])
  vasca([14.4, -2.4], .6, [[0, 0, .5, .65]])
}
