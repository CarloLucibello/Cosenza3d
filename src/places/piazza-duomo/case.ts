import type { Block, Look } from '../../corso/types.ts'

// The houses around Piazza Duomo. Widths, storeys and openings are read on photographs of 2009–2026 rectified on the plane of each
// front. The LiDAR gives the position of the fronts and the eaves: storeys keep the proportions of the photographs and grow by
// 2–11% to reach them. Fronts that no photograph shows have plain windows.

const old: Partial<Look> = { shutters: null, awning: null, blind: '#7a5a44', glass: '#4c585b', head: 2.75, rail: 'bars', railColor: '#2f2b27', gate: '#4b3027' }
const brown = '#5b4030'
// The lane between two tall fronts, a metre and a half wide, never sees the sun.
const alley = { rear: true, wall: '#6b5d4e', base: '#5a4e42' }

export const reshape = {
  // The low house and the palazzo with the arches stand two metres in front of their footprints.
  '3e96b5383cef4371-1:1': [[48.73, 31.69], [51.06, 36.53], [60.9, 36.9], [58.4, 27.4], [62.9, 26.3], [61.49, 21.73], [63.86, 10.79], [54.63, -9.98]],
  '3e96b5383cef4371-2:3': [[67.94, 63.87], [70.79, 62.33], [70.4, 53.1], [57.6, 53.4], [62.92, 63.31]],
} satisfies Record<string, [number, number][]>

