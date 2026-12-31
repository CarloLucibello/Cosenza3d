import * as THREE from 'three'
import { oval, pavement, type Slab } from '../corso/paving.ts'
import { random, type Ground, type Obstacle, type Point } from '../geo.ts'
import { joinModels } from '../join.ts'
import { accendi } from '../lampade.ts'
import { Kit, paint, type Frame, type P3 } from '../places/kit.ts'
import { backlit, redGlow } from '../superfici.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'
import { vetrine } from './vetrine.ts'

// Local X runs along the café from the last step, Z points towards the opposite façade.
const rect = (x: number, z: number, w: number, d: number): Point[] =>
  [[x, z], [x + w, z], [x + w, z + d], [x, z + d]]

function lastricato(f: Frame, y: number, ground: Ground, end: number) {
  const world = (ring: Point[]) => ring.map(([x, z]) => f.p2(-z, x))
  const slabs: Slab[] = []
  const tile = (ring: Point[], color: string, kind: Slab['kind'] = 'tile') => {
    slabs.push({ ring: world(ring), color, kind, worn: true, lift: 0 })
  }
  const sand = '#a08d7e', clay = '#997d70', grey = '#877a72'
  tile(rect(0, 0, 4, 2), '#a28f79', 'inlay')
  tile(rect(4, 0, 7, 2), sand)
  tile(rect(0, 2, 1, 8), grey)
  tile(rect(1, 2, 1, 8), '#906c5d', 'inlay')
  tile(rect(2, 2, 4, 8), clay)
  tile(rect(6, 2, 5, 8), sand)
  tile(rect(11, 0, 11, 16 / 3), sand)

  // Split along the hinge of the ramp so the triangles and the walking surface agree.
  const w = 8 / 3, rise = Math.max(0, ground(...f.p2(-end, w)) + .04 - y)
  tile([[0, 10], [w, 10], [w, end]], grey)
  tile([[0, 10], [0, end], [w, end]], grey)
  const local = f.matrix(0, 0, 0).invert(), point = new THREE.Vector3()
  const height = (x: number, z: number) => {
    const { x: s, z: t } = point.set(x, 0, z).applyMatrix4(local)
    return y + rise * Math.max(0, Math.min(s / w, (t - 10) / (end - 10))) - .022 * Math.max(0, s - 11)
  }
  const ring = world([[0, 0], [11, 0], [22, 0], [22, 16 / 3], [11, 16 / 3], [11, 10], [w, 10], [w, end], [0, end]])
  const edge = new Kit()
  edge.walls('stone', ring, y - 1, height)
  const object = new THREE.Group()
  const floor = pavement(slabs, height)
  redGlow(floor.material, f.p2(-canopyZ, canopyX))
  object.add(floor, edge.build({ stone: paint(0x95887c) }))
  const tread = { ring, top: y + rise, tread: height }
  return { object, tread }
}

function elementi(f: Frame, level: number, mobile: boolean, obstacles: Obstacle[]) {
  const k = new Kit()
  const world = (ring: Point[]) => ring.map(([x, z]) => f.p2(-z, x))
  const block = (ring: Point[], y: number, overhead = false) =>
    obstacles.push({ ring: world(ring), top: level + y, overhead })
  const step = (ring: Point[], top: number, m: string) => {
    k.prism(m, ring, -.16, top)
    obstacles.push({ ring: world(ring), top: level + top, tread: true })
  }
  const box = (m: string, x: number, z: number, w: number, d: number, low: number, high: number) =>
    k.add(m, new THREE.BoxGeometry(w, high - low, d).translate(x, (low + high) / 2, z))
  const cylinder = (m: string, x: number, z: number, low: number, high: number, r: number, base = r, n = mobile ? 8 : 14) =>
    k.add(m, new THREE.CylinderGeometry(r, base, high - low, n).translate(x, (low + high) / 2, z))
  const rod = (m: string, a: P3, b: P3, r: number) => {
    const start = new THREE.Vector3(...a), delta = new THREE.Vector3(...b).sub(start)
    const shape = new THREE.CylinderGeometry(r, r, delta.length(), 5, 1, true)
    const center = start.addScaledVector(delta, .5)
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()))
    k.add(m, shape.translate(center.x, center.y, center.z))
  }

  return { k, mobile, box, cylinder, rod, block, step }
}

