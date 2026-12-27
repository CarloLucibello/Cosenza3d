import type { Coordinates, North, PreparedPhoto } from './foto.ts'

type PhotoLocation = Coordinates & { source: 'foto' | 'attuale', accuracy?: number }
export type PhotoContribution = {
  photo: PreparedPhoto
  date: string
  direction: number | null
  north: North
  location: PhotoLocation | null
  textures: boolean
  keepOriginal: boolean
  credit: string
}

const gpsText = (position: Coordinates) => `${position.latitude.toFixed(6)}, ${position.longitude.toFixed(6)}`
export const originalName = (photo: PreparedPhoto) => 'foto-originale.' + photo.extension

export function photoLines(contribution: PhotoContribution) {
  const { date, direction, north, location, textures, keepOriginal, credit, photo } = contribution
  const northLabel = north === 'T' ? ' (nord geografico)' : north === 'M' ? ' (nord magnetico)' : ''
  return [
    'Foto per la revisione: foto-revisione.jpg',
    date ? 'Data dello scatto: ' + date : '',
    direction === null ? '' : 'Direzione dello scatto: ' + direction + '°' + northLabel,
    location ? 'GPS: ' + gpsText(location) + (location.source === 'foto' ? ' (dalla foto)' : ' (posizione attuale)') : '',
    location?.accuracy !== undefined ? 'Precisione GPS: circa ' + Math.round(location.accuracy) + ' m' : '',
    'Autorizzazione alla revisione: sì',
    'Autorizzazione all’uso per texture: ' + (textures ? 'sì' : 'no'),
    'Originale autorizzato: ' + (keepOriginal ? 'sì, ' + originalName(photo) : 'no'),
    credit ? 'Credito: ' + credit : 'Credito: non indicato',
  ].filter(Boolean)
}

