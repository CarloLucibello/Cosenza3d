import assert from 'node:assert/strict'
import { cartaSerie } from '../scripts/regia/leggi.mjs'
import { muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { applica, inversa, omografiaDaPosa, parete, prodotto } from '../scripts/facciate/geometria.mjs'
import { automatizza, priorita } from '../scripts/serie/automatica.mjs'

export const loreto04 = ['ef387dd1db3e48cd-0:2', 1, 4.44]
export const loreto05 = ['ef387dd1db3e48cd-0:2', 2, 4.74]
export const loreto08 = ['7d2599c1529f44d0-0:8', 1, 6.29]
export const misasi04 = ['c4f40c3dcc0348d8-0:6', 4, 8.81]
export const misasi06 = ['c4f40c3dcc0348d8-0:8', 5, 8.09]
const size = [1200, 800]

export async function leggi([edificio, lato, altezza], { solai, crop, cropBase, senzaSoglia, ostacolo, puntiLocali, deriva, altaSingola, serrande, distinte, prepara } = {}) {
  const b = sagome([edificio]).find(s => s.id === edificio)
  assert.equal(b.source, 'LiDAR')
  const muro = muroDi(b, lato)
  assert.equal(+(muro.alto - muro.basso).toFixed(2), altezza)
  const { lunghezza, punto } = parete(muro)
  const distanza = Math.max(.55 * lunghezza, .85 * altezza)
  const camera = (t, fov) => {
    const [x, y, z] = punto([lunghezza * t, muro.basso + 1.7], distanza)
    const [cx, cy, cz] = punto([lunghezza / 2, muro.basso + altezza / 2])
    return { pose: [x, y, z, Math.atan2(cx - x, z - cz) * 180 / Math.PI,
      Math.atan2(cy - y, Math.hypot(cx - x, cz - z)) * 180 / Math.PI], fov, punteggio: 50 }
  }
  const sx = distinte && lunghezza > 8 ? .5 - 1.6 / lunghezza : .5
  const camere = [camera(sx, cropBase ? 55 : 75), camera(sx + (distinte ? 3.2 / lunghezza : .1), crop ? 55 : 75)]
  const H = camere.map(c => omografiaDaPosa(c, size, muro))
  const T = prodotto(H[0], inversa(H[1]))
  const n = Math.round(lunghezza / 4)
  const piani = [0, ...(solai ?? [])]
  const oggetti = piani.flatMap((da, i) => Array.from({ length: i && altaSingola ? 1 : n }, (_, j) => ({
    classe: serrande ? i === 2 && (j === 0 || j === n - 1) ? 'finestra' : 'serranda' :
      i || senzaSoglia ? 'finestra' : j % 2 ? 'vetrina' : 'porta',
    s: (j + .5) * lunghezza / n,
    y0: da + (i || senzaSoglia ? .7 : .1),
    y1: da + (i ? 2.3 : 2.2),
  })))
  if (ostacolo) oggetti.push({ classe: 'auto', s: lunghezza / n / 2, y0: 0, y1: 2.2 })
  const foto = camere.map((_, i) => ({
    id: 'sintetica-' + i, sha256: String(i).repeat(64), larghezza: size[0], altezza: size[1],
    candidati: [], allineamento: { gruppo: 0, scala: 1, relativa: i ? T.map(v => v / T[8]) : [1, 0, 0, 0, 1, 0, 0, 0, 1] },
    proposte: { modello: { id: 'sintetico', revisione: 'prova' }, cielo: { y: i ? [0] : [80, 120] },
      oggetti: oggetti.map(({ classe, s, y0, y1 }) => {
        const d = i && deriva ? deriva : 0
        const contorno = [[s - .55 + d, y0], [s + .55 + d, y0], [s + .55 + d, y1], [s - .55 + d, y1]]
          .map(([x, y]) => applica(H[i], [x, muro.basso + y]))
        const xs = contorno.map(p => p[0]), ys = contorno.map(p => p[1])
        return { classe, punteggio: .94, riquadro: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], contorno }
      }),
    },
  }))
  const punti = Array.from({ length: 9 }, (_, i) => {
    const s = ((i % 3) + .5) / 3, y = (Math.floor(i / 3) + .5) / 3
    return applica(H[0], puntiLocali ? [lunghezza * .2 * s, muro.basso + altezza * .2 * y] :
      [lunghezza * s, muro.basso + altezza * y])
  })
  prepara?.(foto, camere)
  const esito = await automatizza(foto, [{ accettata: true, erroreMedianoPx: .5, spostamentoRelativo: .08, punti }],
    { id: 'sintetica', edificio }, f => ({ livello: f.livello ?? 'sicura', candidate: [camere[foto.indexOf(f)]], margine: 11, prove: 30 }))
  const [g] = esito.gruppi
  assert.equal(g.sagoma, edificio)
  assert.equal(g.lato, lato)
  const [r] = esito.fronti
  const base = foto.find(f => f.id === g.riferimento)
  assert.equal(typeof priorita(base), 'number')
  return { ...esito, base, carta: r && cartaSerie(base, r, g, { tipo: 'contributo' }) }
}
