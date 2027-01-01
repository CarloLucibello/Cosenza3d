import type { Point } from '../geo.ts'
import type { IdEdificio } from '../edifici.ts'
import type { Plane } from '../roofs.ts'

/**
 * One string per row of openings, one letter per bay, read from left to right looking at the wall from the street.
 * Upper floors: W window, D french window with a flush railing, B french window with its own balcony,
 * C the same on a balcony shared with the neighbouring Cs, L recessed loggia, S strip of glass,
 * A arched window, Z arched french window with its own balcony, Y the same on a shared balcony, . blank wall,
 * - blank wall behind a balcony shared with its neighbours.
 * Ground floor: S shop window, P main door, Q arched main door, A arched shop window, G lowered shutter,
 * H lowered shutter under a lunette, O open portico, W window, F portal (rectangular opening, set-back glass door of two leaves
 * down to the ground, wide flat surround), . blank wall.
 */
export type Row = string

export type Look = {
  wall: string
  brick?: boolean                           // exposed brickwork
  trim?: string                             // frames, string courses and cornice
  slabs?: string                            // balconies, eaves, string courses and the surround of F, where they differ from `trim`
  base?: string | null                      // ground floor cladding, null for uninterrupted plaster, default a lighter wall colour
  rustic?: boolean                          // horizontal joints on the ground floor
  quoins?: string                           // colour of the corner blocks
  shutters?: string | null                  // side shutters, null for roller blinds
  shutterPanels?: boolean                   // framed leaves when closed
  paneRows?: number                         // panes stacked over the full height of each leaf
  blind?: string                            // colour of the roller blinds
  hood?: boolean                            // moulding above the windows
  rail?: 'iron' | 'bars' | 'horizontal' | 'stone' | 'solid' | 'glass'
  railColor?: string
  railBase?: { height: number, color: string, ends?: boolean } // solid parapet under the railing, on the short sides only with `ends`
  awning?: string | null                    // shop awnings
  boards?: boolean                          // generic boards over the shop windows, on by default
  bands?: boolean | 'continuous'            // string course at every floor, optionally mitred at the corners
  pilasters?: string                        // vertical strips between bays
  front?: number                            // height of the shop windows, default 3.15 m, and of the porticoes O where above 4.2 m
  portal?: number                           // height of the F openings, default 2.65 m
  pier?: number                             // width of the piers between the O openings of a portico, default 0.55 m
  spandrel?: { color: string, motif?: string } // panel below a W window, optionally with a diamond motif
  loggiaColor?: string                      // inner walls of a recessed loggia
  frames?: string                           // windows and french windows, default a mix of white, brown and grey
  glass?: string                            // panes, where curtains or the sky lighten them; default a mix of dark ones
  head?: number                             // height of the tallest opening of a storey, default 2.5 m
  gate?: string                             // lowered shutters of the shops, default grey
  // Measured sizes in metres, for a whole building, a side or one storey. A missing, non-finite or negative value means the usual one.
  reveal?: number                           // how far the glass of the windows sits behind the wall, default .17 (phones draw .03: no reveals there)
  balconyOut?: number                       // projection of the balconies B C Z Y, default 1.05, or .95 with a stone rail
  balconyWidth?: number                     // width of the single balcony B Z, default min(2.5, .88 of the bay)
  loggiaDepth?: number                      // how far the loggias L are set back, default 1.35; a loggia deeper than the volume is not checked
  brackets?: boolean                        // stone scrolls under the balconies, on the computer only
  waves?: number                            // shared balconies C swell in petals of this width, m; `railBase` is their solid foot
  sill?: number                             // height of the sill of the windows W and A above the floor, default .95
}

