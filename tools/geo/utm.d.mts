export function utmNorth(origin: { epsg: number, east: number, north: number }): {
  localAt(latitude: number, longitude: number): { x: number, z: number } | null
  gpsAt(x: number, z: number): { latitude: number, longitude: number }
}
