import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ottica } from '../scripts/facciate/geometria.mjs'
import { concordanza, impostaRicerca, impostaRicercaCatalogo, scegliCaso, stimaCamera } from '../scripts/posa/ritrova.mjs'

test('riesce ad affiancare i riscontri e respinge quelli discordi', () => {
  const [unico, concorde, discorde, assente] = concordanza([
    { foto: 'a', punti: [{ nome: 'unico', pixel: [2, 4] }, { nome: 'concorde', pixel: [10, 4] }, { nome: 'discorde', pixel: [2, 3] }] },
    { foto: 'b', punti: [{ nome: 'concorde', pixel: [24, 4] }, { nome: 'discorde', pixel: [23, 3] }, { nome: 'assente', motivo: 'punto fuori foto' }] },
  ], [2560, 1920])
  assert.deepEqual(unico.pixel, [2, 4])
  assert.equal(unico.scartoPx1280, null)
  assert.deepEqual(concorde.pixel, [17, 4])
  assert.equal(concorde.scartoPx1280, 7)
  assert.equal(discorde.pixel, undefined)
  assert.equal(discorde.motivo, 'foto discordi')
  assert.equal(assente.riscontri[0].motivo, 'punto fuori foto')
})

test('la ricerca riceve soltanto le foto e i punti di lavoro', () => {
  const caso = JSON.parse(readFileSync(new URL('../docs/verifica-fronti/isolati/piazza-bruzi.json', import.meta.url), 'utf8'))
  const [ricevente, , sorgente] = caso.foto
  const verifica = { nome: 'gronda di verifica aggiuntiva', uso: 'verifica', pixel: { [sorgente.id]: [15, 20] } }
  caso.punti.push(verifica)
  const gronda = caso.fronti.find(f => f.foto === sorgente.id && f.scala).scala.pixel
  const r = impostaRicerca(caso, ricevente.id, `${ricevente.id},${sorgente.id}`)
  assert.deepEqual(r.destinazione, { id: ricevente.id, sha256: ricevente.sha256, size: ricevente.size })
  assert.deepEqual(r.ignorate, [{ foto: ricevente.id, motivo: 'stesso scatto' }])
  assert.equal(r.riferimenti.length, 1)
  const [fonte] = r.riferimenti
  assert.equal(fonte.id, sorgente.id)
  assert(!fonte.punti.some(p => p.nome === verifica.nome))
  assert.deepEqual(fonte.esclusi, [[[15, 20], [15, 20]], gronda])
  assert.throws(() => impostaRicerca(caso, caso.controllo[0]), /Foto riservata/)
  assert.throws(() => impostaRicerca(caso, ricevente.id, caso.controllo[0]), /Foto riservata/)
  caso.controllo.push('castello-in-controluce')
  assert.throws(() => impostaRicerca(caso, 'ricognizione-spuntidiviaggio-castello-sul-colle'), /Foto riservata/)
})

test('nel catalogo la foto da trovare resta fuori dai riferimenti e dalle misure', () => {
  const citta = JSON.parse(readFileSync(new URL('../docs/verifica-fronti/isolati/piazza-bruzi.json', import.meta.url), 'utf8'))
  const [bersaglio, , riferimento] = citta.foto
  const altroCaso = { id: 'altra-scheda', foto: [riferimento], punti: [{ nome: 'cornice', pixel: { [riferimento.id]: [50, 20] }, uso: 'verifica' }] }
  const r = impostaRicercaCatalogo([citta, altroCaso], bersaglio.id)
  assert.deepEqual(r.destinazione, { id: bersaglio.id, sha256: bersaglio.sha256 })
  assert(!r.riferimenti.some(f => f.id === bersaglio.id))
  assert(!r.riferimenti.some(f => f.caso === altroCaso.id))
  const fonte = r.riferimenti.find(f => f.id === riferimento.id)
  assert(fonte.esclusi.some(([a]) => a[0] === 50 && a[1] === 20))
  assert.throws(() => impostaRicercaCatalogo([citta], citta.controllo[0]), /Foto riservata/)
})

test('sceglie solo un caso sostenuto da due dettagli distinti', () => {
  const prova = (caso, foto, punti) => ({ caso, foto, abbinamenti: 25, punti })
  const cornice = { nome: 'cornice', pixel: [30, 40] }, arco = { nome: 'arco', pixel: [130, 40] }
  const a = prova('a', 'a1', [cornice, arco]), b = prova('b', 'b1', [cornice])
  assert.equal(scegliCaso([a, b], [1280, 960]).caso, 'a')
  assert.equal(scegliCaso([b], [1280, 960]).caso, null)
  const discordante = prova('a', 'a2', [{ ...arco, pixel: [160, 40] }])
  assert.equal(scegliCaso([a, b, discordante], [1280, 960]).caso, null)
  const ambigua = scegliCaso([a, prova('b', 'b1', [cornice, arco])], [1280, 960])
  assert.equal(ambigua.caso, null)
  assert.deepEqual(ambigua.punti, [])
  assert.match(ambigua.motivo, /più casi compatibili/)
})

test('la stima su uno scatto ritrovato usa l’EXIF locale e i riscontri di lavoro', () => {
  const size = [1280, 960], vera = { pose: [1, 101.6, 20, 2, 8], roll: 0, fov: 44 }
  const riferimento = { id: 'fonte', size, camera: { ...vera, pose: [0, 101.6, 20, 0, 8] } }
  const mondo = [[-7, 100, 0], [8, 100, 0], [-7, 108, 0], [8, 108, 0], [1, 102, 0], [4, 107, 0]]
  const view = ottica(vera, size)
  const punti = mondo.map((p, i) => ({ nome: `p${i}`, mondo: p }))
  const proposte = punti.map(p => ({ nome: p.nome, pixel: view.pixel(p.mondo), riscontri: [] }))
  const ricerca = { destinazione: { id: 'ritrovata', size, ottica: { fov: 45, scarto: 3 } }, punti: proposte, confronti: [{ foto: 'fonte', abbinamenti: 40 }] }
  const dati = { foto: [riferimento], punti, muri: {}, suolo: () => 100 }
  const conExif = stimaCamera(ricerca, dati)
  const senza = stimaCamera({ ...ricerca, destinazione: { id: 'ritrovata', size } }, dati)
  assert.ok(Math.abs(conExif.camera.fov - 44) < 1)
  assert.ok(conExif.risultato.sigma[0].fov < senza.risultato.sigma[0].fov)
  const falsa = { id: 'ritrovata', size, camera: { ...vera, pose: [900, 101.6, 800, -70, 10] } }
  assert.deepEqual(stimaCamera(ricerca, { ...dati, foto: [riferimento, falsa] }), conExif)
})
