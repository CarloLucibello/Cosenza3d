export type Coordinates = { latitude: number, longitude: number }

export async function devicePosition() {
  if (!window.isSecureContext) return { error: 'Per usare la posizione, apri il sito in HTTPS.' }
  if (!navigator.geolocation) return { error: 'Posizione non disponibile in questo browser.' }
  try {
    const { coords } = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 })
    })
    return { coords }
  } catch (error) {
    const code = (error as GeolocationPositionError)?.code
    if (code === 1) return { error: 'Accesso alla posizione negato. Puoi abilitarlo nelle impostazioni del browser.' }
    if (code === 3) return { error: 'Tempo scaduto. Riprova all’aperto.' }
    return { error: 'Posizione non disponibile. Riprova tra poco.' }
  }
}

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
