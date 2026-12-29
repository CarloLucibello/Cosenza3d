import type { Session } from '@supabase/supabase-js'
import { single, type PreparedPhoto } from './foto.ts'
import { postContribution } from './raccolta.ts'

export function preparedPhotoFields(photo: PreparedPhoto) {
  return {
    formato: photo.extension, byte_originale: photo.original.size, byte_revisione: single(photo) ? undefined : photo.review.size,
    larghezza: photo.width, altezza: photo.height,
  }
}

type Upload = { url: string; tipo: string }
export type PhotoUploads = { originale: Upload; revisione?: Upload }
export type SurveyResult = {
  codice: string
  stato: string
  foto: { id: string; ordine: number; ruolo: string; caricata_il: string | null }[]
  caricamenti?: PhotoUploads
}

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
  if (!targets.revisione) return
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
