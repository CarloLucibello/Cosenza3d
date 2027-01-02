import { cameraAngles, maxShots, type Fix } from './serie.ts'

export type Capture = {
  file: File
  instant: string
  pitch?: number
  direction: number | null
  lensKey?: string
  fix: Fix
}

type CameraSession = {
  startGps: (update: (fix: Fix) => void, denied: () => void) => void
  stopGps: () => void
  draft: () => { count: number; preview?: string; checkOnly?: boolean }
  save: (shot: Capture) => Promise<void>
}

export function quality(luma: Uint8Array, width: number) {
  let total = 0, edges = 0
  for (let i = 0; i < luma.length; i++) {
    total += luma[i]
    if (i % width > 0) edges += Math.abs(luma[i] - luma[i - 1])
    if (i >= width) edges += Math.abs(luma[i] - luma[i - width])
  }
  if (total / luma.length < 36) return 'Foto scura. Cerca più luce.'
  if (edges / luma.length < 6) return 'Pochi dettagli. Tieni fermo il telefono e riprova.'
}

function sample(video: HTMLVideoElement) {
  const small = document.createElement('canvas')
  small.width = 144
  small.height = Math.round(small.width * video.videoHeight / video.videoWidth)
  const context = small.getContext('2d')!
  context.drawImage(video, 0, 0, small.width, small.height)
  const pixels = context.getImageData(0, 0, small.width, small.height).data
  const luma = new Uint8Array(small.width * small.height)
  for (let i = 0; i < luma.length; i++) {
    luma[i] = (pixels[4 * i] + 2 * pixels[4 * i + 1] + pixels[4 * i + 2]) / 4
  }
  return quality(luma, small.width)
}

function still(video: HTMLVideoElement) {
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 3072 / Math.max(video.videoWidth, video.videoHeight))
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Memoria insufficiente. Chiudi le altre schede e riprova.')
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
  return new Promise<File>((resolve, reject) => canvas.toBlob(blob => {
    canvas.width = canvas.height = 0
    if (blob) resolve(new File([blob], 'scatto-' + Date.now() + '.jpg', { type: blob.type }))
    else reject(new Error('Scatto non riuscito. Riprova.'))
  }, 'image/jpeg', .94))
}

async function cameraStream(alternative: string) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Fotocamera non disponibile. Apri il sito in HTTPS' + alternative)
  const sensor = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> }
  void sensor?.requestPermission?.().catch(() => {})
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1440 } }, audio: false,
  }).catch(() => { throw new Error('Non posso aprire la fotocamera. Controlla i permessi' + alternative) })
}

