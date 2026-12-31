import { cameraAngles, type Fix } from './serie.ts'

export type Capture = {
  file: File
  instant: string
  pitch?: number
  direction: number | null
  fix?: Fix
  warning?: string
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

export async function openCamera(count: number, checkOnly: boolean, fix: () => Fix | undefined): Promise<Capture | undefined> {
  const dialog = document.querySelector<HTMLDialogElement>('#camera')!
  const video = document.querySelector<HTMLVideoElement>('#finder')!
  const shutter = document.querySelector<HTMLButtonElement>('#shutter')!
  document.getElementById('camera-count')!.textContent = (checkOnly ? 'Verifica privata · ' : '') + 'Foto ' + (count + 1)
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
  const sensors = new AbortController()
  const { signal } = sensors

  function orient(event: Event) {
    const e = event as DeviceOrientationEvent & { webkitCompassHeading?: number }
    if (!e.absolute && absolute) return
    const compass = e.webkitCompassHeading
    absolute = e.absolute
    angles = cameraAngles(e.alpha, e.beta, e.gamma, absolute, compass !== undefined && compass >= 0 ? compass : undefined)
  }

  try {
    const taken = await new Promise<boolean>((resolve, reject) => {
      const cancel = () => resolve(false)
      window.addEventListener('deviceorientation', orient, { signal })
      window.addEventListener('deviceorientationabsolute', orient, { signal })
      window.addEventListener('pagehide', cancel, { signal })
      document.addEventListener('visibilitychange', () => { if (document.hidden) cancel() }, { signal })
      track.onended = cancel
      dialog.oncancel = cancel
      document.getElementById('stop-camera')!.onclick = cancel
      shutter.disabled = true
      shutter.onclick = () => resolve(true)
      dialog.showModal()
      video.srcObject = stream
      video.play().then(() => {
        if (document.hidden) return cancel()
        if (signal.aborted) return
        shutter.disabled = false
        shutter.focus()
      }, () => reject(new Error('Video non disponibile. Riprova o usa la galleria.')))
    })
    if (!taken) return
    const { pitch, direction } = angles
    const warning = sample(video) || (pitch !== undefined && Math.abs(pitch) > 60 ? 'Controlla l’inquadratura.' : undefined)
    return { instant: new Date().toISOString(), fix: fix(), pitch, direction, warning, file: await still(video) }
  } finally {
    sensors.abort()
    stream.getTracks().forEach(track => track.stop())
    video.srcObject = null
    dialog.close()
  }
}
