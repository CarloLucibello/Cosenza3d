// Interroga la raccolta online, così Supabase non sospende il progetto, e controlla l'età del backup.
import { setTimeout as wait } from 'node:timers/promises'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key, RACCOLTA_ULTIMO_BACKUP: backup } = process.env
const pause = Number(process.env.RACCOLTA_ATTESA ?? 15_000)
const maxHours = 48

if (!url || !key) {
  console.log('::notice::La raccolta online non è attiva: niente da controllare.')
  process.exit()
}
const api = url.trim().replace(/\/+$/, '')

async function answers(name, path, expected) {
  let problem
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await wait(pause)
    try {
      const response = await fetch(api + path, { headers: { apikey: key.trim() }, signal: AbortSignal.timeout(30_000) })
      const body = await response.json().catch(() => null)
      if (expected(response.status, body)) {
        console.log(name + ': risponde')
        return true
      }
      problem = 'risposta ' + response.status
    } catch (error) {
      problem = error.cause?.code ?? error.name
    }
  }
  console.log(`::error::${name}: ${problem}`)
  return false
}

function backupIsRecent() {
  if (!backup) {
    console.log('::error::Backup: nessuna copia registrata.')
    return false
  }
  const date = new Date(backup)
  const hours = (Date.now() - date.getTime()) / 3_600_000
  if (!Number.isFinite(hours) || hours < 0 || date.toISOString() !== backup.replace(/(T\d\d:\d\d:\d\d)Z$/, '$1.000Z')) {
    console.log('::error::Backup: data non valida o futura.')
    return false
  }
  if (hours > maxHours) {
    console.log(`::error::Backup: l’ultima copia riuscita è del ${backup}.`)
    return false
  }
  console.log(`Backup: ${Math.round(hours)} ore fa`)
  return true
}

const results = [
  // Guests cannot read any table: this refusal comes from PostgreSQL, so the database is awake.
  await answers('Database', '/rest/v1/testi_consenso?select=versione&limit=1', (_status, body) => body?.code === '42501'),
  await answers('Funzione', '/functions/v1/contributi', status => status === 405),
  backupIsRecent(),
]
process.exitCode = results.every(Boolean) ? 0 : 1
