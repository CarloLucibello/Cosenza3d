import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { ottica } from '../scripts/facciate/geometria.mjs'
import { riscontri } from '../scripts/isolati/riscontri.mjs'

const casi = new URL('../docs/verifica-fronti/isolati/', import.meta.url)
const json = (file, base = casi) => JSON.parse(readFileSync(new URL(file, base)))
const noAlternative = () => []

test('Gli estremi concordi a due quote confermano la larghezza e conservano le incertezze', () => {
  const size = [800, 600], camera = { pose: [0, 5, 0, 0, 0], fov: 50 }
  const foto = { size, camera }, muro = { da: [-10, -40], a: [10, -40], basso: 0, alto: 12 }
  const { pixel } = ottica(camera, size)
  const guide = [10, 4].map(y => [y, pixel([-10, y, -40]), pixel([10, y, -40])])
  const fronte = { sagoma: 'edificio', guide, tolleranzaPx: 8 }
  const inutili = () => assert.fail('Le alternative si cercano solo dopo uno scarto')
  const esito = riscontri(fronte, foto, muro, inutili)
  assert.equal(esito.edificio.stato, 'compatibile')
  assert(esito.edificio.larghezzeOsservateM.every(l => Math.abs(l - 20) < .001))
  assert.equal(esito.scala.stato, 'incerto')
  const specchiate = guide.map(([y, ...p]) => [y, ...p.map(([x, v]) => [size[0] - x, v])])
  assert.equal(riscontri({ ...fronte, guide: specchiate }, { ...foto, specchiata: true }, muro, inutili).edificio.stato, 'compatibile')
  assert.equal(riscontri({ ...fronte, guide: guide.slice(0, 1) }, foto, muro, inutili).edificio.stato, 'incerto')
  const [x, y] = guide[0][1]
  const conCopertura = { ...fronte, coperture: [{ xMin: x, xMax: x + 1, yMin: y, yMax: y + 1 }] }
  const coperto = riscontri(conCopertura, foto, muro, inutili).edificio
  assert.equal(coperto.stato, 'incerto')
  assert.equal(coperto.larghezzeOsservateM.length, 2)
  const stretto = { ...muro, da: [-3, -40], a: [3, -40] }
  const cercate = () => [{ sagoma: 'alternativa', lato: 2, muro }]
  const errato = riscontri(fronte, foto, stretto, cercate).edificio
  assert.equal(errato.stato, 'scarto')
  assert.deepEqual(errato.alternative.map(a => [a.sagoma, a.stato, a.poligono.length]), [['alternativa', 'compatibile', 4]])
})

test('Santoro distingue la posa manuale da quella automatica con la gronda oltre la traversa', () => {
  const { fronti: [fronte], foto: [foto], automatica } = json('santoro-riscontro.json')
  const { muro, foto: [manuale] } = json('../../riferimenti/facciate/santoro.json')
  assert.deepEqual(foto.camera, manuale.camera)
  const a = riscontri(fronte, foto, muro, noAlternative)
  const b = riscontri(fronte, { ...foto, camera: automatica }, muro, noAlternative)
  assert.equal(a.edificio.stato, 'incerto')
  assert(Math.abs(a.edificio.larghezzeOsservateM[0] - 18.52) < .01)
  assert.equal(a.scala.stato, 'compatibile')
  assert(a.scala.scartoM > 1 && a.scala.scartoM < 1.2)
  assert.equal(b.edificio.stato, 'scarto')
  assert.equal(b.scala.stato, 'scarto')
  const stessoCorpo = { ...fronte, scala: { ...fronte.scala, sagoma: fronte.sagoma.split(':')[0] } }
  assert.equal(riscontri(stessoCorpo, foto, muro, noAlternative).scala.stato, 'incerto')
  const coperture = [{ xMin: 1200, xMax: 1300, yMin: 1320, yMax: 1400 }]
  assert.equal(riscontri({ ...fronte, coperture }, foto, muro, noAlternative).scala.stato, 'incerto')
})

test('Bilotti nord-est e Kennedy est restano sospesi con le guide di lavoro già raccolte', () => {
  const dati = json('bilotti-kennedy.json')
  const esito = id => {
    const f = dati.fronti.find(f => f.id === id), foto = dati.foto.find(p => p.id === f.foto)
    const b = sagome([f.sagoma]).find(b => b.id === f.sagoma)
    return riscontri(f, foto, muroDi(b, f.lato))
  }
  const bilotti = esito('bilotti-nord-est'), kennedy = esito('kennedy-laterale')
  assert.equal(bilotti.edificio.stato, 'scarto')
  assert.match(bilotti.edificio.motivo, /dietro la camera/)
  assert.equal(kennedy.edificio.stato, 'scarto')
  assert(kennedy.edificio.scartoPx > 194 && kennedy.edificio.scartoPx < 195)
  assert(kennedy.edificio.larghezzeOsservateM[0] > 20)
  for (const e of [bilotti, kennedy]) {
    assert.equal(e.scala.stato, 'incerto')
    assert(e.edificio.alternative.every(a => a.stato !== 'compatibile' && a.scartoPx > 42))
  }
})
