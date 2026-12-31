import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { apriDeposito } from '../scripts/regia/deposito.mjs'
import { primaLettura, rapporto, registraDecisione, registraEsito } from '../scripts/regia/rapporto.mjs'

const elenco = [
  { id: 'uscita', stato: 'approvato', codice: 'A', foto: ['uno', 'due', 'tre', 'copia', 'ottava'], riservate: ['ottava'] },
  { id: 'controllo', stato: 'approvato', codice: 'B', foto: ['quattro'], solo_verifica: true },
  { id: 'in-coda', stato: 'ricevuto', codice: 'C', foto: ['cinque'], solo_verifica: true },
]
const archiviati = () => ({
  uscita: { letto: true, utili: { uno: 'a', due: 'b', tre: 'c', ottava: 'd' } },
  controllo: { letto: true, verifiche: ['quattro'] }, 'in-coda': { letto: true, verifiche: ['cinque'] },
})
const originale = {
  id: 'lettura', foto: 'uno', fotoLavoro: ['uno', 'due'], sagoma: '543f4a9de3ed4555-0:4', lato: 2,
  origine: { tipo: 'contributo', contributo: 'uscita' }, fiducia: 'alta', serie: true,
  muro: { alto: 4 },
  piani: [{}, {}, {}], aperture: [{ tipo: 'W' }, { tipo: 'B' }], angoli: [[100, 90]], file: '/privato/foto.jpg',
}
const chiave = originale.sagoma + '/2'
const esito = { chiave, esito: 'primo', lavoro: ['uno', 'due'], verifica: 'quattro', edificio: true, corrette: 2, leggibili: 2 }
const dati = () => ({ muri: {}, contributi: archiviati(), riservate: [] })
function aggiungi(stato, m = originale) {
  primaLettura(stato, m)
  stato.muri[m.id] = { ...m, stato: 'approvato' }
}

