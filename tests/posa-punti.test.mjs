import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ottica, parete } from '../scripts/facciate/geometria.mjs'
import { calcola } from '../scripts/posa/calcolo.mjs'

const muri = { fronte: { da: [0, 0], a: [18, 0] }, fianco: { da: [18, 0], a: [18, -14] }, casa: { da: [-16, 6], a: [-4, 6] } }
const suolo = () => 100, size = [1600, 1200]
const vere = { una: { pose: [4, 101.6, 24, 12, 8], roll: 1.2, fov: 50 }, altra: { pose: [30, 101.5, 17, -52, 11], roll: -.8, fov: 50 } }
let seed = 11
const rumore = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - .5) * 2
const vede = (muro, s, y, chi = Object.keys(vere), out = 0) => Object.fromEntries(chi.map(f => [f, ottica(vere[f], size).pixel(parete(muri[muro]).punto([s, y], out)).map(v => v + rumore())]))
const foto = (extra = {}) => Object.keys(vere).map(id => ({ id, size, fov: 50, ...extra }))
const distanza = (a, b) => Math.hypot(a.pose[0] - b.pose[0], a.pose[2] - b.pose[2])
const spigoli = [
  { nome: 'piede sinistro', muro: 'fronte', s: 0, y: 100, pixel: vede('fronte', 0, 100) },
  { nome: 'piede destro', muro: 'fronte', s: 18, y: 100, pixel: vede('fronte', 18, 100) },
  { nome: 'gronda a sinistra', muro: 'fronte', s: 0, y: 'gronda', pixel: vede('fronte', 0, 112) },
  { nome: 'gronda a destra', muro: 'fronte', s: 18, y: 'gronda', pixel: vede('fronte', 18, 112) },
  { nome: 'porta', muro: 'fronte', pixel: vede('fronte', 7, 103.4) },
  { nome: 'finestra', muro: 'fronte', pixel: vede('fronte', 13, 108.2) },
  { nome: 'spigolo del fianco', muro: 'fianco', s: 14, pixel: vede('fianco', 14, 111, ['altra']) },
  { nome: 'gronda della casa', muro: 'casa', s: 12, y: 107, uso: 'verifica', pixel: vede('casa', 12, 107, ['una']) },
]

test('Due foto dello stesso muro danno le camere e le quote, senza una posizione di partenza', () => {
  const r = calcola({ foto: foto(), muri, punti: spigoli, suolo })
  for (const [i, id] of ['una', 'altra'].entries()) assert.ok(distanza(r.camere[i], vere[id]) < .3, `${id}: ${distanza(r.camere[i], vere[id])} m`)
  const per = Object.fromEntries(r.letture.map(l => [l.nome, l]))
  assert.ok(Math.abs(per['gronda a sinistra'].y - 112) < .1 && Math.abs(per.porta.s - 7) < .1 && Math.abs(per.finestra.y - 108.2) < .1)
  assert.ok(per['gronda della casa'].scartoM < .15, 'la gronda esclusa dal calcolo torna')
  assert.ok(r.libertà >= 3)
})

test('Una sola foto con la focale ignota basta se i punti stanno a profondità diverse', () => {
  const punti = [...spigoli.filter(p => p.uso !== 'verifica' && p.y !== undefined && p.s !== undefined), { nome: 'casa in alto', muro: 'casa', s: 12, y: 107, pixel: vede('casa', 12, 107, ['una']) }, { nome: 'casa in basso', muro: 'casa', s: 12, y: 100, pixel: vede('casa', 12, 100, ['una']) }]
    .map(p => ({ ...p, pixel: { una: p.pixel.una } }))
  const r = calcola({ foto: [{ id: 'una', size }], muri, punti, suolo })
  assert.ok(distanza(r.camere[0], vere.una) < .8, `${distanza(r.camere[0], vere.una)} m`)
  assert.ok(Math.abs(r.camere[0].fov - 50) < 2)
})

test('Un punto segnato male non trascina la camera e resta visibile fra gli scarti', () => {
  const punti = spigoli.map(p => p.nome === 'finestra' ? { ...p, s: 13, y: 108.2, pixel: { ...p.pixel, una: [p.pixel.una[0] + 90, p.pixel.una[1]] } } : p)
  const r = calcola({ foto: foto(), muri, punti, suolo })
  assert.ok(distanza(r.camere[0], vere.una) < .6)
  assert.ok(r.letture.find(l => l.nome === 'finestra').scatti[0].scartoPx > 40)
})

test('Una sagoma ruotata rispetto al muro vero si ritrova solo se lo si chiede', () => {
  const storti = { ...muri, fronte: { da: [.01, .47], a: [17.99, -.47], gira: 5 } } // 3 degrees
  const r = calcola({ foto: foto(), muri: storti, punti: spigoli, suolo })
  assert.ok(Math.abs(Math.abs(r.gira.fronte) - 3) < .5, `${r.gira.fronte}°`)
  assert.ok(distanza(r.camere[0], vere.una) < .5)
})

test('Con troppi pochi vincoli il calcolo si ferma', () => {
  assert.throws(() => calcola({ foto: foto(), muri, punti: spigoli.slice(4, 6), suolo }), /pochi punti/)
})

test('Con le verticali raddrizzate si trova di quanto è spostato il centro ottico', () => {
  const vera = { pose: [2, 101.6, 26, 14, 0], roll: 0, fov: 40, centro: [.5, .68] }, vedi = (muro, s, y) => ({ una: ottica(vera, size).pixel(parete(muri[muro]).punto([s, y])) })
  const punti = [['fronte', 0, 100], ['fronte', 18, 100], ['fronte', 0, 112], ['fronte', 18, 112], ['fianco', 14, 100], ['casa', 12, 100], ['casa', 12, 107]].filter(([m]) => m !== 'fianco').map(([muro, s, y], i) => ({ nome: 'p' + i, muro, s, y, pixel: vedi(muro, s, y) }))
  const [c] = calcola({ foto: [{ id: 'una', size, fov: 40, centro: true }], muri, punti, suolo }).camere
  assert.ok(distanza(c, vera) < .3 && Math.abs(c.centro[1] - .68) < .02 && Math.abs(c.pose[4]) < .5, JSON.stringify(c))
})
