import assert from 'node:assert/strict'
import { test } from 'node:test'
import ricognizioni from '../docs/foto-citta/loreto-misasi.json' with { type: 'json' }
import marciapiedi from '../public/data/marciapiedi.json' with { type: 'json' }
import { frontiMisurati } from '../scripts/ciclo/misure.mjs'
import { citta } from '../scripts/facciate/citta.mjs'
import { coperturaMisurata, preparaScatti, suggerisci } from '../scripts/regia/scatti.mjs'

const muro = { da: [-6, 0], a: [6, 0], basso: 0, alto: 10 }
const vista = (x, i, n) => ({ da: [x, 12], celle: Array.from({ length: n }, (_, j) => i + j), d: 12, frontalita: 1 })

test('la seconda vista guadagna solo celle nuove e richiede un altro angolo', () => {
  const nota = vista(-8, 0, 40), ritaglio = vista(-7, 0, 20)
  const { coperte, scatti } = suggerisci(muro, [ritaglio, vista(8, 0, 40), vista(0, 30, 30)], [nota, nota])
  assert.equal(coperte.length, 40)
  assert.deepEqual(scatti.map(s => [s.guadagno, s.comuni.length]), [[40, 10], [0, 30]])
  assert.equal(suggerisci(muro, [ritaglio], [nota]).scatti.length, 0)
  assert.equal(suggerisci(muro, [vista(0, 0, 60)], [vista(-8, 0, 60), vista(8, 0, 60)]).scatti.length, 0)
})

test('una posa deve avere impronta di lavoro e gronda indipendente compatibile', () => {
  const fronti = frontiMisurati().filter(f => f.caso === 'gaetano-valdesi')
  const fonte = f => [f.foto.id, f.foto.sha256]
  const [scala, piazza] = fronti
  const proietta = (foto, casi) => coperturaMisurata(citta(), new Map(foto), casi)
  assert.equal(proietta([fonte(scala), [piazza.foto.id, 'altra']], fronti).size, 0)
  const conflitto = { ...piazza, guide: [[254, [300, 424], [370, 326]]] }
  assert.equal(proietta([fonte(piazza)], [piazza, conflitto]).size, 0)
  const griglia = proietta([fonte(piazza)], [piazza, piazza]).get(piazza.sagoma + '/' + piazza.lato)
  assert.deepEqual(griglia.map(v => v.celle.length), [18])
})

test('i lati delle due piante restano numerati anche se manca una vista dal marciapiede', () => {
  const proponi = preparaScatti(citta(), marciapiedi.strips, new Map())
  for (const [nome, { lati, foto }] of Object.entries(ricognizioni)) {
    const proposte = proponi(Object.values(lati))
    assert.deepEqual(proposte.map(m => m.numero), Object.keys(lati))
    for (const f of Object.values(foto)) for (const [n, lato] of Object.entries(f.lati ?? {})) assert.equal(lati[n], lato)
    for (const m of proposte) {
      assert.deepEqual(m.coperte, [])
      if (nome === 'Piazza Loreto' && ['04', '06'].includes(m.numero)) {
        assert.equal(m.scatti.length, 0)
        continue
      }
      assert.equal(m.scatti.length, 2)
      const [a, b] = m.scatti
      assert.ok(Math.hypot(a.da[0] - b.da[0], a.da[1] - b.da[1]) >= 3)
      assert.ok(a.nuove.length >= 12)
      assert.deepEqual(b.nuove, b.celle.filter(k => !a.celle.includes(k)))
      assert.equal(a.nuove.length + b.nuove.length, new Set([...a.celle, ...b.celle]).size)
      for (const v of m.scatti) if (v.completa) assert.equal(v.celle.length, 60)
    }
  }
})
