import type { Place } from '../../places.ts'
import { frame, type P2 } from '../kit.ts'
import { station } from './distributore.ts'

const canopyTop = 225.7

// One roof over the two outlines of the data, with the square gap seen from above.
const canopyRing: P2[] = [[-1840.23, -2617.39], [-1840.61, -2608.53], [-1848.8, -2608.83], [-1847.97, -2625.94], [-1840.45, -2626.14]]
const gap: P2[] = [[-1847.2, -2619.6], [-1843.8, -2619.6], [-1843.8, -2615.8], [-1847.2, -2615.8]]

// Sheds: the outlines of the data, whose heights are only estimated, and those seen from above.
const sheds: { ring: P2[], h: number, roof: string }[] = [
  { ring: [[-1858.21, -2613.52], [-1863.3, -2609.13], [-1869.09, -2615.79], [-1864, -2620.18]], h: 3, roof: 'shed' },
  { ring: [[-1807.06, -2622.11], [-1812.02, -2624.59], [-1809.99, -2628.61], [-1805.04, -2626.13]], h: 2.9, roof: 'white' },
  { ring: [[-1812, -2624.4], [-1807.2, -2622], [-1809.5, -2617.4], [-1816.2, -2620.8]], h: 2.7, roof: 'shed' },
  { ring: [[-1864, -2610], [-1862.2, -2611.8], [-1856.8, -2607.4], [-1858.6, -2605.4]], h: 2.2, roof: 'tile' },
  { ring: [[-1859, -2597.5], [-1852, -2602.5], [-1848.5, -2597.6], [-1855.5, -2592.6]], h: 2.8, roof: 'shed' },
]

const place: Place = {
  name: 'Distributore IP',
  replace: ['8be6083fe2ff4e00-0', 'b25b3266a0324ca0-0', '7b0a6a6160804caf-0', '2f09c1d60d494bc5-0'],
  build(ground, _buildings, mobile) {
    const s = station(ground, { brand: 0x123f8c, trim: 0xf2c21a, roof: 0xe6e7e3, wall: 0xe6dfcc }, mobile)
    const { kit, canopy, lettering, island, totem, block, windows, apron, high, obstacles } = s

    apron([[-1869, -2628], [-1852, -2649], [-1843, -2646], [-1819, -2631], [-1814, -2625], [-1826, -2612], [-1850, -2604], [-1861, -2609]])
    canopy(canopyRing, canopyTop, { holes: [gap], stripe: [.3, 1] })
    const blue = '#123f8c'
    for (const [a, b, out] of [[canopyRing[4], canopyRing[3], [-1844, -2630]], [canopyRing[3], canopyRing[2], [-1855, -2617]],
      [canopyRing[0], canopyRing[1], [-1835, -2613]]] as [P2, P2, P2][])
      lettering(a, b, out, canopyTop - .3, 1.4, .5, 'IP', blue)
    for (const z of [-2622.5, -2612.3]) island(-1843.4, z, 178, canopyTop - .85)

    // The long low building to the north-east, not in the data: bar and office with a tiled terrace at its end.
    const f = frame(-1841.85, -2652.15, 128.5), base = high(f.rect(0, 30, -4, 4))
    block(f.rect(0, 18.2, -3.9, 3.9), base + 3.9, 'wall', 'white')
    block(f.rect(-4, -.1, -3.6, 3.6), base + 2.8, 'shed', 'shed')
    const terrace = f.rect(18.2, 24.8, -4.2, 4.2)
    block(terrace, base + 3.3, 'wall', 'paving')
    kit.cap('tile', f.rect(18.5, 24.5, -3.9, 3.9), base + 3.34)
    for (const u of [20.2, 22.2, 24.6]) kit.prism('white', f.rect(u, u + .12, -4.15, 4.15), base + 4.05, base + 4.17)
    for (const u of [20.2, 24.6]) for (const v of [-4.15, 0, 4.03]) kit.prism('white', f.rect(u, u + .12, v, v + .12), base + 3.3, base + 4.17)
    // Steps and low platform in front of the terrace end.
    const porch = f.rect(24.9, 28.6, -4, 4)
    kit.prism('white', porch, ground(...f.p2(27, 0)) - .8, base + .35)
    obstacles.push({ ring: porch, top: base + .35 })
    const front = f.p2(9, 12)
    windows(f.p2(1, 3.9), f.p2(17.6, 3.9), front, 6, { sill: .9, head: 2.5, fill: .62 })
    windows(f.p2(18.6, 4.2), f.p2(24.4, 4.2), front, 3, { sill: .15 })
    windows(f.p2(1, -3.9), f.p2(17.6, -3.9), f.p2(9, -12), 5, { sill: 1.1, head: 2.4, fill: .4 })
    windows(f.p2(24.8, -3.5), f.p2(24.8, 3.5), f.p2(32, 0), 3, { sill: .4 })

    for (const { ring, h, roof } of sheds) {
      block(ring, high(ring) + h, 'wall', roof)
      windows(ring[0], ring[1], [2 * ring[0][0] - ring[3][0], 2 * ring[0][1] - ring[3][1]], 1, { sill: .05, head: 2, fill: .35 })
    }

    // LPG: the slab over the tank, south-east of the canopy, and its own dispenser.
    const tank = frame(-1830.5, -2609.5, 52), slab = tank.rect(-6, 5, -3, 3)
    kit.prism('paving', slab, ground(-1830.5, -2609.5) - .8, high(slab) + .12)
    obstacles.push({ ring: slab, top: high(slab) + .12, tread: true })
    island(-1836.6, -2614.6, 52, undefined, 2.4)

    totem(-1858, -2642, 50, 'IP', blue, ['Benzina', 'Diesel', 'GPL'])
    return s.finish()
  },
}

export default place
