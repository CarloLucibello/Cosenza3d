import { palazzi } from '../corso/palazzo.ts'
import type { Block, Look } from '../corso/types.ts'
import type { Place } from '../places.ts'

const moderno: Look = {
  wall: '#c4c6c2', trim: '#b5b7b4', base: '#b7b1a7', shutters: null, blind: '#8a8b86',
  frames: '#58605e', rail: 'glass', railColor: '#7f9199',
}
const cantonali: Look = {
  wall: '#d8d1c5', base: '#b7aea0', trim: '#c5c1b6', shutters: '#767c72', rustic: true, quoins: '#c4c1b6',
  bands: 'continuous', rail: 'iron', railColor: '#434843', brackets: true,
}

// C3D-434BA73C, photos 2–6. The original outlines are split where the roof heights change.
export const monteSantoPiave: Block = {
  replace: ['4cda378322e742ba-0:5', '4cda378322e742ba-0:6', 'd44196e710f3487c-0:3', 'd44196e710f3487c-0:4'],
  palazzi: [
    {
      name: 'Condominio con balconi su via Piave',
      ring: [[-450.60, -608.85], [-447.58, -601.28], [-422.52, -610.69], [-425.36, -618.36]],
      ground: 4.22, floor: 3.38, floors: 5, street: 233.17,
      look: moderno,
      sides: {
        0: { rear: true },
        1: {
          shops: 'SSPSGSS', front: 3.27, boards: false, shopOpenings: [2.67, 2.67, 1.62, 2.38, 2.71, 2.69, 2.8],
          rows: ['BBBBBBB'], head: 2.6, balconyWidth: 2.35, balconyOut: 1.13, bayWalls: ['#aaaeaa', '#d2d0c8', '#b0b6b5', '#c4c6c2', '#afb3b1', '#c8c9c3', '#b6bab7'],
        },
        2: {
          shops: 'SSP', front: 3.27, boards: false, shopWidths: [3.65, 2.44, 2.09], shopOpenings: [2.72, 1.98, 1.36],
          rows: ['BWW'], bayWidths: [3.65, 2, 2.53], openingWidths: [2.21, 1.28, 1.21],
          head: 2.66, balconyOut: 1.17, balconyWidth: 2.73, bayWalls: ['#aeb4b6', '#9ea8ac', '#d0d0c8'], airConditioners: [[], [], [1]],
        },
        3: { rear: true },
      },
      roof: { kind: 'hip', color: '#879397', planes: [[0, 0, 254.53]], over: .45, equipment: false },
    },
    {
      name: 'Condominio di via Monte Santo oltre l’angolo',
      ring: [[-431.98, -615.87], [-425.36, -618.36], [-429, -628.22], [-435.68, -625.70]],
      ground: 4.14, floor: 3.19, floors: 5,
      look: moderno,
      sides: {
        0: { blank: true },
        1: { shops: 'GSG', front: 3.06, boards: false, rows: ['WWB', 'WWB', 'BWB'], bayWalls: ['#c5c9c7', '#bcc0c0', '#9fa9ae'], head: 2.53, balconyOut: .92, balconyWidth: 2.59 },
        2: { blank: true },
        3: { rear: true },
      },
      roof: { kind: 'hip', color: '#99958c', planes: [[-.112, .582, 260.81], [-.569, -.114, 256.58]], over: 0, equipment: false },
    },
    {
      name: 'Casa chiara all’angolo di via Piave',
      ring: [[-421.61, -595.52], [-443.15, -587.38], [-442.10, -584.32], [-420.36, -591.97]],
      ground: 4.6, floor: 4.01, floors: 3,
      look: cantonali,
      sides: {
        0: {
          shops: 'GSSQSS', shopOpenings: [2.39, 2.21, 2.12, 1.77, 2.48, 2.14], front: 3.32, boards: false, gate: '#8f948b',
          rows: ['WWBBBB', 'WWBWBB', 'WWBWBB'], rollers: ['999099', '900900', '099090'], head: 2.72, balconyOut: .68,
        },
        1: { rear: true },
        2: { blank: true },
        3: { shops: 'S', rows: ['B'], rollers: ['9', '0', '0'], boards: false, balconyOut: .75 },
      },
      roof: { kind: 'hip', color: '#6d5f5b', planes: [[.216, .613, 251.11], [.534, .371, 257.56]], over: .39, equipment: false },
    },
    {
      name: 'Casa chiara su via Monte Santo',
      ring: [[-442.10, -584.32], [-439.83, -577.70], [-418.04, -585.36], [-420.36, -591.97]],
      ground: 4.62, floor: 4.57, floors: 3,
      look: cantonali,
      sides: {
        0: { rear: true },
        1: { rear: true },
        2: { shops: 'SQ', rows: ['BB', 'WB', 'BB'], head: 2.84, balconyOut: .67, boards: false },
        3: { blank: true },
      },
      roof: { kind: 'hip', color: '#999182', planes: [[.084, .240, 253.16], [-.155, -.441, 256.87], [-.072, .025, 255.01], [.329, -.116, 252.52]], over: .39, equipment: false },
    },
  ],
}

export default {
  name: 'monte-santo-piave',
  replace: monteSantoPiave.replace,
  build: (ground, _, mobile) => palazzi([monteSantoPiave], ground, mobile, false, mobile ? 120 : 450, { signs: false }),
} satisfies Place
