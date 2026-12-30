import { cameraAngles, distance, maxShots, modes, nextShot, steps, streetStep, type Fix, type Mode } from './serie.ts'
import type { Coordinates } from './gps.ts'

export type Capture = {
  file: File
  instant: string
  pitch?: number
  direction: number | null
  fix?: Fix
  warning?: string
}
type Controls = {
  mode: Mode
  checkOnly: boolean
  count: () => number
  fix: () => Fix | undefined
  wallDistance: (p: Coordinates, direction: number | null) => number | undefined
  save: (shot: Capture) => Promise<void>
  done: () => void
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

function orientationPermissions() {
  const sensor = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> }
  void sensor?.requestPermission?.().catch(() => {})
}

export async function openCamera({ mode, checkOnly, count, fix, wallDistance, save, done }: Controls) {
  const dialog = document.querySelector<HTMLDialogElement>('#camera')!
  const video = document.querySelector<HTMLVideoElement>('#finder')!
  const tip = document.getElementById('camera-tip')!
  const shutter = document.querySelector<HTMLButtonElement>('#shutter')!
  const progress = document.querySelector<HTMLProgressElement>('#camera-progress')!
  const views = document.getElementById('angles')!
  const name = document.getElementById('camera-mode')!
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Fotocamera non disponibile. Apri il sito in HTTPS o usa la galleria.')
  orientationPermissions()
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1440 } }, audio: false,
  }).catch(() => { throw new Error('Non posso aprire la fotocamera. Controlla i permessi o usa la galleria.') })
  const track = stream.getVideoTracks()[0]
  const zoom = (track.getCapabilities?.() as { zoom?: { min: number; max: number } })?.zoom
  if (zoom && zoom.min <= 1 && zoom.max >= 1) {
    await track.applyConstraints({ advanced: [{ zoom: 1 } as MediaTrackConstraintSet] }).catch(() => {})
  }
  let angles: { pitch?: number; direction: number | null } = { direction: null }
  let absolute = false
  let last: Fix | undefined
  let lastDirection: number | null = null
  let started = 0, walked = 0, target = 2.5
  let busy = false, autoPaused = false, interval = 0
  const limit = mode === 'palazzo' ? 4 : maxShots
  const stop = document.getElementById('stop-camera')!
  const sensors = new AbortController()

  function orient(event: Event) {
    const e = event as DeviceOrientationEvent & { webkitCompassHeading?: number }
    if (!e.absolute && absolute) return
    const compass = e.webkitCompassHeading
    absolute = e.absolute
    angles = cameraAngles(e.alpha, e.beta, e.gamma, absolute, compass !== undefined && compass >= 0 ? compass : undefined)
  }
  function finish() {
    if (!dialog.open) return
    sensors.abort()
    clearInterval(interval)
    stream.getTracks().forEach(track => track.stop())
    video.srcObject = null
    dialog.close()
    if (!busy) done()
  }
  function update() {
    name.textContent = modes[mode] + (checkOnly ? ' · Verifica' : '') + ' · ' + count() + (mode === 'palazzo' ? ' / 4' : ' foto')
    views.hidden = mode !== 'palazzo'
    if (!views.hidden) Array.from(views.children).forEach((view, i) => {
      view.className = i < count() ? 'taken' : i === count() ? 'next' : ''
    })
    progress.hidden = mode !== 'strada' && mode !== 'rilievo'
    progress.max = mode === 'strada' ? 100 : limit
    progress.value = mode === 'strada' ? walked : count()
    if (mode === 'palazzo') tip.textContent = (steps[count()] ?? 'Palazzo completo') + (count() ? ' e fermati.' : ' e scatta.')
    if (mode === 'libera') tip.textContent = count() === 1 ? 'Ora dall’altro angolo?' : 'Fai entrare il tetto. Evita volti e targhe.'
    if (mode === 'rilievo') tip.textContent = 'Spostati di poco e tieni in vista lo stesso dettaglio.'
    if (mode === 'strada') tip.textContent = !started ? 'Scatta dal marciapiede opposto per iniziare.'
      : 'Circa ' + Math.round(walked) + ' m · Agli attraversamenti fermati e abbassa il telefono.'
  }
  async function capture() {
    if (busy || !dialog.open || !video.videoWidth || count() >= limit) return
    const current = fix()
    if (mode === 'strada' && current?.speed != null && current.speed > 2) {
      tip.textContent = 'Più lento. Fermati prima di riprendere.'
      return
    }
    const now = Date.now()
    const { pitch, direction } = angles
    busy = shutter.disabled = true
    try {
      const warning = sample(video) || (pitch !== undefined && Math.abs(pitch) > 60 ? 'Controlla che il palazzo sia nell’inquadratura.' : undefined)
      await save({ file: await still(video), instant: new Date(now).toISOString(), fix: current, pitch, direction, warning })
      if (last && current && current.accuracy <= 8 && distance(last, current) <= 8) walked += distance(last, current)
      if (current) target = streetStep(wallDistance(current, direction))
      last = current
      lastDirection = direction
      started = now
      autoPaused = !!warning
      update()
      if (warning) tip.textContent = warning
    } catch (error) {
      autoPaused = true
      tip.textContent = (error as Error).message
    } finally {
      busy = shutter.disabled = false
      if (!dialog.open) done()
      else if (count() >= limit || walked >= 100 || mode === 'libera') finish()
    }
  }
  function guide() {
    if (busy || autoPaused || !started || document.hidden) return
    const current = fix()
    if (mode === 'rilievo') {
      const wall = current && last && current.accuracy <= 5 && last.accuracy <= 5 && wallDistance(current, angles.direction)
      if (wall && last && current) tip.textContent = 'Sovrapposizione stimata · ' + Math.max(0, Math.round(100 * (1 - distance(last, current) / (wall * 1.36)))) + '%'
      else update()
      return
    }
    const action = nextShot(mode, last ?? null, current, Date.now() - started, target)
    if (action === 'capture' && mode === 'palazzo' && count() < 3 && lastDirection !== null && angles.direction !== null
      && Math.abs((angles.direction - lastDirection + 540) % 360 - 180) < 10) {
      tip.textContent = 'Cambia angolo tenendo il palazzo al centro.'
      return
    }
    if (action === 'fast') tip.textContent = 'Più lento. La ripresa automatica è in pausa.'
    else if (action === 'capture') void capture()
    else if (action === 'manual') tip.textContent = (mode === 'palazzo' ? steps[count()] + '. ' : '') + 'GPS impreciso, scatta a mano.'
    else update()
  }
  window.addEventListener('deviceorientation', orient, { signal: sensors.signal })
  window.addEventListener('deviceorientationabsolute', orient, { signal: sensors.signal })
  window.addEventListener('pagehide', finish, { signal: sensors.signal })
  document.addEventListener('visibilitychange', () => { if (document.hidden) finish() }, { signal: sensors.signal })
  track.onended = finish
  stop.onclick = finish
  dialog.oncancel = event => { event.preventDefault(); finish() }
  shutter.onclick = () => { void capture() }
  dialog.showModal()
  video.srcObject = stream
  update()
  shutter.disabled = true
  try {
    await video.play()
    if (!dialog.open || document.hidden) { finish(); return }
    shutter.disabled = false
    shutter.focus()
    if (mode !== 'libera') interval = window.setInterval(guide, 600)
  } catch {
    finish()
    throw new Error('Video non disponibile. Riprova o usa la galleria.')
  }
}
