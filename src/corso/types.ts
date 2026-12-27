import type { Point } from '../geo.ts'

/**
 * One string per row of openings, one letter per bay, read from left to right looking at the wall from the street.
 * Upper floors: W window, D french window with a flush railing, B french window with its own balcony,
 * C the same on a balcony shared with the neighbouring Cs, L recessed loggia, S strip of glass,
 * A arched window, Z arched french window with its own balcony, Y the same on a shared balcony, . blank wall,
 * - blank wall behind a balcony shared with its neighbours.
 * Ground floor: S shop window, P main door, Q arched main door, A arched shop window, G lowered shutter,
 * H lowered shutter under a lunette, O open portico, W window, . blank wall.
 */
export type Row = string

export type Look = {
  wall: string
  brick?: boolean                           // exposed brickwork
  trim?: string                             // frames, string courses and cornice
  base?: string                             // ground floor cladding, default a lighter wall colour
  rustic?: boolean                          // horizontal joints on the ground floor
  quoins?: string                           // colour of the corner blocks
  shutters?: string | null                  // side shutters, null for roller blinds
  blind?: string                            // colour of the roller blinds
  hood?: boolean                            // moulding above the windows
  rail?: 'iron' | 'bars' | 'stone' | 'solid' | 'glass'
  railColor?: string
  railBase?: { height: number, color: string } // solid parapet under the railing
  awning?: string | null                    // shop awnings
  bands?: boolean                           // string course at every floor
  pilasters?: string                        // vertical strips between bays
  front?: number                            // height of the shop windows, default 3.15 m
  pier?: number                             // width of the piers between the O openings of a portico, default 0.55 m
  spandrel?: { color: string, motif?: string } // panel below a W window, optionally with a diamond motif
  loggiaColor?: string                      // inner walls of a recessed loggia
  frames?: string                           // windows and french windows, default a mix of white, brown and grey
  glass?: string                            // panes, where curtains or the sky lighten them; default a mix of dark ones
  head?: number                             // height of the tallest opening of a storey, default 2.5 m
  gate?: string                             // lowered shutters of the shops, default grey
}

export type Side = Partial<Look> & {
  shops?: Row
  rows?: Row[]                              // from the first floor up; the last one repeats if there are fewer than `floors`
  bay?: number                              // bay width of this side where `rows` is missing
  blank?: boolean                           // party wall or windowless side
  rear?: boolean                            // plain windows only, for the backs of the blocks
  run?: number                              // sides of the ring, from this one on, that form a single curved or bent front
  bayWidths?: number[]                      // relative widths of the upper-floor bays
  shopWidths?: number[]                     // the same for the ground floor
  storeys?: (Partial<Look> | undefined)[]   // what changes on single floors, from the first floor up; `rustic` here draws the joints of that floor
  openingWidths?: number[]                  // upper-floor opening widths in metres
  rollers?: Row[]                           // from the first floor up, 0 (open) to 9 (closed)
  fascia?: { labels: string[], color: string, background: string, start?: number } // start in metres from the left of the front
}

export type Palazzo = {
  name: string
  ring: Point[]                             // street level outline, local metres [x, z]
  holes?: Point[][]                         // courtyards, drawn with plain windows only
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
  // pitch = rise over run (0.3), over = eaves overhang in metres (0.6), attic = parapet height of a flat roof (0.95)
  roof: { kind: 'hip' | 'gable' | 'court' | 'flat', color?: string, pitch?: number, over?: number, attic?: number, equipment?: boolean } // rooftop heads and equipment, enabled by default
}

/** `replace` lists the EUBUCCO ids that the buildings stand for, whole blocks only. */
export type Block = { replace: string[], palazzi: Palazzo[] }
