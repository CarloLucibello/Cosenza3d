import type { Archive, Upload } from './archivio.ts'

type Photo = {
  id: string, formato: string, byte_originale: number, byte_revisione: number | null, chiave_originale: string, chiave_revisione: string
}
type Sent = { codice: string, stato: string, foto: Photo | null }
type Survey = {
  codice: string, stato: string, scaduto: boolean
  foto: { id: string, ordine: number, ruolo: 'rilievo' | 'verifica', caricata_il: string | null }[]
}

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
const archiveFull = () => refuse(503, 'L’archivio delle foto è pieno per ora. La bozza resta su questo dispositivo.')
const dailyLimit = () => refuse(429, 'Hai raggiunto il numero massimo di invii per oggi. Riprova domani.')

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

function clean(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).flatMap(([key, field]) => {
    const kept = typeof field === 'string' ? field.trim() : isObject(field) ? clean(field) : field
    return kept === '' || kept === null || kept === undefined ? [] : [[key, kept]]
  }))
}

const imageType = (format: string) => 'image/' + (format === 'jpg' ? 'jpeg' : format)
// A photo without review bytes is a single file: it is also the review copy.
const files = (photo: Photo) => [
  { name: 'originale', upload: `in-arrivo/${photo.id}/originale`, key: photo.chiave_originale, format: photo.formato, bytes: photo.byte_originale },
  ...photo.byte_revisione === null ? [] : [
    { name: 'revisione', upload: `in-arrivo/${photo.id}/revisione`, key: photo.chiave_revisione, format: 'jpg', bytes: photo.byte_revisione },
  ],
]

function matches({ head }: Upload, format: string) {
  const text = (from: number, to: number) => String.fromCharCode(...head.subarray(from, to))
  if (format === 'jpg') return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff
  if (format === 'png') return text(0, 8) === '\x89PNG\r\n\x1a\n'
  if (format === 'webp') return text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP'
  return text(4, 8) === 'ftyp' && /^(hei[cxms]|hev[cx]|mif1|msf1|avi[fs])$/.test(text(8, 12))
}

async function uploadLinks(photo: Photo, store: Archive) {
  const uploads = await Promise.all(files(photo).map(async file => {
    const type = imageType(file.format)
    return [file.name, { url: await store.uploadUrl(file.upload, type, file.bytes), tipo: type }]
  }))
  return Object.fromEntries(uploads)
}

async function sent({ codice, stato, foto }: Sent, context: Context) {
  if (stato !== 'in_attesa' || !foto) return reply(200, { codice, stato })
  return reply(200, { codice, stato, caricamenti: await uploadLinks(foto, context.archive()) })
}

async function register(data: Record<string, unknown>, context: Context) {
  if (data.foto !== undefined && !isObject(data.foto)) return refuse(400, 'La scheda contiene dati non validi.')
  if (data.foto && !context.user) return refuse(401, 'Accedi per inviare una foto.')
  if (data.foto && !validGps(data.foto)) return refuse(400, 'Ogni foto deve avere le coordinate GPS.')
  const result = await context.rpc('registra_contributo', { dati: data, autore: context.user, mittente: context.sender }) as Sent | { errore: string } | null
  if (!result) return refuse(409, 'Questa scheda è già stata inviata da un altro account.')
  if ('errore' in result) {
    return result.errore === 'archivio' ? archiveFull() : dailyLimit()
  }
  return sent(result, context)
}

async function report(data: Record<string, unknown>, context: Context) {
  const { id, descrizione, luogo, vista, a_piedi, jpeg } = clean(data)
  if (typeof descrizione !== 'string' || descrizione.length > 4000 || typeof luogo !== 'string' || luogo.length > 160 ||
    !Array.isArray(vista) || vista.length !== 5 || !vista.every(Number.isFinite) || Math.abs(vista[4]) > 90 ||
    typeof a_piedi !== 'boolean' || typeof jpeg !== 'string' || jpeg.length > 320_000 || !jpeg.startsWith('/9j/')) {
    return refuse(400, 'La segnalazione contiene dati non validi.')
  }
  const result = await context.rpc('registra_segnalazione', { dati: { id, descrizione, luogo, vista, a_piedi }, jpeg, mittente: context.sender }) as
    { codice: string, stato: string } | { errore: 'limite' } | null
  if (!result) return refuse(409, 'Questa scheda è già stata usata per un altro invio.')
  if ('errore' in result) return dailyLimit()
  return reply(200, result)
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
  await copyFiles(expected, received, store)
  const confirmed = await context.rpc('conferma_foto', args) as Sent
  // The bucket deletes leftovers after a day.
  await Promise.allSettled(expected.map(file => store.remove(file.upload)))
  return sent(confirmed, context)
}

