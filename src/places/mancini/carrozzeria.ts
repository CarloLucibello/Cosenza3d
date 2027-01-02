import type { Group } from 'three'
import { palazzi } from '../../corso/palazzo.ts'
import type { Palazzo } from '../../corso/types.ts'
import { accendi } from '../../lampade.ts'
import { facciata } from '../facciata.ts'
import type { P2, P3 } from '../kit.ts'
import { poster } from '../ovest/insegne.ts'
import { along, type Tratto } from './rilievo.ts'

const block = 'c5f4c687eef74738-0:'
const workshops = [14, 15, 16, 17].map(n => block + n)
const house = [2, 1, 5].map(n => block + n)
export const latoOvest = [...workshops, '284e87074b634314-0', ...house]

export function carrozzeria({ ground, k, part, obstacles }: Tratto, group: Group) {
  const first = part(workshops[0]), last = part(workshops[3])
  const [d, a] = first.ring, [, b, c] = last.ring
  const base = ground(...a), eave = base + 4.5, crest = base + 6.28
  const high = ([x, z]: P2, y: number): P3 => [x, y, z]

  // Four gables across a single shed. The LiDAR splits cut through the ridges.
  const ring = [a, b, c, d]
  k.walls('lime', ring, base - .8, eave)
  for (let i = 0; i < 4; i++) {
    const row = (p: P2, q: P2) => [0, .5, 1].map(t => high(along(p, q, (i + t) / 4), t === .5 ? crest : eave))
    const front = row(a, b), back = row(d, c)
    k.face('lime', [1, 0, 0], ...front)
    k.face('lime', [-1, 0, 0], ...back)
    for (const j of [0, 1]) k.face('tiles', [0, 1, 0], front[j], front[j + 1], back[j + 1], back[j])
    const f = facciata(k, along(a, b, i / 4), along(a, b, (i + 1) / 4), base)
    f.oval('stone', 0, 5.01, .51, .51, .055)
    f.oval('dark', 0, 5.01, .42, .42, .08)
    f.panel('dark', 0, 2.71, .91, .78, .05)
    for (const s of [-1, 1]) {
      const end = s * f.width / 2
      f.relief('metal', [[0, 6.15], [end, 4.37], [end, 4.54], [0, 6.32]], .16, -.03)
    }
  }
  obstacles.push({ ring, top: crest + .04, edificio: first.edificio })

  const f = facciata(k, a, b, base), w = f.width, apron = f.footprint(0, w, 5.46, 0)
  k.prism('lime', apron, base - .7, base + 3.14, 'roof')
  obstacles.push({ ring: apron, top: base + 3.22, edificio: first.edificio })
  f.block('metal', 0, 3.1, w + .1, .12, 5.57, 5.39)
  f.panel('rust', 0, -.38, w, .71, 5.48)
  const detail = facciata(k.details, a, b, base)
  for (const x of [-w / 2 + .16, .83, 7.24, w / 2 - .16]) {
    detail.panel('sand', x, .28, .36, 1.14, 5.49)
    detail.block('metal', x, -.23, .107, 3.38, 5.63, 5.48)
    detail.relief('plinth', [[x - .62, .32], [x - .17, .81], [x + .36, .51], [x + .58, .32]], 5.51)
  }
  for (const x of [-1.25, 10.1]) {
    f.panel('dark', x, -.25, 2.68, 2.73, 5.51)
    f.panel('steel', x, -.23, 2.49, 2.63, 5.54)
    for (let i = 0; i < 18; i++) f.panel('metal', x, i * .135, 2.49, .022, 5.56)
  }
  for (const x of [-10.2, 5.18]) {
    f.panel('dark', x, 1.57, 1.96, .86, 5.5)
    for (let i = -5; i <= 5; i++) f.panel('stone', x + .17 * i, 1.56, .055, .91, 5.54)
    f.panel('stone', x, 1.97, 1.96, .06, 5.55)
  }
  poster(group, f.at(-4.64, 5.54), f.out, base + 2.78, 9.13, .57, 'ritacco', null, (g, w, h) => {
    g.font = 'italic bold ' + h + 'px sans-serif'
    g.fillStyle = '#9b3028'
    g.fillText('AUTOCARROZZERIA RITACCO', 0, .88 * h, w)
  })
  const [x, z] = f.at(-5.4, 10.1), y = ground(x, z)
  const post = f.footprint(-5.4, .16, 10.18, 10.02)
  k.prism('steel', post, y - .1, y + 7.9)
  f.block('metal', -5.4, y - base + 7.84, .43, .16, 10.88, 10)
  f.panel('lit', -5.4, y - base + 7.73, .37, .13, 10.86)
  accendi('street', [x + .62, y + 7.78, z], { tint: 'white', radius: 19 })
  obstacles.push({ ring: post, top: y + 7.9 })
}

