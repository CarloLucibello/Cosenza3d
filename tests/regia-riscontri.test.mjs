import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import santoro from '../docs/verifica-fronti/isolati/santoro-riscontro.json' with { type: 'json' }
import muroSantoro from '../docs/riferimenti/facciate/santoro.json' with { type: 'json' }
import gaetanoValdesi from '../docs/verifica-fronti/isolati/gaetano-valdesi.json' with { type: 'json' }
import kennedy from '../docs/verifica-fronti/isolati/bilotti-kennedy.json' with { type: 'json' }
import { radice } from '../scripts/facciate/archivio.mjs'
import { citta, muroDi } from '../scripts/facciate/citta.mjs'
import { ottica, parete } from '../scripts/facciate/geometria.mjs'
import { apriDeposito } from '../scripts/regia/deposito.mjs'
import { rileggi } from '../scripts/regia/muro.mjs'
import { posaDocumentata } from '../scripts/regia/pose-documentate.mjs'
import { impedimentoRiscontri, riscontriDi } from '../scripts/regia/riscontri.mjs'
import { avvia } from '../scripts/regia/server.mjs'
import { lettura } from './regia-lettore.mjs'

const perId = new Map(citta().edifici.map(b => [b.id, b]))
const misura = carta => riscontriDi(carta, id => perId.get(id), posaDocumentata(carta))

function carta(caso, id) {
  const { sagoma, lato, tolleranzaPx, guide, scala, muroDaScheda, foto } = caso.fronti.find(f => f.id === id)
  const muro = muroDaScheda ? muroSantoro.muro : muroDi(perId.get(sagoma), lato)
  return { ...caso.foto.find(f => f.id === foto), sagoma, lato, muro,
    misure: { tolleranzaPx, guide: [guide[0].slice(1), guide[1]?.slice(1) ?? null], gronda: scala ?? null } }
}

test('la Santoro dà misure diverse con la posa documentata e con quella automatica', () => {
  const m = carta(santoro, 'santoro'), manuale = misura(m), auto = misura({ ...m, camera: santoro.automatica })
  assert.equal(manuale.larghezza.stato, 'incerto')
  assert.equal(manuale.larghezza.misure[0].larghezzaM.toFixed(2), '18.52')
  assert.equal(manuale.larghezza.attesaM.toFixed(2), '18.68')
  assert.equal(manuale.scala.stato, 'compatibile')
  assert.equal(manuale.scala.scartoM.toFixed(2), '1.11')
  assert.equal(auto.larghezza.stato, 'incompatibile')
  assert.equal(auto.larghezza.misure[0].larghezzaM.toFixed(2), '16.08')
  assert.equal(auto.scala.stato, 'incompatibile')
  assert.equal(auto.scala.scartoM.toFixed(2), '1.42')

  for (const diverso of [{ sha256: 'diverso' }, { size: [1537, 2048] }]) {
    const esito = misura({ ...m, ...diverso })
    assert.equal(esito.scala.stato, 'incerto')
    assert.ok(esito.scala.scartoM < 1.25)
  }
  assert.match(misura({ ...m, sagoma: m.misure.gronda.sagoma.replace(':4', ':1') }).scala.motivo, /secondo edificio/)
  const coperta = { ...m, misure: { ...m.misure, gronda: { ...m.misure.gronda, pixel: m.misure.gronda.pixel.slice(0, 1) } } }
  assert.equal(misura(coperta).scala.stato, 'incerto')
  const raggiFuori = { ...m, misure: { ...m.misure, gronda: { ...m.misure.gronda, pixel: [[300, 240], [440, 290]] } } }
  assert.match(misura(raggiFuori).scala.motivo, /non incontrano/)
  assert.match(misura({ ...m, camera: undefined }).scala.motivo, /non conserva/)
})

