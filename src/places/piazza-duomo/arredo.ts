import * as THREE from 'three'
import { squareWorld } from '../../duomo/plan.ts'
import { brink, parapet } from '../../duomo/piazza.ts'
import { random, type Ground, type Obstacle } from '../../geo.ts'
import { accendi } from '../../lampade.ts'
import { facciata } from '../facciata.ts'
import { Kit, nearby, frame, paint, type P2, type P3 } from '../kit.ts'
import { lanternaABraccio } from '../fronti/braccio.ts'
import { poster } from '../ovest/insegne.ts'
import block from './case.ts'

const side = (name: string, i = 0) => {
  const ring = block.palazzi.find(p => p.name === name)!.ring, a = ring[i], b = ring[(i + 1) % ring.length]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]), e: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const turn = ring.reduce((sum, p, j) => { const q = ring[(j + 1) % ring.length]; return sum + p[0] * q[1] - q[0] * p[1] }, 0) > 0 ? 1 : -1
  return (s: number, out = 0): P2 => [a[0] + e[0] * s + e[1] * out * turn, a[1] + e[1] * s - e[0] * out * turn]
}

/** What stands on Piazza Duomo: the railing over the lane, the podium in front of the arches, planters and lamps. */
export function furnish(ground: Ground, mobile: boolean) {
  const k = new Kit(), obstacles: Obstacle[] = [], up: P3 = [0, 1, 0], grey = side('Palazzo grigio di Piazza Duomo')
  const box = (m: string, at: P3, [w, h, d]: P3, azimuth = 0) =>
    k.add(m, new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeRotationY(-azimuth * Math.PI / 180).setPosition(at[0], at[1] + h / 2, at[2]))
  const square = (p: P2, r: number, top: number) => obstacles.push({ ring: [[p[0] - r, p[1] - r], [p[0] + r, p[1] - r], [p[0] + r, p[1] + r], [p[0] - r, p[1] + r]], top })

  const rand = random(2022)

  // Low wall and railing between the square and the lane that goes down to the north.
  const step = mobile ? .42 : .17
  parapet.slice(1).forEach((b, i) => {
    const a = parapet[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]), e: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    // The square lies to the right of the line.
    const n: P2 = [-e[1], e[0]], at = (s: number, o: number, y: number): P3 => [a[0] + e[0] * s + n[0] * o, y, a[1] + e[1] * s + n[1] * o]
    const level = (s: number) => brink(i, s, 0).y, pieces = Math.ceil(length / 3)
    for (let j = 0; j < pieces; j++) {
      const s0 = length * j / pieces, s1 = length * (j + 1) / pieces, [y0, y1] = [level(s0) + .38, level(s1) + .38], w = .2
      k.face('muro', [n[0], 0, n[1]], at(s0, w, y0 - 1.2), at(s1, w, y1 - 1.2), at(s1, w, y1), at(s0, w, y0))
      k.face('muro', [-n[0], 0, -n[1]], at(s0, -w, y0 - 5), at(s1, -w, y1 - 5), at(s1, -w, y1), at(s0, -w, y0))
      k.face('muro', up, at(s0, w, y0), at(s1, w, y1), at(s1, -w, y1), at(s0, -w, y0))
      for (const [h, t] of [[.08, .022], [.72, .018], [.92, .032]]) for (const o of [1, -1]) {
        k.face('ferro', [n[0] * o, 0, n[1] * o], at(s0, .02 * o, y0 + h - t), at(s1, .02 * o, y1 + h - t), at(s1, .02 * o, y1 + h + t), at(s0, .02 * o, y0 + h + t))
        if (o > 0) k.face('ferro', up, at(s0, .02, y0 + h + t), at(s1, .02, y1 + h + t), at(s1, -.02, y1 + h + t), at(s0, -.02, y0 + h + t))
      }
      for (let s = s0; s < s1; s += step) {
        const y = y0 + (y1 - y0) * (s - s0) / (s1 - s0)
        for (const o of [1, -1]) k.face('ferro', [n[0] * o, 0, n[1] * o], at(s, .004 * o, y), at(s + .022, .004 * o, y), at(s + .022, .004 * o, y + .92), at(s, .004 * o, y + .92))
      }
      obstacles.push({ ring: [at(s0, w, 0), at(s1, w, 0), at(s1, -w, 0), at(s0, -w, 0)].map((p): P2 => [p[0], p[2]]), top: Math.max(y0, y1) + .95 })
    }
  })

  // Benches and square planters of dark metal in a row along the railing (C3D-61476AA8, foto 19).
  for (const i of [0, 1]) {
    const a = parapet[i], b = parapet[i + 1], length = Math.hypot(b[0] - a[0], b[1] - a[1]), e: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    const azimuth = Math.atan2(e[1], e[0]) * 180 / Math.PI
    for (let s = i ? 1.2 : 2.6, j = 0; s < length - 1; s += 2.5, j++) {
      const x = a[0] + e[0] * s - e[1] * 1.25, z = a[1] + e[1] * s + e[0] * 1.25, y = ground(x, z)
      if (j % 2) { box('vaso', [x, y, z], [.55, .6, .55], azimuth); square([x, z], .3, y + .6) }
      else { box('panca', [x, y + .4, z], [1.6, .06, .42], azimuth); box('panca', [x, y, z], [1.4, .4, .3], azimuth); square([x, z], .5, y + .46) }
    }
  }
  // Information lectern at the start of the railing (C3D-61476AA8, foto 18, 19).
  {
    const a = parapet[0], b = parapet[1], length = Math.hypot(b[0] - a[0], b[1] - a[1]), e: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    const x = a[0] + e[0] * .9 - e[1] * 1.4, z = a[1] + e[1] * .9 + e[0] * 1.4, y = ground(x, z), azimuth = Math.atan2(e[1], e[0]) * 180 / Math.PI
    box('ferro', [x, y, z], [.08, .95, .08])
    box('pannello', [x, y + .95, z], [.7, .05, .5], azimuth)
    square([x, z], .15, y + 1)
  }
  // A pole with an information board at the foot of the grey palazzo (C3D-61476AA8, foto 10).
  {
    const [x, z] = grey(5.6, 1.3), y = ground(x, z)
    box('ferro', [x, y, z], [.07, 2.4, .07])
    const [u, v] = grey(5.6, 2)
    box('pannello', [x, y + 1.4, z], [.55, .8, .05], -Math.atan2(u - x, v - z) * 180 / Math.PI)
    square([x, z], .12, y + 2.4)
  }

  // Stone podium and five steps along the arches, as in the photographs of 1 January 2027 (C3D-61476AA8, foto 12, 26, 27):
  // the red deck on posts of the older photographs is gone. Steps and deck stop where the ground is already as high.
  const front = side('Palazzo degli archi di Piazza Duomo'), top = 249.2, deck = 1, riser = .17, run = .32
  const slab = (s0: number, s1: number, o0: number, o1: number, y: number) => {
    const ring = ([[s0, o0], [s1, o0], [s1, o1], [s0, o1]] as P2[]).map(([s, o]) => front(s, o))
    const [cx, cz] = front((s0 + s1) / 2, (o0 + o1) / 2)
    if (ground(cx, cz) > y - .04) return
    k.prism('pietra', ring, 246.3, y)
    obstacles.push({ ring, top: y, tread: () => y })
  }
  for (let s = .3; s < 15; s += 1) {
    const s1 = Math.min(s + 1, 15.05)
    slab(s, s1, 0, deck, top)
    for (let i = 1; i <= 5; i++) slab(s, s1, deck + (i - 1) * run, deck + i * run, top - riser * i)
  }

  // A band of large slabs at the foot of the steps, and beyond it the cobbles of the square (C3D-61476AA8, foto 27). Laid on the ground,
  // only where the steps are.
  for (let s = .3; s < 14.9; s += 1.5) {
    const s1 = Math.min(s + 1.44, 15), o0 = deck + 5 * run + .05, o1 = o0 + 1.3
    if (ground(...front((s + s1) / 2, deck + 4.5 * run)) > top - riser * 5 - .04) continue
    const corner = (u: number, o: number): P3 => { const [x, z] = front(u, o); return [x, ground(x, z) + .014, z] }
    k.face('lastra', up, corner(s, o0), corner(s1, o0), corner(s1, o1), corner(s, o1))
  }

  const fioriera = (at: (s: number, out: number) => P2, s: number, y: number, out: number) => {
    const ring = [at(s - .43, out), at(s + .43, out), at(s + .43, out - .26), at(s - .43, out - .26)]
    k.prism('bordo', ring, y, y + .21, 'terra')
    for (let i = -1; i <= 1; i++) {
      const [x, z] = at(s + .3 * i, out - .12), r = .18 + rand() * .11
      k.add(i ? 'agave' : 'foglie', new THREE.IcosahedronGeometry(r, mobile ? 0 : 1).scale(1, .65 + rand() * .52, .78), new THREE.Matrix4().setPosition(x, y + .25, z))
    }
  }
  for (const s of [3.95, 8, 11.65]) fioriera(front, s, top, .88)
  const giallo = side('Palazzo giallo di Piazza Duomo')
  for (const s of [9.07, 15.98]) fioriera(giallo, s, 247 + 4.32 + 2 * 4.06 + .78, .68)
  // Plants on the balconies of the first and second floors too (C3D-61476AA8, foto 17).
  for (const s of [9.07, 12.7, 15.98]) for (const floor of [0, 1]) fioriera(giallo, s, 247 + 4.32 + floor * 4.06 + .78, .68)

  // Dormers and downpipes of Palazzo Campagna.
  const west = side('Palazzo Campagna'), long = side('Palazzo Campagna', 2)
  const { street = 0, ground: first, heights = [] } = block.palazzi.find(p => p.name === 'Palazzo Campagna')!, eave = street + first + heights.reduce((a, b) => a + b, 0)
  const place = (s: number, o: number) => s < 14.55 ? west(s, o) : long(s - 14.55, o)
  for (const s of [2.91, 6.37, 9.53, 14.08, 18.84, 23.11, 26.53]) {
    fioriera(place, s - .32, street + first + .76, .68)
    if (s < 8 || s > 24) fioriera(place, s + .32, street + first + heights[0] + heights[1] + .76, .68)
  }
  for (const s of [7, 12.8, 18.1]) {
    const c = place(s, -1.5), q = place(s + .1, -1.5), f = frame(...c, Math.atan2(q[0] - c[0], c[1] - q[1]) * 180 / Math.PI - 90)
    const y = eave + .75, rear = 2.6
    const P = (u: number, v: number, h: number): P3 => f.p3(u, y + h, v)
    k.face('intonaco', [f.p3(-1, 0, 0)[0] - f.p3(0, 0, 0)[0], 0, f.p3(-1, 0, 0)[2] - f.p3(0, 0, 0)[2]], P(0, -1, 0), P(0, 1, 0), P(0, 1, 1.1), P(0, -1, 1.1))
    for (const v of [-1, 1]) k.face('intonaco', [f.p3(0, 0, v)[0] - f.p3(0, 0, 0)[0], 0, f.p3(0, 0, v)[2] - f.p3(0, 0, 0)[2]], P(0, v, 0), P(rear, v, .9), P(rear, v, 1.5), P(0, v, 1.1))
    k.face('coppi', up, P(-.25, -1.2, 1.08), P(-.25, 1.2, 1.08), P(rear, 1.2, 1.55), P(rear, -1.2, 1.55))
    k.face('coppi', [f.p3(-1, 0, 0)[0] - f.p3(0, 0, 0)[0], 0, f.p3(-1, 0, 0)[2] - f.p3(0, 0, 0)[2]], P(-.25, -1.2, .96), P(-.25, 1.2, .96), P(-.25, 1.2, 1.08), P(-.25, -1.2, 1.08))
    k.face('vetro', [f.p3(-1, 0, 0)[0] - f.p3(0, 0, 0)[0], 0, f.p3(-1, 0, 0)[2] - f.p3(0, 0, 0)[2]], P(-.02, -.68, .3), P(-.02, .68, .3), P(-.02, .68, .85), P(-.02, -.68, .85))
  }
  for (const s of [4.6, 10.9, 17.3, 24.75]) { const [x, z] = place(s, .1); box('ferro', [x, 248.4, z], [.1, eave - 248.5, .1], 5) }

  // A stone bollard at the end of the steps and a cast iron lamp at the start of the railing.
  const [bx, bz] = squareWorld(8.4, 18.8)
  k.add('muro', new THREE.IcosahedronGeometry(.42, 1).scale(1.15, .85, .8), new THREE.Matrix4().setPosition(bx, ground(bx, bz) + .2, bz))
  square([bx, bz], .4, ground(bx, bz) + .55)
  const lamp: P2 = [85.9, 28.9], y = ground(...lamp)
  k.add('ferro', new THREE.CylinderGeometry(.045, .07, 3.4, 8), new THREE.Matrix4().setPosition(lamp[0], y + 1.9, lamp[1]))
  k.add('ferro', new THREE.CylinderGeometry(.1, .17, .75, 8), new THREE.Matrix4().setPosition(lamp[0], y + .37, lamp[1]))
  k.add('vetro', new THREE.CylinderGeometry(.19, .11, .42, 6), new THREE.Matrix4().setPosition(lamp[0], y + 3.8, lamp[1]))
  k.add('ferro', new THREE.ConeGeometry(.24, .22, 6), new THREE.Matrix4().setPosition(lamp[0], y + 4.12, lamp[1]))
  square(lamp, .16, y + 4.2)
  accendi('globe', [lamp[0], y + 3.8, lamp[1]], { radius: 22, strength: 1 })

  const shop = side('Casa stretta di Corso Telesio'), shopCentre = 3.09
  const { block: sill, panel } = facciata(k, shop(shopCentre + 2), shop(shopCentre - 2), 251.4)
  sill('muro', 0, -.77, 3.04, 4.65, .1)
  // A door of iron and glass, 1.8 m wide between jambs of bare stone (C3D-06182889, foto 2, 4, 5).
  panel('ferro', 0, -.62, 1.86, 3.52, .12)
  for (const x of [-.44, .44]) {
    panel('vetro', x, -.5, .8, 3.28, .15)
    if (!mobile) for (const y of [.1, .8, 1.5, 2.2]) panel('ferro', x, y, .8, .04, .165)
  }
  if (!mobile) panel('ferro', 0, -.5, .05, 3.28, .165)
  sill('ferro', 0, 3.29, 3.73, .86, .23)
  for (let i = 0; i < 13; i++) {
    const l = shopCentre - .78 + i * .12, r = l + .12, m = i % 2 ? 'tela' : 'assi'
    const v = (s: number, d: number, y: number): P3 => {
      const [x, z] = shop(s, d)
      return [x, y, z]
    }
    k.face(m, [0, .4, -1], v(l, .08, 258.37), v(r, .08, 258.37), v(r, .86, 257.07), v(l, .86, 257.07))
    k.face(m, [0, 0, -1], v(l, .86, 257.07), v(r, .86, 257.07), v(r, .84, 256.05), v(l, .84, 256.05))
  }
  fioriera(shop, 1.36, 255.91, .78)
  // Second shutter closed by a reed blind, the first one a dark doorway under its tin roof (C3D-61476AA8, foto 25, 26).
  {
    const { panel } = facciata(k, [70.79, 52.74], [69.35, 37.7], top)
    panel('stuoia', 5.55, .05, 2.2, 2.95, .09)
    panel('scuro', 1.65, .05, 2.2, 2.85, .09)
  }

  // Seven low steps and a landing in front of the shutter closed by the reed blind, with an iron railing that bows out over the flight
  // (C3D-61476AA8, foto 13). The shutters of this front stand at 2.0 m (the reed blind) and 5.9 m (the dark doorway) from its north end;
  // the flight climbs from the doorway to the landing, a metre over the podium. Heights and the bow are stimati.
  {
    const base = top, rise = 1, risers = 7, sTop = 3.3, sBottom = 5.4, o1 = 1.15, run1 = (sBottom - sTop) / risers
    for (let i = 0; i < risers - 1; i++) {
      const y = base + rise * (i + 1) / risers, far = sBottom - i * run1, near = far - run1, ring = [front(near, 0), front(far, 0), front(far, o1), front(near, o1)]
      k.prism('pietra', ring, base - .05, y)
      obstacles.push({ ring, top: y, tread: () => y })
    }
    const landing = [front(.6, 0), front(sTop, 0), front(sTop, o1), front(.6, o1)]
    k.prism('pietra', landing, base - .05, base + rise)
    obstacles.push({ ring: landing, top: base + rise, tread: () => base + rise })
    const path: P3[] = []
    for (let i = 0; i <= 12; i++) {
      const s = sBottom - (sBottom - sTop) * i / 12, [x, z] = front(s, o1 + .06 + .34 * Math.sin(Math.PI * i / 12))
      path.push([x, base + rise * (i / 12) * (risers - 1) / risers + .05, z])
    }
    for (const s of [sTop - .8, .65]) { const [x, z] = front(s, o1 + .06); path.push([x, base + rise, z]) }
    const rod = (a: P3, b: P3, r: number) => {
      const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), axis = end.clone().sub(start)
      k.add('ferro', new THREE.BoxGeometry(r, axis.length(), r), new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize())).setPosition(start.lerp(end, .5)))
    }
    path.forEach((p, i) => {
      rod(p, [p[0], p[1] + .95, p[2]], .03)
      if (!i) return
      const q = path[i - 1]
      for (const h of [.95, .5, .12]) rod([q[0], q[1] + h, q[2]], [p[0], p[1] + h, p[2]], .028)
      obstacles.push({ ring: [[q[0] - .03, q[2] - .03], [p[0] - .03, p[2] - .03], [p[0] + .03, p[2] + .03], [q[0] + .03, q[2] + .03]], top: Math.max(p[1], q[1]) + .95 })
    })
  }

  // The yellow house north of the arches (C3D-61476AA8, foto 3, 14, 15, 26): brick rings round the two glazed arches, two oval windows under
  // the eave, a white oval sign, and the masonry stair that climbs north from the podium to the first floor.
  {
    const south: P2 = [68.04, 37.46], north: P2 = [65, 25.74], low = 246.6
    const { arch, oval, block } = facciata(k, south, north, low)
    for (const x of [-1.15, 3.35]) arch('mattone', x, 1.95, 1.8, .32, .09, 0, 16, .015)
    for (const x of [-1.7, 2.4]) { oval('muro', x, 12.3, .5, .7, .05); oval('scuro', x, 12.3, .4, .6, .07) }
    oval('bianco', .2, 3.5, .55, .34, .1)
    const casa = side('Casa bassa di Corso Telesio'), base = 246.3, top = 251.7, flight = 11, run = .27
    const rise = (top - 249.2) / flight
    for (let i = 0; i < flight; i++) {
      const s1 = 12.0 - i * run, s0 = s1 - run, y = 249.2 + rise * (i + 1)
      const ring = [casa(s1, .05), casa(s0, .05), casa(s0, 1.1), casa(s1, 1.1)]
      k.prism('pietra', ring, base, y)
      obstacles.push({ ring, top: y, tread: () => y })
      const [x, z] = casa((s0 + s1) / 2, 1.07)
      box('ferro', [x, y, z], [.03, .95, .03])
    }
    const landing = [casa(12 - flight * run, .05), casa(7.2, .05), casa(7.2, 1.1), casa(12 - flight * run, 1.1)]
    k.prism('pietra', landing, base, top)
    obstacles.push({ ring: landing, top, tread: () => top })
    // Rails along the flight and the landing, on the outer edge.
    const point = (s: number, y: number): P3 => { const [x, z] = casa(s, 1.08); return [x, y, z] }
    const end = 12.0, corner = 12 - flight * run
    for (const h of [.95, .5]) {
      k.face('ferro', [1, 0, 0], point(end, 249.2 + h), point(corner, top + h), point(corner, top + h + .035), point(end, 249.2 + h + .035))
      k.face('ferro', [1, 0, 0], point(corner, top + h), point(7.2, top + h), point(7.2, top + h + .035), point(corner, top + h + .035))
    }
    for (let s = corner; s > 7.2; s -= .8) { const [x, z] = casa(s, 1.08); box('ferro', [x, top, z], [.03, .95, .03]) }
    obstacles.push({ ring: [casa(end, 1.06), casa(7.2, 1.06), casa(7.2, 1.12), casa(end, 1.12)], top: top + 1 })
  }

  // Lanterns on brackets, which the photographs show in place of posts (C3D-61476AA8, foto 10, 23, 26).
  const bracket = (at: (s: number, out: number) => P2, s: number, y: number, arm?: number) => {
    const [x, z] = at(s, 0), [u, v] = at(s, 1)
    lanternaABraccio(k, [x, z], [u - x, v - z], y, { arm })
  }
  bracket(grey, 4.8, ground(...grey(4.8)) + 3.6, .72)
  bracket(front, 3.95, top + 2.95, .3)

  const object = k.build({
    foglie: paint(0x394b25, 'smooth'), panca: paint(0x4b4a47, 'smooth'), mattone: paint(0x9a5d44, 'stone'), stuoia: paint(0xb38a50, 'smooth'), scuro: paint(0x24201d, 'smooth'), bianco: paint(0xe8e4d8, 'smooth'), vaso: paint(0x5a3a2a, 'smooth'), pannello: paint(0xd9d6cc, 'smooth'),
    terra: paint(0x4a3d2f, 'smooth'), agave: paint(0x55705c, 'smooth'),
    muro: paint(0x8f887a), pietra: paint(0x8a8577, 'stone'), ferro: paint(0x33302d, 'smooth'), assi: paint(0x6a625a, 'smooth'), bordo: paint(0x55281f, 'smooth'), tela: paint(0xdcd3bf, 'smooth'),
    lastra: paint(0xa8a496, 'stone'), intonaco: paint(0xc4a184), coppi: paint(0x94806a, 'tiles'), vetro: paint(0x75858c, 'smooth'),
  })
  // On phones the shadow map is already close to its limit of draw calls.
  if (mobile) for (const mesh of object.children) mesh.castShadow = false
  nearby(object, mobile ? 170 : 620)

  const signs = new THREE.Group(), house = side('Casa del ristorante Calabria Bella'), p = house(1.35, .1), q = house(1.35, 1.1)
  const a = shop(shopCentre, .25), b = shop(shopCentre, 1.25)
  poster(signs, a, [b[0] - a[0], b[1] - a[1]], 255.12, 3.71, .84, 'orofish', '#1d3454', (g, w, h) => {
    g.strokeStyle = '#d7d4be'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(.11 * w, .15 * h)
    g.bezierCurveTo(.26 * w, .49 * h, .34 * w, 1.37 * h, .49 * w, .5 * h)
    g.bezierCurveTo(.38 * w, -.35 * h, .26 * w, .5 * h, .11 * w, .85 * h)
    g.quadraticCurveTo(.17 * w, .49 * h, .11 * w, .15 * h)
    g.stroke()
    g.fillStyle = '#debb66'
    g.beginPath()
    g.arc(.43 * w, .5 * h, .055 * h, 0, 2 * Math.PI)
    g.fill()
    g.font = `${Math.floor(h * .42)}px monospace`
    g.fillText('OROfish', .53 * w, .65 * h, .43 * w)
  }, 384)
  poster(signs, p, [q[0] - p[0], q[1] - p[1]], 252.55, 2.3, .95, 'calabria-bella', '#2a1f1a', (g, w, h) => {
    g.fillStyle = '#ece4d2'
    g.textAlign = 'center'
    g.font = `${Math.floor(h * .36)}px Georgia, serif`
    g.fillText('Calabria Bella', w / 2, h * .45, w * .92)
    g.font = `italic ${Math.floor(h * .27)}px Georgia, serif`
    g.fillText('ristorante', w / 2, h * .8, w * .6)
  }, 384)
  nearby(signs, mobile ? 150 : 500)
  object.add(signs)
  return { object, obstacles }
}
