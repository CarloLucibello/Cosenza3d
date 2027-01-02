import type { Obstacle, Point } from '../geo.ts'
import type { Place } from '../places.ts'
import { FacadeKit, facciata } from './facciata.ts'
import { paint } from './kit.ts'

// Front of the arcade of Via del Tigrai (`03b191005f8c4d18-0:19`, 77.5 m), left to right seen from the street.
const front: [Point, Point] = [[-227.33, -1202.94], [-214.72, -1126.45]]

/** Low evergreen hedges along the whole front, in the gaps between the entrances (C3D-3DE0B9FF foto 3 and 4). */
export default {
  name: 'via-del-tigrai',
  replace: [],
  build(ground, _, mobile) {
    const k = new FacadeKit(mobile), obstacles: Obstacle[] = [], [a, b] = front, length = Math.hypot(b[0] - a[0], b[1] - a[1]), t: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    for (let s = 5; s + 6 < length - 4; s += 7.2) {
      const mid: Point = [a[0] + t[0] * (s + 3), a[1] + t[1] * (s + 3)]
      const f = facciata(k.details, [mid[0] - t[0] * 3, mid[1] - t[1] * 3], [mid[0] + t[0] * 3, mid[1] + t[1] * 3], 0), ring = f.footprint(0, 6, 1.75, 1.05)
      // The street slopes along the front: the hedge stands on the highest corner and goes down to the lowest.
      const low = Math.min(...ring.map(p => ground(...p))), high = Math.max(...ring.map(p => ground(...p)))
      f.block('siepe', 0, low - .3, 6, high - low + 1.25, 1.75, 1.05)
      obstacles.push({ ring, top: high + .95 })
    }
    return { object: k.build({ siepe: paint(0x3f5b33, 'smooth') }), obstacles }
  },
} satisfies Place
