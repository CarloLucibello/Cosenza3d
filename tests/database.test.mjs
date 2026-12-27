import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { anna, bruno, database } from './supabase.mjs'

let db, as, server
const denied = promise => assert.rejects(promise, { code: '42501' })
const invalid = promise => assert.rejects(promise, { code: '23514' })

async function contribution(author) {
  const [row] = await server(`insert into contributi (autore, tipo, luogo, nota_interna) values ($1, 'foto', 'Piazza Duomo', 'riservata') returning id, codice`, [author])
  return row
}
const photo = (contributo, author, extra = {}) => {
  const row = { contributo, autore: author, formato: 'heic', byte_originale: 5e6, byte_revisione: 2e6, larghezza: 4096, altezza: 3072, consenso: '2026-12-27', ...extra }
  const names = Object.keys(row)
  return server(`insert into foto (${names}) values (${names.map((_, i) => '$' + (i + 1))}) returning *`, Object.values(row))
}

before(async () => { ({ db, as, server } = await database()) })
after(() => db.close())

test('ogni tabella pubblica ha le regole di accesso attive e agli ospiti non è concesso nulla', async () => {
  const { rows } = await db.query(`select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`)
  assert.ok(rows.length >= 5)
  for (const { relname, relrowsecurity } of rows) {
    assert.ok(relrowsecurity, relname)
    await denied(as('anon', null, `select 1 from ${relname}`))
    await denied(as('anon', null, `insert into ${relname} default values`))
    await denied(as('authenticated', anna, `delete from ${relname}`))
    await denied(as('authenticated', anna, `truncate ${relname}`))
  }
})

test('ognuno crea e modifica soltanto il proprio profilo', async () => {
  await as('authenticated', anna, `insert into profili (nome, link) values ('Anna', 'https://example.org/anna')`)
  await as('authenticated', bruno, `insert into profili (nome) values ('Bruno')`)
  await as('authenticated', anna, `update profili set nome = 'Annina'`)
  assert.deepEqual(await as('authenticated', anna, 'select id, nome from profili'), [{ id: anna, nome: 'Annina' }])
  assert.deepEqual(await as('authenticated', bruno, 'select nome from profili'), [{ nome: 'Bruno' }])
  await denied(as('authenticated', anna, `insert into profili (id, nome) values ('${bruno}', 'Bruno')`))
  await denied(as('authenticated', anna, `update profili set id = '${bruno}'`))
  await invalid(as('authenticated', anna, `update profili set link = 'javascript:alert(1)'`))
})

test('chi contribuisce legge le proprie schede e non quelle altrui, le note interne o i percorsi in archivio', async () => {
  const { id, codice } = await contribution(anna)
  assert.match(codice, /^C3D-[0-9A-F]{8}$/)
  const [saved] = await photo(id, anna, { latitudine: 39.2931, longitudine: 16.2562, gps_origine: 'foto' })
  assert.equal(saved.chiave_originale, `originali/${saved.id}.heic`)
  assert.equal(saved.chiave_revisione, `revisione/${saved.id}.jpg`)
  await server(`insert into utilizzi (foto, elemento) values ($1, 'duomo')`, [saved.id])

  const mine = 'select c.stato, f.latitudine, u.elemento from contributi c join foto f on f.contributo = c.id join utilizzi u on u.foto = f.id'
  assert.deepEqual(await as('authenticated', anna, mine), [{ stato: 'ricevuto', latitudine: 39.2931, elemento: 'duomo' }])
  for (const table of ['contributi', 'foto', 'utilizzi'])
    assert.deepEqual(await as('authenticated', bruno, `select id from ${table}`), [], table)
  await denied(as('authenticated', anna, 'select nota_interna from contributi'))
  await denied(as('authenticated', anna, 'select chiave_originale from foto'))
  await denied(as('authenticated', anna, `update contributi set stato = 'approvato'`))
  await denied(as('authenticated', anna, `insert into contributi (tipo, luogo) values ('foto', 'Piazza Duomo')`))
})

