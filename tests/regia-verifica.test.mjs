import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { setTimeout as pausa } from 'node:timers/promises'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { radice } from '../scripts/facciate/archivio.mjs'
import { preparaContributo } from '../scripts/regia/raccolta.mjs'
import { avvia } from '../scripts/regia/server.mjs'
import { CODICE, servizioFinto } from './regia-servizio.mjs'

test('una passeggiata di verifica approvata lascia solo le impronte e non copre la via', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'regia-verifica-'))
  symlinkSync(join(radice, 'public'), join(dir, 'public'))
  const id = '00000000-0000-4000-8000-000000000001', edificio = '43f0bf907fff4ed6-0', luogo = 'Via Riccardo Misasi'
  const quadro = await loadImage(join(radice, 'docs/volo/campagna-gaetano-scala.jpg'))
  const originale = createCanvas(quadro.width, quadro.height)
  originale.getContext('2d').drawImage(quadro, 0, 0)
  const foto = new Map([
    ['00000000-0000-4000-8000-000000000002', originale.toBuffer('image/jpeg', 92)],
    ['00000000-0000-4000-8000-000000000003', createCanvas(96, 48).toBuffer('image/jpeg')],
  ])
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
  await api('rapporto', undefined, 409)
  await api('accesso', { email })
  await api('accesso', { email, codice: CODICE })
  assert.ok((await api('stato')).contributi[0].solo_verifica)
  assert.deepEqual((await api('rapporto')).foto.verifica, [])
  await api('contributi/' + id, { stato: 'approvato', viste: Object.fromEntries(c.foto.map(f => [f, [{ soggetto: 'edificio-' + edificio, vista: 'frontale' }]])) }, 422)
  await api('contributi/' + id, { stato: 'approvato' })
  const lettura = async () => {
    for (let i = 0; i < 200; i++) {
      const stato = await api('stato')
      if (!stato.lettura.attiva) {
        assert.equal(stato.lettura.errore, null)
        return stato
      }
      await pausa(50)
    }
    assert.fail('Lettura ancora in corso')
  }
  const stato = await lettura()
  const rapporto = await api('rapporto')
  assert.deepEqual(rapporto.foto.verifica.map(f => f.id), c.foto)
  assert.equal(rapporto.totale.ripresi, 0)
  await api('rapporto', { chiave: rapporto.righe[0].chiave, lavoro: c.foto, esito: 'errato' }, 422)
  assert.deepEqual([stato.contributi.length, stato.muri.length, stato.bozza.avvisi], [0, 0, 0])
  const cache = join(dir, '.cache/regia'), archivio = JSON.parse(readFileSync(join(cache, 'stato.json'), 'utf8'))
  assert.deepEqual(archivio.riservate, [...foto.values()].map(buf => createHash('sha256').update(buf).digest('hex')))
  assert.equal(existsSync(join(cache, 'contributi', id)), false)
  assert.equal(await metri(), prima)
  const serie = { ...c, id: '00000000-0000-4000-8000-000000000004', codice: 'C3D-00000004', stato: 'ricevuto', solo_verifica: false, viste: null, usate: 1 }
  contributi.push(serie)
  await api('stato?aggiorna')
  assert.equal(await metri(), prima)
  const [a, b] = serie.foto, suo = vista => [{ soggetto: 'edificio-' + edificio, vista }]
  Object.assign(serie, { stato: 'approvato', soggetto: 'edificio-' + edificio, viste: { [a]: suo('incerta'), [b]: suo('incerta') } })
  await api('stato?aggiorna')
  assert.equal(await metri(), prima)
  const { precedenti } = await api(`contributi/${serie.id}/palazzi`)
  await api('contributi/' + serie.id, { stato: 'approvato', viste: { [a]: suo('frontale'), [b]: suo('scorcio') }, precedenti })
  assert.ok(await metri() < prima)
  await api('contributi/' + serie.id, { stato: 'ricevuto' })
  assert.equal(await metri(), prima)

  const w = quadro.width * .60, h = quadro.height * .62, f = '00000000-0000-4000-8000-000000000006'
  const ritagliata = createCanvas(640, Math.round(640 * h / w))
  ritagliata.getContext('2d').drawImage(quadro, quadro.width * .1, quadro.height * .2, w, h, 0, 0, ritagliata.width, ritagliata.height)
  const copia = ritagliata.toBuffer('image/jpeg', 64)
  foto.set(f, copia)
  const invio = { ...serie, id: '00000000-0000-4000-8000-000000000005', codice: 'C3D-00000005', stato: 'ricevuto', viste: null, foto: [f], usate: 0 }
  contributi.push(invio)
  await api('stato?aggiorna')
  await api('contributi/' + invio.id, { stato: 'approvato' })
  const dopo = await lettura()
  assert.deepEqual((await api('rapporto')).foto.lavoro, [])
  assert.match(dopo.catalogo.find(c => c.id === invio.id).nota, /foto simile a una vista di verifica/)
  assert.equal(dopo.muri.length, 0)
  assert.equal(existsSync(join(cache, 'contributi', invio.id)), false)
  assert.ok(JSON.parse(readFileSync(join(cache, 'stato.json'), 'utf8')).riservate.includes(createHash('sha256').update(copia).digest('hex')))
})

test('la lista delle foto riservate vale anche quando mancano i metadati della copia', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'regia-ruoli-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const raccolta = { anteprima: async (_, id) => ({ file: id + '.jpg', metadati: null }) }
  const contributo = { id: 'mista', foto: ['lavoro', 'controllo'], riservate: ['controllo'] }
  await preparaContributo(raccolta, { cartellaDi: () => dir }, contributo, () => ({ larghezza: 640, altezza: 480 }))
  const { foto } = JSON.parse(readFileSync(join(dir, 'serie.json'), 'utf8'))
  assert.deepEqual(foto.map(f => f.ruolo), ['rilievo', 'verifica'])
})