test('il rapporto distingue i lati in pianta, quelli ripresi, le proposte e i risultati verificati', t => {
  const dir = mkdtempSync(join(tmpdir(), 'prova-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const deposito = apriDeposito(dir), { stato } = deposito
  stato.contributi = archiviati()
  const vuoto = rapporto(stato, elenco)
  assert.deepEqual(vuoto.tratti.map(t => t.lati), [8, 6])
  assert.equal(vuoto.totale.percentuale, null)
  assert.equal(vuoto.totale.minuti, null)
  assert.deepEqual(vuoto.foto.lavoro.map(f => f.id), ['uno', 'due', 'tre'])
  assert.deepEqual(vuoto.foto.verifica.map(f => f.id), ['quattro'])
  assert.ok(deposito.aggiungi(originale))
  const m = stato.muri.lettura
  assert.ok(registraEsito(stato, elenco, esito))
  registraDecisione(stato, m, structuredClone(m), 90_000)
  m.stato = 'approvato'
  const { totale } = rapporto(stato, elenco)
  assert.deepEqual([totale.letti, totale.primo, totale.percentuale, totale.minuti], [1, 0, 0, 1.5])
  assert.equal(registraEsito(stato, elenco, esito), undefined)
  for (const [i, tipo] of ['errato', 'insufficiente', 'intervento'].entries()) {
    const { chiave } = vuoto.righe[8 + i]
    assert.equal(registraEsito(stato, elenco, { chiave, esito: tipo, minuti: .5, lavoro: ['tre'], verifica: 'quattro' }), undefined)
  }
  deposito.salva()
  const r = rapporto(apriDeposito(dir).stato, elenco)
  assert.deepEqual(r.totale, {
    lati: 14, ripresi: 4, letti: 1, attesa: 0, primo: 1, intervento: 1, errato: 1, insufficiente: 1,
    percentuale: 25, minuti: 3, cronometrati: 4,
  })
  assert.deepEqual(r.tratti.map(t => t.percentuale), [100, 0])
  assert.ok(!JSON.stringify(r).includes('privato'))
})

test('il primo tentativo non si sostituisce scegliendo una lettura migliore', () => {
  for (const modifica of [{ lato: 1 }, { muro: { alto: 4.1 } }, { piani: [] }, { angoli: [[110, 93]] }, { aperture: [] }]) {
    const stato = dati()
    aggiungi(stato)
    const m = stato.muri.lettura, nuovo = { ...m, ...modifica }
    registraDecisione(stato, m, nuovo, 5000)
    Object.assign(m, nuovo)
    aggiungi(stato, { ...originale, id: 'altra', piani: [{}] })
    const { totale, righe } = rapporto(stato, elenco)
    assert.equal(righe[0].prima.piani, 2)
    assert.equal(totale.ripresi, 1)
    assert.ok(registraEsito(stato, elenco, esito))
    assert.equal(registraEsito(stato, elenco, { ...esito, esito: 'intervento' }), undefined)
  }
  for (const extra of [{ propostaBassa: {} }, { fiducia: 'media' }, { serie: false }, { fotoLavoro: ['uno'] }]) {
    const stato = dati()
    aggiungi(stato, { ...originale, ...extra })
    assert.ok(registraEsito(stato, elenco, esito))
  }
  const stato = dati()
  aggiungi(stato, { ...originale, origine: { tipo: 'catalogo' } })
  assert.equal(rapporto(stato, elenco).totale.ripresi, 0)
  assert.equal(registraEsito(stato, elenco, { chiave, esito: 'insufficiente', lavoro: ['uno', 'due'] }), undefined)
  aggiungi(stato)
  assert.ok(registraEsito(stato, elenco, esito))
})

test('nessun credito senza lavoro e conferma indipendenti, anche dopo il ritiro di una fonte', () => {
  const stato = dati()
  aggiungi(stato)
  for (const extra of [
    { chiave: '__proto__' }, { esito: 'si' }, { verifica: null }, { verifica: 'uno' }, { verifica: 'ottava' }, { verifica: 'cinque' },
    { lavoro: [] }, { lavoro: ['uno', 'due', 'quattro'] }, { lavoro: ['uno', 'due', 'copia'] }, { lavoro: ['tre'] },
    { edificio: false }, { minuti: -1 }, { corrette: 1 }, { grondaM: '0' }, { spigoliPx: -1 },
    { corrette: null, leggibili: null }, { corrette: 0, leggibili: 0 }, { corrette: 3, leggibili: 3 },
  ]) assert.ok(registraEsito(stato, elenco, { ...esito, ...extra }))
  assert.equal(registraEsito(stato, elenco, esito), undefined)
  stato.contributi.controllo.verifiche = []
  assert.equal(rapporto(stato, elenco).totale.primo, 0)
  assert.ok(registraEsito(stato, elenco, esito))
  stato.contributi.controllo.verifiche.push('quattro')
  for (const fonte of ['uscita', 'controllo']) {
    const r = rapporto(stato, elenco.filter(c => c.id !== fonte))
    assert.equal(r.totale.primo, 0)
    assert.equal(r.totale.ripresi, 1)
    assert.equal(r.righe[0].sospeso, true)
  }
  stato.riservate.push('b')
  assert.equal(rapporto(stato, elenco).totale.primo, 0)
})

test('una nuova verifica dopo il ritiro conserva la prima lettura del solo piano terra', () => {
  const stato = dati()
  aggiungi(stato, { ...originale, fiducia: 'media', aperture: [], piani: [{}],
    letturaBassa: { pianoTerra: { aperture: [{}, {}] } } })
  assert.equal(registraEsito(stato, elenco, esito), undefined)
  const nuovo = [elenco[0], { ...elenco[2], stato: 'approvato' }]
  const r = rapporto(stato, nuovo).righe[0]
  assert.ok(r.sospeso && !r.mancano)
  assert.equal(registraEsito(stato, nuovo, { chiave, lavoro: esito.lavoro, esito: 'attesa' }), undefined)
  assert.equal(registraEsito(stato, nuovo, { ...esito, verifica: 'cinque' }), undefined)
  const risultato = rapporto(stato, nuovo)
  assert.equal(risultato.totale.primo, 1)
  assert.equal(risultato.righe[0].prima.terra, 2)
  assert.equal(risultato.righe[0].prima.piani, 0)
  const m = stato.muri.lettura
  registraDecisione(stato, m, { ...m, letturaBassa: undefined }, 1000)
  assert.equal(rapporto(stato, nuovo).totale.primo, 0)
  assert.ok(registraEsito(stato, nuovo, { ...esito, verifica: 'cinque' }))
})
