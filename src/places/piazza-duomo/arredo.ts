import * as THREE from 'three'
import { squareWorld } from '../../duomo/plan.ts'
import { brink, parapet } from '../../duomo/piazza.ts'
import { random, type Ground, type Obstacle } from '../../geo.ts'
import { accendi } from '../../lampade.ts'
import { facciata } from '../facciata.ts'
import { Kit, frame, paint, type P2, type P3 } from '../kit.ts'
import { poster } from '../ovest/insegne.ts'
import block from './case.ts'

const side = (name: string, i = 0) => {
  const ring = block.palazzi.find(p => p.name === name)!.ring, a = ring[i], b = ring[(i + 1) % ring.length]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]), e: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const turn = ring.reduce((sum, p, j) => { const q = ring[(j + 1) % ring.length]; return sum + p[0] * q[1] - q[0] * p[1] }, 0) > 0 ? 1 : -1
  return (s: number, out = 0): P2 => [a[0] + e[0] * s + e[1] * out * turn, a[1] + e[1] * s - e[0] * out * turn]
}

/** What stands on Piazza Duomo: planters above the steps, the railing over the lane, the terrace in front of the arches. */
export function furnish(ground: Ground, mobile: boolean) {
  const k = new Kit(), obstacles: Obstacle[] = [], up: P3 = [0, 1, 0]
  const box = (m: string, at: P3, [w, h, d]: P3, azimuth = 0) =>
    k.add(m, new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeRotationY(-azimuth * Math.PI / 180).setPosition(at[0], at[1] + h / 2, at[2]))
  const square = (p: P2, r: number, top: number) => obstacles.push({ ring: [[p[0] - r, p[1] - r], [p[0] + r, p[1] - r], [p[0] + r, p[1] + r], [p[0] - r, p[1] + r]], top })

  // Half barrels with agaves along the edge of the steps, as in the photographs of 2022.
  const rand = random(2022)
  for (const [a, d] of [[-9.25, 18.4], [-7.6, 19.3], [-6.65, 22.1], [-5.75, 24.6], [-4.75, 27.1], [-3.5, 28.9]]) {
    const [x, z] = squareWorld(a, d), y = ground(x, z), sides = mobile ? 8 : 14
    k.add('legno', new THREE.CylinderGeometry(.44, .42, .3, sides), new THREE.Matrix4().setPosition(x, y + .43, z))
    k.add('legno', new THREE.CylinderGeometry(.42, .34, .28, sides), new THREE.Matrix4().setPosition(x, y + .14, z))
    for (const [h, r] of [[.07, .363], [.27, .421], [.5, .441]]) k.add('zinco', new THREE.CylinderGeometry(r + .006, r, .032, sides, 1, true), new THREE.Matrix4().setPosition(x, y + h, z))
    k.add('terra', new THREE.CircleGeometry(.41, sides).rotateX(-Math.PI / 2), new THREE.Matrix4().setPosition(x, y + .585, z))
    // A rosette of stiff leaves: the outer ones lie low, the inner ones stand.
    for (let i = 0, n = mobile ? 9 : 22; i < n; i++) {
      const w = i * 2.4 + rand() * .3, lean = 1.15 - .85 * (i / n), l = .5 + rand() * .14, c = Math.cos(w), s = Math.sin(w)
      const root = (q: number): P3 => [x - s * q, y + .57, z + c * q], tip: P3 = [x + c * l * Math.sin(lean), y + .57 + l * Math.cos(lean), z + s * l * Math.sin(lean)]
      k.face('agave', [c * .3, 1, s * .3], root(-.055), root(.055), tip)
      k.face('agave', [-c * .3, -1, -s * .3], root(-.055), root(.055), tip)
    }
    square([x, z], .4, y + .7)
  }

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

  // Terrace of the pub in front of the arches, on short posts, and the four steps beside it.
  const front = side('Palazzo degli archi di Piazza Duomo'), top = 249.2, reach = 3.1
  const flat = (m: string, s0: number, s1: number, o0: number, o1: number, y: number) =>
    k.face(m, up, ...([[s0, o0], [s1, o0], [s1, o1], [s0, o1]] as P2[]).map(([s, o]): P3 => { const [x, z] = front(s, o); return [x, y, z] }))
  const wall = (m: string, [s0, o0]: P2, [s1, o1]: P2, y0: number, y1: number) => {
    const p = front(s0, o0), q = front(s1, o1), out: P3 = [q[1] - p[1], 0, p[0] - q[0]]
    k.face(m, out, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]])
    k.face(m, [-out[0], 0, -out[2]], [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]])
  }
  flat('assi', 5.6, 15, 0, reach, top)
  const rim: P2[] = [[5.6, 0], [5.6, reach], [15, reach], [15, 0]]
  rim.slice(1).forEach((q, i) => {
    wall('bordo', rim[i], q, top - .42, top + .03)
    for (const h of [.38, .68, .98]) wall('bordo', rim[i], q, top + h - .018, top + h + .018)
    const n = Math.ceil(Math.hypot(q[0] - rim[i][0], q[1] - rim[i][1]) / 1.35)
    for (let j = 0; j <= n; j++) { const [x, z] = front(rim[i][0] + (q[0] - rim[i][0]) * j / n, rim[i][1] + (q[1] - rim[i][1]) * j / n); box('bordo', [x, ground(x, z) - .1, z], [.05, top + 1.1 - ground(x, z), .05]) }
  })
  obstacles.push({ ring: rim.map(([s, o]) => front(s, o)), top: top + 1 })
  for (let i = 0; i < 4; i++) {
    const y = top - .17 * (i + 1), o = 1 + .34 * i
    flat('muro', 4, 5.6, o, o + .34, y)
    wall('muro', [4, o + .34], [5.6, o + .34], y - .9, y)
    wall('muro', [4, o], [4, o + .34], y - .9, y)
  }
  flat('muro', .1, 5.6, 0, 1, top)
  wall('muro', [0, 1], [5.6, 1], top - 1.6, top)
  obstacles.push({ ring: ([[.1, 0], [5.6, 0], [5.6, 1], [.1, 1]] as P2[]).map(([s, o]) => front(s, o)), top, tread: () => top })
  for (let i = 0; i < 4; i++) obstacles.push({ ring: ([[4, 1 + .34 * i], [5.6, 1 + .34 * i], [5.6, 1.34 + .34 * i], [4, 1.34 + .34 * i]] as P2[]).map(([s, o]) => front(s, o)), top: top - .17 * (i + 1), tread: () => top - .17 * (i + 1) })
  // Tables and chairs: from afar only their number counts.
  const facing = Math.atan2(front(1)[0] - front(0)[0], front(0)[1] - front(1)[1]) * 180 / Math.PI
  if (!mobile) for (let i = 0; i < 14; i++) {
    const s = 6.5 + 1.22 * (i % 7), o = i < 7 ? .85 : 2.2, [x, z] = front(s, o)
    box('ferro', [x, top + .7, z], [.62, .03, .62], facing)
    box('ferro', [x, top, z], [.05, .7, .05])
    for (const d of [-.5, .5]) {
      const [u, v] = front(s, o + d), [p, q] = front(s, o + d * 1.38)
      box('sedia', [u, top + .43, v], [.4, .04, .4], facing)
      box('sedia', [u, top, v], [.3, .43, .3], facing)
      box('sedia', [p, top + .45, q], [.03, .42, .4], facing)
    }
  }
  for (const s of [7, 14.4]) {
    const [x, z] = front(s, 1.5)
    k.add('tela', new THREE.ConeGeometry(.17, 1.9, 7), new THREE.Matrix4().setPosition(x, top + 1.65, z))
    box('ferro', [x, top, z], [.05, .8, .05])
  }

  const fioriera = (at: (s: number, out: number) => P2, s: number, y: number, out: number) => {
    const ring = [at(s - .43, out), at(s + .43, out), at(s + .43, out - .26), at(s - .43, out - .26)]
    k.prism('bordo', ring, y, y + .21, 'terra')
    for (let i = -1; i <= 1; i++) {
      const [x, z] = at(s + .3 * i, out - .12), r = .18 + rand() * .11
      k.add(i ? 'agave' : 'foglie', new THREE.IcosahedronGeometry(r, mobile ? 0 : 1).scale(1, .65 + rand() * .52, .78), new THREE.Matrix4().setPosition(x, y + .25, z))
    }
  }
  const giallo = side('Palazzo giallo di Piazza Duomo')
  for (const s of [9.07, 15.98]) fioriera(giallo, s, 247 + 4.32 + 2 * 4.06 + .78, .68)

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
  panel('ferro', 0, -.66, 2.71, 4.18, .12)
  for (const x of [-.64, .64]) for (const y of [-.4, .96, 2.32]) {
    panel('vetro', x, y, 1.17, 1.25, .15)
    if (!mobile) {
      panel('ferro', x, y, .032, 1.25, .165)
      panel('ferro', x, y + .59, 1.17, .044, .165)
    }
  }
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
  const object = k.build({
    foglie: paint(0x394b25, 'smooth'),
    legno: paint(0x37271e, 'smooth'), zinco: paint(0x6d6f70, 'smooth'), terra: paint(0x4a3d2f, 'smooth'), agave: paint(0x55705c, 'smooth'),
    muro: paint(0x8f887a), ferro: paint(0x33302d, 'smooth'), assi: paint(0x6a625a, 'smooth'), bordo: paint(0x55281f, 'smooth'), tela: paint(0xdcd3bf, 'smooth'), sedia: paint(0x3b3a38, 'smooth'),
    intonaco: paint(0xc4a184), coppi: paint(0x94806a, 'tiles'), vetro: paint(0x75858c, 'smooth'),
  })
  for (const mesh of object.children) {
    mesh.userData.range = mobile ? 170 : 620
    // On phones the shadow map is already close to its limit of draw calls.
    if (mobile) mesh.castShadow = false
  }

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
  for (const sign of signs.children) sign.userData.range = mobile ? 150 : 500
  object.add(signs)
  return { object, obstacles }
}
