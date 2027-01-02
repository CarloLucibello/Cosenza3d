import * as THREE from 'three'
import { palazzi } from '../corso/palazzo.ts'
import type { Look, Palazzo } from '../corso/types.ts'
import { random } from '../geo.ts'
import type { Place } from '../places.ts'
import { palazzinaCrema, replace as crema } from './mancini/palazzina-crema.ts'
import { Kit, nearby, paint, type P2, type P3 } from './kit.ts'
import { poster } from './ovest/insegne.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'

/**
 * The old railway station on Piazza Mancini and the low railway building across the road (C3D-1D170BAF, photos 8, 16, 17 and 18).
 * Outlines from the cadastral map, eaves and ridges from the LiDAR, openings counted on the photographs. The sides towards the
 * bus park are in no photograph: they repeat the ones on the street.
 */
const corner: P2 = [-157.42, -562.01], along: P2 = [.1709, .9853], west: P2 = [-.9853, .1709]
/** Metres south of the north-east corner and west of the east wall. */
const at = (s: number, w: number): P2 => [corner[0] + along[0] * s + west[0] * w, corner[1] + along[1] * s + west[1] * w]
/** Sides: 0 north, 1 west, 2 south, 3 east. */
const body = (s0: number, s1: number, w: number): P2[] => [at(s0, 0), at(s0, w), at(s1, w), at(s1, 0)]
const WING = 6, EAVES = 10.7, NORTH = 12.1, SOUTH = 29.1, END = 41.85, DEEP = 12.6

const look: Look = { wall: '#d9b47e', trim: '#c9bda8', base: null, shutters: null, frames: '#4a3b31', glass: '#39434a', gate: '#4b3a30', boards: false, hood: true, front: 3.75, sill: 1.1, head: 3.25 }
const tiles = '#86604c', blank = { blank: true }, doors = (bays: number) => Array(bays).fill(1.35)
const wing = (name: string, ring: P2[], joined: number, bays: string): Palazzo => ({
  name, ring, ground: WING, floor: 3, floors: 0, look,
  sides: { 0: blank, 1: { shops: bays, shopOpenings: doors(bays.length) }, 2: blank, 3: { shops: bays, shopOpenings: doors(bays.length) } },
  roof: { kind: 'hip', color: tiles, pitch: .42, over: .7, joined, equipment: false },
})
const centre = { shops: 'QQQQ', rows: ['AAAA'], shopOpenings: doors(4), openingWidths: [1.1, 1.1, 1.1, 1.1] }
const volumi: Palazzo[] = [
  wing('Vecchia stazione, ala nord', body(0, NORTH, 9.5), 2, 'AQA'),
  {
    name: 'Vecchia stazione', ring: body(NORTH, SOUTH, DEEP), ground: WING, floor: EAVES - WING, floors: 1, look: { ...look, bands: true },
    sides: { 0: blank, 1: centre, 2: blank, 3: centre },
    roof: { kind: 'hip', color: tiles, pitch: .42, over: .9, equipment: false },
  },
  wing('Vecchia stazione, ala sud', body(SOUTH, END, 9.1), 0, 'QA'),
  {
    name: 'Fabbricato ferroviario basso', ring: [[-221.91, -598.91], [-216.97, -599.95], [-221.43, -624.32], [-226.68, -623.42]], ground: 4.2, floor: 3, floors: 0,
    look: { wall: '#a8937f', trim: '#b9ac99', base: null, shutters: null, frames: '#5b5148', glass: '#2f3335', boards: false, hood: true },
    sides: { 0: { wall: '#cfc5b6', shops: 'W' }, 1: { shops: 'W.W.W.W' }, 2: blank, 3: { shops: 'WWWWP..' } },
    roof: { kind: 'hip', color: '#a4674b', pitch: .4, over: .75, equipment: false },
  },
]

