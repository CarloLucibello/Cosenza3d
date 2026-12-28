import { Group } from 'three'
import { pavement, type Slab } from '../corso/paving.ts'
import { random, type Ground, type Obstacle, type Point } from '../geo.ts'
import { Kit, paint } from '../places/kit.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'

// Paving of Piazza della Riforma: outline and flower beds from the aerial view of October 2025, bands from the photograph of 2018 straightened
// on the ground, colours from the one published in 2026, where they have faded. West of x = -610 the bands are guessed: no photo shows them well.
const crema = '#c4b9a5', cotto = '#a98770', ocra = '#bba581', grigio = '#b9b5ab', asfalto = '#686763'
const X = [-620, -616, -612, -608, -604, -600, -596, -592, -588, -583.4]
// Edges of the bands from north to south at every X, and the colour between each edge and the next. Two equal edges close a band.
const BORDI: number[][] = [
  [-326.6, -327.9, -329.2, -330.5, -331.9, -333.2, -334.2, -335.2, -335.4, -331],
  [-324.6, -324.8, -325, -325.2, -328.5, -333.2, -334.2, -335.2, -335.4, -331],
  [-324.6, -324.8, -325, -325.2, -323.9, -322, -321, -321.9, -323, -323.6],
  [-324.6, -324.5, -324.3, -323.4, -322, -320.4, -319.6, -319.8, -320.5, -321],
  [-324.6, -323.6, -322.3, -321.3, -320.6, -320, -319.3, -319, -319.2, -319.5],
  [-319, -319, -318.9, -318, -315.8, -317.1, -318.3, -318.1, -317.4, -317],
  [-319, -318.9, -314.8, -312.3, -312.9, -314.5, -317.2, -317.3, -316.5, -316],
  [-319, -318.8, -312.6, -309.5, -310.6, -311.7, -312.1, -311.2, -309.5, -308],
  [-305.5, -306.2, -307.4, -306.7, -306.6, -306.7, -307, -306.5, -305.2, -304],
  [-305.5, -306.2, -306.9, -305.2, -304.5, -304.8, -305.3, -304.5, -303, -302],
  [-305.5, -306.2, -306.8, -304.8, -301, -299.4, -298.8, -298.8, -298.9, -300],
]
const FASCE = [crema, cotto, grigio, ocra, crema, cotto, ocra, crema, grigio, cotto]
const CHIOSCO: Point[] = [[-620, -326.6], [-629, -323.6], [-637, -321.5], [-641, -316], [-641.2, -309], [-639.5, -304.5], [-634, -300.2], [-626, -299.8], [-620, -305.5]]
const ISOLE: Point[][] = [
  [[-642.9, -314.3], [-641.2, -309], [-639.5, -304.5], [-634, -300.2], [-637.5, -300.2], [-637.5, -295.4], [-641.5, -299.3], [-653.2, -301]],
  // The two traffic islands fill the space between the lanes of the map, about 2.5 m west of where the aerial view shows them.
  [[-650, -315], [-661.6, -296], [-666, -296], [-655.4, -314.3], [-652.5, -316.3]],
  [[-660.4, -313.9], [-671.4, -295.4], [-676, -295.4], [-674, -308.6], [-664.6, -313.6]],
]
// Asphalt between the kerbs and the carriageways of OpenStreetMap, which are narrower than the real ones.
const ASFALTO: Point[][] = [
  [[-642.6, -320.8], [-641.4, -322.6], [-637, -321.5], [-641, -316]],
  [[-642.6, -320.8], [-641, -316], [-641.2, -309], [-642.9, -314.3], [-653.2, -301], [-641.5, -299.3], [-637.5, -295.4], [-637.5, -294.9], [-658, -295], [-645.2, -316]],
  [[-641.4, -322.6], [-637, -321.5], [-629, -323.6], [-620, -326.6], [-612, -329.2], [-604, -331.9], [-606, -333], [-620, -328.9], [-630, -325.9]],
  [[-586, -334], [-583.4, -331], [-575.9, -334], [-551.5, -341.5], [-552, -344]],
  [[-637.5, -300.2], [-634, -300.2], [-626, -299.8], [-620, -305.5], [-616, -306.2], [-612, -306.8], [-608, -304.8], [-604, -301], [-600, -299.4], [-596, -298.8], [-588, -298.9], [-583.4, -300.2], [-572.2, -299],
    [-554.1, -297], [-554, -290.4], [-590, -292.6], [-626, -294.4], [-637.5, -295]],
]
// Trees of the survey that are no longer there, or that the photographs show with another crown.
const VIA: Point[] = [[-596.5, -320.5], [-624.1, -307.8]]
// Crescents with a green kerb, both edges from west to east.
const AIUOLE: [Point[], Point[]][] = [
  [[[-602.4, -326.6], [-600.6, -324.6], [-597, -323.6], [-593.4, -323.7], [-590.2, -325], [-588.4, -327.6]], [[-602.4, -326.6], [-600.2, -327.5], [-596.4, -326.7], [-592.6, -327.1], [-589.6, -328.4], [-588.4, -327.6]]],
  [[[-603.9, -304.8], [-603, -306.6], [-599.6, -307], [-595, -306.4], [-590.4, -304.3]], [[-603.9, -304.8], [-602.6, -303.2], [-599.6, -303.4], [-595, -303.9], [-590.4, -304.3]]],
]

