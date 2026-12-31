import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { leggiMisureSuolo, scartoSuolo, valutaMisureSuolo } from '../scripts/ciclo/riscontri-suolo.mjs'
import { sezioniInFoto } from '../scripts/ciclo/sezioni.mjs'
import { ottica } from '../scripts/facciate/geometria.mjs'

const camera = { pose: [0, 101.5, 0, 0, 0], fov: 60 }
const size = [1280, 960], vista = ottica(camera, size)
const vuoto = new Set()

test('Otto pixel al cordolo valgono circa sei centimetri a 3 m e oltre mezzo metro a 10 m', () => {
  const [vicino, lontano] = [3, 10].map(d => {
    const bordo = [0, 100, -d]
    return scartoSuolo(vista, bordo, vista.pixel(bordo), 8)
  })
  for (const r of [vicino, lontano]) {
    assert.equal(r.scartoPx, 0)
    assert.ok(r.scartoM < 1e-10)
    assert.equal(r.intervalloM[0], 0)
  }
  assert.ok(vicino.incertezzaM > .05 && vicino.incertezzaM < .08)
  assert.ok(lontano.incertezzaM > .55 && lontano.incertezzaM < .75)
  const bordo = [0, 100, -200], r = scartoSuolo(vista, bordo, vista.pixel(bordo), 8)
  assert.equal(r.scartoM, undefined)
  assert.match(r.motivo, /sfiorano/)
})

test('Il riscontro usa progressiva e lato, conserva i rischi e richiede una scala indipendente', () => {
  const tratto = { da: [2, 0], a: [2, -10], sezioni: [{ metro: 3, sinistra: { cordolo: -2, rialzoCm: 12 } }, { metro: 10 }] }
  const sezioni = sezioniInFoto(tratto, camera, size, () => 100)
  const sha256 = 'a'.repeat(64), foto = { id: 'prova', sha256, camera, size }, scatto = { caso: 'prova', foto }
  const punto = { id: 'P', metro: 3, lato: 'sinistra', tipo: 'carreggiata', marginePx: 2, pixel: vista.pixel([0, 100, -3.4]) }
  const scheda = { foto, marginePosaPx: 3, punti: [punto] }
  const opzioni = { scala: 'compatibile', tolleranzaM: .25 }
  const valuta = (cambio = {}, impostazioni = opzioni, misurata = scatto) =>
    valutaMisureSuolo({ ...scheda, punti: [{ ...punto, ...cambio }] }, misurata, sezioni, impostazioni).punti[0]
  const scarto = valuta()
  assert.equal(scarto.stato, 'incompatibile')
  assert.equal(scarto.margineTotalePx, 5)
  assert.ok(Math.abs(scarto.scartoM - .4) < 1e-10)
  assert.equal(valuta({ pixel: vista.pixel([0, 100, -3]) }).stato, 'compatibile')
  assert.equal(valuta({}, { ...opzioni, tolleranzaM: .4 }).stato, 'incerto')
  assert.equal(valuta({ rischio: 'Scorcio della base parzialmente coperto.' }).stato, 'incerto')
  assert.equal(valuta({}, { ...opzioni, scala: 'incerta' }).stato, 'incerto')
  assert.equal(valuta({ lato: 'destra' }).stato, 'non valutabile')
  assert.ok(valuta({ pixel: [2, 850] }).rischi.some(r => r.includes('bordo della foto')))
  assert.equal(valuta({ pixel: [1280, 1] }).scartoPx, undefined)
  assert.equal(valuta({}, opzioni, null).scartoPx, undefined)
  assert.equal(valuta({}, { ...opzioni, motivo: 'Posa incompatibile.' }).scartoPx, undefined)
})

test('Le letture rimangono legate all’impronta, alla fonte di lavoro e alla data di annotazione', () => {
  const caso = JSON.parse(readFileSync(new URL('../docs/foto-citta/gaetano-misure-suolo.json', import.meta.url)))
  const fonti = JSON.parse(readFileSync(new URL('../docs/riferimenti/arenella-e-spirito-santo.json', import.meta.url))).foto
  const fontiAmmesse = { ids: vuoto, digests: vuoto }
  const { rilevazione, schede } = leggiMisureSuolo(caso, fonti, fontiAmmesse)
  assert.equal(rilevazione.data, '2026-12-31')
  assert.equal(schede[0].foto.fonte, 'Wikimedia Commons')
  assert.equal(schede[0].foto.data, '2022-05-01')
  assert.throws(() => leggiMisureSuolo(caso, fonti, { ids: vuoto, digests: new Set([schede[0].foto.sha256]) }), /foto riservata/)
  const altraImpronta = { ...caso, foto: [{ ...caso.foto[0], sha256: '0'.repeat(64) }] }
  assert.throws(() => leggiMisureSuolo(altraImpronta, fonti, fontiAmmesse), /impronta/)
  const senzaMuro = structuredClone(caso)
  delete senzaMuro.foto[0].punti[0].muro
  assert.throws(() => leggiMisureSuolo(senzaMuro, fonti, fontiAmmesse), /sagoma e lato/)
})