export async function openCamera({ startGps, stopGps, draft, save }: CameraSession) {
  const dialog = document.querySelector<HTMLDialogElement>('#camera')!
  const video = document.querySelector<HTMLVideoElement>('#finder')!
  const shutter = document.querySelector<HTMLButtonElement>('#shutter')!
  const stop = document.getElementById('stop-camera')!
  const counter = document.getElementById('camera-count')!
  const preview = document.querySelector<HTMLImageElement>('#camera-preview')!
  const tip = document.getElementById('camera-tip')!
  const advice = tip.textContent
  const sensors = new AbortController()
  const { signal } = sensors
  let stream: MediaStream | undefined
  const session = crypto.randomUUID()
  let angles: { pitch?: number; direction: number | null } = { direction: null }
  let absolute = false
  let saving: Promise<void> | undefined
  let notice: string | undefined
  let playing = false
  let gps: Fix | undefined, expiry: number | undefined
  const remaining = (fix: Fix) => fix.timestamp + 12_000 - Date.now()

  function updateShutter() {
    if (!playing || saving || signal.aborted) return
    shutter.disabled = !gps
    tip.textContent = gps ? notice || advice : 'In attesa del GPS. Se la posizione non arriva, prova all’aperto.'
    if (gps) shutter.focus()
  }

  function trackPosition(denied: () => void) {
    gps = undefined
    updateShutter()
    startGps(fix => {
      if (signal.aborted || !(remaining(fix) > 0)) return
      const waiting = !gps
      gps = fix
      if (waiting) updateShutter()
      // A stationary phone may stop reporting changes. Request a fresh reading when the last one expires.
      clearTimeout(expiry)
      expiry = window.setTimeout(() => trackPosition(denied), remaining(fix))
    }, denied)
  }

  function showDraft() {
    const { count, checkOnly, preview: url } = draft()
    counter.textContent = (checkOnly ? 'Verifica privata · ' : '') + count + ' foto in bozza'
    preview.hidden = !url
    if (url) preview.src = url
    stop.textContent = count ? 'Fine' : 'Annulla'
    return count
  }

  function orient(event: Event) {
    const e = event as DeviceOrientationEvent & { webkitCompassHeading?: number }
    if (!e.absolute && absolute) return
    const compass = e.webkitCompassHeading
    absolute = e.absolute
    angles = cameraAngles(e.alpha, e.beta, e.gamma, absolute, compass !== undefined && compass >= 0 ? compass : undefined)
  }

  async function shoot(position: Fix, finish: () => void) {
    shutter.disabled = true
    stop.textContent = 'Fine'
    tip.textContent = 'Salvataggio…'
    try {
      const { pitch, direction } = angles
      const warning = sample(video) || (pitch !== undefined && Math.abs(pitch) > 60 ? 'Controlla l’inquadratura.' : undefined)
      const settings = stream?.getVideoTracks()[0]?.getSettings?.() as { zoom?: number } | undefined
      const zoom = settings?.zoom
      const lensKey = zoom && zoom > 0 ? [session, zoom, Math.min(video.videoWidth, video.videoHeight), Math.max(video.videoWidth, video.videoHeight)].join('/') : undefined
      await save({ instant: new Date().toISOString(), fix: position, pitch, direction, lensKey, file: await still(video) })
      notice = warning
    } catch (error) {
      notice = error instanceof Error ? error.message : 'Scatto non riuscito. Riprova.'
    }
    if (signal.aborted) return
    if (showDraft() >= maxShots) {
      notice = 'Limite di ' + maxShots + ' foto per bozza raggiunto.'
      return finish()
    }
  }

  try {
    const alternative = draft().checkOnly ? '.' : ' o usa la galleria.'
    stream = await cameraStream(alternative)
    const track = stream.getVideoTracks()[0]
    const zoom = (track.getCapabilities?.() as { zoom?: { min: number; max: number } })?.zoom
    if (zoom && zoom.min <= 1 && zoom.max >= 1) {
      await track.applyConstraints({ advanced: [{ zoom: 1 } as MediaTrackConstraintSet] }).catch(() => {})
    }
    if (document.hidden || track.readyState === 'ended') return
    video.srcObject = stream
    await new Promise<void>((resolve, reject) => {
      const finish = () => resolve()
      window.addEventListener('deviceorientation', orient, { signal })
      window.addEventListener('deviceorientationabsolute', orient, { signal })
      window.addEventListener('pagehide', finish, { signal })
      document.addEventListener('visibilitychange', () => { if (document.hidden) finish() }, { signal })
      track.addEventListener('ended', finish, { signal })
      dialog.addEventListener('cancel', finish, { signal })
      stop.addEventListener('click', finish, { signal })
      shutter.addEventListener('click', () => {
        if (shutter.disabled) return
        if (!gps || remaining(gps) <= 0) return
        saving = shoot(gps, finish).finally(() => {
          saving = undefined
          updateShutter()
        })
      }, { signal })
      showDraft()
      shutter.disabled = true
      dialog.showModal()
      trackPosition(finish)
      video.play().then(() => {
        if (document.hidden) return finish()
        if (signal.aborted) return
        playing = true
        updateShutter()
      }, () => reject(new Error('Video non disponibile. Riprova' + alternative)))
    })
  } finally {
    clearTimeout(expiry)
    sensors.abort()
    stream?.getTracks().forEach(track => track.stop())
    stopGps()
    video.srcObject = null
    dialog.close()
    preview.removeAttribute('src')
    tip.textContent = advice
  }
  // Fine can arrive between drawing the frame and committing it to the draft.
  await saving
  return notice
}
