export type Context = {
  /** The claims of a token signed by GitHub. Rejects any other. */
  claims: (token: string) => Promise<Record<string, unknown>>
  rpc: (name: string, args: Record<string, unknown>) => Promise<unknown>
}

export const audience = 'cosenza3d-decisioni'
const maxBody = 4_000_000
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Only the job that decides, as it is on the main branch. The ids outlive a change of name. */
export const allowed = (claims: Record<string, unknown>) =>
  claims.repository_id === '1512743829' && claims.repository_owner_id === '7014210' && claims.ref === 'refs/heads/main' &&
  claims.job_workflow_ref === 'CarloLucibello/Cosenza3d/.github/workflows/decidi.yml@refs/heads/main' &&
  ['push', 'schedule', 'workflow_dispatch'].includes(claims.event_name as string)

const isDecision = (value: unknown) => isObject(value) && typeof value.foto === 'string' && uuid.test(value.foto) && typeof value.metodo === 'string' &&
  Array.isArray(value.soggetti) && value.soggetti.length <= 40 && value.soggetti.every(isObject) && isObject(value.p)

/** Gives the position and the direction of each shot, without its author, to the job that decides what it shows, and saves the answer. */
export async function handle(request: Request, context: Context) {
  const reply = (status: number, body: unknown) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
  if (request.method !== 'POST') return reply(405, { errore: 'Metodo non consentito.' })
  const claims = await context.claims(request.headers.get('x-github-token') ?? '').catch(() => null)
  if (!claims || !allowed(claims)) return reply(403, { errore: 'Solo il workflow di Cosenza3d può decidere.' })
  const text = await request.text()
  if (text.length > maxBody) return reply(413, { errore: 'Troppi dati.' })
  let body: unknown
  try { body = JSON.parse(text) } catch { return reply(400, { errore: 'Dati non validi.' }) }
  if (!isObject(body)) return reply(400, { errore: 'Dati non validi.' })
  const { decisioni, accolte = [] } = body
  try {
    if (decisioni === undefined) return reply(200, { scatti: await context.rpc('scatti_da_decidere', {}) })
    if (!Array.isArray(decisioni) || !decisioni.every(isDecision) || !Array.isArray(accolte) || !accolte.every(id => typeof id === 'string' && uuid.test(id)))
      return reply(400, { errore: 'Dati non validi.' })
    return reply(200, await context.rpc('registra_decisioni', { decisioni, accolte }))
  } catch (error) {
    console.error('decisioni:', (error as { code?: unknown }).code ?? '', error instanceof Error ? error.message : 'errore del database')
    return reply(500, { errore: 'Decisioni non salvate.' })
  }
}
