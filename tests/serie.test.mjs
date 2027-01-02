import test from 'node:test'
import assert from 'node:assert/strict'
import { citta, muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { parete } from '../scripts/facciate/geometria.mjs'
import {
  candidatiEdificio,
  selezionaRuoli,
  stimaDirezione,
  verificaManifesto,
} from '../scripts/serie/analisi.mjs'
import { ricerca } from '../scripts/serie/camera.mjs'
import { preparaFoto } from '../scripts/serie/lettura.mjs'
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

test('una copia conta una volta sola e nessuna copia di una foto di verifica entra nelle stime', () => {
  const file = 'docs/volo/fotografa.jpg'
  const path = 'serie.json'
  const dati = manifest([photo('prima', { file }), photo('Secondo lato', { file })])
  const lavoro = preparaFoto(dati, path, [])
  assert.deepEqual(lavoro.map(f => f.esclusaStime), [false, true])
  assert.ok(preparaFoto(dati, path, [], [lavoro[1].sha256]).every(f => f.esclusaStime))
  dati.foto[1].ruolo = 'verifica'
  assert.ok(preparaFoto(dati, path, []).every(f => f.esclusaStime))
  dati.solo_verifica = true
  assert.throws(() => preparaFoto(dati, path, []), /ruolo deve essere verifica/)
  dati.foto[0].ruolo = 'verifica'
  const riservate = preparaFoto(dati, path, [])
  assert.ok(riservate.every(f => f.esclusaStime && f.ruolo === 'verifica'))
  assert.throws(() => verificaManifesto({ ...dati, modo: 'palazzo' }), /solo_verifica/)
})

test('posizione, nord vero e inclinazione del telefono arrivano insieme alla ricerca della posa', () => {
  const sagoma = citta().edifici[0], gps = { latitudine: 39.2959, longitudine: 16.2536, gps_precisione: 6 }, file = 'docs/volo/fotografa.jpg'
  const dati = altro => {
    const [f] = preparaFoto(manifest([photo('a', { file, ...gps, ...altro })]), 'serie.json', [])
    return ricerca({ ...f, proposte: { cielo: {} } }, sagoma.id)
  }
  const { azimutBussola, noti } = dati({ direzione: 358, inclinazione: 8 })
  assert.equal(azimutBussola, 2.5)
  assert.deepEqual([noti.inclinazione, noti.precisione, noti.scarto], [8, 6, 6])
  assert.equal(dati({ direzione: 358, nord: 'T', inclinazione: 0 }).azimutBussola, 358)
  for (const manca of [{ direzione: 10 }, { inclinazione: 8 }, { direzione: 10, inclinazione: 8, latitudine: null, longitudine: null }]) assert.equal(dati(manca).noti, undefined)
  const parziale = dati({ focale_35: 24, latitudine: null, longitudine: null })
  assert.ok(Math.abs(parziale.lenteExif.fov - 53.13) < .01)
  assert.equal(dati({ direzione: 10, inclinazione: 8, focale_35: 24 }).noti.fov, parziale.lenteExif.fov)
})

test('la direzione viene dalla bussola e filtra le sagome fuori asse', () => {
  assert.equal(stimaDirezione({ posizione: { x: 0, z: -5 } }), null)
  const shapes = [
    { id: 'fronte', ring: [[-4,-8],[4,-8],[4,-3],[-4,-3]] },
    { id: 'retro', ring: [[0,18],[5,18],[5,20],[0,20]] },
  ]
  const result = candidatiEdificio({ x: 0, z: 0 }, stimaDirezione({ direzione: 0 }), shapes, { raggio: 20 })
  assert.deepEqual(result.map(s => s.id), ['fronte'])
  const senzaBussola = candidatiEdificio({ x: 0, z: 0 }, null, shapes, { raggio: 20 })
  assert.deepEqual(senzaBussola.map(s => s.id), ['fronte', 'retro'])
  assert.ok(senzaBussola.every(s => s.scartoDirezioneGradi === null))
  const lungoLaVia = Array.from({ length: 7 }, (_, i) => ({
    id: 'muro-' + i, ring: shapes[0].ring.map(([x, z]) => [x + 4*i, z]),
  }))
  const prima = candidatiEdificio({ x: 0, z: 0 }, null, lungoLaVia)
  const tutti = candidatiEdificio({ x: 0, z: 0 }, null, lungoLaVia, { limite: Infinity })
  assert.equal(tutti.length, 7)
  assert.deepEqual(prima, tutti.slice(0, 5))
})

test('privilegia i muri in asse per distanza e considera anche gli estremi nel cono', () => {
  const casa = (id, x0, x1, z, party = []) => ({
    id, h: 8, party, ring: [[x0, z - 3], [x1, z - 3], [x1, z], [x0, z]],
  })
  const muro = ({ ring, h }, i) => ({ da: ring[i], a: ring[(i + 1) % ring.length], basso: 0, alto: h })
  const caseInVista = [
    casa('scorcio', 1, 19, -3, [3]),
    casa('stretta', -.5, .5, -2),
    { ...casa('bassa', -2, 2, -5), h: 1 },
    casa('lontana', -2, 2, -12),
    casa('comune', -2, 2, -1, [2]),
    casa('vicina', -2, 2, -8),
  ]
  const cerca = (raggio, precisioneM) => candidatiEdificio({ x: 0, z: 0 }, { gradi: 0 }, caseInVista, { muroDi: muro, cono: 20, raggio, precisioneM })
  const risultati = cerca(15)
  assert.deepEqual(risultati.map(c => c.id), ['vicina', 'lontana', 'scorcio'])
  assert.deepEqual(risultati[2].lati.map(l => l.lato), [2])
  assert.equal(risultati[2].scartoDirezioneGradi, 18.4)
  assert.equal(cerca(15, 5)[0].id, 'scorcio')
  assert.deepEqual(cerca(3), [])
})

test('ritrova i fronti di Corso Mazzini e dei Due Leoni da venti posizioni simulate', () => {
  const { edifici } = citta()
  const crema = 'faaff079c2864a60-0'
  const fronti = [[crema + ':12', 1], [crema + ':13', 0], [crema + ':14', 0], ['68e82d9e88794b87-0', 2]]
  for (const [id, lato] of fronti) {
    const { fuori, lunghezza, punto } = parete(muroDi(sagome([id])[0], lato))
    const gradi = Math.atan2(-fuori[0], fuori[2]) * 180 / Math.PI
    for (const t of [.1, .3, .5, .7, .9]) {
      const [x, , z] = punto([lunghezza * t, 0], 4)
      const [primo] = candidatiEdificio({ x, z }, { gradi }, edifici, { muroDi })
      assert.equal(primo.id, id)
      assert.equal(primo.lati[0].lato, lato)
      assert.equal(primo.distanzaM, 4)
      assert.equal(primo.scartoDirezioneGradi, 0)
    }
  }
})

test('l’omografia porta riquadri e contorni nel piano comune rispettando le scale', () => {
  const H = [1,0,10,0,1,5,0,0,1]
  const [mask] = riferisci({ contorno: [[0,0],[20,0],[20,20],[0,20]] }, { trasformazione: H, scala: .5 }, .25)
  assert.deepEqual(mask.riquadro, [40,20,80,60])
  assert.deepEqual(riferisci(mask, { trasformazione: [1,0,0,0,1,0,-.02,0,1], scala: 1 }, 1), [])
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

test('la sola ringhiera non sposta la finestra e non basta per confermarla', () => {
  const porta = { piano: 1, s: 2, larghezza: 1.4, basso: 245, alto: 248, tipo: 'B', punteggio: .85 }
  const parapetto = { ...porta, s: 2.5, larghezza: 3.2, alto: 246, dubbi: ['balcone senza finestra'] }
  const aperture = concordanze([
    { id: 'a', aperture: [parapetto] }, { id: 'b', aperture: [porta] },
    { id: 'c', aperture: [{ ...parapetto, s: 3.6 }] },
  ])
  assert.equal(aperture.length, 2)
  assert.deepEqual(aperture[0].foto, ['b'])
  assert.deepEqual(aperture[0].soloRinghiera, ['a'])
  assert.deepEqual(aperture[0].dubbi, ['una sola vista'])
  assert.equal(aperture[0].alto, porta.alto)
  assert.equal(aperture[0].s, porta.s)
  assert.ok(aperture[1].dubbi.includes('balcone senza finestra'))
})
