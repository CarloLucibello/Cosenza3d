import type { BuildingPart } from '../../buildings.ts'
import type { Palazzo } from '../../corso/types.ts'
import type { Ground } from '../../geo.ts'

/**
 * The cream house of two floors across the car park east of Piazza Mancini (C3D-1D170BAF, photo 24): plaster the colour of butter, a hip roof of tiles with a
 * deep eave, a small balcony at the north end, six windows on the first floor and a long awning along the ground floor. The outline is the main part of the survey;
 * the two low parts that the LiDAR shows in front of it (4 and 8 m) are the awning and its piers, and give way to it.
 */
export const replace = ['38a2f572931542f5-0:1', '38a2f572931542f5-0:3', '38a2f572931542f5-0:4']

export function palazzinaCrema(ground: Ground, buildings: BuildingPart[]): Palazzo {
  const main = buildings.find(b => b.id === replace[0])!
  return {
    name: 'Palazzina crema a est della piazza', edificio: main.edificio, ring: main.ring, street: ground(...main.ring[3]),
    ground: 3.75, floor: 3.35, floors: 1,
    look: {
      wall: '#e7d3a1', trim: '#cdbf98', base: null, shutters: '#6a4735', boards: false, frames: '#4e3b30', glass: '#39434a', gate: '#4b3a30', hood: true,
      balconyOut: .85, rail: 'iron', railColor: '#3a332d', head: 2.3,
    },
    sides: {
      0: { blank: true },
      1: { rear: true },
      2: { blank: true },
      3: {
        shops: 'GGGGGG', rows: ['BWWWWW'],
        canopy: [{ from: 0, to: 21.9, high: 3.55, low: 3.25, out: 2.7, color: '#dcd8ca', valance: .25 }],
      },
    },
    roof: { kind: 'hip', planes: main.roof, color: '#a4674b', over: .8, equipment: false },
  }
}