export default {
  name: 'vecchia-stazione',
  replace: ['45d986a40d114a4d-0', '8c91a94844ab4870-0', ...crema],
  build: (ground, buildings, mobile) => {
    const model = palazzi([{ replace: [], palazzi: [...volumi.slice(0, 3), palazzinaCrema(ground, buildings)] }], ground, mobile), peeling = palazzi([{ replace: [], palazzi: volumi.slice(3) }], ground, mobile, true), k = new Kit()
    const plinth = (a: P2, b: P2, out: P2, high: number, colour = 'plinth') => k.panel(colour, a, b, ground(...a) - .2, ground(...a) + high, out, .04)
    // Grey stone at the foot of the walls, interrupted by the doors.
    const north: P2 = [-along[0], -along[1]], east: P2 = [-west[0], -west[1]]
    plinth(at(0, 0), at(0, 9.5), north, 1)
    plinth(at(END, 9.1), at(END, 0), along, 1)
    plinth(at(NORTH, 9.5), at(NORTH, DEEP), north, 1)
    plinth(at(SOUTH, DEEP), at(SOUTH, 9.1), along, 1)
    for (const [s0, s1, w, bays] of [[0, NORTH, 9.5, 3], [NORTH, SOUTH, DEEP, 4], [SOUTH, END, 9.1, 2]]) for (const [o, out] of [[w, west], [0, east]] as [number, P2][])
      for (let i = 0, step = (s1 - s0) / bays; i <= bays; i++)
        plinth(at(i ? s0 + (i - .5) * step + .95 : s0, o), at(i < bays ? s0 + (i + .5) * step - .95 : s1, o), out, 1)
    // Iron canopy over the four doors on the street, carried by scroll brackets on the wall.
    const level = ground(...at(20, DEEP + 1)), from = NORTH + .1, to = SOUTH + .9, reach = 2.9
    const p = (s: number, o: number, y: number): P3 => { const [x, z] = at(s, DEEP + o); return [x, level + y, z] }
    k.face('canopy', [0, 1, 0], p(from, 0, 5.15), p(to, 0, 5.15), p(to, reach, 4.85), p(from, reach, 4.85))
    k.face('canopy', [0, -1, 0], p(from, 0, 4.98), p(to, 0, 4.98), p(to, reach, 4.68), p(from, reach, 4.68))
    k.face('canopy', [west[0], 0, west[1]], p(from, reach, 4.5), p(to, reach, 4.5), p(to, reach, 4.95), p(from, reach, 4.95))
    k.face('canopy', [east[0], 0, east[1]], p(from, reach - .05, 4.5), p(to, reach - .05, 4.5), p(to, reach - .05, 4.95), p(from, reach - .05, 4.95))
    for (const [s, n] of [[from, north], [to, along]] as [number, P2][]) for (const turn of [1, -1]) k.face('canopy', [n[0] * turn, 0, n[1] * turn], p(s, 0, 4.7), p(s, reach, 4.5), p(s, reach, 4.95), p(s, 0, 5.25))
    for (let i = 0; i < 5; i++) {
      const s = from + .2 + i * (SOUTH - .3 - from - .2) / 4, arc = (t: number, r: number): P3 => p(s, 2.1 - r * Math.cos(t), 4.75 - 2.1 + r * Math.sin(t))
      for (let j = 0; j < 8; j++) for (const turn of [1, -1]) {
        const [t, u] = [j, j + 1].map(v => v * Math.PI / 16)
        k.face('iron', [along[0] * turn, 0, along[1] * turn], arc(t, 2.04), arc(u, 2.04), arc(u, 1.94), arc(t, 1.94))
      }
      k.prism('iron', [at(s - .04, DEEP), at(s - .04, DEEP + .09), at(s + .04, DEEP + .09), at(s + .04, DEEP)], level + 2.3, level + 4.9)
    }
    for (const s of [NORTH + .25, SOUTH - .25]) k.prism('iron', [at(s - .06, DEEP), at(s - .06, DEEP + .12), at(s + .06, DEEP + .12), at(s + .06, DEEP)], level - .1, level + EAVES - .1)
    // The low building: dark foot of the walls and the grating of the window on the short side.
    const low = volumi[3].ring as P2[]
    plinth(low[3], low[0], west, 1, 'foot')
    plinth(low[0], low[1], along, 1, 'foot')
    // C3D-1D170BAF, photo 16: the board «Isola ecologica · Vecchia stazione», about 3 × 2.2 m with its lower edge at 2.5 m, over a green board with a white arrow,
    // on a single post in front of the north-west corner of the low wing, left of the tree. The tree of the survey stays where the photograph has it.
    const sx = -169.4, sz = -561.2, sy = ground(sx, sz), facing: P2 = [-.79, -.61]
    k.prism('pole', [[sx - .06, sz - .06], [sx + .06, sz - .06], [sx + .06, sz + .06], [sx - .06, sz + .06]], sy - .05, sy + 4.85)
    model.obstacles.push({ ring: [[sx - .08, sz - .08], [sx + .08, sz - .08], [sx + .08, sz + .08], [sx - .08, sz + .08]], top: sy + 4.85 })
    addPlants([plant(-170.5, ground(-170.5, -558.2) - .05, -558.2, kinds.broadleaf, 71, random(5512), 1, 31)])
    const extra = k.build({ plinth: paint(0x9d9488, 'stone'), foot: paint(0x857a6d, 'plaster'), canopy: paint(0x5f534a, 'smooth'), iron: paint(0x3a302a, 'smooth'), pole: paint(0x6d7275, 'smooth') })
    const front: P2 = [sx + facing[0] * .1, sz + facing[1] * .1]
    poster(extra, front, facing, sy + 3.6, 3, 2.2, 'Isola ecologica', '#f5f4ef', (g, W, H) => {
      g.strokeStyle = '#8a8d8c'; g.lineWidth = H * .035; g.strokeRect(H * .02, H * .02, W - H * .04, H - H * .04)
      g.fillStyle = '#3b3b3b'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.font = `bold ${Math.floor(H * .24)}px serif`; g.fillText('Isola Ecologica', W * .56, H * .28, W * .7)
      g.fillText('"Vecchia Stazione"', W * .56, H * .54, W * .78)
      g.font = `${Math.floor(H * .07)}px sans-serif`
      for (const [i, t] of ['Area di ingresso', 'riservata ai mezzi dei soci', 'Vietato il conferimento di rifiuti non domestici'].entries()) g.fillText(t, W * .56, H * (.72 + .09 * i), W * .8)
      g.fillStyle = '#9a8a5a'; g.fillRect(W * .04, H * .08, W * .08, H * .18)
    })
    poster(extra, [front[0] + facing[0] * .02, front[1] + facing[1] * .02], facing, sy + 1.7, 1, 1.6, 'Isola ecologica freccia', '#1f7a44', (g, W, H) => {
      g.fillStyle = '#f5f4ef'; g.beginPath(); g.moveTo(W * .12, H * .18); g.lineTo(W * .36, H * .06); g.lineTo(W * .36, H * .13); g.lineTo(W * .88, H * .13); g.lineTo(W * .88, H * .23); g.lineTo(W * .36, H * .23); g.lineTo(W * .36, H * .30); g.fill()
      for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(W * (.35 + .12 * i), H * (.55 + .12 * (i % 2)), W * .07, H * .1, .5, 0, 2 * Math.PI); g.fill() }
    })
    nearby(extra, mobile ? 220 : 700)
    model.object.add(peeling.object, extra)
    model.obstacles.push(...peeling.obstacles)
    return model
  },
} satisfies Place
