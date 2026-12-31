import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../geo.ts'
import { accendi } from '../lampade.ts'
import { Kit, paint, type P3 } from '../places/kit.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'
import { monteSantoPiave } from '../places/monte-santo-piave.place.ts'
import { clothes, display, lettering, vetrine, type Draw } from './negozi.ts'
import { blade, box, find, shopBays, top, wall, type Wall } from './sud-dettagli.ts'

const bronzeDoor: Draw = (g, w, h) => {
  const fill = g.createLinearGradient(0, 0, w, h)
  fill.addColorStop(0, '#3c2922')
  fill.addColorStop(.54, '#654633')
  fill.addColorStop(1, '#382921')
  g.fillStyle = fill
  g.fillRect(0, 0, w, h)
  for (const x of [.055, .524]) {
    for (const [y, a] of [[.06, .23], [.32, .14], [.49, .43]]) {
      g.fillStyle = '#533627'
      g.fillRect(x * w, y * h, .42 * w, a * h)
      g.fillStyle = '#634332'
      g.fillRect((x + .035) * w, (y + .022) * h, .35 * w, (a - .044) * h)
      g.strokeStyle = '#846348'
      g.lineWidth = Math.max(1, w * .009)
      g.strokeRect((x + .015) * w, (y + .01) * h, .39 * w, (a - .02) * h)
    }
    g.fillStyle = '#a89468'
    g.fillRect((x + (x < .5 ? .375 : .04)) * w, .46 * h, .016 * w, .062 * h)
  }
  g.fillStyle = '#38241c'
  g.fillRect(w * .489, 0, w * .02, h)
}

const fanlight: Draw = (g, w, h) => {
  g.translate(w * .5, h)
  g.scale(w * .5, h)
  g.beginPath()
  g.arc(0, 0, .98, Math.PI, 2 * Math.PI)
  g.fillStyle = '#392e27'
  g.fill()
  g.lineWidth = .032
  g.strokeStyle = '#827662'
  g.beginPath()
  g.arc(0, 0, .92, Math.PI, 2 * Math.PI)
  g.stroke()
  for (let i = 0; i <= 8; i++) {
    const theta = Math.PI + i * Math.PI / 8, x = Math.cos(theta), y = Math.sin(theta)
    g.beginPath()
    g.moveTo(x * .14, y * .14)
    g.lineTo(x * .91, y * .91)
    g.stroke()
  }
}

