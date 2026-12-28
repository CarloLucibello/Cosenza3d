import { Group } from 'three'
import { pavement, type Slab } from '../corso/paving.ts'
import { random, type Ground, type Obstacle, type Point } from '../geo.ts'
import { Kit, paint } from '../places/kit.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'

// Paving of Piazza della Riforma: outline and flower beds from the aerial view of October 2025, bands from the photograph of 2018 straightened
// on the ground, colours from the one published in 2026, where they have faded. West of x = -610 the bands are guessed: no photo shows them well.
const crema = '#bdb6a7', cotto = '#a37c66', ocra = '#b59d78', grigio = '#a2a4a3', asfalto = '#686763'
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
  [-306.4, -306.5, -306.6, -306.7, -306.6, -306.7, -307, -306.5, -305.2, -304],
  [-306.4, -306.3, -306, -305.2, -304.5, -304.8, -305.3, -304.5, -303, -302],
  [-306.4, -306.3, -306, -303.4, -299.4, -298.8, -298.7, -298.7, -298.8, -300],
  [-298.6, -298.6, -298.6, -298.7, -298.8, -298.7, -298.7, -298.7, -298.8, -300],
]
const FASCE = [crema, cotto, grigio, ocra, crema, cotto, ocra, crema, grigio, cotto, crema]
const CHIOSCO: Point[] = [[-620, -326.6], [-629, -323.6], [-637, -321.5], [-641.4, -322.6], [-644.6, -317.6], [-647.8, -311.6], [-650.6, -305.6], [-650.4, -301.8], [-646, -298.6], [-640, -297.4], [-630, -298], [-620, -298.6]]
// The two traffic islands fill the space between the lanes of the map, about 2.5 m west of where the aerial view shows them.
const ISOLE: Point[][] = [
  [[-650, -315], [-661.6, -296], [-666, -296], [-655.4, -314.3], [-652.5, -316.3]],
  [[-660.4, -313.9], [-671.4, -295.4], [-676, -295.4], [-674, -308.6], [-664.6, -313.6]],
]
// Asphalt between the kerbs and the carriageways of OpenStreetMap, which are narrower than the real ones.
const ASFALTO: Point[][] = [
  [[-644.6, -317.6], [-647.8, -311.6], [-650.6, -305.6], [-650.4, -301.8], [-646, -298.6], [-640, -297.4], [-637.5, -297.5], [-637.5, -294.9], [-658, -295], [-645.2, -316.4]],
  [[-641.4, -322.6], [-637, -321.5], [-629, -323.6], [-620, -326.6], [-612, -329.2], [-604, -331.9], [-606, -333], [-620, -328.9], [-630, -325.9]],
  [[-586, -334], [-583.4, -331], [-575.9, -334], [-551.5, -341.5], [-552, -344]],
  [[-637.5, -297.5], [-630, -298], [-620, -298.6], [-608, -298.7], [-604, -298.8], [-592, -298.7], [-588, -298.8], [-583.4, -300], [-583.4, -300.2], [-572.2, -299], [-554.1, -297], [-554, -290.4], [-590, -292.6], [-626, -294.4], [-637.5, -295]],
]
const CORDOLI: Point[][] = [
  [[-589, -335.6], [-600, -333.2], [-612, -329.2], [-620, -326.6], [-629, -323.6], [-637, -321.5], [-641.4, -322.6], [-644.6, -317.6], [-647.8, -311.6], [-650.6, -305.6], [-650.4, -301.8], [-646, -298.6], [-640, -297.4], [-630, -298], [-620, -298.6], [-608, -298.7], [-592, -298.7], [-586, -299.2]],
]
// Two curved steps and a flower bed around the evergreen, in front of the kiosk: outlines read on the photo of 2026, where the ground is known
// to two or three metres, and closed along the blind side of the kiosk.
const DIETRO: Point[] = [[-626.3, -304], [-629.5, -306.4], [-631.7, -309.5], [-634.5, -313.7]]
const GRADONI: [Point[], number][] = [
  [[[-634.7, -317.4], [-630, -318.3], [-624, -318.4], [-618.5, -318], [-615, -316.4], [-612.4, -313.6], [-611, -310.4], [-611, -307.2], [-612.4, -304.4], [-616, -302.8], [-621, -302.6], ...DIETRO], .17],
  [[[-633, -313.4], [-628.6, -314.4], [-624, -314.6], [-619.6, -314], [-616.2, -312.4], [-614, -309.8], [-613.6, -307.2], [-615.4, -305], [-620, -304], ...DIETRO.slice(0, 3)], .34],
]
const AIUOLA_ALBERO: Point[] = [[-628.6, -310.6], [-625, -311.9], [-621, -311.7], [-618, -310.2], [-616.4, -307.8], [-618, -306], [-622, -305.2], [-626, -305.8], [-628.4, -307.8]]
// Trees of the survey that are no longer there, or that the photographs show with another crown.
const VIA: Point[] = [[-596.5, -320.5], [-624.1, -307.8]]
// Crescents with a green kerb, both edges from west to east.
const AIUOLE: [Point[], Point[]][] = [
  [[[-602.4, -326.6], [-600.6, -324.6], [-597, -323.6], [-593.4, -323.7], [-590.2, -325], [-588.4, -327.6]], [[-602.4, -326.6], [-600.2, -327.5], [-596.4, -326.7], [-592.6, -327.1], [-589.6, -328.4], [-588.4, -327.6]]],
  [[[-603.9, -304.8], [-603, -306.6], [-599.6, -307], [-595, -306.4], [-590.4, -304.3]], [[-603.9, -304.8], [-602.6, -303.2], [-599.6, -303.4], [-595, -303.9], [-590.4, -304.3]]],
]

