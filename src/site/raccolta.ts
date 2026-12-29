import type { Session, SupabaseClient } from '@supabase/supabase-js'

const api = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '')
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
export const collectionEnabled = Boolean(api && key?.startsWith('sb_publishable_'))
const providers = (import.meta.env.VITE_SUPABASE_PROVIDERS ?? '').split(',').map((name: string) => name.trim())
export const enabledProviders = (['google', 'facebook'] as const).filter(name => providers.includes(name))

export const statuses = {
  in_attesa: 'Caricamento incompleto', ricevuto: 'Ricevuto', in_revisione: 'In revisione',
  approvato: 'Approvato', respinto: 'Respinto',
}

let client: Promise<SupabaseClient> | undefined
export function collectionClient() {
  if (!collectionEnabled) throw new Error('La raccolta online non è configurata.')
  return client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(api!, key!, { auth: { flowType: 'pkce' } }))
}

export async function watchSession(update: (session: Session | null) => void) {
  const supabase = await collectionClient()
  supabase.auth.onAuthStateChange((_event, session) => { setTimeout(() => update(session), 0) })
}

export type Profile = { nome: string; link: string | null; avvisi: boolean }

export async function readProfile(client: SupabaseClient, user: string): Promise<Profile | null> {
  const { data, error } = await client.from('profili').select('nome, link, avvisi').eq('id', user).maybeSingle()
  if (error) throw error
  return data
}

// Series sent before readable names carry the building id after the mode.
export function placeName(place: string | null, building?: string | null) {
  const suffix = building ? ' · ' + building : ''
  return place && suffix && place.endsWith(suffix) ? place.slice(0, -suffix.length) : place
}

export class RequestError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

const failures: Record<string, string> = {
  '/revisione': 'Impossibile aprire la foto. Riprova tra poco.',
  '/revisione/elenco': 'Impossibile caricare l’elenco. Riprova tra poco.',
  '/revisione/stato': 'Impossibile cambiare lo stato. Riprova tra poco.',
}

export async function postContribution<T>(body: object, session: Session | null,
  route: '' | '/conferma' | `/revisione${'' | '/elenco' | '/stato'}` | '/rilievo' | `/rilievo/${'stato' | 'carica' | 'conferma'}` = '',
  signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = { apikey: key!, 'content-type': 'application/json' }
  if (session) headers.authorization = 'Bearer ' + session.access_token
  const timeout = AbortSignal.timeout(30_000)
  const response = await fetch(api + '/functions/v1/contributi' + route, {
    method: 'POST', headers, body: JSON.stringify(body), signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  }).catch(() => {
    throw new Error('Impossibile contattare il servizio di raccolta. Riprova tra poco.')
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    throw new RequestError(typeof data?.errore === 'string' ? data.errore : failures[route] ?? 'Invio non riuscito. Riprova tra poco.', response.status)
  }
  return data
}
