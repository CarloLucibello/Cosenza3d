import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { applica, parete } from '../scripts/facciate/geometria.mjs'
import { sagome } from '../scripts/facciate/citta.mjs'
import { radice } from '../scripts/facciate/archivio.mjs'
import { apriDeposito } from '../scripts/regia/deposito.mjs'
import { componi, impedimento, leggibile, prospettoDi, proiezione, rileggi } from '../scripts/regia/muro.mjs'
import { pubblica, unisciProspetti, unisciVie } from '../scripts/regia/pubblica.mjs'
import { avvia } from '../scripts/regia/server.mjs'
import { classifica } from '../scripts/regia/vie.mjs'
import { LATO, lettura, SAGOMA } from './regia-lettore.mjs'
import { CODICE, servizioFinto } from './regia-servizio.mjs'

const { base, oggetti } = lettura(), card = rileggi(base, oggetti), { lunghezza } = parete(base.muro)
const somma = list => list.reduce((a, b) => a + b, 0)
function cartella(t) {
  const dir = mkdtempSync(join(tmpdir(), 'regia-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('dai quattro angoli e dalle sagome escono i piani e le campate del gioco', () => {
  assert.equal(impedimento(card), null)
  assert.ok(leggibile(card))
  const { floors, rows, bayWidths } = prospettoDi(card)
  assert.equal(floors, 5)
  assert.deepEqual(rows, Array(5).fill('WWWWW'))
  assert.ok(Math.abs(somma(bayWidths) - lunghezza) < .01)
  assert.ok(bayWidths.every(w => Math.abs(w - lunghezza / 5) < .1))
})

test('i ritocchi seguono il punto della foto anche dopo aver spostato gli angoli', () => {
  const vano = card.aperture.find(a => a.piano === 2), centro = a => [a.s, (a.basso + a.alto) / 2], pixel = p => applica(proiezione(card).H, p)
  const ritocchi = [{ pixel: pixel(centro(vano)), tipo: 'B' }, { pixel: pixel(centro(card.aperture.at(-1))), tipo: null }]
  const angoli = card.angoli.map(([u, v]) => [u + 4, v - 3])
  for (const scelte of [{ ritocchi }, { ritocchi, angoli }]) {
    const out = componi(card, scelte, oggetti)
    assert.equal(out.aperture.length, 24)
    assert.equal(prospettoDi(out).rows.join('').replaceAll('W', ''), 'B.')
  }
  const tolta = componi(card, { ritocchi: [ritocchi[1]] }, oggetti)
  assert.deepEqual(prospettoDi(componi(card, { ritocchi: [ritocchi[1], { pixel: ritocchi[1].pixel }] }, oggetti)).rows, prospettoDi(card).rows)
  assert.equal(tolta.aperture.length, 24)
  assert.equal(prospettoDi(componi(card, { piani: 4 }, oggetti)).floors, 4)
  assert.throws(() => componi(card, { angoli: [card.angoli[0], card.angoli[2], card.angoli[1], card.angoli[3]] }, oggetti), /Angoli/)
})

test('una lettura povera non arriva in coda e una sbagliata non entra nel gioco', () => {
  assert.equal(leggibile({ ...card, aperture: card.aperture.slice(0, 2) }), false)
  assert.equal(leggibile({ ...card, aperture: card.aperture.filter(a => a.piano === 1) }), false)
  assert.match(impedimento({ ...card, piani: Array(40).fill(card.piani[0]) }), /piani/)
  const [a] = card.aperture
  assert.match(impedimento({ ...card, aperture: [a, { ...a, s: a.s + .65 }] }), /troppo vicine/)
  assert.match(impedimento({ ...card, aperture: [{ ...a, tipo: '<b>' }] }), /non valida/)
})

test('la classifica delle vie conta i palazzi che si affacciano e ignora quelli già a posto', () => {
  const casa = (id, x) => ({ id, ring: [[x, -20], [x + 12, -20], [x + 12, -8], [x, -8]] }), edifici = [casa('a:1', 0), casa('b:1', 14), casa('c:1', 28), casa('lontana', 900)]
  const vie = [{ nome: 'Via Prova', tratti: [[[-10, 0], [60, 0]]] }, { nome: 'Via Vuota', tratti: [[[0, 500], [50, 500]]] }]
  const misura = livello => classifica({ vie, edifici, fatto: id => id === 'a:1', copertura: id => id === 'b:1' ? 'base' : livello })
  const [via, ...altre] = misura('ignota')
  assert.deepEqual(altre, [])
  assert.deepEqual([via.nome, via.palazzi, via.mancano, via.metri], ['Via Prova', 3, 1, 12])
  const [parziale] = misura('parziale')
  assert.equal(parziale.metri, via.metri)
  assert.equal(parziale.peso, via.peso / 2)
  assert.equal(misura('base')[0].mancano, 0)
})

test('le decisioni restano dopo una nuova lettura e le foto private solo finché servono', t => {
  const dir = cartella(t), id = '00000000-0000-4000-8000-000000000001', d = apriDeposito(dir), muro = { id: 'm', sagoma: 'x', lato: 0, origine: { contributo: id } }
  assert.equal(statSync(resolve(dir, '.cache/regia')).mode & 0o777, 0o700)
  assert.ok(d.aggiungi(muro))
  mkdirSync(d.cartellaDi(id), { recursive: true })
  assert.equal(d.pulisci(id), false)
  d.stato.muri.m.stato = 'scartato'
  d.salva()
  assert.equal(statSync(resolve(dir, '.cache/regia/stato.json')).mode & 0o777, 0o600)
  assert.equal(apriDeposito(dir).aggiungi(muro), false)
  assert.ok(d.pulisci(id) && !existsSync(d.cartellaDi(id)))
  assert.throws(() => d.cartellaDi('../..'))
})

test('la pubblicazione unisce i dati, spinge un ramo e apre la pull request senza toccare il checkout', async t => {
  assert.deepEqual(unisciVie({ vie: ['Via B', 'Via C'] }, { 'Via A': true, 'Via C': false }), { vie: ['Via A', 'Via B'] })
  const muro = { sagoma: 'x:1', lato: 2, prospetto: { floors: 3 } }
  assert.deepEqual(unisciProspetti({ 'x:1': { 0: { floors: 2 }, 2: { wall: '#ccaa99' } } }, [muro])['x:1'], { 0: { floors: 2 }, 2: { wall: '#ccaa99', floors: 3 } })
  const dir = cartella(t), origine = join(dir, 'origine.git'), copia = join(dir, 'copia'), gh = join(dir, 'gh'), git = (...a) => execFileSync('git', ['-C', copia, ...a], { encoding: 'utf8' }).trim()
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origine])
  execFileSync('git', ['clone', '-q', origine, copia], { stdio: 'ignore' })
  git('config', 'user.name', 'Prova'); git('config', 'user.email', 'prova@example.com')
  mkdirSync(join(copia, 'public/data'), { recursive: true })
  writeFileSync(join(copia, 'public/data/contributi-usati.json'), '[]\n')
  git('add', '.'); git('commit', '-qm', 'Inizio'); git('push', '-q', 'origin', 'HEAD:main')
  writeFileSync(gh, `#!/bin/sh\nprintf '%s\\n' "$@" > '${dir}/chiamata'\necho https://example.org/pull/1\n`)
  chmodSync(gh, 0o755)
  const { url, ramo } = await pubblica(copia, { muri: [{ ...muro, via: 'Via Prova' }], vie: { 'Via Prova': true }, avvisi: [{ codice: 'C3D-00000001' }] }, { gh })
  assert.equal(url, 'https://example.org/pull/1')
  const file = nome => JSON.parse(execFileSync('git', ['-C', origine, 'show', `${ramo}:public/data/${nome}`], { encoding: 'utf8' }))
  assert.equal(file('prospetti.json')['x:1'][2].floors, 3)
  assert.deepEqual(file('richieste-foto.json'), { vie: ['Via Prova'] })
  assert.equal(file('contributi-usati.json')[0].codice, 'C3D-00000001')
  assert.equal(git('status', '--porcelain'), '')
  assert.equal(git('worktree', 'list').split('\n').length, 1)
  assert.equal(git('branch', '--list', 'cl/*'), '')
  assert.match(readFileSync(join(dir, 'chiamata'), 'utf8'), /--base\nmain\n--head\ncl\/regia-/)
})

