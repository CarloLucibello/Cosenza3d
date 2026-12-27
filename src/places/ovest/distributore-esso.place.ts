import type { Place } from '../../places.ts'
import type { P2 } from '../kit.ts'
import { station } from './distributore.ts'

// LiDAR roof heights: canopy along the eastern street, flat roof of the shop, raised body at the north.
const canopyTop = 240.45, shopTop = 239.6, northTop = 240.2

// The outline of the data split along the edge of the white roof seen from above.
const northEast: P2 = [-1009.75, -2015.35], southEast: P2 = [-1001.63, -1969.16], tip: P2 = [-1009.69, -1963.57]
const west: P2 = [-1022.26, -1980.89], notch: P2 = [-1021.18, -1981.92]
const seam: P2 = [-1017.07, -2014.3], corner: P2 = [-1012.7, -1985], step: P2 = [-1020.4, -1982.4]

const canopyRing: P2[] = [northEast, seam, corner, step, notch, west, tip, southEast]
const shopRing: P2[] = [seam, [-1016.66, -2011.59], [-1026.67, -2010.13], [-1025.97, -2005.46], [-1032.37, -2004.55],
  [-1031.76, -2001.25], [-1028.72, -1997.77], [-1028.29, -1995.2], [-1024.8, -1995.78], [-1023.32, -1986.12],
  [-1022, -1986.33], notch, step, corner]
const kiosk: P2[] = [[-1028.89, -1993.03], [-1033.99, -1988.93], [-1039.13, -1995.27], [-1034.04, -1999.37]]

const place: Place = {
  name: 'Distributore Esso di via Panebianco',
  replace: ['92d39800a6804b6f-0', '8e4fd0e059eb4130-0'],
  build(ground, _buildings, mobile) {
    const s = station(ground, { brand: 0xc8202c, trim: 0x17479e, roof: 0xe4e4de, wall: 0xd8d6cd }, mobile)
    const { kit, canopy, lettering, island, totem, block, windows, pillar } = s

    canopy(canopyRing, canopyTop)
    const red = '#d0121f'
    lettering(northEast, southEast, [-990, -1992], canopyTop - .68, 3.2, .5, 'Esso', red, .3)
    lettering(northEast, southEast, [-990, -1992], canopyTop - .68, 3.2, .5, 'Esso', red, .78)
    lettering(southEast, tip, [-1003, -1960], canopyTop - .68, 3, .5, 'Esso', red)
    lettering(tip, west, [-1022, -1968], canopyTop - .68, 3.2, .5, 'Esso', red)

    // Openings along the western edge of the canopy roof and two on its southern wedge.
    for (let i = 0; i < 6; i++) {
      const z = -2010 + i * 4.2, x = seam[0] + (z - seam[1]) * .149 + 1
      kit.prism('dark', [[x - .4, z - 1.2], [x + .4, z - 1.33], [x + .83, z + 1.2], [x + .03, z + 1.33]], canopyTop, canopyTop + .14)
    }
    for (const [x, z] of [[-1018, -1979], [-1015.6, -1981]] as P2[])
      kit.prism('dark', [[x - 1, z], [x + .5, z - 1.1], [x + 1, z - .4], [x - .5, z + .7]], canopyTop, canopyTop + .14)

    // Under the canopy, between the curb and the shop. The azimuth of the eastern street is 170 degrees.
    for (const [x, z] of [[-1010, -2004], [-1008, -1992.5]] as P2[]) island(x, z, 170, canopyTop - .85)
    island(-1009.5, -1976, 148, canopyTop - .85)
    for (const [x, z] of [[-1011.3, -2012.5], [-1007, -1983.5], [-1009.7, -1968]] as P2[]) pillar(x, z, canopyTop - .85, 170)

    block(shopRing, shopTop)
    block([[-1026.3, -2009.8], [-1016.8, -2011.2], [-1016.1, -2006.8], [-1025.6, -2005.4]], northTop, 'wall', 'white')
    windows(seam, corner, [-1008, -2000], mobile ? 5 : 9)
    windows(corner, step, [-1015, -1975], 2)
    windows([-1024.8, -1995.78], [-1023.32, -1986.12], [-1035, -1990], 3, { sill: 1, head: 2.4, fill: .55 })
    windows([-1032.37, -2004.55], [-1025.97, -2005.46], [-1030, -2015], 2, { sill: .05, fill: .7 })

    // The small square roof by the western street, taken as a second canopy.
    canopy(kiosk, 240.9, { depth: .6 })
    island(-1034, -1994.2, 141, 240.3, 3.6)

    totem(-1004.6, -1964.8, 160, 'Esso', red)
    return s.finish()
  },
}

export default place
