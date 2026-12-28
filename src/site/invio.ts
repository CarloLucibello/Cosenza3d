import type { Session } from '@supabase/supabase-js'
import type { PhotoContribution } from './allegato.ts'
import type { PreparedPhoto } from './foto.ts'
import { postContribution } from './raccolta.ts'

export function photoFields({ photo, date, direction, north, location, credit }: PhotoContribution, defaultCredit: string) {
  return {
    ...preparedPhotoFields(photo), scattata_il: date, direzione: direction,
    nord: direction === null ? undefined : north,
    latitudine: location?.latitude, longitudine: location?.longitude,
    gps_origine: location?.source, gps_precisione: location?.accuracy,
    credito: credit || defaultCredit, consenso: '2026-12-27',
  }
}

export function preparedPhotoFields(photo: PreparedPhoto) {
  return {
    formato: photo.extension, byte_originale: photo.original.size, byte_revisione: photo.review.size,
    larghezza: photo.width, altezza: photo.height,
  }
}

type Upload = { url: string; tipo: string }
export type PhotoUploads = { originale: Upload; revisione: Upload }
export type SurveyResult = {
  codice: string
  stato: string
  foto: { id: string; ordine: number; ruolo: string; caricata_il: string | null }[]
  caricamenti?: PhotoUploads
}
type Response = { codice: string; stato: string; caricamenti?: PhotoUploads }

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

export async function uploadPhoto(targets: PhotoUploads, photo: PreparedPhoto, check?: () => void) {
  check?.()
  await upload(targets.originale, photo.original)
  check?.()
  await upload(targets.revisione, photo.review)
}

export async function sendSurvey(
  payload: { id: string; foto: { id: string; ruolo: string }[] },
  photos: Map<string, PreparedPhoto>, session: () => Session,
  update: (result: SurveyResult) => void, loading: (index: number) => void,
) {
  function progress(result: SurveyResult) {
    session()
    if (result.foto.length !== payload.foto.length || result.foto.some((shot, i) =>
      shot.id !== payload.foto[i].id || shot.ruolo !== payload.foto[i].ruolo)) {
      throw new Error('Il servizio ha una sequenza diversa da questa bozza. Consulta lo storico dell’account.')
    }
    update(result)
    return result
  }
  let result = progress(await postContribution<SurveyResult>(payload, session(), '/rilievo'))
  for (const [index, shot] of payload.foto.entries()) {
    if (result.foto[index].caricata_il) continue
    loading(index)
    const key = { id: payload.id, foto_id: shot.id }
    const request = await postContribution<SurveyResult>(key, session(), '/rilievo/carica')
    if (request.caricamenti) {
      await uploadPhoto(request.caricamenti, photos.get(shot.id)!, session)
      result = progress(await postContribution<SurveyResult>(key, session(), '/rilievo/conferma'))
    } else result = progress(request)
  }
  if (result.stato === 'in_attesa' || result.foto.some(shot => !shot.caricata_il) || !result.codice) {
    throw new Error('L’invio è incompleto. Riprendilo per caricare le foto mancanti.')
  }
  return result
}

export async function sendReport(id: string, payload: object, photo: PreparedPhoto | undefined, session: Session | null, progress: (text: string) => void) {
  let result = await postContribution<Response>({ ...payload, id }, session)
  if (result.stato === 'in_attesa') {
    if (!result.caricamenti || !photo) throw new Error('La scheda è incompleta. Riprova.')
    progress('Caricamento dell’originale e della copia per la revisione…')
    await uploadPhoto(result.caricamenti, photo)
    progress('Verifica delle foto caricate…')
    result = await postContribution<Response>({ id }, session, '/conferma')
  }
  if (!result.codice || result.stato === 'in_attesa') throw new Error('L’invio non è completo. Riprova.')
  return result.codice
}
