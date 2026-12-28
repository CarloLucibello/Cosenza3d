import type { Session, SupabaseClient } from '@supabase/supabase-js'

const api = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '')
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
export const collectionEnabled = Boolean(api && key?.startsWith('sb_publishable_'))
const providers = (import.meta.env.VITE_SUPABASE_PROVIDERS ?? '').split(',').map((name: string) => name.trim())
export const enabledProviders = (['google', 'facebook'] as const).filter(name => providers.includes(name))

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

export type Profile = { nome: string; link: string | null }

export async function readProfile(client: SupabaseClient, user: string): Promise<Profile | null> {
  const { data, error } = await client.from('profili').select('nome, link').eq('id', user).maybeSingle()
  if (error) throw error
  return data
}

export async function postContribution<T>(body: object, session: Session | null,
  route: '' | '/conferma' | '/revisione' | '/rilievo' | `/rilievo/${'stato' | 'carica' | 'conferma'}` = '',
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
    const fallback = route === '/revisione' ? 'Impossibile aprire la foto. Riprova tra poco.' : 'Invio non riuscito. Riprova tra poco.'
    throw new Error(typeof data?.errore === 'string' ? data.errore : fallback)
  }
  return data
}
