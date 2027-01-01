import type { Session } from '@supabase/supabase-js'
import type { PreparedPhoto } from './foto.ts'
import { preparedPhotoFields, sendSurvey } from './invio.ts'
import { collectionClient, readProfile } from './raccolta.ts'
import { consentFor, shotMetadata, type Collection, type Series } from './serie.ts'

export async function creditName(user: string, proposed: string, create = false) {
  const client = await collectionClient()
  const profile = await readProfile(client, user)
  if (profile) return profile.nome
  const nome = proposed || 'Cosenza · ' + crypto.randomUUID().slice(0, 6).toUpperCase()
  if (create) {
    const { error } = await client.from('profili').insert({ nome })
    if (error?.code === '23505') return (await readProfile(client, user))!.nome
    if (error) throw new Error('Impossibile salvare il profilo. Riprova.')
  }
  return nome
}

export async function acceptedTerms(user: string): Promise<string[]> {
  const client = await collectionClient()
  const { data } = await client.from('accettazioni').select('versione').eq('utente', user)
  return data?.map(row => row.versione) ?? []
}

export async function acceptTerms(versione: string) {
  const client = await collectionClient()
  const { error } = await client.from('accettazioni').insert({ versione })
  return !error || error.code === '23505'
}

function metadata(group: Series) {
  return {
    id: group.id, modo: group.mode, edificio: group.building, misure: group.measures || undefined,
    solo_verifica: group.checkOnly,
  }
}

export async function sendCollection(
  draft: Collection, photos: Map<string, PreparedPhoto>, session: () => Session,
  progress: (confirmed: number) => void, where: (series: Series) => { riferimento?: string; luogo: string },
) {
  const codes: string[] = []
  let previous = 0
  for (const group of draft.groups) {
    const payload = {
      ...metadata(group), ...where(group), credito: draft.credit, consenso: consentFor(draft),
      foto: shotMetadata(group, photos).map(shot => ({ ...shot, ...preparedPhotoFields(photos.get(shot.id)!) })),
    }
    const result = await sendSurvey(payload, photos, session, count => progress(previous + count))
    codes.push(result.codice)
    previous += group.shots.length
  }
  return codes
}

export async function downloadCollection(groups: Series[], photos: Map<string, PreparedPhoto>) {
  const { zipSeries } = await import('./zip-serie.ts')
  const shots = new Map(groups.flatMap(group => shotMetadata(group, photos).map(shot => [shot.id, shot] as const)))
  await zipSeries(groups.map(group => ({
    ...metadata(group), scatti: group.shots.map(s => s.id),
  })), async id => ({ photo: shots.get(id)!, blob: photos.get(id)!.review }))
}