/** Three more points between each pair, on a curve through all of them. */
const curva = (list: Point[]) => list.flatMap((p, i) => {
  const q = list[i + 1]
  if (!q) return [p]
  const o = list[i - 1] ?? p, r = list[i + 2] ?? q
  return [0, .25, .5, .75].map(t => [0, 1].map(k => .5 * (2 * p[k] + (q[k] - o[k]) * t + (2 * o[k] - 5 * p[k] + 4 * q[k] - r[k]) * t * t + (3 * p[k] - o[k] - 3 * q[k] + r[k]) * t ** 3)) as Point)
})

const dritta = (list: Point[]) => list.flatMap((p, i) => {
  const q = list[i + 1]
  return q ? [0, .25, .5, .75].map((t): Point => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]) : [p]
})

export function piazza(ground: Ground, mobile: boolean) {
  const bordi = BORDI.map((zs, i) => (i && i < BORDI.length - 1 ? curva : dritta)(X.map((x, k): Point => [x, zs[k]])))
  // Curves that meet may cross by a few centimetres: every edge stays south of the one before it.
  for (let i = 1; i < bordi.length; i++) bordi[i] = bordi[i].map(([x, z], k): Point => [x, Math.max(z, bordi[i - 1][k][1])])
  const slabs: Slab[] = []
  // One strip per step along the square: neighbouring bands share their edges, so nothing overlaps and nothing flickers.
  FASCE.forEach((color, i) => {
    const [a, b] = [bordi[i], bordi[i + 1]]
    for (let k = 1; k < a.length; k++) {
      const ring: Point[] = [a[k - 1], a[k], b[k], b[k - 1]]
      if (Math.max(b[k][1] - a[k][1], b[k - 1][1] - a[k - 1][1]) > .002) slabs.push({ ring, color, kind: 'seamless', lift: .06 })
    }
  })
  for (const ring of [CHIOSCO, ...ISOLE]) slabs.push({ ring, color: crema, kind: 'seamless', lift: .06 })
  for (const ring of ASFALTO) slabs.push({ ring, color: asfalto, kind: 'seamless', lift: .06 })
  const object = new Group(), obstacles: Obstacle[] = [], k = new Kit(), rand = random(5120)
  object.add(pavement(slabs, ground))
  for (const [north, south] of AIUOLE) {
    const [a, b] = mobile ? [north, south] : [curva(north), curva(south)], ring = [...a, ...b.slice(1, -1).reverse()]
    const level = ring.reduce((s, p) => s + ground(...p) / ring.length, 0), top = level + .5
    const between = (t: number, side: number): Point => { const i = Math.min(a.length - 2, Math.floor(t * (a.length - 1))), f = t * (a.length - 1) - i, at = (l: Point[], k: number) => l[i][k] + (l[i + 1][k] - l[i][k]) * f; return [0, 1].map(k => at(a, k) + (at(b, k) - at(a, k)) * side) as Point }
    k.prism('kerb', ring, level - .3, top)
    const steps = Array.from({ length: 9 }, (_, i) => .06 + i * .11)
    k.prism('soil', [...steps.map(t => between(t, .14)), ...steps.map(t => between(t, .86)).reverse()], top - .05, top + .03)
    obstacles.push({ ring, top })
    const n = mobile ? 5 : 10
    addPlants(Array.from({ length: n }, (_, i) => { const [x, z] = between(.12 + .76 * i / (n - 1), .4 + rand() * .2); return plant(x, top - .05, z, kinds.shrub, 7 + Math.floor(rand() * 5), rand, .9) }))
  }
  for (const [x, z] of VIA) obstacles.push({ ring: [[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]], top: ground(x, z) + .04, tread: true })
  // The evergreen behind the kiosk: height from the survey, dense crown down to the terrace.
  const evergreen = plant(-624.6, ground(-624.6, -308.4), -308.4, kinds.broadleaf, 176, rand, 1, 78)
  addPlants([[...evergreen.slice(0, 7), .045, .075, .035] as typeof evergreen])
  object.add(k.build({ kerb: paint(0x94b89c, 'smooth'), soil: paint(0x5d5138, 'smooth') }))
  return { object, obstacles }
}
