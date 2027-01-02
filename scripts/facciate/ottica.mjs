import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import ExifReader from 'exifreader'
import { fieldOfView, lensFromExif } from '../../src/site/ottica.ts'

export function otticaFoto(file, [w, h]) {
  let exif
  try {
    exif = ExifReader.load(readFileSync(file), { expanded: true, includeTags: { exif: ['FocalLengthIn35mmFilm', 'Model', 'LensModel',
      'FocalLength', 'DigitalZoomRatio', 'PixelXDimension', 'PixelYDimension'] } }).exif
  } catch {
    return
  }
  const lens = lensFromExif(exif, w, h)
  if (!lens) return
  const gruppo = lens.key && createHash('sha256').update(lens.key).digest('hex').slice(0, 16)
  return { ...fieldOfView(lens.equivalent, w, h), ...gruppo && { gruppo } }
}

export function otticaScatto(f, serie) {
  const prior = fieldOfView(f.focale_35, f.larghezza, f.altezza)
  const g = f.gruppo_ottico
  if (!serie || !Number.isInteger(g) || g < 1 || g > 60) return prior
  return { ...prior, gruppo: [serie, g, Math.min(f.larghezza, f.altezza), Math.max(f.larghezza, f.altezza)].join('/') }
}