const block: Block = {
  replace: [
    '37ab3237bb5d477b-0:27', '37ab3237bb5d477b-0:28', '37ab3237bb5d477b-0:29', '3e96b5383cef4371-2:4', '3e96b5383cef4371-2:5',
    '95818c31f4924992-0:3', '95818c31f4924992-0:4', '95818c31f4924992-0:5', '2b4525ede96e4b17-0',
  ],
  palazzi: [
    {
      name: 'Palazzo giallo di Piazza Duomo',
      ring: [[70.45, 29.14], [87.03, 23.22], [86.95, 14.71], [68.96, 23.21]],
      street: 247, ground: 4.32, floor: 4.06, floors: 3,
      look: { ...old, wall: '#d9a98a', trim: '#e7d9c4', base: '#c99f84', frames: brown, blind: '#4d2d2c', bands: true, hood: true, rail: 'iron', brackets: true, balconyOut: .6 },
      sides: {
        0: {
          bayWidths: [6.15, 1.75, 2.3, 1.4, 2.3, .65, 2.3, .76], rows: ['B.B.B.B.', 'C.B.B.B.', 'C.B.B.B.'],
          shopWidths: [2.1, 3.6, 1.6, .65, 2.2, 1.95, 1.25, 1.75, 1.15, 1.35], shops: '.GE.P.G.S.',
          storeys: [{ wall: '#dcab8e', trim: '#ece2d0' }, { wall: '#d8a282' }],
          // The long dark board over the wooden door and the shutter (C3D-61476AA8, foto 17).
          fascia: { labels: [''], color: '#3a2a22', background: '#3a2a22', start: 7.2 },
        },
        1: { ...alley }, 2: { blank: true }, 3: { rows: ['W', 'B', 'B'], shops: '.' },
      },
      roof: { kind: 'hip', color: '#8d7966', pitch: .2, over: .6 },
    },
    {
      name: 'Palazzo Campagna',
      ring: [[88.15, 21.74], [94.31, 21.93], [102.7, 22.17], [118, 24.5], [117.3, 16.95], [90.1, 13.01], [88.35, 12.75]],
      street: 246.3, ground: 4.14, floor: 4.45, floors: 3, heights: [4.14, 4.56, 4.67],
      look: { ...old, wall: '#e2a07a', trim: '#f1e7d6', base: '#e5aa8a', frames: '#ece6da', rail: 'iron', railColor: '#4b433c', bands: true, gate: '#5a4638', blind: '#d9dbd6', glass: '#7d837c', head: 2.95, balconyOut: .61, balconyWidth: 1.94 },
      sides: {
        0: {
          run: 3, bayWidths: [1.65, 2.5, .95, 2.5, .65, 2.5, 2.05, 2.5, 2.25, 2.5, 1.75, 2.5, .9, 2.5, 2.33], rows: ['.B.B.B.B.B.B.B.'], openingWidths: Array(15).fill(1.38),
          shopWidths: [1.65, 2.5, .95, 2.5, .65, 2.5, 1.9, 2.8, 2.1, 2.5, 1.75, 2.5, .9, 2.5, 2.33], shops: '.P.P.P.Q.W.W.W.',
        },
        3: { rows: ['BB', 'BB', 'BB'], shops: 'WW' }, 4: { blank: true }, 5: { ...alley }, 6: { ...alley },
      },
      roof: { kind: 'hip', color: '#94806a', pitch: .42, over: .75 },
    },
    // The narrow end of the house between the corso and the lane is a round head, as tall as the house (C3D-61476AA8, foto 6, 7).
    {
      name: 'Testata di via Salfi',
      ring: [[65.45, 9.2], [65.22, 10.07], [64.58, 10.72], [63.7, 10.95], [62.83, 10.72], [62.18, 10.07], [61.95, 9.2], [62.18, 8.32], [62.83, 7.68], [63.7, 7.45], [64.58, 7.68], [65.22, 8.32]],
      street: 246.3, ground: 4.1, floor: 3.95, floors: 2,
      // Irregular masonry with the plaster fallen and moss on the lower part (C3D-61476AA8, foto 8).
      look: { ...old, wall: '#8e8a72', trim: '#8e8a72', base: null, brick: true },
      sides: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i, { blank: true, ...i ? {} : { run: 12 } }])),
      roof: { kind: 'flat', color: '#8a7d70', attic: .5 },
    },
    {
      name: 'Casa bassa di Corso Telesio',
      ring: [[65, 25.74], [68.04, 37.46], [60.9, 38.9], [58.2, 27.5]],
      street: 246.6, ground: 5.15, floor: 4.10, floors: 2, heights: [3.57, 4.57],
      look: { ...old, wall: '#b8a38b', trim: '#bcae98', base: '#a89b84', rustic: true, frames: '#e8e4da', gate: '#46352b', front: 3.7 },
      sides: {
        0: {
          bayWidths: [1.5, 1.85, 2.4, 2.45, 2.4, 1.5], rows: ['D.C-C-', 'D.B.B.'],
          // Tall arched window under the stair, then the two glazed arches (C3D-61476AA8, foto 3, 14, 15).
          shopWidths: [.5, 1.2, 1.4, 3.6, .9, 3.6, .9], shops: '.A.A.A.',
          storeys: [{ wall: '#dcc06a', frames: '#43302a', trim: '#c4b083', waves: 1.3, brackets: true, balconyOut: .8, railBase: { height: .18, color: '#2e2a26' } },
            { wall: '#d9caa6', frames: '#ece8de', hood: true }],
        },
        1: { blank: true }, 2: { blank: true }, 3: { blank: true },
      },
      roof: { kind: 'hip', color: '#8d7a68', pitch: .24, over: .6 },
    },
    {
      name: 'Palazzo degli archi di Piazza Duomo',
      ring: [[69.35, 37.7], [70.79, 52.74], [57.6, 53.4], [54.75, 48.11], [49.37, 38.11], [52.3, 36.64], [60.9, 37.6]],
      street: 249.2, ground: 6.39, floor: 5.48, floors: 3, heights: [4.46, 5.59, 6.56],
      look: { ...old, wall: '#c5b194', trim: '#b5a589', base: '#b3a88f', rustic: true, frames: '#e2ddd0', gate: '#6a3a2c', front: 3.1 },
      sides: {
        0: {
          bayWidths: [2.7, .75, 2.5, 2, 2.5, 1.4, 2.5, .75], rows: ['Y-Y.Y-Y.', 'C-C-C-C-', 'B.B.B.B.'],
          shopWidths: [1.2, 2, .5, 2.6, 1.6, 2.6, 1.3, 2.6, .7], shops: '.P.A.H.H.',
          // Corrugated tin roofs over the two shutters (C3D-61476AA8, foto 26).
          canopy: [{ from: 7.7, to: 10.7, high: 3.35, low: 3.1, out: .85, color: '#7b4f3a', posts: 0, valance: .12 },
            { from: 11.6, to: 14.6, high: 3.35, low: 3.1, out: .85, color: '#b96a45', posts: 0, valance: .12 }],
          storeys: [{ wall: '#b9ad9a' }, { frames: '#6a5a50' }, { shutters: '#4a3a30', hood: true, rail: 'iron', frames: '#b9b3a8' }],
        },
        1: { blank: true }, 2: { rear: true }, 3: { rear: true }, 4: { rear: true }, 5: { rear: true }, 6: { rear: true },
      },
      roof: { kind: 'hip', color: '#877a6b', pitch: .3, over: .7 },
    },
    {
      name: 'Palazzo grigio di Piazza Duomo',
      ring: [[70.79, 53.05], [80.05, 56.45], [89.85, 62.9], [83.77, 69.79], [78.92, 71.94], [71.46, 70.44], [66.49, 69.44], [69.64, 64.05], [67.94, 63.87], [70.79, 62.33]],
      street: 249, ground: 3.77, floor: 5.05, floors: 4, heights: [2.7, 5.05, 5.05, 5.05],
      // Worn pink plaster and white frames (C3D-61476AA8, foto 1, 2, 9, 10, 23, 24).
      look: { ...old, wall: '#d3b8a3', trim: '#e2d6c6', base: '#c9b6a4', frames: '#efece4', quoins: '#d5c8b0', balconyOut: .62, balconyWidth: 1.9, brackets: true },
      sides: {
        0: {
          run: 2, bayWidths: [.3, 2.4, .9, 2.4, .9, 2.4, .9, 2.4, 1.25, 2.4, 1.9, 2.4, 1.05],
          // Mezzanine with small windows, three floors of balconies; the attic is a separate volume (C3D-61476AA8, foto 24).
          // On the top floor a small window with louvres over the pier beside the garage.
          rows: ['.W.W.W.W.W.W.', '.B.B.B.B.B.B.', '.B.B.B.B.B.B.', '.B.B.B.B.BWB.'],
          shopWidths: [.3, 2.4, .9, 2.4, .9, 2.4, .9, 2.4, .9, 3.1, 1.6, 2.6, 1.05], shops: '.P.G.Q.Q.S.G.',
          storeys: [{ frames: brown }, undefined, undefined, { shutters: '#5c5a4c', hood: true, rail: 'iron' }],
        },
        // The front on the lane of the fish shop: a long iron balcony with plants on the first floor, single small balconies above (C3D-06182889, foto 2, 3).
        2: { rows: ['WWW', 'CCC', 'WBW', 'BWW'], shops: 'WPW' }, 3: { rear: true }, 4: { rear: true }, 5: { rear: true }, 6: { rear: true }, 7: { rear: true }, 8: { rear: true }, 9: { blank: true },
      },
      roof: { kind: 'flat', color: '#887767', attic: .9 },
    },
    // Attic set back from the cornice, with its own small windows and terrace railing.
    {
      name: 'Attico del palazzo grigio di Piazza Duomo',
      ring: [[73.39, 56.77], [78.87, 58.79], [85.92, 63.43], [82.2, 67.64], [78.62, 69.23], [73.89, 68.28], [73.39, 62.22]],
      street: 249, from: 21.62, ground: 0, floor: 3.1, floors: 1,
      look: { ...old, wall: '#d5c7b0', trim: '#c6b9a3', base: null, frames: '#e6e2d8', rail: 'iron' },
      sides: { 0: { rows: ['W.W'], shops: '.' }, 1: { rows: ['W.W'], shops: '.' }, 2: { blank: true }, 3: { blank: true }, 4: { blank: true }, 5: { blank: true }, 6: { blank: true } },
      roof: { kind: 'hip', color: '#887767', pitch: .3, over: .5 },
    },
    {
      name: 'Casa stretta di Corso Telesio',
      ring: [[88.22, 69.99], [94.04, 70.62], [94.9, 71.2], [86.64, 82.05], [79.81, 77.47], [80.12, 74.68], [83.75, 74.84], [83.23, 72.13]],
      street: 251.4, ground: 4.37, floor: 3.70, floors: 5, heights: [3.64, 3.33, 3.96, 4.27, 3.23],
      look: { ...old, wall: '#c59e7c', trim: '#d1bfa3', base: '#c7baa1', frames: '#6b5243', rustic: true, rail: 'iron', brackets: true, balconyOut: .67 },
      sides: { 0: { run: 2, bayWidths: [1.5, 4.55, .85], rows: ['.B.'], shops: '.', openingWidths: [0, 1.48, 0],
        storeys: [{ wall: '#dbc9a7', balconyWidth: 4.39 }, { wall: '#d9c7aa', balconyWidth: 2.2 }, { balconyWidth: 4.24 }, { balconyWidth: 4.24 }],
        rollers: ['.0.', '.0.', '.2.', '.5.', '.0.'] }, 7: { rear: true } },
      roof: { kind: 'hip', color: '#847264', pitch: .28, over: .7 },
    },
    {
      name: 'Palazzo bianco di Corso Telesio',
      ring: [[94.9, 71.2], [110.1, 81.35], [103.4, 89.38], [96.51, 87.89], [96.54, 88.67], [86.64, 82.05]],
      street: 251, ground: 5.40, floor: 3.46, floors: 5, heights: [4.00, 2.21, 3.78, 4.48, 3.02],
      look: { ...old, wall: '#e2dcd0', trim: '#d0c8b8', base: '#cbc3b4', frames: '#4a3026', blind: '#94685a', gate: '#2e2a28' },
      sides: {
        0: {
          bayWidths: [1.15, 3, 3.55, 3, 3.15, 3, 1.4], rows: ['.B.B.B.', '.W.W.W.', '.B.B.B.', '.B.B.B.', '-C-C-C-'],
          shopWidths: [1.2, 2.4, .8, 4.2, 1.9, 2.9, .8, 3.2, .85], shops: '.S.S.G.A.', storeys: [undefined, undefined, undefined, undefined, { wall: '#e2bb74', frames: '#dfe3e6' }],
        },
        2: { rear: true }, 3: { rear: true }, 4: { rear: true },
      },
      roof: { kind: 'hip', color: '#827567', pitch: .24, over: 1.1 },
    },
    {
      name: 'Palazzo rosato di Corso Telesio',
      ring: [[110.1, 81.35], [123.58, 90.38], [121.05, 92.84], [118.94, 92.72], [103.4, 89.38]],
      street: 253.3, ground: 4.64, floor: 4.32, floors: 4,
      look: { ...old, wall: '#d8bda3', trim: '#c8b8a2', base: '#b5a793', frames: brown },
      sides: { 0: { bayWidths: [2.2, 2.5, 1.7, 2.5, 1.7, 2.5, 1.7, 1.4], rows: ['.B.B.B.W'], shops: 'WPSGW' }, 3: { rear: true } },
      roof: { kind: 'hip', color: '#887a6a', pitch: .28, over: .7 },
    },
    {
      name: 'Casa alta di Piazza Duomo',
      ring: [[117.28, 28.05], [115.5, 37.7], [126.4, 43.2], [128.22, 40], [136.62, 44.99], [138.67, 42], [141.31, 33.65]],
      street: 248.8, ground: 3.48, floor: 3.48, floors: 4, heights: [3.17, 3.58, 3.79, 3.48],
      look: { ...old, wall: '#e6dbcd', trim: '#dccfb8', base: '#ded3c3', frames: '#5f3a2a', rail: 'iron', quoins: '#ede5d6', gate: '#5b3a2a' },
      sides: {
        0: {
          bayWidths: [1.7, 2.6, 1.5, 2.6, 1.4], rows: ['.B.W.', '-C-C-', '-C-C-', '-C-C-'], shopWidths: [1.7, 2.6, 1.5, 2.6, 1.4], shops: '.P.A.',
          storeys: [undefined, undefined, { wall: '#e2c9b8' }, { wall: '#e2c9b8' }],
        },
        3: { rear: true }, 4: { rear: true }, 5: { rear: true }, 6: { rear: true },
      },
      roof: { kind: 'hip', color: '#8f7a66', pitch: .28, over: .7 },
    },
    {
      name: 'Casa del ristorante Calabria Bella',
      ring: [[115.5, 37.7], [113, 42.2], [123.2, 48.2], [126.4, 43.2]],
      street: 249, ground: 4.42, floor: 3.94, floors: 3, heights: [3.94, 3.89, 4.05],
      look: { ...old, wall: '#eae3d6', trim: '#d9c8a9', base: '#e0d6c4', frames: '#7a4830', rail: 'iron', quoins: '#e9dfca', gate: '#4a3226' },
      sides: { 0: { bayWidths: [2.5, 2.65], rows: ['CC'], shopWidths: [2.6, 2.55], shops: 'SQ' }, 1: { bayWidths: [4, 2, 5.8], rows: ['.W.', '.W.', '...'], shops: '.' }, 2: { blank: true } },
      roof: { kind: 'hip', color: '#9b6a50', pitch: .22, over: .55 },
    },
    {
      name: 'Casa accanto alla facciata del Duomo',
      ring: [[113, 42.2], [111.78, 44.72], [117.05, 47.5], [118.2, 45.25]],
      street: 249.3, ground: 3.8, floor: 3.1, floors: 1,
      look: { ...old, wall: '#e8e2d6', trim: '#d3c5ab', base: '#ded4c4', frames: brown, front: 2.1 },
      sides: { 0: { rows: ['D'], shops: 'A' }, 1: { blank: true }, 2: { blank: true }, 3: { blank: true } },
      roof: { kind: 'hip', color: '#94745c', pitch: .3, over: .35 },
    },
  ],
}
/** Kept in good repair: their plaster has none of the stains of the others. */
const sound = ['Palazzo Campagna', 'Casa alta di Piazza Duomo', 'Casa del ristorante Calabria Bella', 'Casa accanto alla facciata del Duomo']
export const tended: Block = { replace: [], palazzi: block.palazzi.filter(p => sound.includes(p.name)) }
export const worn: Block = { replace: [], palazzi: block.palazzi.filter(p => !sound.includes(p.name)) }
export default block
