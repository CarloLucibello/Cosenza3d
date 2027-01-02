import * as THREE from 'three'
import { box, wall, type Wall } from '../corso/sud-dettagli.ts'
import type { Palazzo } from '../corso/types.ts'
import { random, type Ground } from '../geo.ts'
import { accendi } from '../lampade.ts'
import { Kit, paint } from '../places/kit.ts'
import { addPlants, kinds, plant, type Plant } from '../vegetation.ts'
import nord from './nord.ts'
import sud from './sud.ts'

// What the facade generator cannot draw. Distances along a front run left to right as seen from the street, heights are absolute.
const PAVEMENT = .14
// [name, front, globe lamps, rain pipes], read on the photos of May and August 2026; the lamps of the unseen fronts keep the same step.
const FRONTS: [string, number, number[], number[]][] = [
  ['Casa d’angolo con via Monte Santo, lato est', 0, [5, 15], [.3]],
  ['Condominio con logge crema', 0, [3.4, 10.6], []],
  ['Casa chiara fra', 0, [6.5], [12.7]],
  ['Palazzo bugnato', 0, [2, 10.6, 21.6, 30], [6, 16.1, 26]],
  ['Palazzo rosa con cantonali', 0, [8.6, 17.3, 24.2], [9.8]],
  ['Palazzo arancione con attico', 0, [4.8, 12.8, 21.4], [16.3]],
  ['Ex clinica Santoro', 0, [18], [1, 5.3]],
  ['Edificio a corte all’angolo', 0, [4, 14, 24], []],
  ['Condominio d’angolo con via Monte Santo', 0, [3.9, 15.4], []],
  ['Casa salmone accanto', 0, [2.6, 11, 21.7], [22]],
  ['Palazzo arancio a corte', 0, [3, 7.6, 12.6, 18, 27, 36], [12.6, 21.6]],
  ['Casa rosa con cantonale', 0, [4, 14], [.9]],
  ['Condominio rosa verso', 0, [4, 14], []],
]
// Lamps hung over the carriageway, [x, z] of the axis between the houses.
const HUNG: [number, number][] = [[-461.1, -664], [-508.6, -648.2], [-556.6, -630.9], [-603, -613.6], [-634, -603.4]]

