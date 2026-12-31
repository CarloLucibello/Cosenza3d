import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, frame, paint, type P2, type P3 } from '../kit.ts'

// Centre fitted on the LiDAR roof cone. Twenty facets: the photograph from outside the fence shows every stair on the centre of a facet and two facets
// between the stairs of a pair, which the LiDAR sees 52 degrees apart, and the two flues at 79 and 314 degrees fall on corners.
const cx = 878.72, cz = 169.1, sides = 20, first = 78.5, step = 360 / sides
const rad = Math.PI / 180
// Terrace level around the drum: the LiDAR ground and the game ground agree within 0.1 m.
const g = 261
const corner = 24.35, apothem = corner * Math.cos(Math.PI / sides), chord = corner * Math.sin(Math.PI / sides)

// Fence along the southern and western edge of the terrace: [azimuth, radius] of the thin line the LiDAR sees there.
const fenceLine: [number, number][] = [[155, 33.8], [165, 33.6], [180, 34.2], [195, 35.5], [210, 36.6], [225, 36.6], [240, 35.6], [255, 34.2], [270, 35.4], [278, 35.6]]

const place: Place = {
  name: 'Palasport di Casali',
  replace: ['98c2a0dab43a46c7-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const materials = {
      concrete: paint(0xaca9a3), pink: paint(0xd08482), rust: paint(0x86605a), roof: paint(0x66635a), stain: paint(0x75675c),
      red: paint(0x9c3a33, 'smooth'), mesh: paint(0x4e4133, 'smooth'), sash: paint(0x7d4a3a, 'smooth'),
      glass: mobile ? paint(0x384e64, 'smooth') : new THREE.MeshPhongMaterial({ color: 0x35506a, specular: 0x8fa6bd, shininess: 60 }),
      frame: paint(0x2b2f36, 'smooth')
    }
    const polar = (azimuth: number, r: number): P2 => [cx + r * Math.sin(azimuth * rad), cz - r * Math.cos(azimuth * rad)]
    const at = (azimuth: number, r: number, y: number): P3 => { const [x, z] = polar(azimuth, r); return [x, y, z] }
    const ring = (r: number) => Array.from({ length: sides }, (_, i) => polar(first + i * step, r))
    const outward = (azimuth: number, up = 0): P3 => [Math.sin(azimuth * rad), up, -Math.cos(azimuth * rad)]
    const sideways = (azimuth: number, s: number): P3 => [s * Math.cos(azimuth * rad), 0, s * Math.sin(azimuth * rad)]

    // Radius at the corners and height above the terrace; the material is that of the face above each point.
    // Photos: grey base with pink panels, ring beam, brown sloping panels, tinted glass, grey fascia.
    const profile: [number, number, string][] = [
      [24.35, -1, 'concrete'], [24.35, 2.4, 'pink'], [24.35, 4.2, 'concrete'], [24.65, 4.2, 'concrete'], [24.65, 4.5, 'concrete'],
      [23.95, 4.5, 'rust'], [22.3, 8.9, 'concrete'], [22.3, 9.1, 'glass'], [21.3, 11.7, 'concrete'], [21.5, 11.8, 'concrete'], [21.5, 12.55, 'roof']
    ]
    // Point on the glass of a facet: `side` runs from the first corner (0) to the second (1), `t` from the sill to the fascia.
    const pane = (azimuth: number, side: number, t: number, lift = .05): P3 => {
      const r = 22.3 - t + lift, y = g + 9.1 + 2.6 * t, p = at(azimuth, r, y), q = at(azimuth + step, r, y)
      return [p[0] + (q[0] - p[0]) * side, y, p[2] + (q[2] - p[2]) * side]
    }
    // Bays of the ground floor, with the two estimated doors and the facets whose middle bay is taken by a stair.
    const doors = [6, 16], stairs = [0, 3, 10, 13]
    const rustyPatches: Record<string, number[]> = {
      '6:1': [3], '6:2': [3], '7:1': [0, 3], '7:2': [3], '8:1': [0, 1, 2, 3], '8:2': [0, 1, 2, 3], '9:1': [0, 1, 2], '9:2': [0, 1], '10:2': [0, 1, 2, 3], '11:2': [0, 1, 2]
    }
    // A facet with a stair: the pink wall goes on to the canopy, between two ledges, and the sloping panels start above it.
    const raised: typeof profile = [
      [24.35, -1, 'concrete'], [24.35, 3, 'concrete'], [24.5, 3, 'concrete'], [24.5, 3.25, 'concrete'], [24.35, 3.25, 'pink'], [24.35, 5.75, 'concrete'], [24.65, 5.75, 'concrete'], [24.65, 6, 'concrete'],
      [23.39, 6, 'rust'], ...profile.slice(6)
    ]
    const ground0 = (r: number) => r * Math.cos(Math.PI / sides) + .04

    for (let i = 0; i < sides; i++) {
      const a = first + i * step, b = a + step, mid = a + step / 2, out = outward(mid, .4), f = frame(cx, cz, mid)
      const shape = stairs.includes(i) ? raised : profile
      for (let k = 0; k + 1 < shape.length; k++) {
        const [r0, h0, m] = shape[k], [r1, h1] = shape[k + 1]
        const flat = h0 === h1, facing: P3 = flat ? [0, r1 < r0 ? 1 : -1, 0] : out
        kit.face(m, facing, at(a, r0, g + h0), at(b, r0, g + h0), at(b, r1, g + h1), at(a, r1, g + h1))
      }
      // Glass: five panes by two, with mullions and transoms.
      const strip = (s0: number, s1: number, t0: number, t1: number) =>
        kit.face('frame', out, pane(a, .035 + s0 * .93, t0), pane(a, .035 + s1 * .93, t0), pane(a, .035 + s1 * .93, t1), pane(a, .035 + s0 * .93, t1))
      for (let c = 0; c <= 5; c++) if (!mobile || c === 0 || c === 5) strip(c / 5 - .007, c / 5 + .007, 0, 1)
      for (const t of [0, .5, 1]) strip(0, 1, Math.max(0, t - .02), Math.min(1, t + .02))
      // Windows of three lights behind a brown mesh, one for every bay between the pilasters. Beside a stair they are small, two above and two below.
      const u = ground0(24.35)
      const light = (v: number, half: number, y0: number, y1: number, lights: number) => {
        const w = (m: string, a: number, b: number, c: number, d: number, lift = 0) => kit.face(m, outward(mid), f.p3(u + lift, g + c, a), f.p3(u + lift, g + c, b), f.p3(u + lift, g + d, b), f.p3(u + lift, g + d, a))
        w('sash', v - half, v + half, y0, y1)
        for (let k = 0; k < lights; k++) { const l = 2 * half / lights; w('mesh', v - half + k * l + .05, v - half + (k + 1) * l - .05, y0 + .05, y1 - .05, .02) }
      }
      if (stairs.includes(i)) for (const s of [-1, 1]) { light(s * 3, .45, 5.05, 5.62, 1); light(s * 3, .4, 2, 2.9, 1) }
      else for (const k of [-1, 0, 1]) if (!(doors.includes(i) && k === 1)) light(k * chord * 2 / 3, .98, 1.35, 2.35, mobile ? 1 : 3)
      if (!mobile) {
        // Three joints between the rows of sloping panels, and pilasters at the thirds of the ground floor.
        for (const t of [.25, .5, .75]) {
          const r = 23.95 - 1.65 * t + .03, y = g + 4.5 + 4.4 * t
          if (y < g + 6 && stairs.includes(i)) continue
          kit.face('frame', out, at(a, r, y), at(b, r, y), at(b, r - .01, y + .06), at(a, r - .01, y + .06))
        }
        if (!stairs.includes(i)) for (const v of [-chord / 3, chord / 3]) {
          const box = f.rect(apothem - .1, apothem + .2, v - .16, v + .16)
          kit.walls('concrete', box, g - .9, g + 4.2); kit.cap('concrete', box, g + 4.2)
        }
      }
      // Cone roof in three rings. The aerial view shows rusty patches on the south-west quarter and along the western rim:
      // quarters of a facet, [ring][facet] -> columns.
      const apex: P3 = [cx, g + 13.55, cz], rings: [number, number][] = [[11, 13.05], [17.5, 12.74], [21.5, 12.55]]
      kit.face('roof', [0, 1, 0], at(a, rings[0][0], g + rings[0][1]), at(b, rings[0][0], g + rings[0][1]), apex)
      for (let k = 0; k < 2; k++) {
        const [r0, y0] = rings[k], [r1, y1] = rings[k + 1], rusty = rustyPatches[`${i}:${k + 1}`] ?? []
        const lerp = (r: number, y: number, t: number): P3 => { const p = at(a, r, g + y), q = at(b, r, g + y); return [p[0] + (q[0] - p[0]) * t, p[1], p[2] + (q[2] - p[2]) * t] }
        for (let c = 0; c < 4; c++) {
          const t0 = c / 4, t1 = (c + 1) / 4
          kit.face(rusty.includes(c) ? 'stain' : 'roof', [0, 1, 0], lerp(r0, y0, t0), lerp(r0, y0, t1), lerp(r1, y1, t1), lerp(r1, y1, t0))
        }
      }
    }

    // Concrete rib at every corner: pilaster below the ring beam, leaning rib above it. The stouter ones are the flues the LiDAR sees, beside the eastern and the north-western stair.
    const lower: [number, number][] = [[24.35, -.9], [24.35, 4.5]]
    const upper: [number, number][] = [[23.95, 4.5], [22.3, 8.9], [22.3, 9.1], [21.3, 11.7], [21.5, 11.8], [21.5, 12.75]]
    const rib = (azimuth: number, path: [number, number][], half: number, proud: number) => {
      const f = frame(cx, cz, azimuth)
      for (let k = 0; k + 1 < path.length; k++) {
        const [r0, h0] = path[k], [r1, h1] = path[k + 1]
        if (h0 === h1) continue
        const p = (r: number, h: number, v: number) => f.p3(r, g + h, v)
        kit.face('concrete', outward(azimuth, .3), p(r0 + proud, h0, -half), p(r0 + proud, h0, half), p(r1 + proud, h1, half), p(r1 + proud, h1, -half))
        for (const s of [-1, 1])
          kit.face('concrete', sideways(azimuth, s), p(r0 - .1, h0, s * half), p(r0 + proud, h0, s * half), p(r1 + proud, h1, s * half), p(r1 - .1, h1, s * half))
      }
    }
    for (let i = 0; i < sides; i++) {
      const flue = i === 0 || i === 13
      rib(first + i * step, lower, .25, .3)
      rib(first + i * step, upper, flue ? .45 : .3, flue ? .75 : .3)
    }
    obstacles.push({ ring: ring(24.75), top: g + 4.6 }, { ring: ring(22.5), top: g + 9.1 }, { ring: ring(21.6), top: g + 12.7 }, { ring: ring(12), top: g + 13.6 })

    // Four entrances: a stair up to a door 3.5 m above the terrace, under a concrete canopy. The stairs come from the LiDAR.
    const sill = 3.5
    const entrance = (azimuth: number, width: number) => {
      const f = frame(cx, cz, azimuth), face = apothem + .1, half = width / 2, wall = .32, top = sill + 1.05
      const count = mobile ? 7 : 20, rise = sill / count, run = mobile ? .94 : .33
      const U0 = face + 1.3, U1 = U0 + (count - 1) * run, front = outward(azimuth)
      // Two posts, the red folding gate between them and a canopy with deep edges, 5.6 m above the terrace.
      const HEAD = 5.45, gate = (m: string, a: number, b: number, c: number, d: number, lift: number) => kit.face(m, front, f.p3(face + lift, g + c, a), f.p3(face + lift, g + c, b), f.p3(face + lift, g + d, b), f.p3(face + lift, g + d, a))
      gate('frame', -half, half, sill, HEAD, .03)
      if (!mobile) for (let v = -half + .12; v < half; v += .24) gate('sash', v - .012, v + .012, sill, HEAD - .1, .05)
      for (const v of [-half, 0, half - .08]) gate('red', v, v + .08, sill, HEAD - .1, .06)
      gate('red', -half, half, HEAD - .15, HEAD, .06)
      for (const s of [-1, 1]) {
        const post = f.rect(face - .2, face + .3, s * (half + .14) - .16, s * (half + .14) + .16)
        kit.walls('concrete', post, g + sill - .1, g + HEAD)
      }
      const canopy = f.rect(face - .8, face + 2, -half - .45, half + .45)
      kit.walls('concrete', canopy, g + HEAD, g + HEAD + .4); kit.cap('concrete', canopy, g + HEAD + .4); kit.cap('concrete', canopy, g + HEAD, [], true)
      for (const s of [-1, 1]) { const edge = f.rect(face, face + 2, s * (half + .37) - .08, s * (half + .37) + .08); kit.walls('concrete', edge, g + HEAD - .3, g + HEAD); kit.cap('concrete', edge, g + HEAD - .3, [], true) }
      obstacles.push({ ring: canopy, top: g + HEAD + .4, overhead: true })
      // Red handrail along the middle of the flight.
      {
        const rail = (y: number, w: number) => {
          for (const s of [-1, 1]) kit.face('red', sideways(azimuth, s), f.p3(U0, g + sill + y, s * w), f.p3(U1, g + y, s * w), f.p3(U1, g + y + .07, s * w), f.p3(U0, g + sill + y + .07, s * w))
          kit.face('red', [0, 1, 0], f.p3(U0, g + sill + y + .07, -w), f.p3(U0, g + sill + y + .07, w), f.p3(U1, g + y + .07, w), f.p3(U1, g + y + .07, -w))
        }
        rail(.9, .035); rail(.45, .025)
        for (const t of [0, .33, .66, 1]) { const u = U0 + (U1 - U0) * t, y = g + sill * (1 - t); kit.walls('red', f.rect(u - .03, u + .03, -.03, .03), y - .1, y + .95) }
      }
      kit.cap('concrete', f.rect(face - .5, U0, -half, half), g + sill)
      for (let s = 1; s <= count; s++) {
        const u = U0 + (s - 1) * run, y = g + sill - s * rise
        // The treads are planks: the shadow shows between them.
        kit.face('concrete', front, f.p3(u, y + rise, -half), f.p3(u, y + rise, half), f.p3(u, y + rise * .45, half), f.p3(u, y + rise * .45, -half))
        kit.face('frame', front, f.p3(u - .04, y + rise * .45, -half), f.p3(u - .04, y + rise * .45, half), f.p3(u - .04, y, half), f.p3(u - .04, y, -half))
        if (s < count) kit.cap('concrete', f.rect(u, u + run, -half, half), y)
      }
      for (const s of [-1, 1]) {
        const v0 = s * half, v1 = s * (half + wall)
        const pts = (v: number): P3[] => [f.p3(face - .5, g + top, v), f.p3(U0, g + top, v), f.p3(U1, g + 1.05, v), f.p3(U1, g - .3, v), f.p3(face - .5, g - .3, v)]
        const outer = pts(v1), inner = pts(v0)
        kit.face('concrete', sideways(azimuth, s), ...outer); kit.face('concrete', sideways(azimuth, -s), ...inner)
        kit.face('concrete', [0, 1, 0], inner[0], outer[0], outer[1], inner[1]); kit.face('concrete', [0, 1, 0], inner[1], outer[1], outer[2], inner[2])
        kit.face('concrete', front, inner[2], outer[2], outer[3], inner[3])
        const length = U1 - face + .5
        for (let k = 0; k < 3; k++) {
          const u0 = face - .5 + length * k / 3, u1 = u0 + length / 3
          obstacles.push({ ring: f.rect(u0, u1, Math.min(v0, v1), Math.max(v0, v1)), top: g + (u0 <= U0 ? top : top - (u0 - U0) / (U1 - U0) * (top - 1.05)) })
        }
      }
      const climb = (x: number, z: number) => {
        const u = (x - cx) * Math.sin(azimuth * rad) - (z - cz) * Math.cos(azimuth * rad)
        return g + sill * Math.min(1, Math.max(0, (U1 - u) / (U1 - U0)))
      }
      obstacles.push({ ring: f.rect(face - .5, U1, -half, half), top: g + sill, tread: climb })
    }
    for (const i of stairs) entrance(first + (i + .5) * step, 3.7)

    // Red double doors of the ground floor, in the last bay of a facet: the photos show them, not on which facets.
    for (const i of doors) {
      const mid = first + i * step + step / 2, f = frame(cx, cz, mid), u = apothem + .05, v = chord * 2 / 3
      kit.face('red', outward(mid), f.p3(u, g, v - .85), f.p3(u, g, v + .85), f.p3(u, g + 2.3, v + .85), f.p3(u, g + 2.3, v - .85))
      for (const d of [-.01, .4, -.42]) kit.face('sash', outward(mid), f.p3(u + .02, g, v + d), f.p3(u + .02, g, v + d + .02), f.p3(u + .02, g + 2.3, v + d + .02), f.p3(u + .02, g + 2.3, v + d))
    }

    // Red steel fence on the terrace edge, along the line the LiDAR sees.
    const radius = (azimuth: number) => {
      const k = fenceLine.findIndex(([q]) => q > azimuth)
      if (k < 0) return fenceLine[fenceLine.length - 1][1]
      const [q0, r0] = fenceLine[Math.max(0, k - 1)], [q1, r1] = fenceLine[k]
      return r0 + (r1 - r0) * Math.min(1, (azimuth - q0) / (q1 - q0))
    }
    const height = 1.9, posts: P2[] = [], last = fenceLine[fenceLine.length - 1][0]
    for (let az = fenceLine[0][0]; az <= last + .01; az += 2.5 / 35 / rad) posts.push(polar(az, radius(az)))
    const foot = posts.map(([x, z]) => ground(x, z))
    posts.forEach(([x, z], i) => {
      const post: P2[] = [[x - .05, z - .05], [x + .05, z - .05], [x + .05, z + .05], [x - .05, z + .05]]
      kit.walls('rust', post, foot[i] - .3, foot[i] + height + .15); kit.cap('rust', post, foot[i] + height + .15)
      if (i === 0) return
      const [px, pz] = posts[i - 1], dx = x - px, dz = z - pz, n = Math.hypot(dx, dz), nx = -dz / n, nz = dx / n
      const base = (u: number, y: number): P3 => [px + dx * u, foot[i - 1] + (foot[i] - foot[i - 1]) * u + y, pz + dz * u]
      const panel = (u0: number, u1: number, y0: number, y1: number) => {
        kit.face('rust', [nx, 0, nz], base(u0, y0), base(u1, y0), base(u1, y1), base(u0, y1))
        kit.face('rust', [-nx, 0, -nz], base(u0, y0), base(u1, y0), base(u1, y1), base(u0, y1))
      }
      for (const y of mobile ? [.3, .95, height - .1] : [.3, height - .1]) panel(0, 1, y, y + .07)
      if (!mobile) for (let u = .06; u < .97; u += .12) panel(u, u + .02, .3, height)
      obstacles.push({ ring: [[px + nx * .05, pz + nz * .05], [x + nx * .05, z + nz * .05], [x - nx * .05, z - nz * .05], [px - nx * .05, pz - nz * .05]], top: Math.max(foot[i - 1], foot[i]) + height })
    })

    return { object: kit.build(materials), obstacles }
  }
}

export default place
