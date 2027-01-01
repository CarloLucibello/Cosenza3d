// DIST=dist node scripts/materiali/cinque-zone.mjs .cache/cinque-zone
import { leggiCoppie } from '../confronti.mjs'
import { captureViews } from '../views.mjs'

const viste = leggiCoppie()
  .filter(({ id }) => /^(duomo|xv-|rendano-|isonzo-|bilotti-|piazza-bilotti)/.test(id))
  .map(({ id, camera, scatto }) => [id, { ...camera, scatto }])

// Viste di dettaglio per il confronto fra build. Non assegnano una posa alle foto.
for (const [id, pose, fov, altezza = 800] of [
  ['stemma', [281.2, 285, 325.2, 232, 5], 38],
  ['bilotti-ovest', [-585, 241.5, -1388, 299, 7], 46],
  ['lastre', [-571, 239.7, -1381, 337, -16], 52],
  ['portico', [-499, 237, -651, 200, 7], 62],
  ['municipio-pannelli', [-1418.7, 191, -6356, 27, 5], 52, 840],
  ['municipio-ingresso', [-1419.47, 184, -6356.8, 26, 11], 46, 840],
  ['san-carlo', [-1464.7, 186, -6326.3, 340.5, 17], 44, 840],
  ['cupola', [-1457, 205, -6340, 327, -13], 55, 840],
]) viste.push([id, { pose, fov, size: [1120, altezza] }])

const sera = new Set(['duomo', 'duomo-ante', 'rendano-fronte', 'stemma', 'piazza-bilotti', 'lastre',
  'bilotti-ovest', 'municipio-pannelli', 'municipio-ingresso', 'san-carlo', 'isonzo-inps', 'portico'])
for (const [id, camera] of viste.filter(([id]) => sera.has(id)))
  viste.push([id + '-sera', { ...camera, scatto: '2026-04-22T17:30' }])
viste.sort(([, a], [, b]) => (a.scatto ?? '').localeCompare(b.scatto ?? ''))
await captureViews(process.argv[2] ?? '.cache/cinque-zone', viste, { photographic: true })