/** Three more points between each pair, on a curve through all of them. */
export const curva = (list: Point[]) => list.flatMap((p, i) => {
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
  for (const line of CORDOLI) for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]], length = Math.hypot(bx - ax, bz - az), n = Math.ceil(length / 5), [ux, uz] = [(bz - az) / length * .14, (ax - bx) / length * .14]
    for (let j = 0; j < n; j++) {
      const [p, q] = [j / n, (j + 1) / n].map((t): Point => [ax + (bx - ax) * t, az + (bz - az) * t]), y = ([x, z]: Point) => ground(x, z)
      const corner = (o: Point, side: number, h: number): [number, number, number] => [o[0] + ux * side, y(o) + h, o[1] + uz * side]
      k.face('stone', [0, 1, 0], corner(p, -1, .13), corner(q, -1, .13), corner(q, 1, .13), corner(p, 1, .13))
      for (const side of [-1, 1]) k.face('stone', [ux * side, 0, uz * side], corner(p, side, -.2), corner(q, side, -.2), corner(q, side, .13), corner(p, side, .13))
    }
  }
  // The steps follow the slope of the ground, as the paving does: whoever walks climbs them.
  for (const [ring, rise] of GRADONI) {
    const list = mobile ? ring : curva([...ring, ring[0]]).slice(0, -1), top = (x: number, z: number) => ground(x, z) + rise
    k.walls('stone', list, (x, z) => ground(x, z) - .1, top)
    object.add(pavement([{ ring: list, color: crema, kind: 'seamless', lift: rise }], ground))
    obstacles.push({ ring: list, top: Math.max(...list.map(p => top(...p))), tread: top })
  }
  {
    const ring = mobile ? AIUOLA_ALBERO : curva([...AIUOLA_ALBERO, AIUOLA_ALBERO[0]]).slice(0, -1), top = Math.max(...ring.map(p => ground(...p))) + .55
    k.prism('kerb', ring, (x, z) => ground(x, z), top)
    k.cap('soil', ring.map(([x, z]): Point => [-622.6 + (x + 622.6) * .92, -308.4 + (z + 308.4) * .88]), top + .02)
    obstacles.push({ ring, top })
    const n = mobile ? 5 : 12
    addPlants(Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return plant(-622.6 + Math.cos(a) * 4.6, top - .05, -308.5 + Math.sin(a) * 2, kinds.shrub, 6 + Math.floor(rand() * 4), rand, .9) }))
  }
  for (const [x, z] of VIA) obstacles.push({ ring: [[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]], top: ground(x, z) + .04, tread: true })
  // The evergreen behind the kiosk: height from the survey, dense crown down to the terrace.
  const evergreen = plant(-624.6, ground(-624.6, -308.4), -308.4, kinds.broadleaf, 176, rand, 1, 52)
  addPlants([[...evergreen.slice(0, 7), .045, .075, .035] as typeof evergreen])
  object.add(k.build({ kerb: paint(0x94b89c, 'smooth'), soil: paint(0x5d5138, 'smooth'), stone: paint(0xc9c0ae) }))
  return { object, obstacles }
}
