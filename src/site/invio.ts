import type { Session } from '@supabase/supabase-js'
import type { PhotoContribution } from './allegato.ts'
import type { PreparedPhoto } from './foto.ts'
import { postContribution } from './raccolta.ts'

export function photoFields({ photo, date, direction, north, location, credit }: PhotoContribution, defaultCredit: string) {
  return {
    formato: photo.extension, byte_originale: photo.original.size, byte_revisione: photo.review.size,
    larghezza: photo.width, altezza: photo.height, scattata_il: date, direzione: direction,
    nord: direction === null ? undefined : north,
    latitudine: location?.latitude, longitudine: location?.longitude,
    gps_origine: location?.source, gps_precisione: location?.accuracy,
    credito: credit || defaultCredit, consenso: '2026-12-27',
  }
}

type Upload = { url: string; tipo: string }
type Response = { codice: string; stato: string; caricamenti?: { originale: Upload; revisione: Upload } }

async function upload(target: Upload, file: Blob) {
  try {
    const response = await fetch(target.url, {
      method: 'PUT', body: file, headers: { 'content-type': target.tipo },
      credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(300_000),
    })
    if (response.ok) return
  } catch {
    // Keep the draft and request fresh upload URLs on the next attempt.
  }
  throw new Error('Caricamento della foto interrotto. Riprova tra poco.')
}

export async function sendReport(id: string, payload: object, photo: PreparedPhoto | undefined, session: Session | null, progress: (text: string) => void) {
  let result = await postContribution<Response>({ ...payload, id }, session)
  if (result.stato === 'in_attesa') {
    if (!result.caricamenti || !photo) throw new Error('La scheda è incompleta. Riprova.')
    progress('Caricamento dell’originale e della copia per la revisione…')
    await upload(result.caricamenti.originale, photo.original)
    await upload(result.caricamenti.revisione, photo.review)
    progress('Verifica delle foto caricate…')
    result = await postContribution<Response>({ id }, session, '/conferma')
  }
  if (!result.codice || result.stato === 'in_attesa') throw new Error('L’invio non è completo. Riprova.')
  return result.codice
}