test('la Regia risponde solo a chi ha la chiave, dalla propria pagina', async t => {
  const dir = cartella(t), id = '00000000-0000-4000-8000-000000000001', foto = '00000000-0000-4000-8000-000000000002'
  symlinkSync(resolve(radice, 'public'), join(dir, 'public'))
  const contributi = [{ id, codice: 'C3D-00000001', tipo: 'foto', stato: 'ricevuto', luogo: 'Via Prova', modo: 'palazzo', edificio: SAGOMA, vista: null, foto: [foto], usate: 0, creato_il: '2026-12-28T10:00:00Z' }]
  const servizio = await servizioFinto({ contributi, foto: new Map([[foto, readFileSync(resolve(radice, 'docs/volo/fotografa.jpg'))]]) })
  const inviate = [], app = await avvia({ porta: 0, radice: dir, servizio, leggiSubito: false, lettore: resolve(radice, 'tests/regia-lettore.mjs'), pubblica: async (_, bozza) => { inviate.push(bozza); return { url: 'https://example.org/pull/1' } } })
  t.after(async () => { await app.chiudi(); await servizio.chiudi() })
  const { origin, search, port } = new URL(app.indirizzo), cookie = 'regia=' + search.slice('?chiave='.length)
  const chiedi = (path, { corpo, headers = {} } = {}) => fetch(origin + path, { redirect: 'manual', ...corpo ? { method: 'POST', body: JSON.stringify(corpo) } : {}, headers: { cookie, ...corpo ? { origin, 'content-type': 'application/json' } : {}, ...headers } })
  const dati = async (...a) => { const r = await chiedi(...a); assert.equal(r.status, 200, await r.clone().text()); return r.json() }

  assert.equal((await chiedi('/', { headers: { cookie: '' } })).status, 403)
  assert.equal((await chiedi('/?chiave=altra')).status, 403)
  assert.equal((await chiedi('/' + search, { headers: { cookie: '' } })).status, 303)
  assert.match((await chiedi('/')).headers.get('content-security-policy'), /default-src 'none'/)
  assert.equal((await chiedi('/api/vie', { corpo: { nomi: [] }, headers: { origin: 'https://example.org' } })).status, 403)
  assert.equal(await new Promise(ok => request({ port, host: '127.0.0.1', path: '/', headers: { host: 'example.org', cookie } }, r => ok(r.statusCode)).end()), 403)
  assert.equal((await chiedi('/../server.mjs')).status, 404)

  assert.equal((await dati('/api/stato')).raccolta.collegata, false)
  assert.deepEqual(await dati('/api/accesso', { corpo: { email: 'collaudo@example.com' } }), { collegata: false })
  assert.equal((await chiedi('/api/accesso', { corpo: { email: 'collaudo@example.com', codice: '000000' } })).status, 422)
  assert.deepEqual(await dati('/api/accesso', { corpo: { email: 'collaudo@example.com', codice: CODICE } }), { collegata: true })
  assert.deepEqual((await dati('/api/stato')).contributi.map(c => c.id), [id])
  for (const s of ['approvato', 'ricevuto', 'approvato']) await dati('/api/contributi/' + id, { corpo: { stato: s } })
  let stato
  do { await new Promise(ok => setTimeout(ok, 60)); stato = await dati('/api/stato') } while (stato.lettura.attiva)
  assert.equal(stato.lettura.errore, null)
  assert.equal(stato.raccolta.archivio, 92)
  assert.deepEqual([stato.contributi.length, stato.muri.length], [0, 1])

  const privata = join(dir, '.cache/regia/contributi', id), [{ id: muroId }] = stato.muri, muro = await dati('/api/muri/' + muroId)
  assert.ok(existsSync(join(privata, foto + '.jpg')))
  assert.equal(muro.file, undefined)
  assert.ok(muro.lati.some(l => l.sagoma === SAGOMA && l.lato === LATO))
  assert.equal((await chiedi('/api/muri/' + muroId, { corpo: { azione: 'approva', aperture: [{ piano: 1 }] } })).status, 422)
  await dati('/api/muri/' + muroId, { corpo: { azione: 'approva' } })
  await dati('/api/vie', { corpo: { nomi: ['Via Popilia'] } })
  const vie = await dati('/api/vie')
  assert.equal((await chiedi('/api/scatti?via=via-ignota')).status, 404)
  assert.ok(vie.every(v => !v.fronti))
  assert.equal(vie.find(v => v.nome === 'Via Popilia').chiesta, true)
  const schede = vie.filter(v => v.scheda)
  assert.deepEqual(schede.map(v => v.nome).sort(), ['Piazza Loreto', 'Via Riccardo Misasi'])
  for (const { scheda: { pianta, riferimenti } } of schede) {
    assert.equal(riferimenti.length, pianta === 'misasi' ? 1 : 3)
    assert.equal((await chiedi('/' + pianta + '.svg')).headers.get('content-type'), 'image/svg+xml')
    for (const { url, nota, lati } of riferimenti) {
      assert.match(url, /^https:\/\//)
      assert.ok(nota.trim())
      for (const chiave of Object.values(lati ?? {})) {
        const [id, lato] = chiave.split('/')
        assert.ok(sagome([id]).find(b => b.id === id)?.ring[lato], chiave)
      }
    }
  }
  assert.deepEqual((await dati('/api/stato')).bozza, { muri: 1, vie: 1, avvisi: 1 })
  assert.deepEqual(await dati('/api/pubblica', { corpo: {} }), { url: 'https://example.org/pull/1' })
  assert.equal(inviate[0].muri[0].prospetto.floors, 5)
  assert.equal(inviate[0].avvisi[0].codice, 'C3D-00000001')
  assert.equal(existsSync(privata), false)
  assert.deepEqual((await dati('/api/stato')).bozza, { muri: 0, vie: 0, avvisi: 0 })
})
