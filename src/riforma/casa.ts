import { box, wall } from '../corso/sud-dettagli.ts'
import type { Block, Palazzo } from '../corso/types.ts'
import type { Ground, Obstacle, Point } from '../geo.ts'
import { Kit, paint } from '../places/kit.ts'
import { random } from '../geo.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'
import { curva } from './piazza.ts'
import { lato, livelli } from './est.ts'

// The low house on the east side of Piazza della Riforma. Openings and levels of the front come from the record of the wall
// (docs/riferimenti/facciate/riforma-est.json), what follows from docs/places/piazza-della-riforma.md.
const TENDA = { from: 12.3, to: 31.2, out: 3.1 }

const casa: Palazzo = {
  name: 'Casa bassa a est di Piazza della Riforma',
  ring: [[-583.33, -330.94], [-583.46, -300.23], [-572.18, -298.97], [-576.01, -311.16], [-574.52, -311.05], [-576.67, -317.87], [-577.4, -317.64], [-571.33, -319.55], [-575.85, -333.95]],
  street: livelli.street, ground: livelli.ground, floor: livelli.heights[0], floors: 1,
  look: { wall: '#f7f1e6', trim: '#f1efe8', base: '#ead9c6', quoins: '#bdb4a4', shutters: null, blind: '#e6e2d8', hood: true, rail: 'iron', railColor: '#463f38', frames: '#efede6', glass: '#3a3530' },
  sides: {
    0: { ...lato, frames: '#4a3c30', glass: '#5d574e', storeys: [{ frames: '#efede6', glass: '#4a4540' }], rollers: lato.rows!.map(row => '0'.repeat(row.length)), canopy: [
      { ...TENDA, high: 4.05, low: 2.75, color: '#cfbd9c', posts: 7 },
      { from: 3.1, to: 6.6, high: 3.9, low: 3.05, out: 1.1, color: '#a8967a', posts: 0 },
      { from: 8.9, to: 11.9, high: 3.9, low: 3.05, out: 1.1, color: '#a8967a', posts: 0 },
    ] },
    1: { shops: 'WW', rows: ['WW'] }, // stimato: nessuna foto del fianco sud
    ...Object.fromEntries([2, 3, 4, 5, 6, 7].map(i => [i, { blank: true }])),
    8: { shops: 'WW', rows: ['WW'] }, // stimato: nessuna foto del fianco nord
  },
  roof: { kind: 'hip', color: '#75593c', pitch: .38, over: .5 },
}

// Kiosk: one storey of lowered shutters on the curved front, a terrace around the tree above. The side towards the square is blind.
// The seven corners of the footprint become a curve through all of them.
const FRONTE: Point[] = [[-636.3, -319.74], [-639.43, -313.93], [-639.5, -310.09], [-638.4, -306.73], [-637.34, -305.61], [-634.17, -302.25], [-631.69, -301.16], [-626.4, -300.87]]
const curvo = curva(FRONTE).filter((_, i, list) => i % 2 === 0 || i === list.length - 1)
const chiosco: Palazzo = {
  name: 'Chiosco di Piazza della Riforma',
  ring: [...curvo, [-626.27, -303.95], [-629.54, -306.41], [-631.66, -309.51], [-634.52, -313.72], [-634.7, -317.46]],
  ground: 3.2, floor: 3, floors: 0,
  look: { wall: '#efeadf', trim: '#efeadf', base: '#efeadf', gate: '#a9b4b9', front: 2.4 },
  sides: {
    0: { run: curvo.length - 1, shops: '.GGGGGGGWW.', shopWidths: [1.6, 2.6, 1.7, 3, 1.8, 3.4, 3.6, 3.2, 1.8, 1.8, 2.6], shopOpenings: [0, 1.7, 1, 2.1, 1, 2.3, 2.5, 2.2, .8, .8, 0] },
    ...Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => [curvo.length - 1 + i, { blank: true }])),
  },
  roof: { kind: 'flat', color: '#a9a294', attic: .8, equipment: false },
}

export const blocco: Block = { replace: ['321255fabaa546f5-0:6', '321255fabaa546f5-0:7', '321255fabaa546f5-0:10', '4e692a3536dd4046-0'], palazzi: [casa, chiosco] }

