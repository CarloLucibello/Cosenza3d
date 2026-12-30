import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { setTimeout as pausa } from 'node:timers/promises'
import { createCanvas } from '@napi-rs/canvas'
import { radice } from '../scripts/facciate/archivio.mjs'
import { avvia } from '../scripts/regia/server.mjs'
import { CODICE, servizioFinto } from './regia-servizio.mjs'

test('una passeggiata di verifica approvata lascia solo le impronte e non copre la via', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'regia-verifica-'))
  symlinkSync(join(radice, 'public'), join(dir, 'public'))
  const id = '00000000-0000-4000-8000-000000000001', edificio = '43f0bf907fff4ed6-0', luogo = 'Via Riccardo Misasi'
  const foto = new Map([2, 3].map(n => ['00000000-0000-4000-8000-00000000000' + n, createCanvas(32 * n, 48).toBuffer('image/jpeg')]))
  const c = { id, codice: 'C3D-00000001', tipo: 'foto', stato: 'ricevuto', luogo, edificio, modo: 'strada', solo_verifica: true, foto: [...foto.keys()], usate: 0, creato_il: '2026-12-28T10:00:00Z' }
  const contributi = [c]
  // The second preview has no metadata. The series must still stay out of the measurements.
  const servizio = await servizioFinto({ contributi, foto, metadati: f => f === c.foto[0] ? { serie: { id, solo_verifica: true }, foto: { id: f, ordine: 1, ruolo: 'verifica' } } : null })
  const app = await avvia({ porta: 0, radice: dir, servizio, leggiSubito: false })
  t.after(async () => { await app.chiudi(); await servizio.chiudi(); rmSync(dir, { recursive: true, force: true }) })
  const { origin, searchParams } = new URL(app.indirizzo), cookie = 'regia=' + searchParams.get('chiave')
  const api = async (path, corpo, codice = 200) => {
    const r = await fetch(origin + '/api/' + path, { headers: { cookie, origin, 'content-type': 'application/json' }, ...corpo && { method: 'POST', body: JSON.stringify(corpo) } })
    const dati = await r.json()
    assert.equal(r.status, codice, dati.errore)
    return dati
  }
  const metri = async () => (await api('vie')).find(v => v.nome === luogo).metri
  const prima = await metri(), email = 'collaudo@example.com'
  await api('accesso', { email })
  await api('accesso', { email, codice: CODICE })
  assert.ok((await api('stato')).contributi[0].solo_verifica)
  await api('contributi/' + id, { stato: 'approvato', edificio }, 422)
  await api('contributi/' + id, { stato: 'approvato' })
  let stato
  for (let i = 0; i < 200; i++) {
    stato = await api('stato')
    if (!stato.lettura.attiva) break
    await pausa(50)
  }
  assert.equal(stato.lettura.attiva, false)
  assert.equal(stato.lettura.errore, null)
  assert.deepEqual([stato.contributi.length, stato.muri.length, stato.bozza.avvisi], [0, 0, 0])
  const cache = join(dir, '.cache/regia'), archivio = JSON.parse(readFileSync(join(cache, 'stato.json'), 'utf8'))
  assert.deepEqual(archivio.riservate, [...foto.values()].map(buf => createHash('sha256').update(buf).digest('hex')))
  assert.equal(existsSync(join(cache, 'contributi', id)), false)
  assert.equal(await metri(), prima)
  const serie = { ...c, id: '00000000-0000-4000-8000-000000000004', codice: 'C3D-00000004', stato: 'ricevuto', solo_verifica: false, viste: null, usate: 1 }
  contributi.push(serie)
  await api('stato?aggiorna')
  assert.equal(await metri(), prima)
  serie.stato = 'approvato'
  const [a, b] = serie.foto
  const { catalogo } = await api('stato?aggiorna')
  assert.deepEqual(catalogo.map(c => c.viste), [{ [a]: 'incerta', [b]: 'incerta' }])
  assert.equal(await metri(), prima)
  assert.equal(serie.soggetto, 'edificio-' + edificio)
  await api('contributi/' + serie.id, { stato: 'approvato', viste: { [a]: 'frontale', [b]: 'scorcio' } })
  assert.ok(await metri() < prima)
  await api('contributi/' + serie.id, { stato: 'ricevuto' })
  assert.equal(await metri(), prima)
})