export function dettagli(ground: Ground, mobile = false) {
  const k = new Kit(), palazzi = [...nord.palazzi, ...sud.palazzi]
  const find = (name: string): Palazzo => palazzi.find(p => p.name.startsWith(name))!
  const front = (name: string, i = 0) => { const p = find(name); return { p, w: wall(p, i, ground) } }
  const slab = (m: string, w: Wall, s0: number, s1: number, o0: number, o1: number, y0: number, y1: number) => box(k, m, w, s0, s1, o0, o1, y0 - w.level, y1 - w.level)
  const street = (w: Wall, s: number, out = 1) => { const [x, , z] = w.at(s, out, 0); return ground(x, z) + PAVEMENT }
  const eave = (p: Palazzo, w: Wall) => w.level + p.ground + p.floors * p.floor

  for (const [name, i, lamps, pipes] of FRONTS) {
    const { p, w } = front(name, i)
    for (const s of lamps) {
      const y = street(w, s) + 3.9, [x, , z] = w.at(s, .62, 0)
      slab('iron', w, s - .03, s + .03, 0, .62, y - .34, y - .28)
      if (!mobile) { slab('iron', w, s - .03, s + .03, 0, .06, y - .75, y - .2); slab('iron', w, s - .05, s + .05, .56, .68, y - .34, y - .2) }
      accendi('globe', [x, y, z])
      k.add('globe', new THREE.SphereGeometry(.24, mobile ? 5 : 8, mobile ? 3 : 6), new THREE.Matrix4().makeTranslation(x, y, z))
    }
    if (!mobile) for (const s of pipes) slab('pipe', w, s - .035, s + .035, .02, .09, street(w, s), eave(p, w) - .1)
  }

  // Corner strips one metre wide, smooth, on both faces of the corner.
  for (const [name, sides] of [['Palazzo rosa con cantonali', [[0, 1], [3, 0]]], ['Casa rosa con cantonale', [[0, 0], [4, 1]]]] as [string, [number, number][]][])
    for (const [i, end] of sides) {
      const { p, w } = front(name, i), s = end ? w.length - 1 : 0, top = eave(p, w) - .35, low = w.level + p.ground
      slab('pale', w, s - (end ? 0 : .08), s + (end ? 1.08 : 1), 0, .08, low, top)
      if (!mobile) for (let y = low + .5; y < top; y += .55) slab('joint', w, s, s + 1, .08, .087, y, y + .03)
    }

  // Stone doorways that rise through the raised ground floor, under the long balcony.
  for (const [name, s, width, height] of [['Palazzo rosa con cantonali', 12.7, 3.7, 4.6], ['Palazzo arancione con attico', 18.3, 3.6, 4.6]] as [string, number, number, number][]) {
    const { w } = front(name), y = street(w, s), door = .95
    for (const e of [-1, 1]) slab('stone', w, Math.min(s + e * door, s + e * width / 2), Math.max(s + e * door, s + e * width / 2), 0, .2, y - .3, y + height)
    slab('stone', w, s - door, s + door, 0, .2, y + 3.5, y + height)
    slab('pale', w, s - door - .25, s + door + .25, .2, .3, y + 3.45, y + 3.7)
    slab('door', w, s - door, s + door, .02, .06, y - .1, y + 3.5)
    if (!mobile) slab('joint', w, s - .02, s + .02, .06, .08, y, y + 3.4)
  }

  // The balconies of the tall neighbour have a deep concrete edge, read on the two photos of May 2026.
  {
    const { p, w } = front('Condominio con logge crema')
    for (let i = 0; i < p.floors; i++) {
      const y = w.level + p.ground + i * p.floor
      slab('concrete', w, 0, w.length, 1.02, 1.12, y - .55, y + .22)
      if (!mobile) for (const s of [0, w.length - .1]) slab('concrete', w, s, s + .1, 0, 1.02, y - .55, y + .22)
    }
  }

  // Former clinic: the roof over the loggias stands above the others, a grille on the left, a shop with a blue awning on the right.
  {
    const { p, w } = front('Ex clinica Santoro'), y = eave(p, w), a = 5.4, b = 12.08
    slab('plaster', w, a, b, -5.6, 0, y, y + .95)
    for (let i = 0; i < 3; i++) slab('dark', w, a + .35 + i * 2.1, a + 2.15 + i * 2.1, 0, .03, y + .55, y + .8)
    const roof = (s: number, o: number, h: number) => w.at(s, o, y - w.level + h)
    k.face('eaves', [0, 1, 0], roof(a - .5, .95, 1.75), roof(b + .5, .95, 1.75), roof(b + .5, -6, 1.05), roof(a - .5, -6, 1.05))
    k.face('eaves', [0, -1, 0], roof(a - .5, .95, 1.5), roof(b + .5, .95, 1.5), roof(b + .5, -6, .9), roof(a - .5, -6, .9))
    k.face('eaves', [w.n[0], 0, w.n[1]], roof(a - .5, .95, 1.5), roof(b + .5, .95, 1.5), roof(b + .5, .95, 1.75), roof(a - .5, .95, 1.75))
    for (const [s, e] of [[a - .5, -1], [b + .5, 1]]) k.face('eaves', [w.d[0] * e, 0, w.d[1] * e], roof(s, .95, 1.5), roof(s, .95, 1.75), roof(s, -6, 1.05), roof(s, -6, .9))
    for (const [s0, s1] of [[0, a - .5], [b + .5, w.length]]) slab('eaves', w, s0, s1, -.3, .6, y - .02, y + .2)
    const base = street(w, 3)
    slab('pane', w, 2.16, 3.56, .005, .02, base + 2.55, base + 4.7)
    slab('tile', w, b + .5, w.length, -.3, .64, y + .2, y + .28)
    slab('pipe', w, 18.3, 18.37, .02, .09, street(w, 18.3), w.level + p.ground)
    // At the back of the portico a travertine wall with a barred window, not a shop front.
    const back = mobile ? -.04 : -2.35, floor = street(w, 9)
    slab('travertine', w, a + .05, b - .05, back, back + .02, floor, w.level + p.ground - .55)
    slab('pane', w, 8.6, 10, back + .02, back + .03, floor + 1, floor + 3.5)
    slab('pane', w, 5.9, 6.8, back + .02, back + .05, floor + 2.7, floor + 3.3)
    slab('pane', w, 13.5, 17.12, .02, .1, floor + 2.6, floor + 5.35)
    slab('navy', w, 13.5, 17.12, .1, .16, floor + 4.25, floor + 5.35)
    slab('joint', w, 13.5, 17.12, .1, .12, floor + 2.6, floor + 3.6)
    if (!mobile) {
      for (const h of [.55, 1]) slab('joint', w, 3.6, 11.6, .5, .54, floor + h, floor + h + .045)
      for (let i = 0; i <= 5; i++) slab('joint', w, 3.6 + i * 1.6, 3.645 + i * 1.6, .5, .54, floor - .1, floor + 1)
      for (let i = 0; i <= 9; i++) {
        slab('lamp', w, 2.1 + i * .165, 2.13 + i * .165, .08, .11, base + 2.45, base + 4.8)
        slab('lamp', w, 8.6 + i * .152, 8.63 + i * .152, back + .1, back + .13, floor + 1, floor + 3.5)
      }
      for (const h of [2.55, 3.6, 4.65]) slab('lamp', w, 2.04, 3.68, .02, .13, base + h, base + h + .04)
      for (const h of [1.1, 2.2, 3.35]) slab('lamp', w, 8.55, 10.05, back + .03, back + .15, floor + h, floor + h + .04)
    }
    // The first loggia is closed by white panels, with the air conditioners in front.
    const low = w.level + p.ground
    slab('panel', w, 7.6, 11.3, -.75, -.7, low + .02, low + p.floor - .34)
    if (!mobile) {
      for (const e of [8.9, 10.1]) slab('joint', w, e - .02, e + .02, -.7, -.68, low + .02, low + p.floor - .34)
      for (const [s0, s1, o, h] of [[5.5, 5.9, -.05, 2.3], [5.5, 5.9, -.05, 1.4], [10.3, 11.1, -.3, .1]]) slab('panel', w, s0, s1, s1 - s0 > .5 ? o - .3 : o - .8, o, low + h, low + h + .58)
    }
    const s = 15.31, top = street(w, s) + 3.1
    k.face('awning', [w.n[0], 1, w.n[1]], w.at(s - 1.7, .05, top - w.level), w.at(s + 1.7, .05, top - w.level), w.at(s + 1.7, 1, top - .5 - w.level), w.at(s - 1.7, 1, top - .5 - w.level))
    k.face('awning', [w.n[0], 0, w.n[1]], w.at(s - 1.7, 1, top - .5 - w.level), w.at(s + 1.7, 1, top - .5 - w.level), w.at(s + 1.7, 1, top - .78 - w.level), w.at(s - 1.7, 1, top - .78 - w.level))
  }

  const across = new THREE.Vector2(.33, .94).normalize()
  for (const [x, z] of HUNG) {
    const y = ground(x, z) + 7.6
    if (!mobile) for (const e of [-1, 1]) {
      const a = new THREE.Vector3(x, y + .35, z), b = new THREE.Vector3(x + across.x * 7.2 * e, y + 1.3, z + across.y * 7.2 * e)
      const cable = new THREE.CylinderGeometry(.012, .012, a.distanceTo(b), 3).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()))
      k.add('iron', cable, new THREE.Matrix4().makeTranslation((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2))
    }
    k.add('lamp', new THREE.CylinderGeometry(.07, .24, .42, mobile ? 6 : 10), new THREE.Matrix4().makeTranslation(x, y + .2, z))
    accendi('hung', [x, y - .06, z])
    k.add('globe', new THREE.SphereGeometry(.18, 6, 4), new THREE.Matrix4().makeTranslation(x, y - .06, z))
  }

  // Clipped young trees in the pavements, one every five or six metres.
  const rand = random(6310), trees: Plant[] = []
  for (const [name, i, from, to, step] of [
    ['Palazzo bugnato', 0, 1, 31, 5.4], ['Palazzo rosa con cantonali', 0, 2, 26, 5.6], ['Palazzo arancione con attico', 0, 3, 24, 5.6], ['Condominio con logge crema', 0, 2, 13, 5.2],
    ['Palazzo arancio a corte', 0, 2, 41, 5.6], ['Casa salmone accanto', 0, 2, 21, 5.8],
  ] as [string, number, number, number, number][]) {
    const { w } = front(name, i)
    for (let s = from; s < to; s += step) {
      const [x, , z] = w.at(s + rand() * .5, w.n[1] > 0 ? 1.55 : 2.3, 0)
      trees.push(plant(x, ground(x, z) + PAVEMENT - .05, z, kinds.broadleaf, 26 + Math.floor(rand() * 5), rand, .47))
    }
  }
  // Via Monte Santo north of the crossing with via Isonzo: the survey has the row of the west pavement, the east one is missing (C3D-434BA73C, photo 17).
  // Round evergreen crowns about 7 m high, one every 9 m in pits beside the kerb.
  const round = (x: number, z: number, height: number, crown: number) => {
    const tree = plant(x, ground(x, z) + PAVEMENT - .05, z, kinds.broadleaf, height, rand, 1, crown)
    tree[7] *= .8; tree[8] *= .85; tree[9] *= .8
    trees.push(tree)
  }
  const axis: [number, number][] = [[-438.6, -675], [-449, -706], [-478, -790]], bend = Math.hypot(axis[1][0] - axis[0][0], axis[1][1] - axis[0][1])
  for (const s of [13, 22, 31, 40, 49.5]) {
    const [a, b, along] = s < bend ? [axis[0], axis[1], s] : [axis[1], axis[2], s - bend], length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    round(a[0] + dx * along - dz * 4.6, a[1] + dz * along + dx * 4.6, 70 + Math.floor(rand() * 10), 26 + Math.floor(rand() * 4))
  }
  // The two trees of the west pavement nearest to the crossing are in the survey but the obstacles of the pavement take them away.
  for (const [x, z, h, crown] of [[-446, -683, 59, 23], [-449, -695.5, 77, 34]]) round(x, z, h, crown)
  addPlants(trees)

  const group = k.build({
    iron: paint(0x2a2c2e, 'smooth'), pipe: paint(0x5f4b41, 'smooth'), door: paint(0x5a3c2a, 'smooth'), dark: paint(0x5b5145, 'smooth'), pane: paint(0x2c3236, 'smooth'), concrete: paint(0xc9c3b6, 'smooth'), travertine: paint(0x82786a, 'smooth'), navy: paint(0x274a86, 'smooth'), tile: paint(0x86402f, 'smooth'), eaves: paint(0xd9d2c0, 'smooth'), panel: paint(0xdfe0dc, 'smooth'), joint: paint(0xa9a79f, 'smooth'),
    pale: paint(0xdfe1dc), stone: paint(0xc3bdb1), plaster: paint(0xdccfb2, 'smooth'), awning: paint(0x2454b4, 'smooth'), lamp: paint(0x8b9294, 'smooth'),
    globe: new THREE.MeshLambertMaterial({ color: 0xf5f0e2, emissive: 0x4a4638 }),
  })
  // The glowing globes cannot join the other meshes: from afar they are not worth a call.
  for (const mesh of group.children) if (mesh.name === 'globe') { mesh.userData.range = mobile ? 150 : 600; mesh.castShadow = false }
  return group
}
