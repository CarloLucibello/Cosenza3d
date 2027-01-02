import { smooth } from './numeri.ts'
import type { Point } from './geo.ts'

/**
 * The Ponte Mario Martire as the 1 m LiDAR and the 2024 orthophoto show it (docs/ponti.md): the OpenStreetMap axis is some 2 m too far east and
 * the street 9 m wide, while the deck measures 12.2 m between the outer faces of the parapets: two pavements of 3 m and a carriageway of 6.1 m.
 */
export const martireBridge = 460762026
/** Height of the carriageway by distance from the north end, read on the last returns of the LiDAR: it swells by half a metre in the middle. */
export const martire = {
  axis: [[-107.7, -246], [-100.2, -211.7]] as Point[], width: 12.2,
  profile: [[0, 234.2], [6.5, 234.35], [12, 234.5], [16.5, 234.75], [22, 234.45], [27, 234.25], [32, 234], [35.2, 233.85]] as Point[],
}

const [[ax, az], [bx, bz]] = martire.axis, length = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / length, tz = (bz - az) / length
/** Distance along the axis and across it, positive to the west, as `line()` in impalcati.ts measures them. */
export const alongMartire = (x: number, z: number) => [(x - ax) * tx + (z - az) * tz, -(x - ax) * tz + (z - az) * tx] as const

const reach = { north: 15, south: 12 }, ends = [martire.profile[0][1], martire.profile.at(-1)![1]]

/**
 * The survey has the bare earth under the deck, 1 to 5 m below the streets that meet it: the streets rise to the deck over the last few metres,
 * as the carriageway and the pavements do in the photographs, where the parapets end in a brick post flush with the street.
 */
export function martireGround(x: number, z: number, h: number) {
  const [s, t] = alongMartire(x, z)
  if (s < -reach.north || s > length + reach.south || s >= 0 && s <= length || Math.abs(t) > martire.width / 2 + 1.6) return h
  const along = s < 0 ? smooth((s + reach.north) / reach.north) : smooth((length + reach.south - s) / reach.south)
  const across = 1 - smooth((Math.abs(t) - martire.width / 2 - .5) / 1)
  return h + Math.max(0, ends[s < 0 ? 0 : 1] + .03 - h) * along * across
}
/** Where the terrain mesh needs smaller cells to follow the ends of the bridge. */
export const besideMartire = (x: number, z: number) => {
  const [s, t] = alongMartire(x, z)
  return s > -reach.north - 6 && s < length + reach.south + 6 && Math.abs(t) < martire.width / 2 + 9
}