export function condominio({ ground, part, obstacles, k }: Tratto): Palazzo {
  const [south, middle, north] = house.map(part)
  const ring = [south.ring[1], south.ring[2], north.ring[2], north.ring[3], north.ring[0], middle.ring[0]]
  const street = ground(...ring[1])
  const p: Palazzo = {
    name: 'Logge bianche sopra la carrozzeria', ring, street, edificio: south.edificio,
    ground: 3.92, floor: 3.15, floors: 7,
    look: {
      wall: '#555052', trim: '#cbc9c4', base: '#dad7d1', shutters: null, blind: '#b0b0ad',
      rail: 'glass', railColor: '#83898a', loggiaColor: '#878787', boards: false, frames: '#787776',
    },
    sides: {
      // C3D-EBC330D3 photo 14: the left face is clad in dark grey panels from the ground floor to the top, with one narrow window the height of the storey in
      // each bay; at its foot a white plinth, a grey shutter with its sign and a door.
      0: {
        shops: 'SGSP', rows: ['WWWWWW'], wall: '#4b484c', bayWidths: [2.87, 2.87, 2.87, 2.87, 2.87, 2.87], gate: '#8d8f91',
        openingWidths: [.78, .78, .78, .78, .78, .78], sill: .3, head: 2.75,
      },
      1: {
        shops: 'SPSGSS', rows: ['LLL.LL', 'CCCCCC', '...CCC', '...CCC', 'CCCCCC', 'CC.WWW', 'CC.WWW'],
        wall: '#e4e3df', bayWidths: [4.1, 4, 4.6, 4.1, 4.2, 5.2],
        balconyOut: 1.66, loggiaDepth: 1.72, railBase: { height: .39, color: '#e5e3db' },
      },
      2: { rear: true }, 3: { blank: true }, 4: { blank: true }, 5: { rear: true },
    },
    roof: { kind: 'flat', color: '#a49e97', attic: .75, equipment: false },
  }
  const f = facciata(k, ring[1], ring[2], street), left = -f.width / 2
  const bay = f.width * 12.7 / 26.2, mid = left + bay / 2
  f.block('silver', mid, 10.16, bay, 6.4, 1.61)
  for (const h of [11.12, 14.28]) {
    for (let j = -1; j <= 1; j++) {
      const x = mid + j * 2.14
      f.panel('steel', x, h, 2.11, 1.48, 1.64)
      f.panel(h < 12 ? 'stone' : 'glass', x, h + .09, 1.96, 1.31, 1.67)
    }
  }
  for (const x of [left + .21, left + bay - .21]) f.block('white', x, 19.54, .42, 6.63, 1.91)
  for (const y of [19.54, 25.9]) f.block('white', mid, y, bay, .34, 1.91)
  obstacles.push({ ring: f.footprint(mid, bay, 1.91), top: street + 26.24, overhead: true, edificio: south.edificio })
  // Warm wall lights on the white foot of the front, beside the door and the shutter (C3D-EBC330D3, photo 14).
  for (const s of [1.8, 5.2, 7.2, 10.8]) {
    const pos = s - f.width / 2, [x, z] = f.at(pos, .3)
    f.block('lit', pos, 2.7, .16, .34, .24)
    accendi('hung', [x, street + 2.9, z], { tint: 'amber', strength: .6, radius: 5.5 })
  }
  const side = facciata(k, ring[0], ring[1], street)
  for (const t of [.035, .26, .51, .76, .97]) {
    const pos = (t - .5) * side.width, [x, z] = side.at(pos, .32)
    side.block('lit', pos, 3.06, .18, .4, .26)
    accendi('hung', [x, street + 3.28, z], { tint: 'white', strength: .74, radius: 6.5 })
  }
  return p
}

export const nuovo = [14, 15, 16, 17].map(n => '958439d334a140ae-0:' + n)

/**
 * The residential block beside the tower, to the east. The orthophoto of June 2024 shows its frame standing on the lot of four old houses of the survey
 * (about 15 × 30 m); six floors above a ground floor of shops, white walls with ochre-orange bands at the sides and balconies with blue glass parapets
 * (C3D-91C30C91, photo 9). The number of floors is estimated from the photograph, the bays of the east front from its width.
 */
export function palazzina({ ground, part }: Tratto): Palazzo {
  const ring: P2[] = [[-173.1, -921.4], [-158.6, -920.4], [-156.3, -950.8], [-171.4, -944.5]], ochre = '#c98a4e'
  const p: Palazzo = {
    name: 'Palazzina a est della torre', ring, street: ground(...ring[1]), edificio: part(nuovo[2]).edificio,
    ground: 3.8, floor: 3, floors: 6,
    look: {
      wall: '#ebe8e0', trim: '#f0ede6', base: '#b3aba0', shutters: null, blind: '#8a8782', boards: false, frames: '#5b5855',
      rail: 'glass', railColor: '#5f9fd0', railBase: { height: .3, color: '#f0ede6' }, balconyOut: 1.4,
    },
    sides: {
      0: { shops: 'SPS', rows: Array(6).fill('CCC'), bayWidths: [4.8, 4.9, 4.8], bayWalls: [ochre, undefined, ochre] },
      1: { shops: 'SSPSSSS', rows: Array(6).fill('CCCCCCC'), bayWalls: [ochre, undefined, undefined, undefined, undefined, undefined, ochre] },
      2: { rear: true }, 3: { rear: true },
    },
    roof: { kind: 'flat', color: '#a49e97', attic: .9, equipment: false },
  }
  return p
}
