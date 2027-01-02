import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calcola } from '#city3d/foto/posa-punti'
import * as g from '../scripts/facciate/geometria.mjs'
import { latoInquadrato, muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { stimaPiani } from '../scripts/facciate/scheda.mjs'
import { giudizio } from '../scripts/posa.mjs'

test('Il lato fotografato e i suoi piani vengono dalla camera e dalle finestre', () => {
  const casa = sagome(['321255fabaa546f5-0:7'])[0], camera = { pose: [-620, 243, -320, 90, 2], fov: 55, roll: 0 }
  const lato = latoInquadrato([casa.id], camera, [1024, 640])
  assert.deepEqual(lato.muro, muroDi(casa, lato.lato))
  assert.deepEqual([lato.muro.da, lato.muro.a], [[-583.33, -330.94], [-583.39, -315.76]])
  assert.ok(lato.muro.alto > 248 && lato.muro.alto < 249.2 && lato.muro.basso > 239 && lato.muro.basso < 240)
  const size = [1200, 800], vera = { pose: [6.3, 101.6, 9.4, -12, 6], roll: .8, fov: 52 }, muro = { da: [-14, -18], a: [13, -18], basso: 100, alto: 113 }
  const { punto } = g.parete(muro), view = g.ottica(vera, size), vani = []
  for (const s of [3, 8, 13.5, 19, 24]) for (const y of [102, 106, 109.8]) {
    const [a, b, , d] = [[s - .6, y - 1], [s + .6, y - 1], [s + .6, y + 1], [s - .6, y + 1]].map(p => view.pixel(punto(p)))
    vani.push({ classe: 'finestra', punteggio: .9, riquadro: [a[0], d[1], b[0], a[1]] })
  }
  const piani = stimaPiani({ muro, piani: [] }, { size, camera: vera }, vani)
  assert.equal(piani.length, 3)
  assert.deepEqual([piani[0].da, piani[2].a], [100, 113])
  assert.ok(piani.every((p, i) => !i || p.da === piani[i - 1].a))
})

test('Due geometrie escluse dalla calibrazione fermano una posa con scarto coerente', () => {
  const muri = { fronte: { da: [0, 0], a: [18, 0] }, fianco: { da: [18, 0], a: [18, -14] }, casa: { da: [-16, 6], a: [-4, 6] } }
  const f = { id: 'una', size: [1600, 1200] }, vera = { pose: [4, 101.6, 24, 12, 8], roll: 1.2, fov: 50 }
  const vista = g.ottica(vera, f.size)
  const punti = [
    ['fronte', 0, 100], ['fronte', 18, 100], ['fronte', 0, 112], ['fronte', 18, 112],
    ['fianco', 7, 107], ['fianco', 10, 104], ['casa', 12, 100],
    ['casa', 9, 107, 'verifica'], ['fianco', 8, 109, 'verifica'],
  ].map(([muro, s, y, uso], i) => {
    const [x, v] = vista.pixel(g.parete(muri[muro]).punto([s, y]))
    return { nome: 'p' + i, muro, s, y, uso, pixel: { una: [x, v + (uso === 'verifica' ? 9 : 0)] } }
  })
  const r = { ...calcola({ foto: [f], punti, muri, suolo: () => 100 }), ordine: [f.id] }
  const escluse = r.letture.filter(l => l.uso === 'verifica')
  assert.ok(escluse.every(l => l.scartoM < .5))
  const [x, , z] = r.camere[0].pose
  assert.ok(Math.hypot(x - vera.pose[0], z - vera.pose[2]) < .02)
  const esito = giudizio(r, f)
  assert.deepEqual(esito.riscontri.map(v => v.geometria), ['casa', 'fianco'])
  assert.match(esito.motivi.join(' '), /scarto sistematico/)
  const stessaGeometria = { ...r, letture: r.letture.map(l => l.uso === 'verifica' ? { ...l, riscontro: 'casa' } : l) }
  assert.ok(!giudizio(stessaGeometria, f).motivi.some(m => m.includes('scarto sistematico')))
})