type Elementi = ReturnType<typeof elementi>

function locale({ k, box, rod, block }: Elementi) {
  // The wall of the steps hides the eastern end of 68e82d9e88794b87-0.
  box('intonaco', 3.54, .06, 7.1, .17, -.22, 3.54)
  for (const [left, right] of [[0, 1.48], [3.53, 4.26], [5.98, 7.1]]) {
    box('intonaco', (left + right) / 2, .22, right - left, .2, -.06, 3)
    box('base', (left + right) / 2, .325, right - left, .026, 0, .095)
  }
  box('intonaco', 3.55, .22, 7.1, .2, 2.96, 3.45)
  for (let i = 0; i < 3; i++) box('cornice', 3.55, .32, 7.14, .15 + .09 * i, 3.3 + .064 * i, 3.364 + .064 * i)
  block(rect(0, 0, 7.1, .32), 3.54)
  box('soglia', 5.12, .28, 1.77, .3, -.02, .055)
  box('tappeto', 5.12, .78, 1.65, .71, 0, .018)

  // Sloping fabric with closed cheeks, a short valance and two brackets.
  const top = new THREE.BoxGeometry(4.86, .045, 1.04).rotateX(.27)
  k.add('tela', top.translate(3.74, 3.025, .81))
  for (const x of [1.32, 6.16]) {
    const triangle: P3[] = [[x, 3.16, .32], [x, 2.89, 1.31], [x, 2.89, .32]]
    k.face('tela', [x - 3.74, 0, 0], ...triangle)
    rod('ferro', [x, 2.58, .32], [x, 2.87, 1.29], .016)
  }
  box('tela', 3.74, 1.31, 4.86, .035, 2.69, 2.91)
  block(rect(1.31, .32, 4.86, 1.01), 3.19, true)

  // Folded screen over the gate of the alley, with four tapered planters at the return.
  const screen: Point[] = [[7.08, .03], [10.05, .03], [10.05, 1.64]]
  for (const [x, z] of screen) box('ferro', x, z, .045, .045, -.22, 1.77)
  for (let i = 0; i < 2; i++) {
    const [a, b] = screen.slice(i, i + 2)
    for (const side of [-1, 1]) k.wall(i && side > 0 ? 'avorio' : 'tela', a, b, i ? 0 : .48, 1.76, side)
  }
  for (const side of [-1, 1]) k.face('tela', [0, 0, side], [7.08, 1.76, .03], [8.56, 2.07, .03], [10.05, 1.76, .03])
  for (let i = 1; i < 18; i++) box('ferro', 7.08 + i * .165, .03, .014, .014, .045, .48)
  box('ferro', 8.56, .03, 2.98, .032, .025, .055)
  block(rect(7.08, -.02, 3, .1), 2.07)
  block(rect(9.98, 0, .55, 1.64), 1.77)
  for (let i = 0; i < 4; i++) {
    const z = .22 + i * .4
    k.add('vaso', new THREE.CylinderGeometry(.26, .19, .56, 4).rotateY(Math.PI / 4).translate(10.3, .28, z))
    box('terra', 10.3, z, .32, .32, .56, .57)
  }
}