async function copyFiles(expected: ReturnType<typeof files>, received: Upload[], store: Archive) {
  const copies = await Promise.allSettled(expected.map((file, i) => store.copy(file.upload, file.key, received[i].etag)))
  const failed = copies.find(copy => copy.status === 'rejected')
  if (failed) throw failed.reason
}

const expired = () => refuse(410, 'Il rilievo è scaduto. Avvia un nuovo invio.')
const seriesTerms = ['2026-12-28-serie', '2026-12-30-serie', '2027-01-01-serie', '2026-12-30-verifica']
const surveySent = ({ codice, stato, foto }: Survey) => ({ codice, stato, foto })

async function survey(id: string, data: Record<string, unknown>, action: string, context: Context) {
  if (!context.user) return refuse(401, 'Accedi per inviare un rilievo.')
  const checkOnly = data.solo_verifica
  data = clean(data)
  if (action === 'registra') {
    const rawShots = data.foto
    const shots = Array.isArray(rawShots) ? rawShots.map(shot => isObject(shot) ? clean(shot) : shot) : rawShots
    const serie = seriesTerms.includes(data.consenso as string)
    if (Array.isArray(shots) && shots.some(shot => isObject(shot) && !validGps(shot, data.modo))) {
      return refuse(400, 'Ogni foto deve avere le coordinate GPS.')
    }
    const validRoles = !serie && Array.isArray(shots) && shots.some(shot => isObject(shot) && shot.ruolo === 'rilievo') &&
      shots.some(shot => isObject(shot) && shot.ruolo === 'verifica')
    if (!Array.isArray(shots) || shots.length < (serie ? 1 : 2) || shots.length > 60 ||
      (checkOnly !== undefined && (!serie || typeof checkOnly !== 'boolean' || checkOnly && data.modo !== 'strada')) ||
      (data.consenso === '2026-12-30-verifica' && checkOnly !== true) ||
      ((data.consenso === '2026-12-30-serie' || data.consenso === '2027-01-01-serie') && checkOnly === true) ||
      (serie && (!modes.includes(data.modo as string) || data.edificio !== undefined &&
        (typeof data.edificio !== 'string' || data.edificio.trim().length < 1 || data.edificio.trim().length > 80))) ||
      (!serie && data.consenso !== '2026-12-28-rilievi') ||
      shots.some((shot, index) => !isObject(shot) || !validShot(shot, serie, shotRole(index, serie, checkOnly === true))) || (!serie && !validRoles)) {
      return refuse(400, 'La serie contiene dati non validi.')
    }
    const result = await context.rpc('registra_rilievo', { dati: { ...data, foto: shots }, autore: context.user }) as Survey | { errore: string } | null
    if (!result) return refuse(409, 'L’identificativo del rilievo è già in uso.')
    if ('errore' in result) {
      if (result.errore === 'archivio') return archiveFull()
      return result.errore === 'volume'
        ? refuse(413, 'Il rilievo supera 600 MB, comprese le copie di revisione.')
        : refuse(429, 'Hai raggiunto il limite di invii o di volume nelle ultime 24 ore.')
    }
    return result.scaduto ? expired() : reply(200, surveySent(result))
  }

  const args = { rilievo: id, autore: context.user }
  const progress = await context.rpc('rilievo_inviato', args) as Survey | null
  if (!progress) return refuse(404, 'Rilievo non trovato.')
  if (progress.scaduto) return expired()
  if (action === 'stato') return reply(200, surveySent(progress))

  const shot = progress.foto.find(file => file.id === data.foto_id)
  if (!shot) return refuse(404, 'Foto non trovata nel rilievo.')
  if (shot.caricata_il || progress.stato !== 'in_attesa') return reply(200, surveySent(progress))
  const shotArgs = { ...args, foto_id: shot.id }
  const file = await context.rpc('file_rilievo', shotArgs) as Photo | null
  const current = async () => {
    const result = await context.rpc('rilievo_inviato', args) as Survey | null
    if (!result) return refuse(404, 'Rilievo non trovato.')
    if (result.scaduto) return expired()
    if (result.stato !== 'in_attesa' || result.foto.find(photo => photo.id === shot.id)?.caricata_il) {
      return reply(200, surveySent(result))
    }
    return null
  }
  if (!file) return await current() ?? refuse(409, 'Lo stato del rilievo è cambiato. Riprova.')

  const store = context.archive()
  if (action === 'carica') return reply(200, { ...surveySent(progress), caricamenti: await uploadLinks(file, store) })

  const expected = files(file)
  const received = await Promise.all(expected.map(part => store.inspect(part.upload)))
  if (received.includes(null)) return await current() ?? refuse(409, 'Il caricamento della foto non è completo. Riprova.')
  const uploads = received as Upload[]
  if (expected.some((part, i) => !uploads[i].etag || uploads[i].size !== part.bytes || !matches(uploads[i], part.format))) {
    return await current() ?? refuse(422, 'La foto ricevuta non è valida. Riprova con i file della bozza.')
  }
  const ready = await context.rpc('fissa_file_rilievo', {
    ...shotArgs, originale: uploads[0].etag, revisione: uploads[1]?.etag ?? null,
  })
  if (!ready) return await current() ?? refuse(409, 'I file sono cambiati. Riprova con i file della bozza.')
  try {
    await copyFiles(expected, uploads, store)
  } catch (error) {
    const result = await current()
    if (result) return result
    throw error
  }
  const result = await context.rpc('conferma_foto_rilievo', shotArgs) as Survey | null
  if (!result) return refuse(404, 'Rilievo non trovato.')
  await Promise.allSettled(expected.map(part => store.remove(part.upload)))
  return reply(200, surveySent(result))
}