export type Side = Partial<Look> & {
  cladding?: 'kennedy' | 'bilotti' | 'scala-bilotti' | 'porfido'
  airConditioners?: number[][]              // bays with an outdoor unit, indexed from zero on each floor
  fittings?: 'kennedy'                      // projecting loggia edges, handrails and sign
  shops?: Row
  rows?: Row[]                              // from the first floor up; the last one repeats if there are fewer than `floors`
  bay?: number                              // bay width of this side where `rows` is missing
  blank?: boolean                           // party wall or windowless side
  rear?: boolean                            // plain windows only, for the backs of the blocks
  run?: number                              // sides of the ring, from this one on, that form a single curved or bent front
  bayWidths?: number[]                      // relative widths of the upper-floor bays
  shopWidths?: number[]                     // the same for the ground floor
  storeys?: (Partial<Look> | undefined)[]   // what changes on single floors, from the first floor up; `rustic` here draws the joints of that floor
  bayWalls?: (string | undefined)[]         // plaster of single bays of the upper floors, where it differs from `wall`
  shopAwnings?: (string | null)[]           // cloth over each opening of `shops` ('.' left out), null for none; without it a few at random in a shopping street
  shopAwningsRolled?: boolean               // the cloths are rolled up on their tube against the wall: only the valance hangs
  trade?: number                            // the shop of this side, by number in `SIGN`, without a turn: the shops after it keep theirs
  skipShops?: number                        // generic shops replaced by hand, to keep the displays farther down the street
  openingWidths?: number[]                  // upper-floor opening widths in metres
  shopOpenings?: number[]                   // the same for the ground floor, 0 or missing for the usual width; F has a surround of up to .26 m more on each side
  rollers?: Row[]                           // from the first floor up, 0 (open) to 9 (closed), 5–9 close hinged shutters
  fascia?: { labels: string[], color: string, background: string, start?: number } // start in metres from the left of the front
  // Awnings over the pavement: s in metres from the left of the front, `high` at the wall and `low` at the outer edge in metres above the street
  // level (`street`, else the mean ground of the ring), `out` the projection. Open at the sides, thin posts down to the ground (`posts` evenly spaced,
  // default one every 3.5 m), a valance of `valance` m (default .22). People walk under them: cloth and posts add no collisions.
  // Skipped: blank sides, and entries with a non-finite number, shorter than .3 m, with `low` above `high` or `out` under .3 m.
  canopy?: { from: number, to: number, high: number, low: number, out: number, color: string, posts?: number, valance?: number }[]
}

export type Palazzo = {
  name: string
  edificio?: IdEdificio
  ring: Point[]                             // street level outline, local metres [x, z]
  holes?: Point[][]                         // courtyards, drawn with plain windows only
  core?: Point[]                            // walls at street level where the rest stands over a portico of `porfido` sides, which people walk through
  ground: number                            // ground floor height, m
  floor: number                             // height of each upper floor, m
  floors: number                            // number of upper floors
  heights?: number[]                        // height of each upper floor where they differ, instead of `floor`
  street?: number                           // absolute height of the street at the main front, for a block on a slope; default the mean around the ring
  from?: number                             // the volume starts this high above the street: set-back top storeys (use ground: 0)
  bay?: number                              // width used where `rows` is missing, default 3.4
  look: Look
  sides?: Record<number, Side>              // by index of the side ring[i] → ring[i+1]
  // court = ridge halfway between the outline and a courtyard with as many corners
  // pitch = rise over run (0.3), over = eaves overhang in metres (0.6), under .05 no eaves and no cornice, attic = parapet height of a flat roof (0.95),
  // joined = side of the ring where the ridge runs on into the next volume, without a slope
  roof: {
    kind: 'hip' | 'gable' | 'court' | 'flat'
    color?: string
    pitch?: number
    over?: number
    levelEaves?: boolean // horizontal projection beyond the walls
    attic?: number
    joined?: number
    planes?: Plane[] // LiDAR planes, in absolute height relative to ring[0] as in buildings.json
    equipment?: boolean
  }
}

/** `replace` lists the EUBUCCO ids that the buildings stand for, whole blocks only. */
export type Block = { replace: string[], palazzi: Palazzo[] }
