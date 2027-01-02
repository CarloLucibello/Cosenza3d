import * as THREE from 'three'
import { mix, type Obstacle } from '../geo.ts'
import { palazzi } from '../corso/palazzo.ts'
import type { Look, Palazzo } from '../corso/types.ts'
import type { Place } from '../places.ts'
import { Kit, paint, type P2 } from './kit.ts'

/**
 * House with a roof loggia at the bend of Via dei Martiri. C3D-FB247B65, photos 2 and 4: front, loggia and raised walk. Plan from the cadastral
 * outline, eaves and ridge from the LiDAR. The other sides are in no photograph.
 */
const ring: P2[] = [[467.7, 7.7], [478, 25.9], [498.1, 19.1], [494.1, -2.1], [482.7, 1.2]]
const STREET = 238.35, FOOT = 1.9, EAVES = 10.4
const [a, b] = ring, LENGTH = Math.hypot(b[0] - a[0], b[1] - a[1]), along: P2 = [(b[0] - a[0]) / LENGTH, (b[1] - a[1]) / LENGTH], out: P2 = [-along[1], along[0]]
/** Metres from the left of the front and out of it. */
const at = (s: number, o: number): P2 => [a[0] + along[0] * s + out[0] * o, a[1] + along[1] * s + out[1] * o]

const look: Look = { wall: '#bf8d63', trim: '#c9a67c', base: null, shutters: '#5f3a30', shutterPanels: true, frames: '#4d372c', rail: 'iron', railColor: '#35302c', hood: true, head: 2.45, sill: .8 }
const rear = { rear: true }, volumi: Palazzo[] = [
  {
    name: 'Casa con loggia sul tetto, seminterrato', ring, street: STREET, ground: FOOT, floor: 3, floors: 0,
    look: { ...look, wall: '#a9a59b' }, sides: { 0: { blank: true }, 1: rear, 2: rear, 3: rear, 4: rear },
    roof: { kind: 'flat', over: 0, attic: 0 },
  },
  {
    name: 'Casa con loggia sul tetto', ring, street: STREET, from: FOOT, ground: 0, floor: 4.25, heights: [3.9, 4.6], floors: 2, look,
    sides: {
      0: { rows: ['WWDWW', 'WWBWW'], bayWidths: [8, 2.5, 2.2, 2.2, LENGTH - 14.9], openingWidths: [1.15, 1.1, 1.3, 1.1, 1.1], rollers: ['00900', '09999'], balconyWidth: 2.1, balconyOut: .75, brackets: true },
      1: rear, 2: rear, 3: rear, 4: rear,
    },
    roof: { kind: 'hip', color: '#a8674c', pitch: .2, over: .45 },
  },
  {
    name: 'Casa con loggia sul tetto, loggia', ring: [at(6.6, -.5), at(15.9, -.5), at(15.9, -20), at(6.6, -20)], street: STREET, from: EAVES - .1, ground: 0, floor: 2.9, floors: 1,
    look: { ...look, wall: '#cfccc3', trim: '#dedbd2', shutters: null, hood: false },
    sides: { 0: { rows: ['LLL'], loggiaDepth: 1.6, loggiaColor: '#d5d2c9' }, 1: { blank: true }, 2: rear, 3: { blank: true } },
    roof: { kind: 'gable', color: '#9d6149', pitch: .2, over: .7 },
  },
]

export default {
  name: 'via-dei-martiri',
  replace: ['46ada2401f7b48f5-0'],
  build: (ground, _, mobile) => {
    const model = palazzi([{ replace: [], palazzi: volumi }], ground, mobile, false), k = new Kit(), obstacles: Obstacle[] = []
    // Rusticated strips that frame the middle of the front.
    for (const s of [7.5, 15.3]) for (let i = 0; i < 19; i++) {
      const half = i % 2 ? .28 : .46, y = STREET + FOOT + .1 + i * .43
      k.prism('quoins', [at(s - half, 0), at(s - half, .05), at(s + half, .05), at(s + half, 0)], y, y + .38)
    }
    k.panel('opening', at(2.4, 0), at(5.3, 0), STREET - .2, STREET + 1.5, out, .04)
    // The raised walk in front of the door, with its parapet and the steps down to the street.
    const walk: P2[] = [at(8.3, 0), at(8.3, 2.5), at(LENGTH + .4, 2.9), at(LENGTH + .4, 0)], level = STREET + FOOT - .1
    k.prism('stone', walk, (x, z) => ground(x, z) - .4, level)
    obstacles.push({ ring: walk, top: level, tread: true })
    for (const [from, to] of [[8.3, 14.2], [15.9, LENGTH + .4]]) {
      const o = (s: number) => mix(2.5, 2.9, (s - 8.3) / (LENGTH - 7.9)), ring: P2[] = [at(from, o(from) - .2), at(from, o(from)), at(to, o(to)), at(to, o(to) - .2)]
      k.prism('stone', ring, level - .1, level + .8)
      obstacles.push({ ring, top: level + .8 })
    }
    for (let i = 0; i < 4; i++) {
      const top = level - .3 * (i + 1), ring: P2[] = [at(14.2, 2.7 + i * .32), at(14.2, 3.02 + i * .32), at(15.9, 3.02 + i * .32), at(15.9, 2.7 + i * .32)]
      if (top < ground(...ring[1]) + .05) break
      k.prism('stone', ring, (x, z) => ground(x, z) - .3, top)
      obstacles.push({ ring, top, tread: true })
    }
    const extra = k.build({ quoins: paint(0xb79a72), stone: paint(0x8f897c, 'stone'), opening: paint(0x2a2826, 'smooth') })
    extra.traverse(o => { if (o instanceof THREE.Mesh) o.userData.range = mobile ? 200 : 600 })
    model.object.add(extra)
    model.obstacles.push(...obstacles)
    return model
  },
} satisfies Place
