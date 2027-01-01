import type { Archive } from '../contributi/archivio.ts'

/** A contribution used in the game, as listed in `public/data/contributi-usati.json`. */
export type Used = {
  codice: string, elementi: string[], novita: string, vista?: number[], a_piedi?: boolean, confronto?: false
  /** The subject on the photo map, and the numbers of the shots for each kind of view. */
  mappa?: { soggetto?: string, viste?: Partial<Record<typeof views[number], number[]>> }
}
export type Message = { to: string, subject: string, text: string, attachment: Uint8Array | null }
export type Context = {
  site: string
  archive: () => Pick<Archive, 'read' | 'remove'>
  rpc: (name: string, args: Record<string, unknown>) => Promise<unknown>
  send: (message: Message) => Promise<void>
}
type Pending = { avvisi: { contributo: string, codice: string, foto: number }[], sconosciuti: string[], senza_mappa?: string[] }

export const list = 'data/contributi-usati.json'
export const comparison = (code: string) => `confronti/${code}.jpg`
const batch = 10
const maxImage = 8_000_000
const views = ['frontale', 'scorcio', 'dettaglio', 'alto'] as const
const mapKey = /^(edificio-[a-z0-9_-]+(:\d+)?|settore-[a-z]\d+|[a-z0-9-]+_[a-z0-9_-]+)$/

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown, max: number) => typeof value === 'string' && value === value.trim() && value.length > 0 && value.length <= max

function isOnMap(value: unknown) {
  if (!isObject(value)) return false
  const { soggetto, viste = {}, ...rest } = value
  if (Object.keys(rest).length || !isObject(viste) || soggetto !== undefined && !(isText(soggetto, 140) && mapKey.test(soggetto as string))) return false
  const shots = Object.values(viste).flat()
  return Object.entries(viste).every(([kind, list]) => views.some(view => view === kind) && Array.isArray(list)) &&
    shots.every(n => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 60) && new Set(shots).size === shots.length
}

function isUsed(value: unknown): value is Used {
  if (!isObject(value)) return false
  const { codice, elementi, novita, vista, a_piedi, confronto, mappa } = value
  return typeof codice === 'string' && /^C3D-[0-9A-F]{8}$/.test(codice) && isText(novita, 600) &&
    Array.isArray(elementi) && elementi.length > 0 && elementi.length <= 10 && elementi.every(name => isText(name, 200)) &&
    (vista === undefined || Array.isArray(vista) && vista.length === 5 && vista.every(Number.isFinite)) &&
    (a_piedi === undefined || typeof a_piedi === 'boolean') && (confronto === undefined || confronto === false) &&
    (mappa === undefined || isOnMap(mappa))
}

export function readList(value: unknown): Used[] {
  if (!Array.isArray(value) || !value.every(isUsed)) throw new Error('Elenco dei contributi usati non valido')
  if (new Set(value.map(item => item.codice)).size !== value.length) throw new Error('Un contributo compare due volte nell’elenco')
  return value
}

export function write(item: Used, { name, photos, image, site }: { name: string | null, photos: number, image: boolean, site: string }) {
  const view = item.vista ? `?view=${item.vista.join(',')}${item.a_piedi ? '&piedi' : ''}` : ''
  const subject = photos ? 'Le tue foto sono nel gioco' : 'Il tuo contributo è nel gioco'
  const thanks = photos ? `grazie per ${photos === 1 ? 'la foto' : `le ${photos} foto`} del contributo ${item.codice}` : `grazie per il contributo ${item.codice}`
  const text = [
    name ? `Ciao ${name},` : 'Ciao,',
    `${thanks}. Con il tuo aiuto abbiamo potuto ${item.novita.replace(/\.$/, '')}.`,
    ...(image ? ['In allegato trovi le tue foto accanto al gioco, prima e dopo la modifica.'] : []),
    `Guarda il risultato nel gioco: ${new URL('gioca.html' + view, site)}`,
    ...(image ? ['L’allegato è solo per te: può mostrare passanti riconoscibili, quindi ti chiediamo di non pubblicarlo.'] : []),
    'Cosenza3d',
    `—\nRicevi questo messaggio perché hai inviato un contributo. Puoi disattivare gli avvisi nel tuo profilo: ${new URL('account.html', site)}`,
  ].join('\n\n')
  return { subject, text }
}

// After the text has left, a lost answer does not say whether it arrived: better no second email.
function mayHaveArrived(error: unknown) {
  const { responseCode, command } = (error ?? {}) as { responseCode?: unknown, command?: unknown }
  return !responseCode && !(typeof command === 'string' && /^(CONN|EHLO|HELO|STARTTLS|AUTH|MAIL|RCPT)/.test(command))
}

/**
 * Reads the public list and tells the authors. Whoever calls it has no say in what is sent or to whom,
 * and the answer holds only codes.
 */
export async function handle(request: Request, context: Context) {
  const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
  if (request.method !== 'POST') return reply(405, { errore: 'Metodo non consentito.' })
  try {
    const response = await fetch(new URL(`${list}?t=${Date.now()}`, context.site), { signal: AbortSignal.timeout(15_000) })
    if (!response.ok) throw new Error('Elenco dei contributi usati: ' + response.status)
    const items = readList(await response.json())
    const { avvisi, sconosciuti, senza_mappa = [] } = await context.rpc('registra_usi', { voci: items }) as Pending
    const inviati: string[] = [], senza_confronto: string[] = [], non_riusciti: string[] = []
    for (const { contributo, codice, foto } of avvisi.slice(0, batch)) {
      const item = items.find(used => used.codice === codice)!
      const wanted = item.confronto !== false && foto > 0
      const attachment = wanted ? await context.archive().read(comparison(codice), maxImage) : null
      if (wanted && !attachment) { senza_confronto.push(codice); continue }
      const author = await context.rpc('prendi_avviso', { contributo }) as { email: string, nome: string | null } | null
      if (!author) continue
      try {
        await context.send({ to: author.email, attachment, ...write(item, { name: author.nome, photos: foto, image: Boolean(attachment), site: context.site }) })
      } catch (error) {
        const { code, responseCode } = (error ?? {}) as { code?: unknown, responseCode?: unknown }
        console.error('avvisi:', codice, code ?? '', responseCode ?? '')
        if (!mayHaveArrived(error)) await context.rpc('chiudi_avviso', { contributo, riuscito: false })
        non_riusciti.push(codice)
        continue
      }
      await context.rpc('chiudi_avviso', { contributo, riuscito: true })
      inviati.push(codice)
      // The comparison is only needed for the email.
      if (attachment) await context.archive().remove(comparison(codice)).catch(() => console.error('avvisi:', codice, 'confronto non cancellato'))
    }
    return reply(200, { inviati, senza_confronto, non_riusciti, sconosciuti, senza_mappa, rimasti: Math.max(0, avvisi.length - batch) })
  } catch (error) {
    console.error('avvisi:', (error as { code?: unknown }).code ?? '', error instanceof Error ? error.message : 'errore del database')
    return reply(500, { errore: 'Avvisi non inviati.' })
  }
}
