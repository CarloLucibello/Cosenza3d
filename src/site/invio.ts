import type { Session } from '@supabase/supabase-js'
import { single, type PreparedPhoto } from './foto.ts'
import { postContribution, RequestError } from './raccolta.ts'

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
  const response = await fetch(target.url, {
    method: 'PUT', body: file, headers: { 'content-type': target.tipo },
    credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(300_000),
  }).catch(() => null)
  if (!response?.ok) throw new RequestError('Caricamento della foto interrotto. Riprova tra poco.', response?.status ?? 0)
}

async function uploadPhoto(targets: PhotoUploads, photo: PreparedPhoto, uploaded: Set<keyof PhotoUploads>) {
  const files = (['originale', 'revisione'] as const).map(async part => {
    const target = targets[part]
    if (!target || uploaded.has(part)) return
    await upload(target, part === 'originale' ? photo.original : photo.review)
    uploaded.add(part)
  })
  const failed = (await Promise.allSettled(files)).find(file => file.status === 'rejected')
  if (failed) throw failed.reason
}

// A suspended tab may report the broken connection only after it becomes visible again.
async function retryOnReturn<T>(send: () => Promise<T>) {
  let hidden = document.hidden
  const changed = () => { hidden ||= document.hidden }
  document.addEventListener('visibilitychange', changed)
  try {
    return await send()
  } catch (error) {
    if (!hidden || !(error instanceof RequestError) || ![0, 403, 408, 504].includes(error.status)) throw error
    if (document.hidden) await new Promise(resolve => document.addEventListener('visibilitychange', resolve, { once: true }))
    return send()
  } finally {
    document.removeEventListener('visibilitychange', changed)
  }
}

export async function sendSurvey(
  payload: { id: string; foto: { id: string; ruolo: string }[] },
  photos: Map<string, PreparedPhoto>, session: () => Session,
  progress: (confirmed: number) => void,
) {
  let confirmed = -1
  let receipt: SurveyResult | undefined
  function record(result: SurveyResult) {
    session()
    if (result.foto.length !== payload.foto.length || result.foto.some((shot, i) =>
      shot.id !== payload.foto[i].id || shot.ruolo !== payload.foto[i].ruolo)) {
      throw new Error('Il servizio ha una sequenza diversa da questa bozza. Consulta lo storico dell’account.')
    }
    // Each reply covers the whole series. An older snapshot can arrive last.
    const count = result.foto.filter(shot => shot.caricata_il).length
    if (count > confirmed) {
      confirmed = count
      progress(count)
    }
    if (count === result.foto.length && result.stato !== 'in_attesa' && result.codice) receipt = result
    return result
  }
  const initial = record(await retryOnReturn(() => postContribution<SurveyResult>(payload, session(), '/rilievo')))
  const pending = initial.foto.filter(shot => !shot.caricata_il)
  function send(id: string) {
    const key = { id: payload.id, foto_id: id }
    const uploaded = new Set<keyof PhotoUploads>()
    return retryOnReturn(async () => {
      const request = record(await postContribution<SurveyResult>(key, session(), '/rilievo/carica'))
      if (!request.caricamenti) return
      await uploadPhoto(request.caricamenti, photos.get(id)!, uploaded)
      record(await postContribution<SurveyResult>(key, session(), '/rilievo/conferma'))
    })
  }
  const queue = pending.values()
  let failure: unknown
  async function worker() {
    try {
      for (const shot of queue) {
        if (failure) return
        await send(shot.id)
      }
    } catch (error) { failure ??= error }
  }
  // Gallery shots send two files at once. Finish transfers in flight before allowing a manual retry.
  const limit = pending.some(shot => !single(photos.get(shot.id)!)) ? 2 : 3
  await Promise.all(Array.from({ length: Math.min(limit, pending.length) }, worker))
  if (failure) throw failure
  if (!receipt) throw new Error('L’invio è incompleto. Riprendilo per caricare le foto mancanti.')
  return receipt
}
