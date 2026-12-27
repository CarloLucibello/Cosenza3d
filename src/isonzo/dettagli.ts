import * as THREE from 'three'
import { box, wall, type Wall } from '../corso/sud-dettagli.ts'
import type { Palazzo } from '../corso/types.ts'
import { random, type Ground } from '../geo.ts'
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
  ['Ex clinica Santoro', 0, [5.2, 14.7, 23.6], [5.3, 14.6]],
  ['Condominio d’angolo con via Monte Santo', 0, [3.9, 15.4], []],
  ['Casa salmone accanto', 0, [2.6, 11, 21.7], [22]],
  ['Palazzo arancio a corte', 0, [3, 7.6, 12.6, 18, 27, 36], [12.6, 21.6]],
  ['Casa rosa con cantonale', 0, [4, 14], [.9]],
  ['Condominio rosa verso', 0, [4, 14], []],
]
// Lamps hung over the carriageway, [x, z] of the axis between the houses.
const HUNG: [number, number][] = [[-463, -663.3], [-508.6, -648.2], [-556.6, -630.9], [-603, -613.6], [-634, -603.4]]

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

  // Former clinic: the roof over the loggias stands above the others, a grille on the left, a shop with a blue awning on the right.
  {
    const { p, w } = front('Ex clinica Santoro'), y = eave(p, w), a = 5.4, b = 14.6
    slab('plaster', w, a, b, -5.6, 0, y, y + .95)
    for (let i = 0; i < 3; i++) slab('dark', w, a + .4 + i * 3, a + 2.9 + i * 3, 0, .03, y + .55, y + .8)
    const roof = (s: number, o: number, h: number) => w.at(s, o, y - w.level + h)
    k.face('eaves', [0, 1, 0], roof(a - .5, .95, 1.75), roof(b + .5, .95, 1.75), roof(b + .5, -6, 1.05), roof(a - .5, -6, 1.05))
    k.face('eaves', [0, -1, 0], roof(a - .5, .95, 1.5), roof(b + .5, .95, 1.5), roof(b + .5, -6, .9), roof(a - .5, -6, .9))
    k.face('eaves', [w.n[0], 0, w.n[1]], roof(a - .5, .95, 1.5), roof(b + .5, .95, 1.5), roof(b + .5, .95, 1.75), roof(a - .5, .95, 1.75))
    for (const [s, e] of [[a - .5, -1], [b + .5, 1]]) k.face('eaves', [w.d[0] * e, 0, w.d[1] * e], roof(s, .95, 1.5), roof(s, .95, 1.75), roof(s, -6, 1.05), roof(s, -6, .9))
    for (const [s0, s1] of [[0, a - .5], [b + .5, w.length]]) slab('eaves', w, s0, s1, -.3, .6, y + .28, y + .48)
    if (!mobile) {
      const base = street(w, 3)
      for (let i = 0; i <= 8; i++) slab('iron', w, 2 + i * .22, 2.05 + i * .22, .02, .2, base + 1.2, base + 3.2)
      for (const h of [1.25, 2.2, 3.1]) slab('iron', w, 1.95, 3.85, .02, .2, base + h, base + h + .05)
    }
    // The first loggia is closed by white panels, with the air conditioners in front.
    const low = w.level + p.ground
    slab('panel', w, 8.7, 13.9, -.75, -.7, low + .02, low + p.floor - .34)
    if (!mobile) {
      for (const e of [10.4, 12.1]) slab('joint', w, e - .02, e + .02, -.7, -.68, low + .02, low + p.floor - .34)
      for (const [e, h] of [[6.3, 2.2], [6.3, 1.2], [12.6, .1]]) slab('panel', w, e, e + .8, -.6, -.3, low + h, low + h + .58)
    }
    const s = 21.4, top = street(w, s) + 2.9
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
  addPlants(trees)

  const group = k.build({
    iron: paint(0x2a2c2e, 'smooth'), pipe: paint(0x5f4b41, 'smooth'), door: paint(0x5a3c2a, 'smooth'), dark: paint(0x5b5145, 'smooth'), eaves: paint(0xd9d2c0, 'smooth'), panel: paint(0xdfe0dc, 'smooth'), joint: paint(0xa9a79f, 'smooth'),
    pale: paint(0xdfe1dc), stone: paint(0xc3bdb1), plaster: paint(0xdccfb2), awning: paint(0x2454b4, 'smooth'), lamp: paint(0x8b9294, 'smooth'),
    globe: new THREE.MeshLambertMaterial({ color: 0xf5f0e2, emissive: 0x4a4638 }),
  })
  // The glowing globes cannot join the other meshes: from afar they are not worth a call.
  for (const mesh of group.children) if (mesh.name === 'globe') { mesh.userData.range = mobile ? 150 : 600; mesh.castShadow = false }
  return group
}