export function piave(ground: Ground, mobile: boolean) {
  const group = new THREE.Group(), k = new Kit(), obstacles: Obstacle[] = []
  const { picture, window, threshold, glass } = vetrine(group, ground, mobile, mobile ? 96 : 256)
  const line = (material: string, a: P3, b: P3, r: number) => {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), axis = end.clone().sub(start)
    const tube = new THREE.CylinderGeometry(r, r, axis.length(), mobile ? 4 : 7)
    tube.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()))
    k.add(material, tube.translate(...start.lerp(end, .5).toArray()))
  }
  const globe = (w: Wall, s: number, height = 3.35) => {
    const [x, , z] = w.at(s, .58, 0), y = ground(x, z) + height - w.level
    box(k, 'ferro', w, s - .10, s + .10, .02, .10, y - .64, y - .28)
    const point = (out: number, h: number) => new THREE.Vector3(...w.at(s, out, y + h))
    const curve = new THREE.QuadraticBezierCurve3(point(.08, -.52), point(.51, -.71), point(.58, -.18))
    k.add('ferro', new THREE.TubeGeometry(curve, mobile ? 4 : 8, .039, 5))
    k.add('opalino', new THREE.SphereGeometry(.21, mobile ? 7 : 12, 8).translate(...w.at(s, .58, y)))
    accendi('globe', w.at(s, .61, y), { tint: 'amber', radius: 6.4, strength: .43 })
  }
  const pendant = (a: P3, b: P3) => {
    const mid: P3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .75, (a[2] + b[2]) / 2]
    if (!mobile) {
      line('ferro', a, mid, .012)
      line('ferro', b, mid, .012)
    }
    k.add('ferro', new THREE.CylinderGeometry(.13, .27, .14, 8).translate(...mid))
    const at: P3 = [mid[0], mid[1] - .12, mid[2]]
    k.add('opalino', new THREE.SphereGeometry(.16, 8, 6).translate(...at))
    accendi('hung', at, { tint: 'white', radius: 14, strength: .75 })
  }
  const brackets = (w: Wall, s: number, y: number, out: number, width: number) => {
    for (const a of [-width * .37, 0, width * .37])
      blade(k, 'pietra', w, s + a, .19, [[0, y - .52], [.12, y - .52], [.21, y - .4], [.32, y - .32], [out * .83, y - .25], [out * .94, y - .14], [0, y - .14]])
  }

  const palazzo = find('Palazzo con balaustre'), stone = wall(palazzo, 2, ground)
  const eave = top(palazzo)
  box(k, 'pietra', stone, 0, stone.length, .02, .42, eave - .22, eave + .025)
  if (!mobile) for (let s = .17; s < stone.length - .13; s += .29)
    box(k, 'pietra', stone, s - .062, s + .062, .03, .31, eave - .40, eave - .22)
  for (const s of [0, 3.34, 7.1, 10.77]) {
    box(k, 'pietra', stone, s + .02, s + .22, 0, .075, palazzo.ground, eave - .39)
    box(k, 'pietra', stone, s, s + .25, 0, .13, eave - .69, eave - .57)
  }
  for (const [i, s] of [1.65, 5.11, 8.67, 12.21].entries()) for (let f = 0; f < palazzo.floors; f++) {
    if (f === 2 && i === 0) continue
    const y = palazzo.ground + f * palazzo.floor, out = f === 2 ? .57 : .73
    box(k, 'pietra', stone, s - 1.37, s + 1.37, 0, out - .04, y - .26, y - .13)
    if (!mobile) brackets(stone, s, y - .12, out, 2.74)
  }
  box(k, 'ferro', stone, 1.1, stone.length, .06, .105, palazzo.ground - .53, palazzo.ground - .49)
  box(k, 'pietra', stone, 7.64, 8.53, .02, .38, 4.12, 4.62)
  for (const s of [3.44, 10.55]) globe(stone, s, 3.52)

  const low = wall(find('Corpi interni e corte (ovest A) (corpo 2)'), 0, ground)
  const lowFront = wall(find('Palazzo ovest (Corso) A3'), 0, ground)
  for (const s of [4.51, 9.08, 18.04, 22.56]) globe(low, s, 3.19)
  globe(lowFront, 14.28, 3.19)

  const p = find('Palazzo ovest (Corso) B2'), w = wall(p, 3, ground), [closure, tobacco, gate, shop] = shopBays(w, p.sides![3])
  const bottom = threshold(w, gate.middle), head = bottom + 3.34
  const arch = gate.right - gate.left
  picture(w, 'portone di via Piave', gate.left, gate.right, bottom, head, glass, bronzeDoor, null)
  picture(w, 'lunetta di via Piave', gate.left, gate.right, head - .04, head + .4 * arch, .052, fanlight, null)
  for (const s of [gate.left - .17, gate.right + .17]) {
    box(k, 'pietra', w, s - .10, s + .10, .06, .13, bottom + .07, head)
    box(k, 'pietra', w, s - .15, s + .15, .06, .17, bottom + .07, bottom + .45)
  }
  picture(w, 'Piave 46', tobacco.left, tobacco.right, 3.14, 3.75, .1,
    lettering('PIAVE 46', '#fefff4', 'bold #px sans-serif'), '#2e3332', true)
  picture(w, 'tabacchi', tobacco.left, tobacco.right, threshold(w, tobacco.middle), 3.15, glass, display({
    kind: 'riflesso', back: ['#4b504d', '#262b2c'], frame: '#343b3c', bars: [.65], glare: .62,
  }, 460), null)
  picture(w, 'sportello tabacchi', tobacco.left - .46, tobacco.left -.06, 1.07, 2.45, .087,
    display({ kind: 'riflesso', back: ['#516b89', '#1d262e'], frame: '#a1acb4', bars: [], glare: .62 }, 461), '#29384a')
  picture(w, 'T tabacchi', tobacco.left - .59, tobacco.left -.13, 2.79, 3.46, .10, lettering('T', '#f7f6f3', 'bold #px serif'), '#314162', true)
  box(k, 'ferro', w, shop.left + .06, shop.right - .06, 0, .15, .95, 2.66)
  for (const s of [(closure.right + tobacco.left) / 2, (tobacco.right + gate.left) / 2, (gate.right + shop.left) / 2]) globe(w, s, 3.4)
  if (!mobile) for (const bay of [closure, tobacco, gate, shop]) for (let i = 0; i < p.floors; i++)
    brackets(w, bay.middle, p.ground + i * p.floor, .73, 2.35)
  box(k, 'ferro', w, .4, w.length - .13, .03, .065, 4.32, 4.354)

  const opp = find('Palazzo ovest (Corso) B3'), north = wall(opp, 2, ground)
  for (const s of [11.63, 19.42, 27.22]) globe(north, s, 3.38)
  pendant(stone.at(8.13, 0, 8.95), north.at(19, 0, 8.42))
  pendant(low.at(4, 0, 8.7), w.at(8.62, 0, 8.18))

  const cafe = find('Corpi occidentali (ovest C)'), monte = wall(cafe, 1, ground)
  const [bay] = shopBays(monte, cafe.sides![1])
  window(monte, 'Europa', bay.middle, bay.right - bay.left, 3.5,
    { back: ['#9b7955', '#c4a16d'], frame: '#635f4f', leaves: [.37, .68], goods: clothes, shelves: 2, transom: .18, seed: 463,
      display: display({ kind: 'bar', back: ['#b2a288', '#917557'], goods: ['#684939', '#b18753', '#cfb587'], bars: [.65], frame: '#635f4f', glare: .38 }, 465), lit: true })
  picture(monte, 'Europa Café', bay.left - .1, bay.right + .1, 3.52, 3.98, .11, lettering('EUROPA CAFÉ', '#e7e5d7', 'bold #px sans-serif'), '#33312a', true)
  for (const s of [bay.left - .25, bay.right + .25]) {
    box(k, 'ferro', monte, s - .10, s + .10, .02, .18, 3.54, 3.64)
    accendi('flood', monte.at(s, .51, 3.55), { tint: 'amber', radius: 3.6, strength: .42 })
  }
  const isonzo = wall(cafe, 0, ground)
  for (const [face, edge] of [[monte, 0], [isonzo, isonzo.length - .71]] as const) {
    box(k, 'pietra', face, edge + .02, edge + .71, 0, .062, .37, top(cafe) - .22)
    box(k, 'ferro', face, .03, face.length - .03, .06, .095, 4.44, 4.475)
  }
  line('ferro', monte.at(.98, .072, .18), monte.at(.98, .072, top(cafe) - .17), .048)
  picture(monte, 'targa via Isonzo', .22, .76, 2.71, 2.97, .102, lettering('VIA ISONZO', '#474746', 'bold #px sans-serif'), '#d4cfc5')
  const lane = wall(opp, 0, ground)
  pendant(lane.at(lane.length - 7, 0, 6.35), wall(cafe, 2, ground).at(8, 0, 6.25))
  for (const s of [3.7, 15.8]) globe(isonzo, s, 3.55)

  const t = lane.length - 1.55, out = .63, [x, , z] = lane.at(t, out, 0), y = ground(x, z) - lane.level
  const acrossLane: Wall = { ...lane, d: lane.n, n: [-lane.d[0], -lane.d[1]], at: (s, o, h) => lane.at(t - o, out + s, y + h) }
  line('ferro', acrossLane.at(0, 0, 0), acrossLane.at(0, 0, 4.22), .04)
  box(k, 'ferro', acrossLane, -.31, .31, -.05, .06, 2.73, 3.32)
  box(k, 'pietra', acrossLane, -.13, .09, 0, .31, 3.91, 4.02)
  picture(acrossLane, 'ZTL Livenza', -.29, .29, 2.76, 3.28, .065, lettering('ZTL', '#ef5733', 'bold #px sans-serif'), '#302827', true)
  obstacles.push({ ring: [[x - .046, z - .046], [x + .046, z - .046], [x + .046, z + .046], [x - .046, z + .046]], top: ground(x, z) + 4.22 })

  const [corner, , fish] = monteSantoPiave.palazzi
  const modern = wall(corner, 2, ground), usual = shopBays(modern, corner.sides![2])
  const fascia = usual[1].right + .23
  box(k, 'verde', modern, 0, fascia, 0, .15, 3.36, 3.92)
  const seafood = wall(fish, 0, ground), [closed] = shopBays(seafood, fish.sides![0])
  picture(seafood, 'Pesce Matto', closed.left - .14, closed.right + .14, 3.43, 3.93, .12, lettering('Pesce Matto', '#494c47', 'italic #px serif'), '#e5e3db')
  globe(seafood, closed.left - .51, 3.42)

  const rng = random(434)
  const trees: [number, number, number][] = [[-414.54, -620.48, 41], [-416.28, -625.42, 47], [-427.2, -659.83, 39], [-420.83, -593.51, 41]]
  addPlants(trees.map(([x, z, dm]) => plant(x, ground(x, z), z, kinds.broadleaf, dm, rng, .82)))
  group.add(k.build({
    pietra: paint(0xbfb49f, 'stone'), ferro: paint(0x47443e, 'smooth'), verde: paint(0x386c56, 'smooth'),
    opalino: new THREE.MeshLambertMaterial({ color: 0xf3eddd, emissive: 0x4c4230 }),
  }))
  return { object: group, obstacles }
}
