// The private collection as seen by its reviewer: sign-in with a code sent by email, contributions, photos.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const FILE = 'sessione.json', ATTESA = 30_000
export class ErroreRaccolta extends Error { constructor(message, stato = 502) { super(message); this.stato = stato } }

/** Address and public key of the service: from the environment, .env.local, or the variables of the GitHub repository. */
export function configurazione(radice) {
  const nomi = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'], trovate = {}
  const file = resolve(radice, '.env.local')
  if (existsSync(file)) for (const [, k, v] of readFileSync(file, 'utf8').matchAll(/^\s*(VITE_\w+)\s*=\s*["']?(.*?)["']?\s*$/gm)) trovate[k] = v
  for (const k of nomi) if (process.env[k]) trovate[k] = process.env[k]
  if (!nomi.every(k => trovate[k])) {
    try {
      for (const { name, value } of JSON.parse(execFileSync('gh', ['variable', 'list', '--json', 'name,value'], { cwd: radice, encoding: 'utf8', timeout: 15_000, stdio: ['ignore', 'pipe', 'ignore'] }))) trovate[name] ??= value
    } catch { return null }
  }
  const [url, chiave] = nomi.map(k => trovate[k]?.trim())
  if (!url || !chiave?.startsWith('sb_publishable_')) return null
  const { protocol, hostname } = new URL(url)
  if (protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(hostname)) return null
  return { url: url.replace(/\/+$/, ''), chiave }
}

export function apriRaccolta(config, deposito) {
  let sessione = deposito.leggiFile(FILE), rinnovo = null
  const chiama = async (path, corpo, token) => {
    const risposta = await fetch(config.url + path, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(ATTESA), body: JSON.stringify(corpo),
      headers: { apikey: config.chiave, 'content-type': 'application/json', ...token ? { authorization: 'Bearer ' + token } : {} },
    }).catch(() => { throw new ErroreRaccolta('La raccolta non risponde. Riprova tra poco.') })
    const dati = await risposta.json().catch(() => null)
    if (!risposta.ok) throw new ErroreRaccolta(typeof dati?.errore === 'string' ? dati.errore : 'La raccolta non ha accettato la richiesta.', risposta.status)
    return dati ?? {}
  }
  const conserva = s => {
    if (!s?.access_token || !s.refresh_token) throw new ErroreRaccolta('Accesso non riuscito.', 401)
    sessione = { token: s.access_token, rinnovo: s.refresh_token, scade: Date.now() + (s.expires_in ?? 3600) * 1000 }
    deposito.scriviFile(FILE, sessione)
  }
  const esci = () => { sessione = null; deposito.togliFile(FILE) }
  /** One renewal at a time: a refresh token works once. */
  async function token() {
    if (!sessione) throw new ErroreRaccolta('Collega la raccolta per continuare.', 401)
    if (sessione.scade - Date.now() > 60_000) return sessione.token
    rinnovo ??= chiama('/auth/v1/token?grant_type=refresh_token', { refresh_token: sessione.rinnovo }).then(conserva, e => {
      if (e.stato >= 400 && e.stato < 500) { esci(); throw new ErroreRaccolta('La sessione è scaduta: collega di nuovo la raccolta.', 401) }
      throw e
    }).finally(() => { rinnovo = null })
    await rinnovo
    return sessione.token
  }
  const contributi = async (path, corpo) => chiama('/functions/v1/contributi' + path, corpo, await token())

  async function scarica(foto, versione) {
    const file = await contributi('/revisione', { id: foto, versione })
    const risposta = await fetch(file.url, { redirect: 'error', signal: AbortSignal.timeout(60_000) }).catch(() => null)
    if (!risposta?.ok) throw new ErroreRaccolta('Impossibile leggere la foto in archivio. Riprova tra poco.')
    return { ...file, dati: Buffer.from(await risposta.arrayBuffer()) }
  }
  return {
    get collegata() { return !!sessione },
    esci,
    chiediCodice: email => chiama('/auth/v1/otp', { email, create_user: false }).catch(e => { throw e.stato < 500 ? new ErroreRaccolta('Codice non inviato: controlla l’indirizzo e riprova fra un minuto.', 422) : e }),
    confermaCodice: (email, codice) => chiama('/auth/v1/verify', { type: 'email', email, token: codice }).then(conserva, e => { throw e.stato < 500 ? new ErroreRaccolta('Codice non valido o scaduto.', 422) : e }),
    elenco: async stati => {
      const tutti = []
      let pagina, prima
      do {
        pagina = await contributi('/revisione/elenco', { stati, ...prima ? { prima_di: prima } : {} })
        tutti.push(...pagina.contributi)
        prima = pagina.contributi.at(-1)?.creato_il
      } while (pagina.altri && prima && tutti.length < 1000)
      return { contributi: tutti, archivio: pagina.archivio }
    },
    cambiaStato: (id, stato) => contributi('/revisione/stato', { id, stato }),
    approvaCatalogo: async ({ id, stato }, soggetto, viste, precedenti) => {
      const corpo = { scheda: id, atteso: stato, soggetto, viste }
      return precedenti === undefined ? chiama('/rest/v1/rpc/approva_catalogo', corpo, await token())
        : chiama('/rest/v1/rpc/approva_catalogo_atteso', { ...corpo, precedenti }, await token())
    },
    originale: foto => scarica(foto, 'originale'),
    cattura: async id => Buffer.from((await contributi('/revisione/cattura', { id })).jpeg, 'base64'),
    /** The review copy of a photo, kept locally with the data of its shot. */
    async anteprima(contributo, foto) {
      const cartella = deposito.cartellaDi(contributo), file = resolve(cartella, foto + '.jpg'), scheda = resolve(cartella, foto + '.json')
      if (!existsSync(file) || !existsSync(scheda)) {
        const { dati, metadati = null } = await scarica(foto, 'revisione')
        mkdirSync(cartella, { recursive: true, mode: 0o700 })
        writeFileSync(scheda, JSON.stringify(metadati), { mode: 0o600 })
        writeFileSync(file + '.parte', dati, { mode: 0o600 })
        renameSync(file + '.parte', file)
      }
      return { file, metadati: JSON.parse(readFileSync(scheda, 'utf8')) }
    },
  }
}

const DATI = ['larghezza', 'altezza', 'scattata_il', 'istante', 'direzione', 'nord', 'inclinazione', 'latitudine', 'longitudine', 'gps_precisione', 'focale_35', 'gruppo_ottico']
/** The photos of a contribution with the file that describes them for the reader. */
export async function preparaContributo(raccolta, deposito, contributo, misura) {
  const foto = []
  let serie
  for (const [i, id] of contributo.foto.entries()) {
    const { file, metadati } = await raccolta.anteprima(contributo.id, id), dati = metadati?.foto ?? {}
    if (metadati && (metadati.serie.id !== contributo.id || dati.id !== id || dati.ordine !== i + 1)) throw new ErroreRaccolta('La sequenza delle foto è cambiata. Aggiorna l’elenco.')
    serie ??= metadati?.serie
    const ruolo = contributo.riservate?.includes(id) ? 'verifica' : dati.ruolo ?? 'rilievo'
    foto.push({ ruolo, ...await misura(file), ...Object.fromEntries(DATI.filter(k => dati[k] != null).map(k => [k, dati[k]])), id, file: id + '.jpg' })
  }
  const solo_verifica = contributo.solo_verifica === true || serie?.solo_verifica === true ? true : undefined
  if (solo_verifica) for (const scatto of foto) scatto.ruolo = 'verifica'
  const cartella = deposito.cartellaDi(contributo.id)
  writeFileSync(resolve(cartella, 'serie.json'), JSON.stringify({ id: contributo.id, modo: contributo.modo ?? serie?.modo ?? 'libera', solo_verifica, ...contributo.edificio ? { edificio: contributo.edificio } : {}, ...serie?.misure ? { misure: serie.misure } : {}, foto }), { mode: 0o600 })
  return cartella
}
