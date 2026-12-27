export type Coordinates = { latitude: number, longitude: number }

export function coordinates(latitude?: number, longitude?: number): Coordinates | null {
  if (latitude === undefined || longitude === undefined || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null
  // Cameras without a fix may write 0, 0.
  return latitude || longitude ? { latitude, longitude } : null
}

export function readCoordinates(text: string) {
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text)
  return match && coordinates(Number(match[1]), Number(match[2]))
}

export const gpsText = (position: Coordinates) => `${position.latitude.toFixed(6)}, ${position.longitude.toFixed(6)}`