function intorno({ k, box, rod, cylinder, block, step, mobile }: Elementi) {
  // b01695212f0742fc-0:2, beyond the screen.
  box('avorio', 15.58, .304, 1.81, .21, -.18, 2.82)
  box('legno', 15.58, .417, 1.46, .065, -.12, 2.64)
  box('smerigliato', 15.58, .46, 1.32, .035, .12, 2.52)
  box('avorio', 15.58, .49, 1.33, .025, 1.8, 2)
  box('acciaio', 15.05, .496, .029, .028, .82, 1.31)
  box('soglia', 15.58, .55, 1.75, .41, -.15, -.042)
  k.add('avorio', new THREE.BoxGeometry(2.64, .06, 1.13).rotateX(.28).translate(15.58, 2.92, .76))
  box('avorio', 15.58, 1.29, 2.64, .05, 2.62, 2.78)
  box('ferro', 13.78, .35, 1.32, .21, 1.32, 2.19)
  block(rect(13.1, .19, 3.43, .32), 2.82)
  block(rect(14.26, .2, 2.64, 1.12), 3.1, true)
  for (const x of [13.35, 17.68]) {
    box('avorio', x, .58, 1.95, .53, -.21, .5)
    box('terra', x, .58, 1.86, .46, .5, .52)
    block(rect(x - .975, .315, 1.95, .53), .52)
    cylinder('ferro', x, 1.04, -.2, 2.4, .024)
    const foot = -.022 * (x - 11)
    box('bordo', x, 1.04, .36, .36, foot - .01, foot + .06)
    cylinder('antracite', x, 1.04, 2.13, 2.41, .05, 1, 8)
    block(rect(x - .04, 1, .08, .08), 2.4)
    block(oval([x, 1.04], 1, 1, 0, 8), 2.41, true)
  }

  // Two raised doors below the balustrade of 901f719f6d094167-0:1.
  box('pietra', 14.8, 14.22, 13.85, .56, -.1, 4.68)
  box('base', 14.8, 13.93, 13.85, .06, 0, 1.6)
  box('soglia', 14.8, 13.87, 13.94, .22, 4.53, 4.72)
  box('pietra', 14.8, 13.89, 13.94, .2, 5.37, 5.5)
  for (let i = 0; i < 47; i++) cylinder('pietra', 8.04 + i * .294, 13.89, 4.72, 5.37, .067, .092, 6)
  cylinder('bordo', 14.4, 13.8, .41, 4.55, .058)
  block(rect(7.88, 13.77, 13.84, .64), 5.5)
  step(rect(7.9, 13.26, 13.8, .68), .44, 'bordo')
  for (const x of [11, 17.8]) {
    step(rect(x - .89, 12.59, 1.78, .35), .16, 'soglia')
    step(rect(x - .89, 12.94, 1.78, .32), .3, 'pietra')
    step(rect(x - .85, 13.37, 1.7, .52), .56, 'base')
    box('avorio', x, 13.87, 1.98, .21, .56, 4.17)
    box('ferro', x, 13.74, 1.73, .1, .56, 4.04)
    box('antracite', x, 13.68, 1.66, .05, 3.13, 3.61)
    for (const sign of [-1, 1]) {
      box('acciaio', x + sign * .1, 13.616, .024, .044, 1.42, 1.84)
      box('luce', x + sign * 1.24, 13.83, .14, .23, 3.19, 3.45)
    }
    if (!mobile) for (let i = -4; i <= 4; i++) box('bordo', x + i * .18, 13.67, .021, .04, 3.62, 4.02)
  }

  // Return of the handrail beside the top landing.
  for (const x of [0, 1.48]) {
    box('pietra', x, 13.7, .21, .21, -.15, 1.06)
    box('soglia', x, 13.7, .26, .26, 1.05, 1.13)
  }
  for (const h of [.48, .94]) rod('ferro', [0, h, 13.7], [1.48, h, 13.7], .025)
  block(rect(-.11, 13.59, 1.7, .22), 1.13)
}

