import { createReader } from 'exifreader/core'
import { jpeg, png, webp, heic, avif } from 'exifreader/formats'
import { gps } from 'exifreader/groups'
import { DateTimeOriginal, GPSImgDirection, GPSImgDirectionRef } from 'exifreader/tags/exif'

export type Coordinates = { latitude: number, longitude: number }
export type North = 'T' | 'M' | ''

export type PreparedPhoto = {
  original: File
  extension: string
  review: Blob
  width: number
  height: number
  date: string
  direction: number | null
  north: North
  gps: Coordinates | null
}

const reader = createReader({
  formats: [jpeg, png, webp, heic, avif], groups: [gps],
  tags: [DateTimeOriginal, GPSImgDirection, GPSImgDirectionRef],
})
const formatError = 'Scegli una foto JPEG, PNG, WebP, HEIC o AVIF leggibile dal browser.'
const maxBytes = 30_000_000
const maxSide = 4096

function captureDate(value: string) {
  const date = /^\d{4}:\d{2}:\d{2}(?=\s|$)/.exec(value)?.[0].replaceAll(':', '-') ?? ''
  const parsed = new Date(date + 'T00:00:00Z')
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : ''
}

function coordinates(latitude?: number, longitude?: number): Coordinates | null {
  if (latitude === undefined || longitude === undefined || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null
  return { latitude, longitude }
}

async function reviewCopy(file: File, format: string) {
  const bitmapUrl = URL.createObjectURL(new Blob([file], { type: 'image/' + format }))
  const image = new Image()
  try {
    image.src = bitmapUrl
    await image.decode()
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d', { alpha: false })!
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    // Encoding pixels anew removes the original EXIF, XMP and embedded thumbnails.
    const review = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
      if (blob?.type === 'image/jpeg') resolve(blob)
      else reject(new Error('Impossibile preparare la copia della foto.'))
    }, 'image/jpeg', .9))
    return { review, width: canvas.width, height: canvas.height }
  } finally {
    URL.revokeObjectURL(bitmapUrl)
  }
}

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  if (!file.size || file.size > maxBytes) throw new Error('Scegli una foto non vuota di massimo 30 MB.')
  let tags
  try {
    tags = await reader.load(file)
  } catch {
    throw new Error(formatError)
  }
  const format = tags.file?.FileType?.value
  if (!format || !['jpeg', 'png', 'webp', 'heic', 'avif'].includes(format)) throw new Error(formatError)
  const rational = tags.exif?.GPSImgDirection?.value
  const angle = rational ? rational[0] / rational[1] : NaN
  const ref = tags.exif?.GPSImgDirectionRef?.value[0]
  let copy
  try {
    copy = await reviewCopy(file, format)
  } catch {
    throw new Error(formatError)
  }
  return {
    ...copy, original: file, extension: format === 'jpeg' ? 'jpg' : format,
    date: captureDate(tags.exif?.DateTimeOriginal?.value[0] ?? ''),
    direction: angle >= 0 && angle <= 360 ? Math.round(angle * 10) % 3600 / 10 : null,
    north: ref === 'M' || ref === 'T' ? ref : '',
    gps: coordinates(tags.gps?.Latitude, tags.gps?.Longitude),
  }
}
