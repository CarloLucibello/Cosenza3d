import type { North, PreparedPhoto } from './foto.ts'
import { gpsText, readCoordinates, type Coordinates } from './gps.ts'

type GpsOrigin = { source: 'foto' | 'attuale' | 'manuale', accuracy?: number }
type PhotoLocation = Coordinates & GpsOrigin
export type PhotoContribution = {
  photo: PreparedPhoto
  date: string
  direction: number | null
  north: North
  location: PhotoLocation | null
  credit: string
}
export type PhotoDraft = {
  photo: PreparedPhoto
  date: string
  direction: string
  north: string
  gps: string
  gpsOrigin: GpsOrigin
  credit: string
}

const gpsSources = { foto: 'dalla foto', attuale: 'posizione attuale', manuale: 'inserito a mano' }
export const originalName = (photo: PreparedPhoto) => 'foto-originale.' + photo.extension

export function photoLines(contribution: PhotoContribution) {
  const { date, direction, north, location, credit, photo } = contribution
  const northLabel = north === 'T' ? ' (nord geografico)' : north === 'M' ? ' (nord magnetico)' : ''
  return [
    'Foto per la revisione: foto-revisione.jpg',
    date ? 'Data dello scatto: ' + date : '',
    direction === null ? '' : 'Direzione dello scatto: ' + direction + '°' + northLabel,
    location ? 'GPS: ' + gpsText(location) + ' (' + gpsSources[location.source] + ')' : '',
    location?.accuracy !== undefined ? 'Precisione GPS: circa ' + Math.round(location.accuracy) + ' m' : '',
    'Con l’invio del contributo autorizzo la revisione e l’uso della foto per creare texture del gioco.',
    'Conservazione privata dell’originale autorizzata con l’invio: ' + originalName(photo) + ' (può contenere coordinate GPS e altri metadati).',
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
  const credit = document.querySelector<HTMLInputElement>('#photo-credit')!
  const shotNote = document.getElementById('photo-metadata-note')!
  const gps = document.querySelector<HTMLInputElement>('#photo-gps')!
  const gpsStatus = document.getElementById('photo-gps-status')!
  const usePhotoGps = document.querySelector<HTMLButtonElement>('#use-photo-gps')!
  const useDeviceGps = document.querySelector<HTMLButtonElement>('#use-device-gps')!
  const clearGps = document.querySelector<HTMLButtonElement>('#clear-photo-gps')!
  let photo: PreparedPhoto | null = null
  let gpsOrigin: GpsOrigin = { source: 'manuale' }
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
    const found = {
      foto: 'Coordinate lette dai metadati della foto.',
      attuale: 'Posizione attuale' + (gpsOrigin.accuracy === undefined ? '.' : ', con precisione di circa ' + Math.round(gpsOrigin.accuracy) + ' m.'),
      manuale: 'Coordinate inserite a mano.',
    }
    const text = gps.value.trim() ? found[gpsOrigin.source]
      : suggested ? 'La scheda non riporterà le coordinate, che restano nei metadati dell’originale.'
        : 'La foto non contiene coordinate GPS. A volte è il telefono a toglierle. Puoi scriverle qui o usare la posizione attuale.'
    gpsStatus.textContent = message || text
    gpsStatus.dataset.missing = String(!suggested && !gps.value.trim() && !locating)
    gps.setCustomValidity(gps.value.trim() && !readCoordinates(gps.value) ? 'Scrivi latitudine e longitudine in gradi decimali, per esempio 39.2931, 16.2562.' : '')
    usePhotoGps.hidden = !suggested || (gpsOrigin.source === 'foto' && !!gps.value)
    useDeviceGps.disabled = locating
    clearGps.hidden = !gps.value && !locating
    clearGps.textContent = locating ? 'Annulla ricerca GPS' : 'Rimuovi GPS dalla scheda'
    onChange()
  }

  function stopLocating() {
    gpsRequest++
    locating = false
  }

  function setGps(position: Coordinates | null, origin: GpsOrigin) {
    stopLocating()
    gps.value = position ? gpsText(position) : ''
    gpsOrigin = origin
    updateGps()
  }

  gps.oninput = () => {
    stopLocating()
    gpsOrigin = { source: 'manuale' }
    updateGps()
  }
  usePhotoGps.onclick = () => setGps(photo!.gps, { source: 'foto' })

  function updateShotNote() {
    if (!photo) return
    const direction = photo.direction !== null
    shotNote.textContent = photo.date
      ? (direction ? 'Data e direzione lette' : 'Data letta') + ' dai metadati della foto.'
      : 'La foto non contiene la data dello scatto. Inseriscila, se la ricordi.' + (direction ? ' La direzione è letta dai metadati.' : '')
    shotNote.dataset.missing = String(!photo.date && !date.value)
  }
  date.oninput = updateShotNote

  function updateNorth() {
    northLabel.hidden = north.disabled = !direction.value
  }
  direction.oninput = updateNorth
  clearGps.onclick = () => {
    if (!locating) return setGps(null, { source: 'manuale' })
    stopLocating()
    updateGps()
  }
  useDeviceGps.onclick = () => {
    if (!photo) return
    if (!navigator.geolocation) {
      updateGps('Posizione attuale non disponibile nel browser. Puoi scrivere le coordinate o proseguire senza.')
      return
    }
    const request = ++gpsRequest
    locating = true
    updateGps('Ricerca della posizione…')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (request !== gpsRequest) return
      setGps(coords, { source: 'attuale', accuracy: coords.accuracy })
    }, () => {
      if (request !== gpsRequest) return
      locating = false
      updateGps('Posizione attuale non disponibile. Puoi scrivere le coordinate o proseguire senza.')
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
    updateShotNote()
    credit.value = ''
    setGps(photo.gps, { source: photo.gps ? 'foto' : 'manuale' })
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
    setGps(null, { source: 'manuale' })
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
    get original() { return photo?.original ?? null },
    get busy() { return preparing || locating },
    draft(): PhotoDraft | null {
      return photo && {
        photo, date: date.value, direction: direction.value, north: north.value,
        gps: gps.value, gpsOrigin, credit: credit.value,
      }
    },
    restore(draft: PhotoDraft) {
      showPhoto(draft.photo)
      date.value = draft.date
      direction.value = draft.direction
      north.value = draft.north
      gps.value = draft.gps
      gpsOrigin = draft.gpsOrigin
      credit.value = draft.credit
      updateNorth()
      updateShotNote()
      updateGps()
    },
    contribution(): PhotoContribution | null {
      const position = readCoordinates(gps.value)
      return photo ? {
        photo, date: date.value, direction: direction.value ? direction.valueAsNumber % 360 : null,
        north: north.value as North, location: position && { ...position, ...gpsOrigin }, credit: credit.value.trim(),
      } : null
    },
  }
}
