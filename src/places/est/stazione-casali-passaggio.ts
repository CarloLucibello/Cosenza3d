import type { P2, P3 } from '../kit.ts'
import { crossing } from './stazione-casali-binari.ts'
import { post, slab, type Site } from './stazione-casali-comune.ts'

// Level crossing of via Monsignor Selis, OpenStreetMap node 1279749086. No photo of it: usual Italian equipment, placed by estimate.
const run = Math.hypot(.394, .919), along: P2 = [.394 / run, .919 / run] // direction of the road towards south-south-east
const roadHalf = 2.5, setback = 4.8, crossAt = 2.55, reach = .62
const horizontal = (v: P2): P3 => [v[0], 0, v[1]]

/** Half-barriers, raised, and St Andrew's crosses on masts beside the road: nothing stands across the carriageway. */
export function passaggio(s: Site) {
  const { kit, ground, mobile } = s, [cx, cz] = crossing

  /** Two crossed boards, red with a white centre line, turned to the traffic and drawn on both sides. */
  const cross = (centre: P3, face: P2) => {
    const sideways: P2 = [-face[1], face[0]]
    for (const k of [-1, 1]) for (const [m, w, lift] of [['red', .12, 0], ['white', .05, .012]] as const) {
      if (mobile && m === 'white') continue
      const p = (t: number, dy: number): P3 => [centre[0] + sideways[0] * reach * t * k + face[0] * lift, centre[1] + reach * t + dy, centre[2] + sideways[1] * reach * t * k + face[1] * lift]
      const quad = [p(-1, -w), p(1, -w), p(1, w), p(-1, w)]
      kit.face(m, horizontal(face), ...quad); kit.face(m, horizontal([-face[0], -face[1]]), ...quad)
    }
  }

  /** Arm raised almost upright, leaning a little over the road, in red and white stripes. */
  const arm = (foot: P3, towards: P2, heading: P2) => {
    const lean = .75, rise = 3.7, norm = Math.hypot(rise, lean)
    const w: P3 = [towards[0] * rise / norm * .09, -lean / norm * .09, towards[1] * rise / norm * .09]
    const along = (t: number): P3 => [foot[0] + towards[0] * lean * t, foot[1] + rise * t, foot[2] + towards[1] * lean * t]
    const stripes = mobile ? 3 : 6
    for (let i = 0; i < stripes; i++) {
      const a = along(i / stripes), b = along((i + 1) / stripes), m = i % 2 ? 'white' : 'red'
      const quad: P3[] = [[a[0] - w[0], a[1] - w[1], a[2] - w[2]], [b[0] - w[0], b[1] - w[1], b[2] - w[2]], [b[0] + w[0], b[1] + w[1], b[2] + w[2]], [a[0] + w[0], a[1] + w[1], a[2] + w[2]]]
      kit.face(m, horizontal(heading), ...quad); kit.face(m, horizontal([-heading[0], -heading[1]]), ...quad)
    }
  }

  // One approach from each side. Traffic keeps right, so the machine with the arm stands on the right of each approach.
  for (const dir of [1, -1]) {
    const heading: P2 = [along[0] * dir, along[1] * dir], right: P2 = [-heading[1], heading[0]]
    const toTraffic: P2 = [-heading[0], -heading[1]], toRoad: P2 = [-right[0], -right[1]]
    const axis: P2 = [cx + toTraffic[0] * setback, cz + toTraffic[1] * setback]
    for (const sign of [1, -1]) {
      const at: P2 = [axis[0] + right[0] * sign * (roadHalf + .9), axis[1] + right[1] * sign * (roadHalf + .9)], y = ground(...at)
      post(s, 'grey', at, .15, y - .1, y + 3.1)
      cross([at[0] + toTraffic[0] * .1, y + crossAt, at[1] + toTraffic[1] * .1], toTraffic)
      if (sign < 0) continue
      const cabinet: P2 = [at[0] + toRoad[0] * .45, at[1] + toRoad[1] * .45]
      post(s, 'grey', cabinet, .5, y - .1, y + 1.25)
      arm([cabinet[0], y + 1.25, cabinet[1]], toRoad, heading)
      if (mobile) continue
      // Light head on the mast, two red lamps towards the traffic.
      const head: P2[] = [[-.17, -.1], [.17, -.1], [.17, .1], [-.17, .1]].map(([a, b]) => [at[0] + right[0] * a + toTraffic[0] * (b + .12), at[1] + right[1] * a + toTraffic[1] * (b + .12)])
      slab(kit, 'dark', head, y + 2.0, y + 2.45)
      for (const dy of [2.1, 2.34]) {
        const lamp = (a: number, b: number): P3 => [at[0] + right[0] * a + toTraffic[0] * .23, y + dy + b, at[1] + right[1] * a + toTraffic[1] * .23]
        kit.face('red', horizontal(toTraffic), lamp(-.07, -.05), lamp(.07, -.05), lamp(.07, .05), lamp(-.07, .05))
      }
    }
  }
}