const reviewStates = ['ricevuto', 'in_revisione', 'approvato', 'respinto']
const isoDate = (value: unknown) => typeof value === 'string' && isoInstant.test(value) && !Number.isNaN(Date.parse(value))

async function reviewList(data: Record<string, unknown>, context: Context) {
  if (!context.user) return refuse(401, 'Accedi per consultare i contributi.')
  const states = data.stati ?? ['ricevuto', 'in_revisione']
  const before = data.prima_di ?? null
  if (!Array.isArray(states) || states.length < 1 || states.some(state => !reviewStates.includes(state)) ||
    before !== null && !isoDate(before)) return refuse(400, 'Scegli stati e una data validi.')
  const list = await context.rpc('elenco_revisione', { revisore: context.user, stati: [...new Set(states)], prima_di: before })
  return list ? reply(200, list as Record<string, unknown>) : refuse(403, 'Questo account non è abilitato alla revisione.')
}

async function reviewState(id: string, state: unknown, context: Context) {
  if (!context.user) return refuse(401, 'Accedi per aggiornare i contributi.')
  if (typeof state !== 'string' || !reviewStates.includes(state)) return refuse(400, 'Scegli uno stato valido.')
  const result = await context.rpc('cambia_stato_revisione', { revisore: context.user, contributo: id, nuovo: state }) as
    { id: string, stato: string } | { errore: 'assente' | 'in_attesa' } | null
  if (!result) return refuse(403, 'Questo account non è abilitato alla revisione.')
  if ('errore' in result) {
    return result.errore === 'assente' ? refuse(404, 'Scheda non trovata.') : refuse(409, 'La scheda attende ancora le foto dell’autore.')
  }
  return reply(200, result)
}

async function review(id: string, version: unknown, context: Context) {
  if (!context.user) return refuse(401, 'Accedi per consultare le foto.')
  if (version !== 'revisione' && version !== 'originale') return refuse(400, 'Scegli una versione della foto.')
  const file = await context.rpc('file_da_revisionare', {
    revisore: context.user, foto_id: id, originale: version === 'originale',
  }) as { chiave: string | null, metadati: Record<string, unknown> | null } | null
  if (!file) return refuse(403, 'Questo account non è abilitato alla revisione.')
  if (!file.chiave) return refuse(404, 'Foto non trovata o caricamento incompleto.')
  const url = await context.archive().readUrl(file.chiave)
  return reply(200, { url, nome: file.chiave.split('/').at(-1), ...(file.metadati ? { metadati: file.metadati } : {}) })
}

async function reviewCapture(id: string, context: Context) {
  if (!context.user) return refuse(401, 'Accedi per consultare le segnalazioni.')
  const result = await context.rpc('cattura_da_revisionare', { revisore: context.user, scheda: id }) as { jpeg: string | null } | null
  if (!result) return refuse(403, 'Questo account non è abilitato alla revisione.')
  return result.jpeg ? reply(200, { jpeg: result.jpeg }) : refuse(404, 'Cattura non trovata.')
}

const modes = ['libera', 'palazzo', 'strada', 'galleria', 'rilievo']
const formats = ['jpg', 'png', 'webp', 'heic', 'avif']
const isoInstant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/
const dateOnly = /^\d{4}-\d{2}-\d{2}$/
const between = (value: unknown, min: number, max: number) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
const integerBetween = (value: unknown, min: number, max: number) => typeof value === 'number' && Number.isInteger(value) && between(value, min, max)

function validGps(shot: Record<string, unknown>, mode?: unknown) {
  const { latitudine, longitudine, gps_origine } = shot
  if (!between(latitudine, -90, 90) || !between(longitudine, -180, 180) || (latitudine === 0 && longitudine === 0)) return false
  if (mode === 'galleria') return gps_origine === 'foto'
  if (mode === 'libera' || mode === 'strada') return gps_origine === 'attuale'
  return gps_origine === 'foto' || gps_origine === 'attuale'
}

