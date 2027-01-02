import * as THREE from 'three'
import type { Ground, Obstacle } from '../geo.ts'
import { accendi } from '../lampade.ts'
import type { Place } from '../places.ts'
import { terraceEdge } from '../sanTommaso.ts'
import { facciata, FacadeKit, intonaco } from './facciata.ts'
import { nearby, paint, type P3 } from './kit.ts'
import { serrande } from './fronti/dipinti.ts'
import { poster } from './ovest/insegne.ts'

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
  const signs = new THREE.Group()
  for (const [i, key] of (['verde', 'rossa', 'gialla', 'bianca'] as const).entries()) {
    const x = left + 2.03 + i * 3.48, bottom = ground(...at(x, .12)) - .27, h = level - bottom - 1.56
    wall.panel('ferro', x, bottom, 2.56, h, .023)
    near.block('bordo', x, bottom + h, 2.67, .09, .11)
    // Painted in the photographs: a head in green and white, two portraits and a profile under a chequered band (C3D-DC17773D, foto 9-11, 16).
    poster(signs, at(x, .06), wall.out, bottom + (h - .18) / 2, 2.4, h - .18, 'serranda-' + key, null, serrande[key], 256)
  }
  // On the right of the last shutter: a shopfront in a dark frame as tall as the shutters, and above it a small square window with a grate (foto 11, 16).
  const door = width / 2 - 1.3, gd = ground(...at(door, .12))
  wall.panel('ferro', door, gd - .3, 2.3, 3.55, .02)
  wall.panel('vetro', door, gd + .45, 1.95, 2.6, .04)
  for (const d of [-.62, .62]) near.panel('ferro', door + d, gd + .45, .06, 2.6, .05)
  near.panel('ferro', door, gd + 1.75, 1.95, .06, .05)
  wall.panel('ferro', door, gd + 4.2, .9, .95, .03)
  for (let i = 1; i < 5; i++) { near.panel('bordo', door - .45 + i * .18, gd + 4.2, .025, .95, .05); near.panel('bordo', door, gd + 4.2 + i * .19, .9, .025, .05) }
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
    // A lantern on a chain: glass box, iron cap and foot (foto 16).
    k.details.add('bianco', new THREE.BoxGeometry(.2, .32, .2), new THREE.Matrix4().setPosition(...p(x, .89, y - .4)))
    k.details.add('ferro', new THREE.ConeGeometry(.17, .13, 4, 1, false, Math.PI / 4), new THREE.Matrix4().setPosition(...p(x, .89, y - .2)))
    k.details.add('ferro', new THREE.BoxGeometry(.24, .03, .24), new THREE.Matrix4().setPosition(...p(x, .89, y - .58)))
    accendi('hung', p(x, .89, y - .4), { radius: 9, strength: 1 })
  }

  // Small spotlights under the edge of the terrace, and two lamp posts behind the railing (foto 10, 16).
  for (const x of [-6.6, -3.3, .2, 3.6, 7]) {
    k.details.add('bianco', new THREE.CylinderGeometry(.06, .06, .05, 10), new THREE.Matrix4().setPosition(...p(x, .08, level - .7)))
    accendi('flood', p(x, .12, level - .72), { radius: 4.5, strength: .5 })
  }
  for (const x of [-width / 2 + .7, width / 2 - .7]) {
    beam(p(x, -.55, level), p(x, -.55, level + 3.5), .08)
    obstacles.push({ ring: footprint(x, .12, -.49, -.61), top: level + 4.1 })
    k.details.add('bianco', new THREE.BoxGeometry(.26, .4, .26), new THREE.Matrix4().setPosition(...p(x, -.55, level + 3.75)))
    k.details.add('ferro', new THREE.ConeGeometry(.22, .16, 4, 1, false, Math.PI / 4), new THREE.Matrix4().setPosition(...p(x, -.55, level + 4.03)))
    accendi('hung', p(x, -.55, level + 3.75), { radius: 10, strength: 1 })
  }

  // On the terrace: a sloping roof of corrugated sheet on two posts over the left end, and a lattice with climbing plants against the house behind
  // it (C3D-DC17773D, foto 15; measures stimate).
  {
    const x0 = left + .6, x1 = left + 5.4, d0 = -1.6, d1 = -4.6
    for (const [x, d] of [[x0, d0], [x1, d0]]) {
      beam(p(x, d, level), p(x, d, level + 2.7), .09)
      obstacles.push({ ring: footprint(x, .12, d + .06, d - .06), top: level + 2.7 })
    }
    obstacles.push({ ring: footprint((x0 + x1) / 2, x1 - x0 + .4, d0 + .3, d1), top: level + 3.2, overhead: true })
    const roof = [p(x0 - .2, d0 + .3, level + 2.75), p(x1 + .2, d0 + .3, level + 2.75), p(x1 + .2, d1, level + 3.2), p(x0 - .2, d1, level + 3.2)]
    k.details.face('lamiera', [0, 1, 0], ...roof)
    k.details.face('lamiera', [0, -1, 0], ...roof)
    const back = -6.6
    obstacles.push({ ring: footprint((x0 + x1) / 2, x1 - x0, back + .05, back - .05), top: level + 2.4 })
    for (let x = x0; x <= x1; x += .3) beam(p(x, back, level), p(x, back, level + 2.4), .025)
    for (const y of [.3, 1.1, 1.9, 2.4]) beam(p(x0, back, level + y), p(x1, back, level + y), .025)
    for (let i = 0; i < 9; i++) k.details.add('foglie', new THREE.IcosahedronGeometry(.32 + (i % 3) * .08, 0).scale(1, .8, .6), new THREE.Matrix4().setPosition(...p(x0 + .3 + i * .55, back + .12, level + .5 + (i % 4) * .55)))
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
    obstacles.push({ ring, top, tread: true }, { ring: edge(d, d - going), top })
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
  obstacles.push({ ring: footprint(0, width, -.08, -.16), top: level + 1.09 })
  for (let i = 0; i < 5; i++) obstacles.push({
    ring: footprint(curb, .08, reach - run * i / 5, reach - run * (i + 1) / 5),
    top: foot + rise / 2 + (i + 1) / 5 * (level - foot) + 1.09,
  })
  const body = k.build({
    lastre: paint(0x928982, 'stone'), muro: paint(0xb19d83),
    giallo: intonaco(0xe4c383, false), pietra: paint(0x9b9080, 'stone'), bordo: paint(0x65594e),
    ferro: paint(0x35312e, 'smooth'), vetro: paint(0x535f62, 'smooth'),
    lamiera: paint(0x5e4a3f, 'smooth'), foglie: paint(0x4f6b3a, 'smooth'), bianco: paint(0xdcdad0, 'smooth'),
  })
  body.add(signs)
  nearby(signs, mobile ? 120 : 260)
  return { object: body, obstacles }
}

export default { name: 'Scalinata di via San Tommaso', replace: [], build } satisfies Place
