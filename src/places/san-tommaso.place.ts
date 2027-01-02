import * as THREE from 'three'
import type { Ground, Obstacle } from '../geo.ts'
import { accendi } from '../lampade.ts'
import type { Place } from '../places.ts'
import { terraceEdge } from '../sanTommaso.ts'
import { facciata, FacadeKit, intonaco } from './facciata.ts'
import { paint, type P3 } from './kit.ts'

function build(ground: Ground, _: unknown, mobile: boolean) {
  const k = new FacadeKit(mobile), obstacles: Obstacle[] = []
  const wall = facciata(k, ...terraceEdge, 0), near = facciata(k.details, ...terraceEdge, 0)
  const { width, at, block, footprint } = wall
  const level = ground(35.57, -86.21) + .05, left = -width / 2
  const deck = footprint(0, width, 0, -6.9)
  k.prism('giallo', deck, (x, z) => ground(x, z) - 1.4, level, 'pietra')
  obstacles.push({ ring: deck, top: level, tread: true })
  block('pietra', 0, level - .22, width, .22, .09, -.39)
  block('bordo', 0, level - .27, width, .05, .07)
  const p = (x: number, d: number, y: number): P3 => {
    const [u, v] = at(x, d)
    return [u, y, v]
  }
  const pavement = (x: number, d: number) => p(x, d, ground(...at(x, .12)) + .065)
  for (let i = 0; i < 12; i++) {
    const l = left + i * width / 12, r = l + width / 12
    const q = [pavement(l, 0), pavement(l, 4), pavement(r, 4), pavement(r, 0)]
    k.walkable('lastre', obstacles, q[0], q[1], q[2])
    k.walkable('lastre', obstacles, q[0], q[2], q[3])
  }
  for (const [i, color] of ['verde', 'rosso', 'ocra', 'bianco'].entries()) {
    const x = left + 2.03 + i * 3.48, bottom = ground(...at(x, .12)) - .27, h = level - bottom - 1.56
    wall.panel('ferro', x, bottom, 2.56, h, .023)
    wall.panel(color, x, bottom, 2.4, h - .18, .04)
    near.block('bordo', x, bottom + h, 2.67, .09, .11)
    if (i === 0) {
      for (let j = 0; j < 5; j++) {
        const u = x - 1 + .4 * j
        near.relief('bianco', [[u, bottom + 1], [u + .26, bottom + 1.2], [u + .4, bottom + 2.8]], .052)
      }
    } else if (i === 3) {
      near.relief('ferro', [[x - 1, bottom + 2.18], [x + 1.1, bottom + 2.6], [x + 1.1, bottom + 2.72]], .052)
      for (const d of [-.65, 0, .65]) near.panel('bordo', x + d, bottom + 1.67, .52, .21, .052)
    } else {
      near.oval('ferro', x, bottom + h * .55, .91, 1.08, .048)
      near.oval(i === 1 ? 'bianco' : 'rosso', x + .06, bottom + h * .49, .6, .69, .05)
      near.relief(color, [[x - 1, bottom + .7], [x + 1, bottom + 1.37], [x + 1, bottom + 1.62]], .052)
    }
    for (let y = .11; y < h - .19; y += mobile ? .18 : .087) near.panel('bordo', x, bottom + y, 2.4, .014, .06)
  }
  const door = width / 2 - 1.18
  wall.panel('ferro', door, level - 5.8, 1.62, 4.21, .02)
  wall.panel('vetro', door, level - 2.8, 1.13, .96, .04)
  wall.panel('bordo', door, level - 1.07, .64, .5, .04)
  const beam = (a: P3, b: P3, r: number) => {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), axis = end.clone().sub(start)
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize())
    k.details.add('ferro', new THREE.BoxGeometry(r, axis.length(), r), new THREE.Matrix4().makeRotationFromQuaternion(rotation).setPosition(start.lerp(end, .5)))
  }
  for (const x of [-5.03, 1.93]) {
    const y = level - .68
    beam(p(x, 0, y), p(x, .93, y), .05)
    beam(p(x, 0, y - .59), p(x, .56, y), .035)
    beam(p(x, .89, y), p(x, .89, y - .2), .04)
    k.details.add('bianco', new THREE.OctahedronGeometry(.15).scale(1, 1.36, 1), new THREE.Matrix4().setPosition(...p(x, .89, y - .37)))
    accendi('globe', p(x, .89, y - .37), { radius: 8, strength: .7 })
  }

  const w = 2.18, run = 8.05, reach = 2.25, stair = left - w / 2
  const foot = ground(...at(stair, reach)) + .07, steps = Math.ceil((level - foot) / .173)
  const rise = (level - foot) / steps, going = run / steps
  const edge = (start: number, end: number) => footprint(left - w - .36, .72, start, end)
    // The stair leans on the house: on that side only a cheek level with the treads, and a handrail fixed to the wall (C3D-2F5667D9, foto 2).
  const parapet = edge(reach, reach - run), [ax, az] = terraceEdge[0]
  const height = (x: number, z: number) => foot + (reach - (x - ax) * wall.out[0] - (z - az) * wall.out[1]) * rise / going
  k.walls('muro', parapet, foot - .6, height)
  k.face('pietra', [0, 1, 0], ...parapet.map(([x, z]): P3 => [x, height(x, z), z]))
  const wallRail = (d: number) => p(left - w - .04, d, foot + rise / 2 + (reach - d) / run * (level - foot) + .96)
  beam(wallRail(reach), wallRail(reach - run), .05)
  for (let i = 0; i <= 4; i++) { const d = reach - run * i / 4, [x, y, z] = wallRail(d), [u, , v] = p(left - w - .3, d, 0); beam([x, y, z], [u, y, v], .03) }
  for (let i = 0; i < steps; i++) {
    const d = reach - i * going, top = foot + (i + 1) * rise
    const ring = footprint(stair, w, d, d - going)
    k.prism('bordo', ring, foot - .6, top, i % 4 ? 'pietra' : 'lastre')
    near.block('pietra', stair, top - .052, w, .054, d + .028, d - .045)
    obstacles.push({ ring, top, tread: true })
  }
  const landing = footprint(stair, w, reach - run, -6.9)
  k.prism('bordo', landing, foot, level, 'pietra')
  obstacles.push({ ring: landing, top: level, tread: true })

  function railing(count: number, point: (t: number, h: number) => P3) {
    for (const h of [.11, .83, 1.01]) beam(point(0, h), point(1, h), .046)
    for (let i = 0; i <= count; i++) {
      const t = i / count
      beam(point(t, 0), point(t, 1.09), .078)
      if (!i) continue
      // Rings over scallops between the column posts (C3D-2F5667D9, foto 1, 2), drawn as short bars on the phones.
      const n = mobile ? 1 : 3, step = 1 / (n * count)
      for (let j = 0; j < n; j++) {
        const m = t - (j + .5) * step, l = m - step * .4, r = m + step * .4, sides = mobile ? 4 : 8
        for (let q = 0; q < sides; q++) {
          const a = 2 * Math.PI * q / sides, b = 2 * Math.PI * (q + 1) / sides, rad = .17
          beam(point(m + step * .4 * Math.cos(a) * rad / .17 * .9, .56 + rad * Math.sin(a)), point(m + step * .4 * Math.cos(b) * rad / .17 * .9, .56 + rad * Math.sin(b)), .022)
        }
        beam(point(l, .11), point(m, .3), .022)
        beam(point(m, .3), point(r, .11), .022)
      }
    }
  }
  railing(10, (t, h) => p(left + t * width, -.12, level + h))
  const curb = left - .12
  railing(5, (t, h) => p(curb, reach - run * t, foot + rise / 2 + t * (level - foot) + h))
  beam(p(left - w + .08, reach, foot + .96), p(left - w + .08, reach - run, level + .96), .06)
  for (let i = 0; i <= 4; i++) {
    const d = reach - i / 4 * run, y = foot + .96 + i / 4 * (level - foot)
    beam(p(left - w, d, y), p(left - w + .08, d, y), .045)
  }
  obstacles.push({ ring: footprint(0, width, -.08, -.16), top: level + 1.09 })
  for (let i = 0; i < 5; i++) obstacles.push({
    ring: footprint(curb, .08, reach - run * i / 5, reach - run * (i + 1) / 5),
    top: foot + rise / 2 + (i + 1) / 5 * (level - foot) + 1.09,
  })
  return { object: k.build({
    lastre: paint(0x928982, 'stone'), muro: paint(0xb19d83),
    giallo: intonaco(0xe4c383, false), pietra: paint(0x9b9080, 'stone'), bordo: paint(0x65594e),
    ferro: paint(0x35312e, 'smooth'), vetro: paint(0x535f62, 'smooth'), verde: paint(0x4e796c, 'smooth'),
    rosso: paint(0x96534c, 'smooth'), ocra: paint(0xe0b342, 'smooth'), bianco: paint(0xdcdad0, 'smooth'),
  }), obstacles }
}

export default { name: 'Scalinata di via San Tommaso', replace: [], build } satisfies Place
