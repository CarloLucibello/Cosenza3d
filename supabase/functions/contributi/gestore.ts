import type { Archive, Upload } from './archivio.ts'

type Photo = {
  id: string, formato: string, byte_originale: number, byte_revisione: number, chiave_originale: string, chiave_revisione: string
}
type Sent = { codice: string, stato: string, foto: Photo | null }

export type Context = {
  user: string | null
  sender: string
  archive: () => Archive
  rpc: (name: string, args: Record<string, unknown>) => Promise<unknown>
}

const maxBody = 40_000
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const refuse = (status: number, errore: string) => reply(status, { errore })

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

function clean(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).flatMap(([key, field]) => {
    const kept = typeof field === 'string' ? field.trim() : isObject(field) ? clean(field) : field
    return kept === '' || kept === null || kept === undefined ? [] : [[key, kept]]
  }))
}

const imageType = (format: string) => 'image/' + (format === 'jpg' ? 'jpeg' : format)
const files = (photo: Photo) => [
  { name: 'originale', upload: `in-arrivo/${photo.id}/originale`, key: photo.chiave_originale, format: photo.formato, bytes: photo.byte_originale },
  { name: 'revisione', upload: `in-arrivo/${photo.id}/revisione`, key: photo.chiave_revisione, format: 'jpg', bytes: photo.byte_revisione },
]

function matches({ head }: Upload, format: string) {
  const text = (from: number, to: number) => String.fromCharCode(...head.subarray(from, to))
  if (format === 'jpg') return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff
  if (format === 'png') return text(0, 8) === '\x89PNG\r\n\x1a\n'
  if (format === 'webp') return text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP'
  return text(4, 8) === 'ftyp' && /^(hei[cxms]|hev[cx]|mif1|msf1|avi[fs])$/.test(text(8, 12))
}

async function sent({ codice, stato, foto }: Sent, context: Context) {
  if (stato !== 'in_attesa' || !foto) return reply(200, { codice, stato })
  const store = context.archive()
  const uploads = await Promise.all(files(foto).map(async file => {
    const type = imageType(file.format)
    return [file.name, { url: await store.uploadUrl(file.upload, type, file.bytes), tipo: type }]
  }))
  return reply(200, { codice, stato, caricamenti: Object.fromEntries(uploads) })
}

async function register(data: Record<string, unknown>, context: Context) {
  if (data.foto !== undefined && !isObject(data.foto)) return refuse(400, 'La scheda contiene dati non validi.')
  if (data.foto && !context.user) return refuse(401, 'Accedi per inviare una foto.')
  const result = await context.rpc('registra_contributo', { dati: data, autore: context.user, mittente: context.sender }) as Sent | { errore: string } | null
  if (!result) return refuse(409, 'Questa scheda è già stata inviata da un altro account.')
  if ('errore' in result) return refuse(429, 'Hai raggiunto il numero massimo di invii per oggi. Riprova domani.')
  return sent(result, context)
}

async function confirm(id: string, context: Context) {
  if (!context.user) return refuse(401, 'Accedi per inviare una foto.')
  const args = { contributo: id, autore: context.user }
  const found = await context.rpc('contributo_inviato', args) as Sent | null
  if (!found) return refuse(404, 'Scheda non trovata.')
  if (found.stato !== 'in_attesa' || !found.foto) return sent(found, context)

  const store = context.archive()
  const expected = files(found.foto)
  const uploads = await Promise.all(expected.map(file => store.inspect(file.upload)))
  if (uploads.includes(null)) return refuse(409, 'Il caricamento della foto non è completo. Riprova.')
  const received = uploads as Upload[]
  if (expected.some((file, i) => received[i].size !== file.bytes || !matches(received[i], file.format))) {
    await Promise.all(expected.map(file => store.remove(file.upload)))
    return refuse(422, 'La foto ricevuta non è valida. Allegala di nuovo.')
  }
  const copies = await Promise.allSettled(expected.map((file, i) => store.copy(file.upload, file.key, received[i].etag)))
  const failed = copies.find(copy => copy.status === 'rejected')
  if (failed) throw failed.reason
  const confirmed = await context.rpc('conferma_foto', args) as Sent
  // The bucket deletes leftovers after a day.
  await Promise.allSettled(expected.map(file => store.remove(file.upload)))
  return sent(confirmed, context)
}

async function review(id: string, version: unknown, context: Context) {
  if (!context.user) return refuse(401, 'Accedi per consultare le foto.')
  if (version !== 'revisione' && version !== 'originale') return refuse(400, 'Scegli una versione della foto.')
  const file = await context.rpc('file_da_revisionare', {
    revisore: context.user, foto_id: id, originale: version === 'originale',
  }) as { chiave: string | null } | null
  if (!file) return refuse(403, 'Questo account non è abilitato alla revisione.')
  if (!file.chiave) return refuse(404, 'Foto non trovata o caricamento incompleto.')
  const url = await context.archive().readUrl(file.chiave)
  return reply(200, { url, nome: file.chiave.split('/').at(-1) })
}

export async function handle(request: Request, context: Context) {
  if (request.method !== 'POST') return refuse(405, 'Metodo non consentito.')
  const path = new URL(request.url).pathname
  const reviewing = path.endsWith('/revisione')
  let data
  try {
    const text = await request.text()
    if (text.length > maxBody) return refuse(413, 'La scheda è troppo lunga.')
    data = JSON.parse(text)
  } catch {
    return refuse(400, 'La scheda contiene dati non validi.')
  }
  if (!isObject(data) || typeof data.id !== 'string' || !uuid.test(data.id)) {
    return refuse(400, reviewing ? 'Inserisci l’ID della foto da Supabase Studio.' : 'La scheda contiene dati non validi.')
  }
  try {
    if (reviewing) return await review(data.id, data.versione, context)
    return path.endsWith('/conferma') ? await confirm(data.id, context) : await register(clean(data), context)
  } catch (error) {
    const code = (error as { code?: unknown }).code
    if (!reviewing && typeof code === 'string' && /^(22|23)/.test(code)) return refuse(400, 'La scheda contiene dati non validi.')
    console.error('contributi:', code ?? '', error instanceof Error ? error.message : 'errore del database')
    if (reviewing) return refuse(500, 'Impossibile aprire la foto. Riprova tra poco.')
    return refuse(500, 'Invio non riuscito. Riprova tra poco: i dati inseriti restano nella scheda.')
  }
}
