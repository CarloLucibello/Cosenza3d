// The job that decides what the received photos show. It runs on GitHub after each publication and every six hours, and never waits for anybody.
// The logs are public: only totals, never codes, positions or addresses.
import { appendFileSync, readFileSync } from 'node:fs'
import { mappaFoto } from '../mappa-foto.mjs'
import { controllaRevisioni, improntaMetodo, ripiegoDi, rivedi, scattoDi } from './decisioni.mjs'
import { apriPalazzi, calcolabile } from './palazzi.mjs'

export const leggiRevisioni = () => JSON.parse(readFileSync(new URL('revisioni.json', import.meta.url), 'utf8'))

/** The public map and the subjects it knows. */
export function atlante() {
  const mappa = mappaFoto()
  return { mappa, noti: new Set([...mappa.places.map(p => p.id), ...mappa.sectors.map(s => 'settore-' + s.key), ...mappa.buildings.map(([id]) => 'edificio-' + id)]) }
}

/** What each shot framed, by id of the photo, on a few threads. */
export async function calcola(scatti) {
  const palazzi = apriPalazzi(), foto = scatti.map(s => s.foto)
  palazzi.aggiorna([{ stato: 'ricevuto', foto, scatti: Object.fromEntries(scatti.map(s => [s.foto, s])) }])
  await palazzi.serie(foto)
  const esiti = new Map(foto.map(id => [id, palazzi.di(id) ?? null]))
  await palazzi.chiudi()
  // A calculation that broke would look like a photo of nothing, and would erase what is already decided.
  if (scatti.some(s => calcolabile(scattoDi(s)) && !esiti.get(s.foto))) throw Error('calcolo interrotto')
  return esiti
}

/** `servizio(corpo)` reads the list with `{}` and saves `{ decisioni, accolte }`. */
export async function esegui(servizio, opzioni = {}) {
  const { mappa, noti } = atlante(), revisioni = controllaRevisioni(opzioni.revisioni ?? leggiRevisioni(), noti)
  const { scatti } = await servizio({})
  const esito = await rivedi(scatti, {
    metodo: opzioni.metodo ?? improntaMetodo(), calcola: opzioni.calcola ?? calcola, revisioni,
    ripiego: s => ripiegoDi({ ...s, posizione: scattoDi(s).posizione }, mappa, noti),
  })
  const totale = { decise: 0, cambiate: 0, accolte: 0 }, LOTTO = 400
  for (let i = 0; i < esito.decisioni.length || i === 0 && esito.accolte.length; i += LOTTO) {
    const ultimo = i + LOTTO >= esito.decisioni.length
    const risposta = await servizio({ decisioni: esito.decisioni.slice(i, i + LOTTO), accolte: ultimo ? esito.accolte : [] })
    for (const k of Object.keys(totale)) totale[k] += risposta[k]
  }
  return { ...esito, totale, scatti: scatti.length }
}

export function racconta({ totale, scatti, dopo, prima, peggiora }) {
  const voti = a => `${a.giuste} giuste, ${a.sbagliate} sbagliate, ${a.perse} perse`
  return [
    `Foto nella raccolta: ${scatti}. Decise ora: ${totale.decise}, di cui ${totale.cambiate} con un esito diverso. Serie accolte: ${totale.accolte}.`,
    dopo.coppie && `Confronto con ${dopo.coppie} risposte di chi ha guardato le foto. Prima: ${voti(prima)}. Ora: ${voti(dopo)}.`,
    peggiora && '::warning::Il nuovo metodo sbaglia più del precedente: ho deciso solo le foto nuove, le altre restano come prima.',
  ].filter(Boolean)
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: chiave, ACTIONS_ID_TOKEN_REQUEST_URL: rilascio, ACTIONS_ID_TOKEN_REQUEST_TOKEN: permesso } = process.env
  const ferma = testo => { console.log('::error::Decisioni: ' + testo); process.exit(1) }
  if (!url || !chiave) { console.log('::notice::La raccolta online non è attiva: niente da decidere.'); process.exit() }
  if (!rilascio || !permesso) ferma('gira solo nel workflow decidi.yml, che ottiene da GitHub il permesso di leggere la raccolta.')
  const servizio = async corpo => {
    // GitHub vouches for this workflow on main with a token of a few minutes: there is no secret to keep.
    const { value } = await (await fetch(rilascio + '&audience=cosenza3d-decisioni', { headers: { authorization: 'bearer ' + permesso }, signal: AbortSignal.timeout(30_000) })).json()
    const risposta = await fetch(url.trim().replace(/\/+$/, '') + '/functions/v1/decisioni', {
      method: 'POST', headers: { apikey: chiave.trim(), 'x-github-token': value, 'content-type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(120_000),
    })
    if (!risposta.ok) throw Error('risposta ' + risposta.status)
    return risposta.json()
  }
  try {
    const righe = racconta(await esegui(servizio))
    console.log(righe.join('\n'))
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, righe.filter(r => !r.startsWith('::')).join('\n\n') + '\n')
  } catch (e) { ferma(e.cause?.code ?? e.message) }
}
