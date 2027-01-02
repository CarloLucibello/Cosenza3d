import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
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

test('ognuno accetta le condizioni una volta per versione e legge soltanto le proprie', async () => {
  const accept = (user, versione) => as('authenticated', user, 'insert into accettazioni (versione) values ($1)', [versione])
  await accept(anna, '2026-12-30-serie')
  await assert.rejects(accept(anna, '2026-12-30-serie'), { code: '23505' })
  await assert.rejects(accept(anna, 'mai pubblicato'), { code: '23503' })
  await accept(bruno, '2026-12-30-verifica')
  assert.deepEqual(await as('authenticated', anna, 'select utente, versione from accettazioni'), [{ utente: anna, versione: '2026-12-30-serie' }])
  await denied(as('authenticated', anna, `insert into accettazioni (utente, versione) values ('${bruno}', '2026-12-30-serie')`))
  await denied(as('authenticated', anna, `insert into accettazioni (versione, accettata_il) values ('2026-12-30-verifica', '2020-01-01')`))
  await denied(as('authenticated', anna, `update accettazioni set versione = '2026-12-30-verifica'`))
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

test('una foto della raccolta appartiene a chi ha inviato la scheda', async () => {
  const guest = await contribution(null)
  await assert.rejects(photo(guest.id, null), { code: '23502' })
  await assert.rejects(photo(guest.id, anna), { code: '23503' })
  const { id } = await contribution(anna)
  await assert.rejects(photo(id, bruno), { code: '23503' })
  await assert.rejects(photo(id, anna, { consenso: 'mai pubblicato' }), { code: '23503' })
  await invalid(photo(id, anna, { consenso: '2026-12-28-rilievi' }))
  await invalid(photo(id, anna, { latitudine: 39.29 }))
  await invalid(photo(id, anna, { nord: 'T' }))
  await invalid(photo(id, anna, { byte_originale: 30_000_001 }))
  await invalid(server(`insert into contributi (tipo) values ('tecnico')`))
})

test('la cattura si registra insieme a una segnalazione e si legge solo in revisione', async () => {
  const { id } = await contribution(null)
  const jpeg = Buffer.from([255, 216, 255, 217]).toString('base64')
  const report = { id: randomUUID(), descrizione: 'Manca il muro', luogo: 'Piazza Duomo', vista: [80, 250, 22, 90, -12], a_piedi: false }
  const register = (data, image = jpeg) => server('select registra_segnalazione($1, $2, $3)', [data, image, 'rete'])
  await invalid(register(report, 'YWJjZA=='))
  assert.deepEqual(await server('select id from contributi where id = $1', [report.id]), [])
  assert.deepEqual(await register({ ...report, id }), [{ registra_segnalazione: null }])
  await denied(as('anon', null, 'select registra_segnalazione($1, $2, $3)', [report, jpeg, 'rete']))
  await register(report)
  await denied(as('authenticated', anna, 'select cattura from contributi where id = $1', [report.id]))
  await denied(as('authenticated', anna, 'select cattura_da_revisionare($1, $2)', [anna, report.id]))
})

test('un account si elimina solo dopo aver tolto le sue foto', async () => {
  const user = '00000000-0000-4000-8000-000000000003'
  await db.query('insert into auth.users values ($1)', [user])
  const text = await contribution(user), shot = await contribution(user)
  await photo(shot.id, user)
  await as('authenticated', user, `insert into accettazioni (versione) values ('2026-12-30-serie')`)
  await assert.rejects(db.query('delete from auth.users where id = $1', [user]), { code: '23503' })
  await server('delete from contributi where id = $1', [shot.id])
  await db.query('delete from auth.users where id = $1', [user])
  assert.deepEqual(await server('select autore from contributi where id = $1', [text.id]), [{ autore: null }])
  assert.deepEqual(await server('select versione from accettazioni where utente = $1', [user]), [])
})

test('ciascuna versione del consenso coincide con il testo della pagina e dell’informativa collegata', async () => {
  const html = readFileSync(new URL('../fotografa.html', import.meta.url), 'utf8')
  const privacy = readFileSync(new URL('../privacy.html', import.meta.url), 'utf8')
  const reserved = privacy.split('id="scatti-riservati">')[1].split('</span>')[0]
  for (const version of ['2026-12-28-serie', '2026-12-30-serie', '2027-01-01-serie', '2026-12-30-verifica']) {
    const [{ testo }] = await server('select testo from testi_consenso where versione = $1', [version])
    const p = html.split('data-consent="' + version + '" hidden>')[1].split('</p>')[0]
    const terms = p.replace(/<a href="\.\/privacy\.html#scatti-riservati"[^>]*>[^<]+<\/a>/, reserved)
    assert.equal(terms.replace(/<[^>]*>/g, ''), testo)
    assert.equal(testo.includes('CC0'), ['2026-12-30-serie', '2027-01-01-serie'].includes(version))
    assert.equal(/riservat/.test(testo), version === '2026-12-30-serie')
  }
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

const shot = (ruolo, bytes) => ({
  id: randomUUID(), ruolo, formato: 'jpg', byte_originale: bytes, byte_revisione: bytes, larghezza: 320, altezza: 240,
})
const survey = (bytes = 1000, count = 2) => ({
  id: randomUUID(), luogo: 'Facciata di prova', credito: 'Fotografa di prova', consenso: '2026-12-28-rilievi',
  condizioni: 'Autorizzazione di prova', misure: 'Larghezza 8 m', lacune: 'Manca il fianco est',
  foto: Array.from({ length: count }, (_, i) => shot(i === 0 ? 'verifica' : 'rilievo', bytes)),
})
const series = (bytes = 1000, count = 9) => ({
  id: randomUUID(), luogo: 'Via di prova', credito: 'Fotografa di prova', consenso: '2026-12-28-serie',
  modo: 'strada', edificio: '12345678',
  foto: Array.from({ length: count }, (_, i) => ({
    ...shot((i + 1) % 8 === 0 ? 'verifica' : 'rilievo', bytes),
    istante: '2026-12-28T10:15:30.000Z', inclinazione: -12.5,
    latitudine: 39.3, longitudine: 16.25, gps_origine: 'attuale', gps_precisione: 4.5,
  })),
})
async function registerSurvey(dati, user) {
  const [{ risultato }] = await server('select registra_rilievo($1, $2) as risultato', [dati, user])
  return risultato
}

test('il manifesto conserva ordine, ruoli e permessi, senza scritture o letture altrui', async () => {
  const manifest = survey()
  const first = await registerSurvey(manifest, anna)
  assert.equal(first.stato, 'in_attesa')
  assert.deepEqual(first.foto, manifest.foto.map(({ id, ruolo }, i) => ({ id, ordine: i + 1, ruolo, caricata_il: null })))
  assert.deepEqual(await registerSurvey({ ...manifest, credito: 'Altro credito' }, anna), first)
  assert.equal(await registerSurvey(manifest, bruno), null)
  assert.equal(await registerSurvey(manifest, null), null)
  assert.deepEqual(await as('authenticated', anna, 'select condizioni, misure, lacune from contributi where id = $1', [manifest.id]), [
    { condizioni: manifest.condizioni, misure: manifest.misure, lacune: manifest.lacune },
  ])
  assert.deepEqual(await as('authenticated', anna, 'select credito, consenso, ruolo from foto where contributo = $1 order by ordine', [manifest.id]),
    manifest.foto.map(({ ruolo }) => ({ credito: manifest.credito, consenso: manifest.consenso, ruolo })))
  assert.deepEqual(await as('authenticated', bruno, 'select id from foto where contributo = $1', [manifest.id]), [])
  assert.deepEqual(await as('authenticated', bruno, 'select id from contributi where id = $1', [manifest.id]), [])
  await denied(as('authenticated', anna, 'select etag_originale from foto'))
  await denied(as('authenticated', anna, 'update foto set ordine = 2'))
  for (const role of ['anon', 'authenticated']) {
    const calls = [
      ['registra_rilievo($1, $2)', [manifest, anna]], ['rilievo_inviato($1, $2)', [manifest.id, anna]],
      ['file_rilievo($1, $2, $3)', [manifest.id, anna, manifest.foto[0].id]],
      ['fissa_file_rilievo($1, $2, $3, $4, $5)', [manifest.id, anna, manifest.foto[0].id, 'a', 'b']],
      ['conferma_foto_rilievo($1, $2, $3)', [manifest.id, anna, manifest.foto[0].id]],
    ]
    for (const [call, args] of calls) await denied(as(role, anna, 'select ' + call, args))
  }
  await server('delete from contributi where id = $1', [manifest.id])
})

test('conteggio, volume e consenso dei rilievi sono controllati prima dei caricamenti', async () => {
  const wrongRole = survey()
  wrongRole.foto[0].ruolo = 'rilievo'
  await assert.rejects(registerSurvey(wrongRole, anna), { code: '22023' })
  await assert.rejects(registerSurvey({ ...survey(), consenso: '2026-12-27' }, anna), { code: '22023' })
  await assert.rejects(registerSurvey(survey(30_000_001), anna), { code: '23514' })
  const duplicate = survey()
  duplicate.foto[1].id = duplicate.foto[0].id
  await assert.rejects(registerSurvey(duplicate, anna), { code: '23505' })

  assert.deepEqual(await registerSurvey(survey(30_000_000, 11), anna), { errore: 'volume' })
  const full = survey(30_000_000, 10)
  assert.equal((await registerSurvey(full, anna)).stato, 'in_attesa')
  assert.deepEqual(await registerSurvey(survey(), anna), { errore: 'limite' })
  assert.equal((await registerSurvey(full, anna)).stato, 'in_attesa')
  await server("update contributi set creato_il = now() - interval '25 hours' where id = $1", [full.id])
  for (let i = 0; i < 3; i++) assert.equal((await registerSurvey(survey(), anna)).stato, 'in_attesa')
  assert.deepEqual(await registerSurvey(survey(), anna), { errore: 'limite' })
  assert.equal((await registerSurvey(survey(), bruno)).stato, 'in_attesa')
  await server('delete from contributi where rilievo')
})

test('le serie ammettono scatti incompleti e fissano i metadati e il ruolo ogni ottavo', async () => {
  const manifest = series()
  for (const i of [0, 7]) Object.assign(manifest.foto[i], { focale_35: 26, gruppo_ottico: 1 })
  const registered = await registerSurvey(manifest, anna)
  assert.equal(registered.stato, 'in_attesa')
  assert.deepEqual(registered.foto.map(f => f.ruolo), manifest.foto.map(f => f.ruolo))
  assert.deepEqual(await as('authenticated', anna,
    'select modo, edificio from contributi where id = $1', [manifest.id]), [{ modo: 'strada', edificio: '12345678' }])
  assert.deepEqual(await as('authenticated', anna,
    'select ordine, ruolo, istante, inclinazione, latitudine, longitudine, gps_origine, gps_precisione from foto where contributo = $1 order by ordine', [manifest.id]),
  manifest.foto.map((f, i) => ({ ordine: i + 1, ruolo: f.ruolo, istante: new Date(f.istante), inclinazione: f.inclinazione,
    latitudine: f.latitudine, longitudine: f.longitudine, gps_origine: f.gps_origine, gps_precisione: f.gps_precisione })))
  const pending = await server('select file_da_revisionare($1, $2, false) as file', [bruno, manifest.foto[0].id])
  assert.deepEqual(pending[0].file, { chiave: null, metadati: null })
  await server('update foto set caricata_il = now() where contributo = $1', [manifest.id])
  await server("update contributi set stato = 'ricevuto' where id = $1", [manifest.id])
  const reviewed = await server('select file_da_revisionare($1, $2, false) as file', [bruno, manifest.foto[0].id])
  assert.deepEqual(reviewed[0].file.metadati.serie.scatti, manifest.foto.map(f => f.id))
  const ottica = f => [f.focale_35, f.gruppo_ottico]
  assert.deepEqual(ottica(reviewed[0].file.metadati.foto), [26, 1])
  const [{ scatti }] = await server('select scatti_da_decidere() as scatti')
  assert.deepEqual(ottica(scatti.find(s => s.foto === manifest.foto[0].id)), [26, 1])
  assert.equal(Date.parse(scatti.find(s => s.foto === manifest.foto[0].id).istante), Date.parse(manifest.foto[0].istante))
  assert.ok(!scatti.some(s => s.foto === manifest.foto[7].id))
  const ottiche = 'select focale_35, gruppo_ottico from foto where contributo = $1 order by ordine'
  assert.deepEqual((await as('authenticated', anna, ottiche, [manifest.id])).map(ottica).slice(7), [[null, null], [null, null]])
  assert.deepEqual(await as('authenticated', bruno, ottiche, [manifest.id]), [])
  await invalid(server('update foto set focale_35 = 0 where id = $1', [manifest.foto[0].id]))
  await invalid(server('update foto set gruppo_ottico = 61 where id = $1', [manifest.foto[0].id]))
  await denied(as('authenticated', bruno, 'select file_da_revisionare($1, $2, false)', [bruno, manifest.foto[0].id]))

  const one = series(1000, 1)
  one.foto[0].ruolo = 'rilievo'
  assert.equal((await registerSurvey(one, bruno)).stato, 'in_attesa')
  const wrongRole = series(1000, 8)
  wrongRole.foto[7].ruolo = 'rilievo'
  await assert.rejects(registerSurvey(wrongRole, bruno), { code: '22023' })
  await assert.rejects(registerSurvey({ ...series(1000, 1), modo: 'panorama' }, bruno), { code: '22023' })
  const badIncline = series(1000, 1)
  badIncline.foto[0].inclinazione = 91
  await assert.rejects(registerSurvey(badIncline, bruno), { code: '23514' })
  await server('delete from contributi where rilievo')
})

test('il consenso resta quello del primo invio, anche con una pagina precedente o una ripresa', async () => {
  const nuova = { ...series(1000, 8), consenso: '2026-12-30-serie' }
  const tutte = { ...series(1000, 8), consenso: '2027-01-01-serie' }
  const vecchia = series(1000, 1)
  const verifica = { ...series(1000, 1), consenso: '2026-12-30-verifica', solo_verifica: true }
  verifica.foto[0].ruolo = 'verifica'
  for (const c of [nuova, tutte, verifica, vecchia]) {
    for (const f of c.foto) delete f.byte_revisione
    const invio = await registerSurvey(c, anna)
    assert.equal(invio.stato, 'in_attesa')
    assert.deepEqual(await registerSurvey(c, anna), invio)
    const consenso = c === vecchia ? nuova.consenso : vecchia.consenso
    await assert.rejects(registerSurvey({ ...c, consenso }, anna), { code: '22023' })
    const foto = await server('select consenso, ruolo from foto where contributo = $1 order by ordine', [c.id])
    assert.deepEqual(foto, c.foto.map(f => ({ consenso: c.consenso, ruolo: f.ruolo })))
  }
  await assert.rejects(registerSurvey({ ...nuova, consenso: verifica.consenso }, anna), { code: '22023' })
  await assert.rejects(registerSurvey({ ...verifica, consenso: nuova.consenso }, anna), { code: '22023' })
  await assert.rejects(registerSurvey({ ...tutte, consenso: nuova.consenso }, anna), { code: '22023' })
  await invalid(server("update foto set ruolo = 'rilievo' where id = $1", [nuova.foto[7].id]))
  await invalid(server("update foto set ruolo = 'rilievo' where id = $1", [verifica.foto[0].id]))
  await server('delete from contributi where rilievo')
})

test('la passeggiata riservata resta privata, fuori da copertura, usi ed email di pubblicazione', async () => {
  const normal = { ...series(1000, 9), riferimento: 'prova-verifica' }
  const reserved = { ...series(1000, 9), riferimento: normal.riferimento, solo_verifica: true }
  reserved.foto.forEach(f => { f.ruolo = 'verifica' })
  const mixed = { ...reserved, foto: [{ ...reserved.foto[0], ruolo: 'rilievo' }, ...reserved.foto.slice(1)] }
  for (const invalid of [mixed, { ...reserved, modo: 'palazzo' }, { ...reserved, solo_verifica: 'true' },
    { ...reserved, solo_verifica: null }, { ...reserved, solo_verifica: undefined }, { ...survey(), solo_verifica: true }]) {
    await assert.rejects(registerSurvey(invalid, anna), { code: '22023' })
  }
  const registered = await registerSurvey(reserved, anna)
  assert.deepEqual(registered.foto.map(f => f.ruolo), Array(9).fill('verifica'))
  assert.deepEqual(await registerSurvey(reserved, anna), registered)
  await assert.rejects(registerSurvey(mixed, anna), { code: '22023' })
  await assert.rejects(registerSurvey({ ...normal, id: reserved.id }, anna), { code: '22023' })
  await registerSurvey(normal, anna)
  const ids = [reserved.id, normal.id]
  await server('update foto set caricata_il = now() where contributo = any($1::uuid[])', [ids])
  await server("update contributi set stato = 'ricevuto' where id = any($1::uuid[])", [ids])
  const [{ file }] = await server('select file_da_revisionare($1, $2, false) as file', [bruno, reserved.foto[0].id])
  assert.equal(file.metadati.serie.solo_verifica, true)
  assert.equal(file.metadati.foto.ruolo, 'verifica')
  const listing = 'select elenco_revisione($1, array[\'ricevuto\'], null) as pagina'
  const [{ pagina }] = await server(listing, [bruno])
  assert.deepEqual(pagina.contributi.filter(c => ids.includes(c.id)).map(c => [c.id, c.solo_verifica]).sort(),
    [[normal.id, false], [reserved.id, true]].sort())
  assert.deepEqual(await server(listing, [anna]), [{ pagina: null }])
  await denied(as('authenticated', bruno, listing, [bruno]))
  await denied(as('authenticated', anna, 'update contributi set solo_verifica = false where id = $1', [reserved.id]))

  const [{ usi }] = await server('select registra_usi($1) as usi', [[{ codice: registered.codice, elementi: ['facciata'] }]])
  assert.deepEqual(usi, { sconosciuti: [registered.codice], avvisi: [] })
  assert.deepEqual(await server('select stato from contributi where id = $1', [reserved.id]), [{ stato: 'ricevuto' }])
  assert.deepEqual(await server('select u.id from utilizzi u join foto f on f.id = u.foto where f.contributo = $1', [reserved.id]), [])
  await server("update contributi set stato = 'approvato' where id = any($1::uuid[])", [ids])
  const [{ copertura }] = await server('select copertura_raccolta() as copertura')
  assert.equal(copertura[normal.riferimento], normal.foto.length - 1)
  await assert.rejects(as('authenticated', bruno, "select approva_catalogo($1, 'settore-d1', '{}', 'approvato')", [reserved.id]), { code: '22023' })
  await server('delete from contributi where id = any($1::uuid[])', [ids])
})

const empty = { soggetti: {}, principali: {} }
const publicViews = async () => {
  const [{ viste, prima }] = await as('anon', null, 'select viste_raccolta() as viste, catalogo_raccolta() as prima')
  assert.deepEqual(prima, viste.principali)
  return viste
}
const listed = async (id, from = server) => {
  const [{ pagina }] = await from("select elenco_revisione($1, array['ricevuto', 'approvato'], null) as pagina", [bruno])
  return pagina.contributi.find(c => c.id === id)
}

test('il catalogo espone solo conteggi per soggetto verificato, aggiornati anche dopo modifiche e revoche', async () => {
  const c = { ...series(), riferimento: 'dato-non-verificato' }
  await registerSurvey(c, anna)
  const soggetto = 'edificio-12345678:2'
  const viste = Object.fromEntries(c.foto.filter(f => f.ruolo !== 'verifica').map((f, i) => [f.id, i ? 'scorcio' : 'frontale']))
  const approva = (v = viste, s = soggetto, atteso = 'ricevuto', recupera = false, user = bruno) =>
    as(user ? 'authenticated' : 'anon', user, 'select approva_catalogo($1,$2,$3,$4,$5) as decisione', [c.id, s, v, atteso, recupera])
  const pubblico = async () => (await publicViews()).soggetti
  await denied(approva(viste, soggetto, 'ricevuto', false, null))
  await denied(approva(viste, soggetto, 'ricevuto', false, anna))
  await denied(as('authenticated', anna, "update foto set vista_catalogo = 'frontale'"))
  await denied(as('authenticated', anna, "update contributi set soggetto_catalogo = 'settore-d1'"))
  await assert.rejects(approva(), { code: '22023' })
  await server("update contributi set stato = 'ricevuto' where id = $1", [c.id])
  await assert.rejects(approva(), { code: '22023' })
  await server('update foto set caricata_il = now() where contributo = $1', [c.id])
  for (const errate of [{}, { ...viste, [c.foto[7].id]: 'alto' }, { ...viste, [randomUUID()]: 'alto' }, { ...viste, [c.foto[0].id]: null }])
    await assert.rejects(approva(errate), { code: '22023' })
  await invalid(approva({ ...viste, [c.foto[0].id]: 'altro' }))
  await invalid(approva(viste, 'https://example.org/privato'))
  await approva(viste, soggetto, 'ricevuto', true)
  assert.deepEqual(await pubblico(), {})
  assert.deepEqual(await approva(), [{ decisione: { id: c.id, stato: 'approvato' } }])
  assert.deepEqual(await pubblico(), { [soggetto]: { frontale: 1, scorcio: 7 } })
  const voce = await listed(c.id)
  const righe = Object.fromEntries(Object.entries(viste).map(([id, vista]) => [id, [{ soggetto, vista, origine: 'persona' }]]))
  assert.deepEqual([voce.viste, voce.soggetto, voce.riservate], [righe, soggetto, [c.foto[7].id]])
  await approva({ ...viste, [c.foto[0].id]: 'incerta' }, 'settore-d1', 'approvato')
  await approva(viste, soggetto, 'approvato', true)
  assert.deepEqual(await pubblico(), { 'settore-d1': { incerta: 1, scorcio: 7 } })
  await server("select cambia_stato_revisione($1,$2,'ricevuto')", [bruno, c.id])
  assert.deepEqual(await approva(viste, soggetto, 'approvato'), [{ decisione: null }])
  assert.deepEqual(await pubblico(), {})
  await approva()
  await server('delete from contributi where id = $1', [c.id])
  assert.deepEqual(await pubblico(), {})
  assert.deepEqual((await db.query('select * from viste')).rows, [])
})

test('una foto conta per ogni palazzo che mostra e una sola volta per la zona', async () => {
  const c = series(1000, 3), [due, nessuno, una] = c.foto.map(f => f.id)
  await registerSurvey(c, anna)
  await server('update foto set caricata_il = now() where contributo = $1', [c.id])
  await server("update contributi set stato = 'approvato' where id = $1", [c.id])
  const a = { soggetto: 'edificio-a:1', vista: 'frontale' }, b = { soggetto: 'edificio-b', vista: 'scorcio' }, luogo = { soggetto: 'mancini_parco', vista: 'dettaglio' }
  const approva = async (viste, recupera = false, soggetto = a.soggetto) =>
    (await as('authenticated', bruno, "select approva_catalogo($1,$2,$3,'approvato',$4) as decisione", [c.id, soggetto, viste, recupera]))[0].decisione
  const viste = { [due]: [b, luogo, a], [nessuno]: [], [una]: 'scorcio' }

  const { viste: prima, scatti } = await listed(c.id)
  assert.equal(prima, null)
  assert.deepEqual(scatti, Object.fromEntries(c.foto.map(f => [f.id, { istante: f.istante.replace('.000Z', '+00:00'), larghezza: f.larghezza, altezza: f.altezza, latitudine: f.latitudine,
    longitudine: f.longitudine, gps_precisione: f.gps_precisione, direzione: null, nord: null, inclinazione: f.inclinazione }])))
  for (const errata of [[a, { ...a, vista: 'alto' }], Array.from({ length: 25 }, (_, i) => ({ ...a, soggetto: 'edificio-' + i })), [[a]], ['frontale'],
    [{ soggetto: a.soggetto }], [{ ...a, soggetto: null }], [{ ...a, vista: 1 }], [{ ...a, nota: '' }], a, null])
    await assert.rejects(approva({ ...viste, [due]: errata }), { code: '22023' }, JSON.stringify(errata))
  for (const errata of [{ ...a, soggetto: 'Palazzo' }, { ...a, vista: 'altro' }]) await invalid(approva({ ...viste, [due]: [errata] }))
  assert.deepEqual(await publicViews(), empty)

  assert.deepEqual(await approva(viste, true), { id: c.id, stato: 'approvato' })
  assert.deepEqual(await publicViews(), {
    soggetti: { [a.soggetto]: { frontale: 1, scorcio: 1 }, [b.soggetto]: { scorcio: 1 }, [luogo.soggetto]: { dettaglio: 1 } },
    principali: { [a.soggetto]: { scorcio: 1 }, [b.soggetto]: { scorcio: 1 } },
  })
  assert.deepEqual((await listed(c.id)).viste, { [due]: [b, a, luogo].map(v => ({ ...v, origine: 'calcolo' })), [una]: [{ soggetto: a.soggetto, vista: 'scorcio', origine: 'calcolo' }] })
  for (const [role, user] of [['anon', null], ['authenticated', anna], ['authenticated', bruno]])
    for (const query of ['select * from viste', 'delete from viste', "update viste set vista = 'alto'", 'insert into viste (foto, soggetto, vista) select foto, soggetto, vista from viste'])
      await denied(as(role, user, query))
  await assert.rejects(db.query('update viste set principale = true'), { code: '23505' })

  const nessuna = Object.fromEntries(c.foto.map(f => [f.id, []]))
  await approva(nessuna)
  assert.equal(await approva(viste, true), null)
  await server('select registra_usi($1)', [[{ codice: (await listed(c.id)).codice, elementi: [] }]])
  assert.deepEqual([(await listed(c.id)).viste, await publicViews()], [null, empty])
  await approva(Object.fromEntries(c.foto.map(f => [f.id, 'incerta'])), false, null)
  assert.deepEqual(await publicViews(), empty)
  await server('delete from contributi where id = $1', [c.id])
})

test('la Regia salva solo sulle viste ancora correnti', async () => {
  const c = series(1000, 1), [{ id: foto }] = c.foto
  await registerSurvey(c, anna)
  await server('update foto set caricata_il = now() where contributo = $1', [c.id])
  await server("update contributi set stato = 'ricevuto' where id = $1", [c.id])
  const a = { soggetto: 'edificio-a', vista: 'frontale' }, b = { soggetto: 'edificio-b', vista: 'scorcio' }, d = { soggetto: 'edificio-d', vista: 'dettaglio' }
  const decidi = (voce, origine, accolte) => server('select registra_decisioni($1,$2)', [[{
    foto, metodo: origine, soggetti: [{ ...voce, origine, p: .8 }], p: { [voce.soggetto]: .8 },
  }], accolte])
  await decidi(a, 'revisione', [c.id])
  const snapshot = async () => {
    const { soggetto, viste } = await listed(c.id)
    return { soggetto, viste }
  }
  const aperta = await snapshot(), salva = (precedenti, righe) =>
    as('authenticated', bruno, "select approva_catalogo_atteso($1,$2,$3,'approvato',$4) as decisione", [c.id, d.soggetto, righe, precedenti])
  const stessaQuery = "select approva_catalogo_atteso($1,$2,$3,'approvato',$4)"
  await denied(as('anon', null, stessaQuery, [c.id, d.soggetto, { [foto]: [a, d] }, aperta]))
  await denied(as('authenticated', anna, stessaQuery, [c.id, d.soggetto, { [foto]: [a, d] }, aperta]))
  await decidi(b, 'calcolo', [])
  const nuova = await snapshot()
  assert.deepEqual(await salva(aperta, { [foto]: [a, d] }), [{ decisione: null }])
  assert.deepEqual(await snapshot(), nuova)
  const [{ decisione }] = await salva(nuova, { [foto]: [d, b] })
  assert.deepEqual(decisione.viste, { [foto]: [{ ...d, origine: 'persona' }, { ...b, origine: 'calcolo' }] })
  await server('delete from contributi where id = $1', [c.id])
})

test('le viste già classificate passano alla nuova tabella senza perdere nulla', async () => {
  const old = await database('20270101150000')
  try {
    await old.db.query('insert into revisori (utente) values ($1)', [bruno])
    const classify = async (c, soggetto, viste) => {
      await old.server('select registra_rilievo($1, $2)', [c, anna])
      await old.server('update foto set caricata_il = now() where contributo = $1', [c.id])
      await old.server("update contributi set stato = 'ricevuto' where id = $1", [c.id])
      await old.as('authenticated', bruno, "select approva_catalogo($1,$2,$3,'ricevuto')", [c.id, soggetto, viste])
    }
    const c = series(1000, 2), senza = series(1000, 1), [prima, seconda] = c.foto.map(f => f.id)
    await classify(c, 'settore-d1', { [prima]: 'frontale', [seconda]: 'incerta' })
    await classify(senza, null, { [senza.foto[0].id]: 'incerta' })
    const snapshot = async () => (await old.server('select id, vista_catalogo from foto order by id'))
    const colonne = await snapshot()
    await old.migrate()
    const conteggi = { 'settore-d1': { frontale: 1, incerta: 1 } }
    const [dati] = await old.as('anon', null, 'select viste_raccolta() as viste, catalogo_raccolta() as prima')
    assert.deepEqual(dati, { viste: { soggetti: conteggi, principali: conteggi }, prima: conteggi })
    assert.deepEqual((await listed(c.id, old.server)).viste,
      { [prima]: [{ soggetto: 'settore-d1', vista: 'frontale', origine: 'revisione' }], [seconda]: [{ soggetto: 'settore-d1', vista: 'incerta', origine: 'calcolo' }] })
    assert.equal((await listed(senza.id, old.server)).viste, null)
    assert.deepEqual(await snapshot(), colonne)
  } finally { await old.db.close() }
})

test('le serie hanno tetti distinti di 60 invii e due gigabyte nelle 24 ore', async () => {
  for (let i = 0; i < 60; i++) assert.equal((await registerSurvey(series(1000, 1), anna)).stato, 'in_attesa')
  assert.deepEqual(await registerSurvey(series(1000, 1), anna), { errore: 'limite' })
  await server('delete from contributi where rilievo')

  const large = series(30_000_000, 10)
  for (let i = 0; i < 3; i++) assert.equal((await registerSurvey({ ...large, id: randomUUID(), foto: large.foto.map(f => ({ ...f, id: randomUUID() })) }, anna)).stato, 'in_attesa')
  assert.deepEqual(await registerSurvey({ ...large, id: randomUUID(), foto: large.foto.map(f => ({ ...f, id: randomUUID() })) }, anna), { errore: 'limite' })
  await server('delete from contributi where rilievo')
})

const single = manifest => ({ ...manifest, foto: manifest.foto.map(({ byte_revisione, ...file }) => file) })

test('una foto senza copia di revisione usa l’originale ed è ammessa solo nelle serie in jpg', async () => {
  const manifest = series(1000, 2)
  manifest.foto[1].byte_revisione = 800
  manifest.foto[0] = single({ foto: [manifest.foto[0]] }).foto[0]
  assert.equal((await registerSurvey(manifest, anna)).stato, 'in_attesa')
  const [alone, pair] = manifest.foto.map(f => f.id)
  assert.deepEqual(await server('select id, chiave_originale, chiave_revisione from foto where contributo = $1 order by ordine', [manifest.id]), [
    { id: alone, chiave_originale: `originali/${alone}.jpg`, chiave_revisione: `originali/${alone}.jpg` },
    { id: pair, chiave_originale: `originali/${pair}.jpg`, chiave_revisione: `revisione/${pair}.jpg` },
  ])
  await invalid(photo((await contribution(anna)).id, anna, { byte_revisione: null }))
  await invalid(registerSurvey(single(survey()), anna))
  const png = single(series(1000, 1))
  png.foto[0].formato = 'png'
  await invalid(registerSurvey(png, anna))

  const etags = (...args) => server('select fissa_file_rilievo($1, $2, $3, $4, $5) as ok', [manifest.id, anna, ...args]).then(([row]) => row.ok)
  assert.equal(await etags(alone, 'a', null), true)
  assert.deepEqual(await server('select etag_originale, etag_revisione from foto where id = $1', [alone]), [{ etag_originale: 'a', etag_revisione: 'a' }])
  assert.equal(await etags(alone, 'a', null), true)
  assert.equal(await etags(alone, 'b', null), false)
  assert.equal(await etags(pair, 'a', 'b'), true)
  assert.equal(await etags(pair, 'a', 'c'), false)
  const [{ risultato }] = await server('select conferma_foto_rilievo($1, $2, $3) as risultato', [manifest.id, anna, alone])
  assert.ok(risultato.foto[0].caricata_il)
  assert.deepEqual(await server('select etag_originale, etag_revisione from foto where id = $1', [alone]), [{ etag_originale: null, etag_revisione: null }])
  await server('delete from contributi where rilievo')
})

test('i volumi contano un solo file per foto', async () => {
  assert.deepEqual(await registerSurvey(single(series(30_000_000, 21)), anna), { errore: 'volume' })
  for (let i = 0; i < 3; i++) assert.equal((await registerSurvey(single(series(30_000_000, 20)), anna)).stato, 'in_attesa')
  assert.deepEqual(await registerSurvey(single(series(30_000_000, 20)), anna), { errore: 'limite' })
  await server('delete from contributi where rilievo')
})

test('il tetto dell’archivio conta tutte le foto registrate, anche in arrivo, e si cambia con una riga', async () => {
  const defineLimit = bytes => db.exec(`create or replace function public.limite_archivio() returns bigint
    language sql stable set search_path = '' as $$ select ${bytes}::bigint $$`)
  const volume = async () => Number((await server('select volume_archivio() as volume'))[0].volume)
  const legacyIds = []
  const legacy = bytes => ({
    id: legacyIds[legacyIds.push(randomUUID()) - 1], tipo: 'foto', luogo: 'Piazza Duomo',
    foto: { formato: 'jpg', byte_originale: bytes, byte_revisione: bytes, larghezza: 320, altezza: 240, credito: 'Anna', consenso: '2026-12-27' },
  })
  const register = dati => server('select registra_contributo($1, $2, null) as risultato', [dati, anna]).then(([row]) => row.risultato)
  assert.equal(Number((await server('select limite_archivio() as limite'))[0].limite), 50_000_000_000)
  const used = await volume()
  await defineLimit(used + 5000)
  try {
    const first = series(1000, 2)
    assert.equal((await registerSurvey(first, anna)).stato, 'in_attesa')
    assert.equal(await volume(), used + 4000)
    assert.deepEqual(await registerSurvey(series(1000, 1), anna), { errore: 'archivio' })
    assert.deepEqual(await register(legacy(600)), { errore: 'archivio' })
    assert.equal((await registerSurvey(first, anna)).stato, 'in_attesa')
    assert.equal((await registerSurvey(single(series(900, 1)), bruno)).stato, 'in_attesa')
    assert.deepEqual(await registerSurvey(single(series(101, 1)), bruno), { errore: 'archivio' })
    assert.equal((await register({ id: randomUUID(), tipo: 'tecnico', descrizione: 'Solo testo' })).stato, 'ricevuto')
    await server('delete from contributi where rilievo')
    assert.equal((await register(legacy(2400))).stato, 'in_attesa')
    assert.deepEqual(await register(legacy(2400)), { errore: 'archivio' })
  } finally {
    await defineLimit(50_000_000_000)
    await server('delete from contributi where id = any($1)', [legacyIds])
    await server('delete from contributi where rilievo')
  }
})
