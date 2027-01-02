import type { ExpandedTags } from 'exifreader'

export type Lens = { equivalent?: number; key?: string }

export function lensFromExif(exif: ExpandedTags['exif'], width: number, height: number): Lens | undefined {
  if (!exif) return
  const w = exif.PixelXDimension?.value, h = exif.PixelYDimension?.value
  if (w && h && !(w === width && h === height || w === height && h === width)) return
  const mm = exif.FocalLengthIn35mmFilm?.value
  const rational = (v?: [number, number]) => v && v[1] > 0 ? v[0] / v[1] : undefined
  const zoom = rational(exif.DigitalZoomRatio?.value)
  // With digital zoom the equivalent can describe either the lens or the crop.
  const equivalent = mm && Number.isInteger(mm) && mm >= 11 && mm <= 200 && !(zoom && zoom !== 1) ? mm : undefined
  const model = exif.Model?.value[0]?.trim?.(), lens = exif.LensModel?.value[0]?.trim?.()
  const physical = rational(exif.FocalLength?.value)
  const key = model && lens && physical && physical > 0 && (equivalent || zoom)
    ? JSON.stringify([model, lens, physical, mm, zoom, Math.min(width, height), Math.max(width, height)]) : undefined
  if (key || equivalent) return { equivalent, key }
}

export function fieldOfView(mm: number, width: number, height: number) {
  if (!Number.isInteger(mm) || mm < 11 || mm > 200 || !(width > 0 && height > 0)) return
  const fov = 360 / Math.PI * Math.atan(Math.hypot(36, 24) * height / (2 * mm * Math.hypot(width, height)))
  return { fov, scarto: Math.max(1, fov * .06) }
}
