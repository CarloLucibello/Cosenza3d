import type { Place } from '../../places.ts'
import { frame, type P2 } from '../kit.ts'
import { station } from './distributore.ts'

const canopyTop = 246.4
const canopyRing: P2[] = [[-2393.62, -2075.89], [-2399.68, -2092.7], [-2387.4, -2097.09], [-2381.34, -2080.28]]

const place: Place = {
  name: 'Distributore Tamoil di via degli Stadi',
  replace: ['dcde053dde6f48f0-0'],
  build(ground, _buildings, mobile) {
    const s = station(ground, { brand: 0x1c4f9c, trim: 0xd12a2f, roof: 0xa08a78, wall: 0xc9c6bd }, mobile)
    const { kit, canopy, lettering, island, totem, block, windows, apron, high } = s

    apron([[-2401, -2098], [-2374, -2103], [-2367, -2074], [-2373, -2068], [-2392, -2062]])
    canopy(canopyRing, canopyTop, { depth: .95, stripe: [.3, 1] })
    // Blue-grey margin around the brownish middle of the roof.
    kit.cap('shed', s.offset(canopyRing, -.15), canopyTop + .05, [s.offset(canopyRing, -1.3)])
    const [a, b, c, d] = canopyRing, blue = '#1c4f9c'
    lettering(b, c, [-2396, -2102], canopyTop - .32, 3.6, .52, 'Tamoil', blue)
    lettering(c, d, [-2375, -2092], canopyTop - .32, 3.6, .52, 'Tamoil', blue)
    lettering(a, b, [-2405, -2082], canopyTop - .32, 3.6, .52, 'Tamoil', blue)

    // Two islands in line along the long side of the canopy (azimuth 160).
    for (const u of [-4.2, 4.2]) island(...frame(-2390.5, -2086.5, 160).p2(u, 0), 160, canopyTop - .95)

    // Shop and office south of the canopy, not in the data: placed as read from the aerial image.
    const f = frame(-2383, -2072.2, 69.5), ring = f.rect(-9.8, 9.8, -5, 5), base = high(ring)
    block(ring, base + 3.9, 'wall', 'paving')
    kit.prism('white', f.rect(-8, 7, -3.6, 3.6), base + 3.9, base + 4.15)
    windows(f.p2(-9, -5), f.p2(2, -5), f.p2(-3, -12), 4, { sill: .2 })
    windows(f.p2(3.5, -5), f.p2(9, -5), f.p2(6, -12), 2, { sill: 1, head: 2.4, fill: .55 })
    windows(f.p2(9.8, -4.2), f.p2(9.8, 4.2), f.p2(16, 0), 3, { sill: .9, head: 2.4, fill: .55 })
    windows(f.p2(-9, 5), f.p2(9, 5), f.p2(0, 12), 4, { sill: 1.3, head: 2.3, fill: .3 })
    windows(f.p2(-9.8, -4), f.p2(-9.8, 4), f.p2(-16, 0), 2, { sill: .05, fill: .35 })

    totem(-2395.3, -2099.6, 100, 'Tamoil', blue)
    return s.finish()
  },
}

export default place