function arredo({ k, box, rod, block, cylinder, mobile }: Elementi) {
  function cactus(x: number, height: number, arms: number[]) {
    cylinder('vaso', x, .61, 0, .35, .218, .156)
    cylinder('bordo', x, .61, .325, .38, .23)
    cylinder('ghiaia', x, .61, .38, .39, .2)
    const stems = [[0, .02, height], [-.128, -.03, 1.29], [.129, -.04, 1.61], [.075, .1, 1.05]]
    for (const [dx, dz, h] of stems) {
      const px = x + dx, pz = .61 + dz
      rod('verde', [x + dx * .5, .37, .61 + dz * .5], [px, h, pz], .043)
      if (!mobile) rod('costa', [x + dx * .5, .39, .648 + dz * .5], [px, h, pz + .038], .006)
      k.add('verde', new THREE.IcosahedronGeometry(.046, 0).translate(px, h, pz))
    }
    for (const dx of arms) {
      rod('verde', [x, height - .25, .63], [x + dx, height - .15, .63], .024)
      cylinder('verde', x + dx, .63, height - .15, height - (dx < 0 ? .05 : .09), .025)
    }
    block(rect(x - .22, .39, .44, .44), height + .05)
  }
  cactus(1.12, 2.24, [])
  cactus(3.89, 2.06, [.075])
  cactus(6.35, 2.02, [-.075, .075])
  box('stoffa', 2.03, 1.13, 1.44, .73, 0, 1.01)
  box('ferro', 2.03, 1.13, 1.46, .74, 1.01, 1.045)
  cylinder('ferro', 1.58, .56, 0, 1.53, .018)
  box('stoffa', 1.58, .56, .25, .22, 1.43, 1.85)
  block(rect(1.3, .76, 1.46, .74), 1.045)
  box('luce', 6.72, .407, .34, .18, 2.08, 2.4)
  for (const x of [.75, 6.35]) box('rosso', x, .38, .96, .09, 3.21, 3.27)

  // High tables and matching stools, with square steel legs and low foot rails.
  function table(x: number, z: number, seats: Point[]) {
    const frame = (cx: number, cz: number, width: number, h: number, gauge: number) => {
      const r = (width - gauge) / 2
      box('smalto', cx, cz, width, width, h - .022, h)
      for (const sign of [-1, 1]) {
        for (const side of [-1, 1]) {
          box('gambe', cx + sign * r, cz + side * r, gauge, gauge, .01, h - .02)
          box('gomma', cx + sign * r, cz + side * r, gauge + .006, gauge + .006, -.01, .017)
        }
        box('gambe', cx + sign * r, cz, gauge, width - 2 * gauge, .185, .185 + gauge)
        box('gambe', cx, cz + sign * r, width - 2 * gauge, gauge, .185, .185 + gauge)
      }
      block(rect(cx - width / 2, cz - width / 2, width, width), h)
    }
    frame(x, z, .72, 1.07, .026)
    if (!mobile) {
      cylinder('acciaio', x, z, 1.07, 1.094, .055)
      cylinder('ferro', x, z, 1.094, 1.096, .049)
      k.add('acciaio', new THREE.TorusGeometry(.051, .005, 5, 14).rotateX(Math.PI / 2).translate(x, 1.098, z))
    }
    for (const [dx, dz] of seats) frame(x + dx, z + dz, .32, .72, .019)
  }
  table(7.23, .79, [[-.52, .23], [.53, -.04]])
  table(2.42, 4.93, [[.08, .58], [-.65, 0], [.53, .07]])
  table(6.64, 5.2, [[.07, -.54], [-.59, -.08], [.52, 0]])
  table(6.4, 7.24, [[-.59, 0], [.03, .55]])
  table(1.05, 7.38, [[.57, -.03], [0, -.54], [-.45, .15]])
  table(2.75, 8.67, [[-.55, .13], [.52, -.11]])
  for (let i = 0; i < 3; i++) {
    const z = .59 + .44 * i
    box('smalto', .26, z, .44, .42, .5, .535)
    for (const x of [.06, .46]) for (const dz of [-.19, .19]) box('gambe', x, z + dz, .036, .036, 0, .51)
  }
  block(rect(.04, .38, .44, 1.3), .535)
}