test('le guide misurate distinguono i fronti compatibili dai lati di Bilotti e Kennedy sospesi', () => {
  for (const id of ['gaetano-chiesa-piazza', 'valdesi-lungofiume', 'valdesi-piazza']) {
    const esito = misura(carta(gaetanoValdesi, id))
    assert.equal(esito.larghezza.stato, 'compatibile', id)
    assert.equal(esito.scala.stato, 'compatibile', id)
  }
  const torre = misura(carta(kennedy, 'kennedy-torre-nord'))
  assert.equal(torre.larghezza.stato, 'compatibile')
  assert.equal(torre.scala.stato, 'incerto')
  for (const [id, osservata, daSagoma] of [['bilotti-nord-est', '4.99', '20.76'], ['kennedy-laterale', '20.20', '6.30']]) {
    const esito = misura(carta(kennedy, id))
    assert.equal(esito.larghezza.stato, 'incompatibile', id)
    assert.equal(esito.larghezza.misure[0].larghezzaM.toFixed(2), osservata)
    assert.equal(esito.larghezza.attesaM.toFixed(2), daSagoma)
    assert.ok(impedimentoRiscontri(esito))
  }
})

test('la Regia salva le osservazioni e ricalcola gli impedimenti individuali e in gruppo', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'regia-riscontri-'))
  symlinkSync(resolve(radice, 'public'), join(dir, 'public'))
  const { base, oggetti } = lettura(), deposito = apriDeposito(dir), m = { ...rileggi(base, oggetti), id: 'muro-misurato',
    file: resolve(radice, 'docs/volo/regia/muri.jpg'), sha256: '0'.repeat(64), fiducia: 'alta', origine: { tipo: 'catalogo', titolo: 'Muro sintetico' } }
  deposito.aggiungi(m)
  deposito.aggiungi({ ...m, id: 'muro-senza-posa', camera: undefined })
  deposito.salva()
  const app = await avvia({ radice: dir, porta: 0, servizio: null, leggiSubito: false })
  t.after(async () => { await app.chiudi(); rmSync(dir, { recursive: true, force: true }) })
  const { origin, searchParams } = new URL(app.indirizzo)
  const api = async (path, body, status = 200) => {
    const r = await fetch(origin + '/api/' + path, { headers: { cookie: 'regia=' + searchParams.get('chiave'), origin, 'content-type': 'application/json' },
      ...body ? { method: 'POST', body: JSON.stringify(body) } : {} })
    const dati = await r.json()
    assert.equal(r.status, status, JSON.stringify(dati))
    return dati
  }
  const path = 'muri/' + m.id, misure = { guide: [[[360, 405], [640, 405]], null], tolleranzaPx: 6, gronda: null }
  assert.equal((await api(path)).riscontri.larghezza.stato, 'incerto')
  assert.equal((await api(path, { azione: 'salva-riscontri', misure: { ...misure, tolleranzaPx: -1 } }, 422)).errore, 'Controlla punti e tolleranze dei riscontri.')
  const r = await api(path, { azione: 'salva-riscontri', misure, camera: { pose: [0, 0, 0, 0, 0], fov: 40 } })
  assert.equal(r.riscontri.larghezza.stato, 'incompatibile')
  const riletto = await api(path)
  assert.deepEqual(riletto.misure, misure)
  assert.deepEqual(riletto.camera, m.camera)
  const suDisco = apriDeposito(dir)
  assert.equal(suDisco.aggiungi({ ...m, camera: null }), false)
  assert.equal((await api('stato')).muri.find(c => c.id === m.id).inGruppo, false)
  assert.match((await api(path, { azione: 'approva', misure: null, camera: null }, 422)).errore, /larghezza/)
  assert.deepEqual((await api('muri', { azione: 'conferma-sicuri' })).map(x => x.id), ['muro-senza-posa'])
  assert.equal((await api(path)).stato, 'nuovo')

  await api('muri/muro-senza-posa', { azione: 'riapri' })
  const { punto, lunghezza } = parete(base.muro), { pixel } = ottica(base.camera, base.size)
  const guide = [7, 13].map(h => [0, lunghezza].map(s => pixel(punto([s, base.muro.basso + h]))))
  assert.equal((await api(path, { azione: 'salva-riscontri', misure: { ...misure, guide } })).riscontri.larghezza.stato, 'compatibile')
  assert.equal((await api(path, { azione: 'approva' })).stato, 'approvato')
})
