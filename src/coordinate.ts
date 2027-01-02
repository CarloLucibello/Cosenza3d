import { utmNorth } from '#city3d/geo/utm'
import origin from '../dati/coordinate.json' with { type: 'json' }
import { city, contains } from './areas.ts'

const { localAt, gpsAt } = utmNorth(origin)
export { gpsAt }

export function cityPosition(latitude:number,longitude:number) {
  const point=localAt(latitude,longitude)
  return point && contains(city,point.x,point.z) ? point : null
}

/** As maps and searches accept it: latitude first, to about a metre. */
export function gpsLabel(x:number,z:number) {
  const {latitude,longitude}=gpsAt(x,z)
  return latitude.toFixed(5)+', '+longitude.toFixed(5)
}