const canopyX = 3.46, canopyZ = 6.84
function ombrellone({ k, box, rod, cylinder, block, mobile }: Elementi) {
  const cx = canopyX, cz = canopyZ, radius = 2.45
  const shade = rect(cx - radius, cz - radius, 2 * radius, 2 * radius)
  cylinder('ferro', cx, cz, 0, 2.95, .045)
  box('bordo', cx, cz, .55, .55, 0, .085)
  block(rect(cx - .28, cz - .28, .56, .56), 2.95)
  block(shade, 2.95, true)
  k.walls('tela', shade, 2.28, 2.45)
  k.walls('tela', shade, 2.28, 2.45, true)
  shade.forEach(([x, z], i) => {
    const [u, v] = shade[(i + 1) % 4]
    const panel: P3[] = [[x, 2.45, z], [u, 2.45, v], [cx, 2.95, cz]]
    for (const dy of [-1, 1]) k.face('tenda', [0, dy, 0], ...panel)
    rod('ferro', [cx, 2.91, cz], [x, 2.415, z], .018)
    rod('ferro', [cx, 2.23, cz], [(cx + x) / 2, 2.67, (cz + z) / 2], .014)
  })
  box('ferro', 2.89, 6.99, .52, .48, .04, .92)
  box('bordo', 2.89, 6.99, .54, .49, .88, .94)
  box('gomma', 2.89, 6.99, .46, .42, .94, .951)
  if (!mobile) {
    for (let i = 0; i < 12; i++) box('gomma', 2.885 + .034 * (i - 5.5), 6.747, .012, .012, .76, .827)
    box('gomma', 2.89, 6.746, .16, .014, .66, .7)
    k.walls('cristallo', rect(2.65, 6.77, .48, .44), .94, 1.47)
    const rand = random(104)
    for (let i = 0; i < 45; i++) k.add(i % 3 ? 'bordo' : 'base', new THREE.IcosahedronGeometry(.02 + rand() * .013)
      .translate(2.69 + i % 9 * .05, .95 + rand() * .015, 6.83 + Math.floor(i / 9) * .078))
  }
  box('bordo', 2.89, 6.99, .56, .5, 1.47, 1.516)
  for (const x of [2.65, 3.13]) for (const z of [6.77, 7.21]) {
    box('bordo', x, z, .027, .027, .92, 1.47)
    cylinder('gomma', x, z, 0, .08, .038)
  }
  block(rect(2.61, 6.74, .56, .5), 1.52)
}

function verde({ k, block }: Elementi, f: Frame, level: number) {
  const rand = random(513)
  const shrub = (s: number, d: number, y: number, h: number, r: number) => {
    const [x, z] = f.p2(-d, s)
    addPlants([plant(x, y + level, z, kinds.shrub, h * 10, rand, 1, r * 10)])
  }
  const bed = oval([12.7, 7.25], 5.52, 2.06, 0, 32)
  k.prism('pietra', bed, -.47, .12)
  k.prism('terra', oval([12.7, 7.25], 5.4, 1.94, 0, 32), .11, .13)
  block(bed, .12)
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7
    shrub(12.7 + 4.84 * Math.cos(a), 7.25 + 1.42 * Math.sin(a), .11, i > 5 && i < 10 ? 1.3 : .5 + rand() * .24, .5)
  }
  for (let i = 0; i < 7; i++) shrub(-.48 - i * .72, .78, .65, 2.45 + rand() * .95, .88)
  for (let i = 0; i < 4; i++) shrub(-.38 - i * .78, 1.08, .86, 1.02, .66)
  shrub(7.86, 6.7, .12, 3.14, .41)
  for (const x of [13.35, 17.68]) for (const dx of [-.64, 0, .64]) shrub(x + dx, .58, .52, .42, .34)
}