test('un ospite può lasciare solo testo e una foto appartiene a chi ha inviato la scheda', async () => {
  const guest = await contribution(null)
  await assert.rejects(photo(guest.id, null), { code: '23502' })
  await assert.rejects(photo(guest.id, anna), { code: '23503' })
  const { id } = await contribution(anna)
  await assert.rejects(photo(id, bruno), { code: '23503' })
  await assert.rejects(photo(id, anna, { consenso: 'mai pubblicato' }), { code: '23503' })
  await invalid(photo(id, anna, { latitudine: 39.29 }))
  await invalid(photo(id, anna, { nord: 'T' }))
  await invalid(photo(id, anna, { byte_originale: 30_000_001 }))
  await invalid(server(`insert into contributi (tipo) values ('tecnico')`))
})

test('un account si elimina solo dopo aver tolto le sue foto', async () => {
  const user = '00000000-0000-4000-8000-000000000003'
  await db.query('insert into auth.users values ($1)', [user])
  const text = await contribution(user), shot = await contribution(user)
  await photo(shot.id, user)
  await assert.rejects(db.query('delete from auth.users where id = $1', [user]), { code: '23503' })
  await server('delete from contributi where id = $1', [shot.id])
  await db.query('delete from auth.users where id = $1', [user])
  assert.deepEqual(await server('select autore from contributi where id = $1', [text.id]), [{ autore: null }])
})

test('il consenso registrato è quello mostrato nella scheda', async () => {
  const [{ testo }] = await server('select testo from testi_consenso order by versione desc limit 1')
  assert.ok(readFileSync(new URL('../segnala.html', import.meta.url), 'utf8').includes(testo))
})

test('Studio abilita i revisori e registra l’uso della foto con il credito scelto', async () => {
  const { id } = await contribution(anna)
  const [saved] = await photo(id, anna, { credito: 'Foto di Anna', caricata_il: new Date().toISOString() })
  await denied(as('authenticated', bruno, 'insert into revisori (utente) values ($1)', [bruno]))
  await db.query('insert into revisori (utente) values ($1)', [bruno])
  await denied(as('authenticated', bruno, 'select utente from revisori'))
  await denied(as('authenticated', bruno, 'select file_da_revisionare($1, $2, false)', [bruno, saved.id]))
  await denied(as('authenticated', bruno, `update contributi set stato = 'approvato' where id = $1`, [id]))

  await db.query(`update contributi set stato = 'approvato' where id = $1`, [id])
  await db.query(`insert into utilizzi (foto, elemento) values ($1, 'duomo-facciata')`, [saved.id])
  const usage = `select c.stato, f.credito, u.elemento from utilizzi u
    join foto f on f.id = u.foto join contributi c on c.id = f.contributo where f.id = $1`
  assert.deepEqual(await as('authenticated', anna, usage, [saved.id]), [
    { stato: 'approvato', credito: 'Foto di Anna', elemento: 'duomo-facciata' },
  ])
  assert.deepEqual(await as('authenticated', bruno, usage, [saved.id]), [])
})

test('la raccolta esporta solo i conteggi delle foto archiviate e approvate', async () => {
  const approved = await contribution(anna)
  const rejected = await contribution(anna)
  const reference = 'duomo_facciata'
  await server(`update contributi set stato = 'approvato', riferimento = $2 where id = $1`, [approved.id, reference])
  await server(`update contributi set stato = 'respinto', riferimento = $2 where id = $1`, [rejected.id, reference])
  const archived = { credito: 'Credito riservato', latitudine: 39.2931, longitudine: 16.2562, gps_origine: 'foto', caricata_il: new Date().toISOString() }
  await photo(approved.id, anna, archived)
  await photo(approved.id, anna)
  await photo(rejected.id, anna, archived)
  await denied(as('anon', null, 'select copertura_raccolta()'))
  await denied(as('authenticated', anna, 'select copertura_raccolta()'))
  const [{ conteggi }] = await server('select copertura_raccolta() as conteggi')
  assert.deepEqual(conteggi, { [reference]: 1 })
})
