// Chiede alla funzione avvisi di scrivere a chi ha contribuito. Con SITO aspetta prima che l'elenco pubblicato sia quello di questa versione.
import { readFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key, SITO: site } = process.env
const pause = Number(process.env.RACCOLTA_ATTESA ?? 15_000)
const attempts = 40

if (!url || !key) {
  console.log('::notice::La raccolta online non è attiva: nessuno da avvisare.')
  process.exit()
}
const fail = text => { console.log('::error::Avvisi: ' + text); process.exit(1) }

if (site) {
  const list = 'data/contributi-usati.json'
  const expected = JSON.stringify(JSON.parse(await readFile(new URL('../../public/' + list, import.meta.url), 'utf8')))
  const online = async () => {
    const response = await fetch(new URL(`${list}?t=${Date.now()}`, site), { signal: AbortSignal.timeout(30_000) })
    return response.ok && JSON.stringify(await response.json()) === expected
  }
  let ready = false
  for (let attempt = 0; attempt < attempts && !ready; attempt++) {
    if (attempt) await wait(pause)
    ready = await online().catch(() => false)
  }
  if (!ready) fail('il sito non mostra ancora la nuova versione. Riprova il job quando è online.')
}

const response = await fetch(url.trim().replace(/\/+$/, '') + '/functions/v1/avvisi', {
  method: 'POST', headers: { apikey: key.trim() }, signal: AbortSignal.timeout(150_000),
}).catch(error => fail(error.cause?.code ?? error.name))
const result = await response.json().catch(() => null)
if (!response.ok || !result) fail('risposta ' + response.status)
if (result.inviati.length) console.log('Avvisi inviati: ' + result.inviati.join(', '))
if (result.rimasti) console.log(`Altri ${result.rimasti} avvisi al prossimo controllo.`)
if (result.senza_mappa?.length) console.log(`::warning::${result.senza_mappa.join(', ')}: manca il soggetto, la mappa delle foto non li conta. Indicalo in «mappa» o dalla Regia.`)
const problems = [
  [result.senza_confronto, 'manca il confronto nell’archivio'], [result.non_riusciti, 'invio non riuscito'], [result.sconosciuti, 'contributo non trovato, incompleto o respinto'],
].filter(([codes]) => codes.length)
for (const [codes, text] of problems) console.log(`::error::${codes.join(', ')}: ${text}`)
if (problems.length) process.exitCode = 1
else if (!result.inviati.length) console.log('Nessuno da avvisare.')