export function photoAttachment(onChange: () => void) {
  const section = document.querySelector<HTMLDetailsElement>('#photo-section')!
  const summary = document.getElementById('photo-summary')!
  const fields = document.querySelector<HTMLFieldSetElement>('#photo-fields')!
  const preview = document.querySelector<HTMLImageElement>('#photo-preview')!
  const status = document.getElementById('photo-status')!
  const date = document.querySelector<HTMLInputElement>('#photo-date')!
  const direction = document.querySelector<HTMLInputElement>('#photo-direction')!
  const north = document.querySelector<HTMLSelectElement>('#photo-north')!
  const northLabel = document.getElementById('photo-north-label')!
  const review = document.querySelector<HTMLInputElement>('#photo-review-consent')!
  const textures = document.querySelector<HTMLInputElement>('#photo-textures-consent')!
  const original = document.querySelector<HTMLInputElement>('#photo-original-consent')!
  const credit = document.querySelector<HTMLInputElement>('#photo-credit')!
  const gpsStatus = document.getElementById('photo-gps-status')!
  const usePhotoGps = document.querySelector<HTMLButtonElement>('#use-photo-gps')!
  const useDeviceGps = document.querySelector<HTMLButtonElement>('#use-device-gps')!
  const clearGps = document.querySelector<HTMLButtonElement>('#clear-photo-gps')!
  let photo: PreparedPhoto | null = null
  let location: PhotoLocation | null = null
  let photoRequest = 0, gpsRequest = 0
  let preparing = false, locating = false
  let previewUrl = ''

  function showStatus(message: string, error = false) {
    status.hidden = !message
    status.textContent = message
    status.dataset.error = String(error)
  }

  function updateGps(message = '') {
    const suggested = photo?.gps
    const text = location ? 'Coordinate incluse: ' + gpsText(location) + (location.source === 'foto' ? ' (foto).' : ' (posizione attuale).')
      : suggested ? 'GPS trovato nei metadati: ' + gpsText(suggested) + '. Puoi scegliere se includerlo.'
        : 'Puoi aggiungere la posizione dello scatto se la conosci.'
    gpsStatus.textContent = message ? message + ' ' + text : text
    usePhotoGps.hidden = !suggested
    useDeviceGps.disabled = locating
    clearGps.hidden = !location && !locating
    clearGps.textContent = locating ? 'Annulla ricerca GPS' : 'Rimuovi GPS'
    onChange()
  }

  function setLocation(value: PhotoLocation | null) {
    gpsRequest++
    locating = false
    location = value
    updateGps()
  }

  usePhotoGps.onclick = () => {
    if (photo?.gps) setLocation({ ...photo.gps, source: 'foto' })
  }

  function updateNorth() {
    northLabel.hidden = north.disabled = !direction.value
  }
  direction.oninput = updateNorth
  clearGps.onclick = () => setLocation(locating ? location : null)
  useDeviceGps.onclick = () => {
    if (!photo) return
    if (!navigator.geolocation) {
      updateGps('Posizione attuale non disponibile nel browser.')
      return
    }
    const request = ++gpsRequest
    locating = true
    updateGps('Ricerca della posizione…')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (request !== gpsRequest) return
      setLocation({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, source: 'attuale' })
    }, () => {
      if (request !== gpsRequest) return
      locating = false
      updateGps('Posizione attuale non disponibile. Puoi proseguire senza GPS.')
    }, { enableHighAccuracy: true, timeout: 10000 })
  }

  function showPhoto(prepared: PreparedPhoto) {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    photo = prepared
    previewUrl = URL.createObjectURL(photo.review)
    preview.src = previewUrl
    const size = (photo.review.size / 1e6).toFixed(2).replace('.', ',')
    document.getElementById('photo-size')!.textContent = `Copia JPEG · ${photo.width} × ${photo.height} · ${size} MB · senza metadati di scatto`
    fields.hidden = fields.disabled = false
    section.open = true
    summary.textContent = 'Foto allegata'
    date.value = photo.date
    direction.value = photo.direction?.toString() ?? ''
    north.value = photo.north
    updateNorth()
    document.getElementById('photo-metadata-note')!.textContent = photo.date || photo.direction !== null
      ? 'Verifica i dati dello scatto suggeriti dai metadati.' : 'Se conosci data e direzione dello scatto, inseriscile qui.'
    review.checked = textures.checked = original.checked = false
    credit.value = ''
    setLocation(null)
  }

  async function selectPhoto(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    const request = ++photoRequest
    preparing = true
    showStatus('Preparazione della copia per la revisione…')
    onChange()
    try {
      const { preparePhoto } = await import('./foto.ts')
      const prepared = await preparePhoto(file)
      if (request !== photoRequest) return
      showPhoto(prepared)
      showStatus('')
    } catch (error) {
      if (request !== photoRequest) return
      const message = error instanceof Error ? error.message : 'Impossibile preparare la foto.'
      showStatus(message + (photo ? ' La foto precedente è ancora allegata.' : ''), true)
    } finally {
      if (request === photoRequest) {
        preparing = false
        onChange()
      }
    }
  }

  for (const [buttonId, inputId] of [['choose-photo', 'photo-file'], ['take-photo', 'photo-camera']]) {
    const button = document.querySelector<HTMLButtonElement>('#' + buttonId)!
    const input = document.querySelector<HTMLInputElement>('#' + inputId)!
    button.disabled = false
    button.onclick = () => input.click()
    input.onchange = () => { void selectPhoto(input) }
  }

  document.getElementById('remove-photo')!.onclick = () => {
    photoRequest++
    preparing = false
    photo = null
    setLocation(null)
    preview.removeAttribute('src')
    URL.revokeObjectURL(previewUrl)
    previewUrl = ''
    fields.hidden = fields.disabled = true
    summary.textContent = 'Allega una foto (facoltativa)'
    showStatus('Foto rimossa.')
    onChange()
  }

  return {
    section,
    get attached() { return photo !== null },
    get busy() { return preparing || locating },
    contribution(): PhotoContribution | null {
      return photo ? {
        photo, date: date.value, direction: direction.value ? direction.valueAsNumber % 360 : null,
        north: north.value as North, location, textures: textures.checked,
        keepOriginal: original.checked, credit: credit.value.trim(),
      } : null
    },
  }
}