function shotRole(index: number, serie: boolean, checkOnly: boolean) {
  if (serie) return checkOnly || (index + 1) % 8 === 0 ? 'verifica' : 'rilievo'
}

function validShot(shot: Record<string, unknown>, serie: boolean, expectedRole?: string) {
  if (typeof shot.id !== 'string' || !uuid.test(shot.id) || !formats.includes(shot.formato as string) ||
    !integerBetween(shot.byte_originale, 1, 30_000_000) ||
    !(shot.byte_revisione === undefined ? serie && shot.formato === 'jpg' : integerBetween(shot.byte_revisione, 1, 30_000_000)) ||
    !integerBetween(shot.larghezza, 1, 4096) || !integerBetween(shot.altezza, 1, 4096) ||
    (expectedRole ? shot.ruolo !== expectedRole : !['rilievo', 'verifica'].includes(shot.ruolo as string))) return false
  if (shot.scattata_il !== undefined && (typeof shot.scattata_il !== 'string' || !dateOnly.test(shot.scattata_il) ||
    Number.isNaN(Date.parse(shot.scattata_il + 'T00:00:00Z')))) return false
  if (shot.istante !== undefined && (typeof shot.istante !== 'string' || !isoInstant.test(shot.istante) || Number.isNaN(Date.parse(shot.istante)))) return false
  if (shot.scattata_il !== undefined && new Date(shot.scattata_il + 'T00:00:00Z').toISOString().slice(0, 10) !== shot.scattata_il) return false
  if (shot.direzione !== undefined && !between(shot.direzione, 0, 360)) return false
  if (shot.direzione === 360 || shot.nord !== undefined && !['T', 'M'].includes(shot.nord as string)) return false
  if (shot.nord !== undefined && shot.direzione === undefined) return false
  if (shot.inclinazione !== undefined && !between(shot.inclinazione, -90, 90)) return false
  if (shot.focale_35 !== undefined && !integerBetween(shot.focale_35, 11, 200)) return false
  if (shot.gruppo_ottico !== undefined && !integerBetween(shot.gruppo_ottico, 1, 60)) return false
  if (shot.gps_precisione !== undefined && !between(shot.gps_precisione, 0, Number.MAX_VALUE)) return false
  return true
}

export async function handle(request: Request, context: Context) {
  if (request.method !== 'POST') return refuse(405, 'Metodo non consentito.')
  const path = new URL(request.url).pathname
  const reviewing = /\/revisione(?:\/(elenco|stato|cattura))?$/.exec(path)
  const action = reviewing?.[1]
  const reporting = path.endsWith('/segnalazione')
  const surveying = /\/rilievo(?:\/(stato|carica|conferma))?$/.exec(path)
  const limit = reporting ? 360_000 : surveying ? 64_000 : maxBody
  let data
  try {
    if (reporting && Number(request.headers.get('content-length')) > limit) return refuse(413, 'La scheda è troppo lunga.')
    const text = await request.text()
    if (text.length > limit) return refuse(413, 'La scheda è troppo lunga.')
    data = JSON.parse(text)
  } catch {
    return refuse(400, 'La scheda contiene dati non validi.')
  }
  if (!isObject(data)) return refuse(400, 'La scheda contiene dati non validi.')
  try {
    if (action === 'elenco') return await reviewList(data, context)
    const id = data.id
    if (typeof id !== 'string' || !uuid.test(id)) {
      return refuse(400, reviewing && !action ? 'Inserisci l’ID della foto da Supabase Studio.' : 'La scheda contiene dati non validi.')
    }
    if (action === 'cattura') return await reviewCapture(id, context)
    if (reviewing) return action === 'stato' ? await reviewState(id, data.stato, context) : await review(id, data.versione, context)
    if (reporting) return await report(data, context)
    if (surveying) return await survey(id, data, surveying[1] ?? 'registra', context)
    return path.endsWith('/conferma') ? await confirm(id, context) : await register(clean(data), context)
  } catch (error) {
    const code = (error as { code?: unknown }).code
    if (typeof code === 'string' && /^(22|23)/.test(code)) return refuse(400, 'La scheda contiene dati non validi.')
    console.error('contributi:', code ?? '', error instanceof Error ? error.message : 'errore del database')
    if (reviewing) return refuse(500, action ? 'Richiesta non riuscita. Riprova tra poco.' : 'Impossibile aprire la foto. Riprova tra poco.')
    return refuse(500, 'Invio non riuscito. Riprova tra poco: i dati inseriti restano nella scheda.')
  }
}
