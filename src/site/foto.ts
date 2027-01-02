import { createReader } from 'exifreader/core'
import { jpeg, png, webp, heic, avif } from 'exifreader/formats'
import { gps } from 'exifreader/groups'
import { DateTimeOriginal, GPSImgDirection, GPSImgDirectionRef, OffsetTimeOriginal, FocalLength, FocalLengthIn35mmFilm,
  DigitalZoomRatio, Model, LensModel, PixelXDimension, PixelYDimension } from 'exifreader/tags/exif'
import { coordinates, type Coordinates } from './gps.ts'
import { lensFromExif, type Lens } from './ottica.ts'

export type North = 'T' | 'M' | ''

export type PreparedPhoto = {
  original: File
  extension: string
  review: Blob
  preview?: Blob
  width: number
  height: number
  date: string
  localTime?: string
  instant?: string
  direction: number | null
  north: North
  gps: Coordinates | null
  lens?: Lens
}

// A live shot is one file, already free of metadata: its review copy is the original itself.
export const single = (photo: PreparedPhoto) => photo.review === photo.original

const reader = createReader({
  formats: [jpeg, png, webp, heic, avif], groups: [gps],
  tags: [DateTimeOriginal, OffsetTimeOriginal, GPSImgDirection, GPSImgDirectionRef,
    FocalLength, FocalLengthIn35mmFilm, DigitalZoomRatio, Model, LensModel, PixelXDimension, PixelYDimension],
})
const formatError = 'Scegli una foto JPEG, PNG, WebP, HEIC o AVIF leggibile dal browser.'
const maxBytes = 30_000_000
const maxSide = 4096

function captureDate(value: string) {
  const date = /^\d{4}:\d{2}:\d{2}(?=\s|$)/.exec(value)?.[0].replaceAll(':', '-') ?? ''
  const parsed = new Date(date + 'T00:00:00Z')
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : ''
}

async function reviewCopy(file: File, format: string, previewSide?: number, reencode = true) {
  const bitmapUrl = URL.createObjectURL(new Blob([file], { type: 'image/' + format }))
  const image = new Image()
  try {
    image.src = bitmapUrl
    await image.decode()
    const canvas = document.createElement('canvas')
    const side = Math.max(image.naturalWidth, image.naturalHeight)
    function encode(limit: number) {
      const scale = Math.min(1, limit / side)
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d', { alpha: false })!
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      // Encoding pixels anew removes the original EXIF, XMP and embedded thumbnails.
      return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
        if (blob?.type === 'image/jpeg') resolve(blob)
        else reject(new Error('Impossibile preparare la copia della foto.'))
      }, 'image/jpeg', .9))
    }
    const review = reencode ? await encode(maxSide) : file
    const { width, height } = reencode ? canvas : { width: image.naturalWidth, height: image.naturalHeight }
    const preview = previewSide && side > previewSide ? await encode(previewSide) : undefined
    canvas.width = canvas.height = 0
    return { review, width, height, preview, originalWidth: image.naturalWidth, originalHeight: image.naturalHeight }
  } finally {
    URL.revokeObjectURL(bitmapUrl)
  }
}

export async function preparePhoto(file: File, originalBytes: ArrayBuffer, previewSide?: number, live = false): Promise<PreparedPhoto> {
  if (!file.size || file.size > maxBytes) throw new Error('Scegli una foto non vuota di massimo 30 MB.')
  if (live) {
    const copy = await reviewCopy(file, 'jpeg', previewSide, false).catch(() => { throw new Error(formatError) })
    return { review: file, width: copy.width, height: copy.height, preview: copy.preview,
      original: file, extension: 'jpg', date: '', direction: null, north: '', gps: null }
  }
  let tags
  try {
    tags = await reader.load(originalBytes)
  } catch {
    throw new Error(formatError)
  }
  const format = tags.file?.FileType?.value
  if (!format || !['jpeg', 'png', 'webp', 'heic', 'avif'].includes(format)) throw new Error(formatError)
  const position = coordinates(tags.gps?.Latitude, tags.gps?.Longitude)
  if (!position) throw new Error('Mancano le coordinate GPS. Scegli gli originali con la posizione salvata.')
  const rational = tags.exif?.GPSImgDirection?.value
  const angle = rational ? rational[0] / rational[1] : NaN
  const ref = tags.exif?.GPSImgDirectionRef?.value[0]
  let copy
  try {
    copy = await reviewCopy(file, format, previewSide)
  } catch {
    throw new Error(formatError)
  }
  const taken = tags.exif?.DateTimeOriginal?.value[0] ?? ''
  const date = captureDate(taken)
  const time = /^\d{4}:\d\d:\d\d ([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(taken) ? taken.slice(11) : ''
  const localTime = date && time ? date + 'T' + time : undefined
  const offset = tags.exif?.OffsetTimeOriginal?.value[0] ?? ''
  const stamp = localTime && /^[+-](0\d|1[0-4]):[0-5]\d$/.test(offset) ? Date.parse(localTime + offset) : NaN
  const { originalWidth, originalHeight, ...prepared } = copy
  return {
    ...prepared, original: file, extension: format === 'jpeg' ? 'jpg' : format,
    lens: lensFromExif(tags.exif, originalWidth, originalHeight),
    date, localTime, instant: Number.isFinite(stamp) ? new Date(stamp).toISOString() : undefined,
    direction: angle >= 0 && angle <= 360 ? Math.round(angle * 10) % 3600 / 10 : null,
    north: ref === 'M' || ref === 'T' ? ref : '',
    gps: position,
  }
}
