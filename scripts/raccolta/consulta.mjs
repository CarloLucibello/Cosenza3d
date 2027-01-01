import { spawnSync } from 'node:child_process'

const progetto = 'epttyqtylxahxhyhyhxu'
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const codice = /^C3D-[0-9a-f]{8}$/i
const registrato = 'u.is_anonymous is not true and u.deleted_at is null'
const inviato = "c.stato <> 'in_attesa'"

const riepilogo = `
  with account as (
    select count(*) as account_registrati, count(u.confirmed_at) as account_confermati
    from auth.users u where ${registrato}
  ), schede as (
    select count(*) filter (where ${inviato}) as contributi_inviati,
           count(*) filter (where c.stato = 'in_attesa') as contributi_incompleti
    from public.contributi c
  )
  select account_registrati, account_confermati, contributi_inviati, contributi_incompleti
  from account cross join schede`

function account(id) {
  return `
    select u.id, p.nome as pseudonimo, u.created_at as registrato_il, u.confirmed_at as confermato_il,
           (select count(*) from public.contributi c where c.autore = u.id and ${inviato}) as contributi_inviati
    from auth.users u left join public.profili p on p.id = u.id
    where ${registrato}${id ? ` and u.id = '${id}'` : ''}
    order by u.created_at desc nulls last, u.id
    limit 50`
}

function contributi(condizione = '', dettaglio = false) {
  return `
    select c.id, c.codice, c.tipo, c.stato, c.autore, c.luogo, c.riferimento, c.creato_il,
           (select count(f.caricata_il) from public.foto f where f.contributo = c.id) as foto_archiviate${dettaglio ? ', c.descrizione' : ''}
    from public.contributi c ${condizione}
    order by c.creato_il desc, c.id
    limit 50`
}

function interrogazione(modo, filtro) {
  switch (modo) {
    case 'riepilogo':
      if (filtro === undefined) return riepilogo
      break
    case 'account':
      if (filtro === undefined || uuid.test(filtro)) return account(filtro)
      break
    case 'contributi':
      if (filtro === undefined) return contributi()
      if (uuid.test(filtro)) return contributi(`where c.autore = '${filtro}'`)
      if (codice.test(filtro)) return contributi(`where c.codice = '${filtro.toUpperCase()}'`, true)
  }
}

const uso = 'node scripts/raccolta/consulta.mjs [riepilogo | account [UUID] | contributi [CODICE o UUID autore]]'
const args = process.argv.slice(2)
const [modo = 'riepilogo', filtro] = args
if (modo === '--help' && args.length === 1) {
  console.log(uso)
  process.exit(0)
}

const sql = args.length <= 2 && interrogazione(modo, filtro)
if (!sql) {
  console.error(`Sintassi del comando\n${uso}`)
  process.exit(2)
}

const risultato = spawnSync('supabase', [
  'db', 'query', `--remote=${progetto}`, '--read-only', '--output-format', 'json', sql,
], { stdio: 'inherit' })
if (risultato.error) console.error(`Impossibile avviare la CLI Supabase (${risultato.error.message})`)
process.exitCode = risultato.status ?? 1