function luminarie({ k, rod, box, cylinder, block, mobile }: Elementi, f: Frame, level: number) {
  const at = (x: number, y: number, z: number) => f.p3(-z, level + y, x)
  for (const x of [2.48, 5.12]) accendi('flood', at(x, 2.3, 1.65), { radius: 5, strength: .8 })
  for (const x of [14.2, 16.8]) accendi('globe', at(x, 2.7, .83), { radius: 11, strength: .92, tint: 'white' })
  for (const x of [11, 17.8]) for (const sign of [-1, 1]) {
    accendi('globe', at(x + sign * 1.24, 3.32, 13.68), { radius: 9, strength: .65 })
  }
  accendi('globe', at(6.72, 2.24, .52), { radius: 6, strength: .4 })
  function lamps(a: P3, b: P3, count: number) {
    let last = a
    for (let i = 1; i <= count; i++) {
      const t = i / count, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t
      const y = a[1] + (b[1] - a[1]) * t - t * (1 - t) * 1.45
      const next: P3 = [x, y, z]
      rod('cavo', last, next, .007)
      if (i < count) {
        box('ferro', x, z, .042, .042, y - .06, y)
        k.add('rosso', new THREE.IcosahedronGeometry(.049, mobile ? 0 : 1).translate(x, y - .085, z))
        accendi('globe', at(x, y - .085, z), { tint: 'red', radius: 0 })
      }
      last = next
    }
  }
  const post: P3 = [7.77, 3.25, 6.6]
  cylinder('legno', post[0], post[2], .08, post[1], .045)
  block(rect(7.72, 6.55, .1, .1), 3.25)
  lamps([.32, 3.31, .34], [2.36, 2.44, 4.39], 6)
  lamps([6.98, 3.28, .34], post, 8)
  lamps([6.98, 2.84, .34], [12.4, 2.71, .25], 7)
  lamps([1.37, 2.75, 1.31], [-1.4, 2.72, 1.02], 4)
  lamps(post, [12.4, 3.12, .25], 7)
  lamps(post, [5.91, 2.44, 9.29], 4)
  lamps([1.01, 2.44, 4.39], [1.01, 2.44, 9.29], 7)
}

export function piazzetta(f: Frame, level: number, ground: Ground, end: number, mobile: boolean) {
  const { object, tread } = lastricato(f, level, ground, end)
  const obstacles: Obstacle[] = [tread], parts = elementi(f, level, mobile, obstacles)
  const signs = new THREE.Group(), model = new THREE.Group()
  locale(parts)
  intorno(parts)
  arredo(parts)
  ombrellone(parts)
  verde(parts, f, level)
  luminarie(parts, f, level)
  vetrine(signs, mobile)
  const smooth = (color: number) => paint(color, 'smooth')
  const enamel = (color: number) => new THREE.MeshPhongMaterial({ color, specular: 0x585350, shininess: 38 })
  model.add(signs, parts.k.build({
    intonaco: smooth(0x773834), cornice: paint(0x975e53), base: paint(0x9d8374), soglia: paint(0xb4a591),
    tappeto: smooth(0x722c29), tela: smooth(0x692a32), tenda: smooth(0x833039), stoffa: smooth(0x242126),
    smalto: redGlow(enamel(0x973343), f.p2(-canopyZ, canopyX)), gambe: smooth(0x6d2532), acciaio: enamel(0xb0a79b), ferro: smooth(0x343235),
    antracite: smooth(0x423e37), smerigliato: enamel(0x96948a),
    cristallo: new THREE.MeshPhongMaterial({ color: 0xa2bbce, specular: 0xffffff, transparent: true, opacity: .14, depthWrite: false }),
    bordo: smooth(0x595654), vaso: smooth(0x3e3a34), verde: smooth(0x657445), costa: smooth(0x96a366),
    ghiaia: smooth(0xc8beac), avorio: smooth(0xe4dbbf),
    luce: smooth(0xf5ebd7), rosso: backlit(new THREE.MeshLambertMaterial({ color: 0xef2725 })), cavo: smooth(0x343031), legno: smooth(0x795b46),
    gomma: smooth(0x191719), terra: paint(0x584938), pietra: paint(0xb8ab94),
  }))
  joinModels(model)
  model.applyMatrix4(f.matrix(0, level, 0))
  object.add(model)
  const zone = new THREE.Box3().setFromObject(object)
  object.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    if (o.material.transparent) o.castShadow = false
    o.userData = { range: mobile ? 155 : 340, zone }
  })
  return { object, obstacles }
}
