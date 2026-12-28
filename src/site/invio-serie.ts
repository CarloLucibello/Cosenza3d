import type { Session } from '@supabase/supabase-js'
import type { PreparedPhoto } from './foto.ts'
import { preparedPhotoFields, sendSurvey } from './invio.ts'
import { collectionClient, readProfile } from './raccolta.ts'
import { modes, shotMetadata, type Collection, type Series } from './serie.ts'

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

function metadata(group: Series, photos: Map<string, PreparedPhoto>) {
  return {
    id: group.id, modo: group.mode, edificio: group.building, misure: group.measures || undefined,
    foto: shotMetadata(group, photos),
  }
}

export async function sendCollection(
  draft: Collection, photos: Map<string, PreparedPhoto>, session: () => Session,
  progress: (text: string) => void,
) {
  const codes: string[] = []
  for (const [i, group] of draft.groups.entries()) {
    const data = metadata(group, photos)
    const payload = {
      ...data, credito: draft.credit, consenso: '2026-12-28-serie',
      luogo: 'Cosenza · ' + modes[group.mode] + (group.building ? ' · ' + group.building : ''),
      foto: data.foto.map(shot => ({ ...shot, ...preparedPhotoFields(photos.get(shot.id)!) })),
    }
    const result = await sendSurvey(payload, photos, session, () => {}, index => {
      progress('Serie ' + (i + 1) + ' di ' + draft.groups.length + ' · Caricamento foto ' + (index + 1) + ' di ' + group.shots.length + '…')
    })
    codes.push(result.codice)
  }
  return codes
}

export async function downloadCollection(groups: Series[], photos: Map<string, PreparedPhoto>) {
  const { zipSeries } = await import('./zip-serie.ts')
  const shots = new Map(groups.flatMap(group => shotMetadata(group, photos).map(shot => [shot.id, shot] as const)))
  await zipSeries(groups.map(group => ({
    id: group.id, modo: group.mode, edificio: group.building, misure: group.measures, scatti: group.shots.map(s => s.id),
  })), async id => ({ photo: shots.get(id)!, blob: photos.get(id)!.review }))
}
