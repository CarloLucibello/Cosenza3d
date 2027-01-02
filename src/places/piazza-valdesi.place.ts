import * as THREE from 'three'
import type { Obstacle } from '../geo.ts'
import type { Place } from '../places.ts'
import { Kit, nearby, paint, type P2 } from './kit.ts'
import { lanternaABraccio } from './fronti/braccio.ts'
import { poster } from './ovest/insegne.ts'

/**
 * Front of the butcher's shop on Piazza dei Valdesi, C3D-E014CA93 foto 9 (1 January 2027): a red lit sign over a striped awning, a lantern on the
 * wall, two benches of wood and iron, black spherical bollards and three cypresses in pots along the pavement. The wall is that of
 * 27d4056cfbae4ed5-0:6, side 0 (13.2 m, shops GSG): the butcher's is the first bay from the east, and the rest lies in front of the next house. The positions along it are estimated on the photograph (+-2 m), as are the sizes.
 */
const a: P2 = [-85.5, -185.6], b: P2 = [-98.4, -182.6]
const length = Math.hypot(b[0] - a[0], b[1] - a[1]), along: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], out: P2 = [-along[1], along[0]]
/** Metres from the east end of the wall, and out of it. */
const at = (s: number, o: number): P2 => [a[0] + along[0] * s + out[0] * o, a[1] + along[1] * s + out[1] * o]

export default {
  name: 'piazza-valdesi',
  replace: [],
  build: (ground, _, mobile) => {
    const k = new Kit(), obstacles: Obstacle[] = [], group = new THREE.Group()
    const street = ground(...at(length / 2, 1))
    const box = (s: number, o: number, w: number, d: number, y0: number, y1: number, m: string, solid = false) => {
      const ring: P2[] = [at(s - w / 2, o - d / 2), at(s + w / 2, o - d / 2), at(s + w / 2, o + d / 2), at(s - w / 2, o + d / 2)]
      k.prism(m, ring, street + y0, street + y1)
      if (solid) obstacles.push({ ring, top: street + y1 })
    }
    const place = (s: number, o: number, y: number) => { const [x, z] = at(s, o); return new THREE.Matrix4().makeTranslation(x, ground(x, z) + y, z) }

    // Sign: red panel with white letters, lit at night, over a striped awning.
    const mid = 2.35, front = at(mid, .2)
    poster(group, front, out, street + 3.47, 3.3, .64, 'valdesi-macelleria', '#a5141c', (g, w, h) => {
      g.strokeStyle = '#f2ece0'; g.lineWidth = h * .06; g.strokeRect(h * .08, h * .1, w - h * .16, h * .8)
      g.fillStyle = '#f7f1e6'; g.font = 'bold ' + Math.floor(h * .56) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.fillText('MACELLERIA', w / 2, h / 2 + h * .03, w * .84)
    }, 512)
    const stripes = 12, width = 3.4
    for (let i = 0; i < stripes; i++) {
      const s0 = mid - width / 2 + width * i / stripes, s1 = mid - width / 2 + width * (i + 1) / stripes
      const p = (s: number, o: number, y: number): [number, number, number] => { const [x, z] = at(s, o); return [x, street + y, z] }
      const m = i % 2 ? 'tendaBianca' : 'tendaRossa', corners = [p(s0, .05, 3.15), p(s1, .05, 3.15), p(s1, 1.05, 2.7), p(s0, 1.05, 2.7)]
      k.face(m, [out[0] * .5, .8, out[1] * .5], ...corners)
      k.face(m, [-out[0] * .5, -.8, -out[1] * .5], ...corners)
    }
    for (const [s, m] of [[mid - width / 2, 'legno'], [mid + width / 2 - .03, 'legno']] as [number, string][]) box(s + .015, .55, .03, 1, 2.7, 3.15, m)
    box(mid, 1.05, width, .04, 2.5, 2.7, 'tendaRossa')

    // Lantern over the shutter on the left.
    const foot = at(.2, .05)
    lanternaABraccio(k, foot, out, street + 3.2, { radius: 12 })

    // Benches: seat and back of slats, iron ends.
    const bench = (s: number) => {
      box(s, 1.9, 1.8, .045, .44, .485, 'legno', false)
      box(s, 2.13, 1.8, .045, .62, .85, 'legno', false)
      for (const e of [-.78, .78]) box(s + e, 2.0, .05, .5, 0, .85, 'ferro', false)
      obstacles.push({ ring: [at(s - .9, 1.7), at(s + .9, 1.7), at(s + .9, 2.2), at(s - .9, 2.2)], top: street + .9 })
    }
    bench(2.6); bench(-3.4)
    // Bollards: black spheres on a short post.
    for (const s of [-2.2, 1.1, 5.9]) {
      k.add('ferro', new THREE.SphereGeometry(.19, 10, 8), place(s, 2.6, .22))
      obstacles.push({ ring: [at(s - .19, 2.41), at(s + .19, 2.41), at(s + .19, 2.79), at(s - .19, 2.79)], top: street + .45 })
    }
    // Cypresses in square planters.
    for (const s of [-1.2, -.5, .2]) {
      box(s, .6, .5, .5, 0, .5, 'vaso', true)
      k.add('cipresso', new THREE.ConeGeometry(.3, 1.6, 7).translate(0, .8, 0), place(s, .6, .5))
    }

    const extra = k.build({
      legno: paint(0x5e412d, 'smooth'), ferro: paint(0x1f1f21, 'smooth'), vetro: paint(0xe9d59a, 'smooth'), vaso: paint(0xbab4a6, 'smooth'),
      cipresso: paint(0x35512c, 'smooth'), tendaRossa: paint(0xa8232a, 'smooth'), tendaBianca: paint(0xe8e1d0, 'smooth'),
    })
    group.add(extra)
    nearby(group, mobile ? 110 : 300)
    return { object: group, obstacles }
  },
} satisfies Place