/** Rain pipes, string course, signs and the screens of the café: what the façade generator cannot draw. */
export function dettagli(ground: Ground, mobile: boolean) {
  const k = new Kit(), w = wall(casa, 0, ground), eave = livelli.ground + livelli.heights[0], first = livelli.ground, obstacles: Obstacle[] = []
  const foot = (s: number, out: number) => { const [x, , z] = w.at(s, out, 0); return ground(x, z) - w.level }
  box(k, 'band', w, -.06, w.length + .06, 0, .14, first - .24, first + .02)
  box(k, 'band', w, -.06, w.length + .06, 0, .34, eave - .62, eave + .01)
  box(k, 'pipe', w, -.4, w.length + .4, .46, .6, eave - .34, eave - .2)
  for (const s of [7.75, 13.95, 23.95]) box(k, 'pipe', w, s - .05, s + .05, .01, .11, foot(s, .1), eave - .1)
  box(k, 'sign', w, 18, 19.4, .02, .1, first + 1.15, first + 2.35)
  box(k, 'panel', w, 27.8, 29.9, .01, .05, first + .75, first + 3.05)

  // Screens at the edge of the awning, with a gap in front of the door in the middle.
  for (const [a, b] of [[12.7, 20.6], [22.6, 30.9]]) {
    const out = TENDA.out - .15, y = Math.min(foot(a, out), foot(b, out))
    box(k, 'screen', w, a, b, out - .04, out + .04, y - .05, y + 1.15)
    const corner = (s: number, o: number): Point => { const [x, , z] = w.at(s, o, 0); return [x, z] }
    obstacles.push({ ring: [corner(a, out - .1), corner(b, out - .1), corner(b, out + .1), corner(a, out + .1)], top: w.level + y + 1.15 })
  }
  // Kiosk: tiled eave over the larger shutters, pierced parapet.
  const level = chiosco.ring.reduce((t, p) => t + ground(...p), 0) / chiosco.ring.length, terrace = level + chiosco.ground
  for (let i = 1; i < curvo.length; i++) {
    const [a, b] = [curvo[i - 1], curvo[i]], length = Math.hypot(b[0] - a[0], b[1] - a[1]), out: Point = [(b[1] - a[1]) / length, (a[0] - b[0]) / length], sign = out[0] * (a[0] + 630) + out[1] * (a[1] + 311) > 0 ? 1 : -1
    const at = (p: Point, o: number, y: number): [number, number, number] => [p[0] + out[0] * sign * o, y, p[1] + out[1] * sign * o], facing: [number, number, number] = [out[0] * sign, 0, out[1] * sign]
    if (i > curvo.length / 2 - 1) {
      k.face('tiles', [out[0] * sign, 2, out[1] * sign], at(a, 0, terrace + .02), at(b, 0, terrace + .02), at(b, .62, terrace - .24), at(a, .62, terrace - .24))
      k.face('tiles', facing, at(a, .62, terrace - .24), at(b, .62, terrace - .24), at(b, .62, terrace - .34), at(a, .62, terrace - .34))
      k.face('tiles', [0, -1, 0], at(a, 0, terrace - .3), at(b, 0, terrace - .3), at(b, .62, terrace - .34), at(a, .62, terrace - .34))
    }
    const n = mobile ? 0 : Math.floor(length / .34), point = (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    for (let j = 0; j < n; j++) if (j % 5 < 4) {
      const [p, q] = [point((j + .3) / n), point((j + .7) / n)]
      k.face('hole', facing, at(p, .012, terrace + .3), at(q, .012, terrace + .3), at(q, .012, terrace + .58), at(p, .012, terrace + .58))
    }
  }

  const rand = random(8812)
  addPlants([2.6, 6.9, 11.6].map(s => { const [x, , z] = w.at(s, 3.4, 0); const tree = plant(x, ground(x, z), z, kinds.broadleaf, 29 + Math.floor(rand() * 4), rand, .72)
    return [...tree.slice(0, 7), .3, .29, .06] as typeof tree // clipped, yellow-green in every photo
  }))
  const object = k.build({ band: paint(0x9b8268), pipe: paint(0x5a4636, 'smooth'), sign: paint(0x4b514c, 'smooth'), panel: paint(0xdcdad4, 'smooth'), screen: paint(0x57514b, 'smooth'), tiles: paint(0x98684f, 'smooth'), hole: paint(0x8f8a80, 'smooth') })
  return { object, obstacles }
}
