import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Scene } from 'three'
import { collegaModelli, gruppoFacciata, indicizza, modello } from '../src/edifici.ts'
import { buildingObstacle } from '../src/buildings.ts'
import { addPlaces } from '../src/places.ts'
import { aggiungi, partiCitta, registro } from '../scripts/registro.mjs'
import { ontologia } from '../scripts/ontologia.mjs'
import { placesOf } from './citta.mjs'

const parte = id => ({ id, ring: [[0,0],[0,8],[6,8],[6,0]], h: 12, source: 'test' })
const parti = ['a:1','a:2','b'].map(parte)
const uno = { id: 'E000001', tipo: 'edificio', nome: 'Casa', parti: ['a:1','b'] }
const due = { id: 'E000002', tipo: 'provvisorio', parti: ['a:2'] }
const reg = { edifici: [uno,due], ritirati: [] }

test('Identità indipendenti da ordine, sagome e aspetto della facciata', () => {
  const indice = indicizza(reg, parti)
  assert.deepEqual(indice.diSagoma('a'), [uno.id, due.id])
  assert.deepEqual(indice.diSagoma('a:2'), [due.id])
  assert.deepEqual(indice.diSagoma('b'), [uno.id])
  assert.equal(gruppoFacciata(parti[0]), gruppoFacciata(parti[1]))
  assert.deepEqual(indicizza(reg, parti.map(b => ({ ...b, look: 3 })).reverse()).perParte, indice.perParte)
  assert.throws(() => indicizza(reg, [...parti, parti[0]]), /duplicata/)
  assert.throws(() => indicizza({ ...reg, edifici: [uno] }, parti), /senza edificio/)
  assert.throws(() => indicizza({ ...reg, edifici: [uno,{ ...due, parti: ['a'] }] }, parti), /due volte/)
  assert.throws(() => indicizza({ ...reg, edifici: [uno,uno] }, parti), /duplicato/)
  assert.throws(() => indicizza(reg, parti.slice(0,2)), /inesistente/)
})

test('Le divisioni conservano tutti i successori e le fusioni convergono sullo stesso ID', () => {
  const storico = { ...reg, ritirati: [
    { id: 'E000010', successori: ['E000012','E000013',due.id] },
    { id: 'E000012', successori: [uno.id] }, { id: 'E000013', successori: [uno.id] },
  ] }
  assert.deepEqual(indicizza(storico, parti).risolvi('E000010'), [uno.id,due.id])
  const aggiornato = aggiungi(storico, [...parti, parte('c:2'), parte('c:1')])
  assert.deepEqual(aggiornato.edifici.at(-1), { id: 'E000014', tipo: 'provvisorio', parti: ['c'] })
  assert.throws(() => aggiungi(reg, [...parti, parte('a:3')]), /senza edificio/)
  const ritirato = successori => indicizza({ ...reg, ritirati: [{ id: 'E000010', successori }] }, parti)
  assert.throws(() => ritirato(['E000010']), /Ciclo/)
  assert.throws(() => ritirato(['E000011']), /assente/)
  assert.throws(() => ritirato([uno.id,uno.id]), /duplicati/)
  const complesso = { id: 'E000003', tipo: 'complesso', nome: 'Corte', parti: [], componenti: ['E000003'] }
  assert.throws(() => indicizza({ ...reg, edifici: [...reg.edifici,complesso] }, parti), /Componente/)
})

test('Sostituzione, rimodellamento e provenienza delle collisioni', () => {
  const indice = indicizza(reg, parti)
  const ground = () => 230
  const place = { name: 'Corte', replace: ['a'], reshape: { b: [[0,0],[0,3],[3,0]] },
    build: () => ({ object: new Group(), obstacles: [{ ring: parti[0].ring, top: 242 }] }) }
  const { buildings, obstacles, modelli } = addPlaces(new Scene(), parti, ground, { './places/est/corte.place.ts': place })
  const id = 'est/corte'
  assert.deepEqual(obstacles[0].origine, { tipo: 'modello', modello: id })
  assert.equal(buildings.length, 1)
  assert.deepEqual(buildings[0].ring, place.reshape.b)
  const o = buildingObstacle({ ...buildings[0], edificio: uno.id }, ground)
  assert.deepEqual(o.origine, { tipo: 'parte', parte: 'b' })
  assert.equal(o.edificio, uno.id)
  const m = collegaModelli(indice, modelli).get(id)
  assert.deepEqual(m.edifici, [uno.id,due.id])
  assert.deepEqual(m.sostituisce, ['a:1','a:2'])
  assert.deepEqual(m.rimodella, ['b'])
  assert.throws(() => collegaModelli(indice, [...modelli, modello('altro','Altro',[],['a:1'])]), /due volte/)
  assert.throws(() => collegaModelli(indice, [modello('altro','Altro',[o],['a:2'])]), /estraneo/)
})

test('Tutta la città collega modelli, parti, complessi e foto senza propagare le viste ai vicini', async () => {
  const geometrie = partiCitta(), indice = indicizza(registro(), geometrie)
  const luoghi = ['duomo','castello'].map(id => modello(id,id,[]))
  for (const zona of ['','ovest','nord','est','rende','collegamento']) {
    for (const [file, p] of Object.entries(await placesOf(zona))) {
      const id = (zona ? zona + '/' : '') + file.replace(/\.place\.ts$/, '')
      luoghi.push(modello(id,p.name,[],p.replace,Object.keys(p.reshape ?? {})))
    }
  }
  const g = ontologia(indice, geometrie, luoghi)
  assert.equal(Object.keys(g.parti).length, geometrie.length)
  assert.deepEqual(g.edifici.E000001.modelli, ['duomo'])
  assert.deepEqual(g.edifici.E000001.soggetti, ['duomo_facciata','duomo_abside'])
  assert.equal(g.edifici.E000003.tipo, 'provvisorio')
  assert.equal(new Set(g.edifici.E000003.parti.map(k => g.parti[k].gruppoFacciata)).size, 2)
  const clinica = g.soggetti['via-isonzo_clinica'], vicino = g.soggetti['via-isonzo_moderno-nord']
  assert.notEqual(clinica.edificio, vicino.edificio)
  assert.deepEqual(g.facciate.santoro.parti, clinica.parti)
  assert.ok(clinica.foto.some(f => f.id === g.facciate.santoro.foto[0]))
  for (const k of vicino.parti) assert.ok(!g.parti[k].facciate)
  assert.deepEqual(g.facciate['riforma-est'].parti, ['321255fabaa546f5-0:7','321255fabaa546f5-0:10'])
  assert.equal(g.parti['321255fabaa546f5-0:1'].facciate, undefined)
  const terrazze = g.soggetti.cimitero_terrazze
  assert.equal(new Set(terrazze.parti.map(id => g.parti[id].sagoma)).size, 2)
  for (const p of terrazze.parti) assert.equal(g.parti[p].edificio, terrazze.edificio)
  const fabbricato = g.soggetti['vaglio-lise_fabbricato'].edificio
  const [stazione] = g.edifici[fabbricato].complessi
  assert.ok(g.edifici[stazione].componenti.includes(fabbricato))
  assert.ok(g.modelli['nord/vaglio-lise'].edifici.length > g.edifici[stazione].componenti.length)
  assert.deepEqual(g.edifici[fabbricato].soggetti, ['vaglio-lise_fabbricato'])
  assert.equal(g.parti['fcc7662e4a8c46dd-0:1'].rimodellataDa, 'san-gaetano')
  assert.equal(g.parti['fcc7662e4a8c46dd-0:1'].sostituitaDa, undefined)
})
