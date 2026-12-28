import test from 'node:test'
import assert from 'node:assert/strict'
import {
  candidatiDaEdificio,
  candidatiEdificio,
  fondiMaschere,
  proiettaRiquadro,
  righeFinestre,
  selezionaRuoli,
  stimaDirezione,
  verificaManifesto,
} from '../scripts/serie/analisi.mjs'

import { concordanze, riferisci } from '../scripts/serie/fronti.mjs'

const photo = (id, extra = {}) => ({ id, ruolo: 'rilievo', larghezza: 1200, altezza: 800, file: `${id}.jpg`, ...extra })
const manifest = foto => ({ id: '123e4567-e89b-42d3-a456-426614174000', modo: 'strada', foto })

test('il manifesto richiede ID distinti e metadati coerenti', () => {
  assert.equal(verificaManifesto(manifest([photo('a')])).foto.length, 1)
  assert.throws(() => verificaManifesto(manifest([photo('a'), photo('a')])), /ripetuto/)
  assert.throws(() => verificaManifesto(manifest([photo('a', { latitudine: 39 })])), /insieme/)
  assert.throws(() => verificaManifesto(manifest([photo('a', { latitudine: 139, longitudine: 55 })])), /intervallo/)
  assert.equal(verificaManifesto(manifest([photo('a', { latitudine: null, longitudine: null, direzione: null })])).foto.length, 1)
  assert.throws(() => verificaManifesto(manifest([photo('a', { nord: 12 })])), /nord/)
})

test('esclude ogni ottava immagine e tutte le foto marcate verifica dalle stime', () => {
  const result = selezionaRuoli(Array.from({ length: 9 }, (_, i) => photo(String(i), i === 2 ? { ruolo: 'verifica' } : {})))
  assert.deepEqual(result.map(f => f.esclusaStime), [false, false, true, false, false, false, false, true, false])
  assert.equal(result[7].ruoloSerie, 'verifica')
})

test('la direzione viene dalla bussola e filtra le sagome fuori asse', () => {
  assert.equal(stimaDirezione({ posizione: { x: 0, z: -5 } }), null)
  const shapes = [
    { id: 'fronte', ring: [[-4,-8],[4,-8],[4,-3],[-4,-3]] },
    { id: 'retro', ring: [[0,18],[5,18],[5,20],[0,20]] },
  ]
  const result = candidatiEdificio({ x: 0, z: 0 }, stimaDirezione({ direzione: 0 }), shapes, { raggio: 20 })
  assert.deepEqual(result.map(s => s.id), ['fronte'])
  assert.deepEqual(candidatiDaEdificio('fronte', shapes).map(s => s.id), ['fronte', 'retro'])
  assert.deepEqual(candidatiDaEdificio('missing', shapes), [])
})

test('l’omografia porta riquadri e contorni nel piano comune rispettando le scale', () => {
  const H = [1,0,10,0,1,5,0,0,1]
  assert.deepEqual(proiettaRiquadro([0,0,10,10], H, 1), [10,5,20,15])
  const [mask] = riferisci({ contorno: [[0,0],[20,0],[20,20],[0,20]] }, { trasformazione: H, scala: .5 }, .25)
  assert.deepEqual(mask.riquadro, [40,20,80,60])
  const groups = fondiMaschere([
    { id: 'a', letture: [{ classe: 'finestra', confidenza: .8, boxComune: [10, 5, 20, 15] }] },
    { id: 'b', letture: [{ classe: 'finestra', confidenza: .6, boxComune: [11, 5, 21, 15] }] },
  ])
  assert.equal(groups.length, 1)
  assert.deepEqual(groups[0].viste.map(v => v.foto), ['a', 'b'])
  assert.equal(groups[0].confidenza, .7)
  assert.equal(righeFinestre(groups).length, 0)
})

test('sul muro tiene distinte le file e i dubbi sulle aperture viste da due angoli', () => {
  const finestra = { piano: 1, s: 2, larghezza: 1.4, basso: 245, alto: 246, tipo: 'W', punteggio: .85 }
  const aperture = concordanze([
    { id: 'a', aperture: [finestra, { ...finestra, piano: 2 }] },
    { id: 'b', aperture: [{ ...finestra, s: 2.2, tipo: 'B' }] },
  ])
  assert.equal(aperture.length, 2)
  assert.deepEqual(aperture[0].foto, ['a', 'b'])
  assert.equal(aperture[0].s, 2.1)
  assert.deepEqual(aperture[0].dubbi, ['tipi discordanti'])
  assert.deepEqual(aperture[1].dubbi, ['una sola vista'])
})

test('registra disaccordi di classe su istanze sovrapposte invece di fonderle', () => {
  const groups = fondiMaschere([{
    id: 'a',
    letture: [
      { classe: 'finestra', confidenza: .8, boxComune: [10, 5, 20, 15] },
      { classe: 'porta', confidenza: .7, boxComune: [10, 5, 20, 15] },
    ],
  }])
  assert.equal(groups.length, 2)
  assert.ok(groups.every(group => group.dubbi.some(doubt => doubt.includes('disaccordo'))))
})
