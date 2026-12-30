import test from 'node:test'
import assert from 'node:assert/strict'
import { cartaSerie, daRivedere } from '../scripts/regia/leggi.mjs'
import { componi, impedimento, prospettoDi } from '../scripts/regia/muro.mjs'
import { muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { applica, inversa, omografiaDaPosa, parete, prodotto } from '../scripts/facciate/geometria.mjs'
import { automatizza, priorita } from '../scripts/serie/automatica.mjs'
import { misuraFile } from '../scripts/serie/prospetti.mjs'

const loreto04 = ['ef387dd1db3e48cd-0:2', 1, 4.44]
const loreto05 = ['ef387dd1db3e48cd-0:2', 2, 4.74]
const loreto08 = ['7d2599c1529f44d0-0:8', 1, 6.29]
const misasi04 = ['c4f40c3dcc0348d8-0:6', 4, 8.81]
const misasi06 = ['c4f40c3dcc0348d8-0:8', 5, 8.09]
const size = [1200, 800]

async function leggi([edificio, lato, altezza], { solai, crop, cropBase, senzaSoglia, ostacolo, puntiLocali, deriva, altaSingola, serrande } = {}) {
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
  const camere = [camera(.5, cropBase ? 55 : 75), camera(.6, crop ? 55 : 75)]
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
  const esito = await automatizza(foto, [{ accettata: true, erroreMedianoPx: .5, spostamentoRelativo: .08, punti }],
    { id: 'sintetica', edificio }, f => ({ livello: 'sicura', candidate: [camere[foto.indexOf(f)]], margine: 11, prove: 30 }))
  const [g] = esito.gruppi
  assert.equal(g.sagoma, edificio)
  assert.equal(g.lato, lato)
  assert.equal(g.prospetto, undefined)
  const [r] = esito.fronti
  const base = foto.find(f => f.id === g.riferimento)
  assert.equal(typeof priorita(base), 'number')
  return { ...esito, carta: r && cartaSerie(base, r, g, { tipo: 'contributo' }) }
}

test('misura aperture e campate su tre muri reali di Loreto e due fronti di Misasi, con proposte sintetiche', async () => {
  for (const [muro, solai] of [[loreto04], [loreto05], [loreto08, [3]], [misasi04, [4.6]], [misasi06, [4]]]) {
    const esito = await leggi(muro, { solai })
    const [g] = esito.gruppi
    assert.deepEqual(g.motivi, ['Controllare base, gronda e fasce di aperture del fronte basso'], muro.join('/'))
    const proposta = g.propostaBassa
    assert.ok(proposta.pianoTerra.larghezze.length >= 2)
    assert.match(proposta.pianoTerra.tipi, /^PS(?:PS)*P?$/)
    assert.equal(proposta.pianiAlti, solai ? 1 : undefined, muro.join('/'))
    if (solai) assert.ok(proposta.primoPiano.larghezze.length >= 2)
    const { carta } = esito
    assert.deepEqual(carta.propostaBassa, proposta)
    assert.equal(carta.fiducia, 'media')
    assert.deepEqual(daRivedere([{ ...carta, propostaBassa: undefined }, carta]), [carta])
    if (solai) {
      assert.equal(impedimento(carta), null)
      assert.equal(prospettoDi(carta).floors, 1)
      assert.deepEqual(prospettoDi(carta).rows, [proposta.primoPiano.tipi])
    } else {
      assert.match(impedimento(carta), /Piani alti da determinare/)
      assert.deepEqual(carta.aperture, [])
      const cambiata = componi(carta, { angoli: structuredClone(carta.angoli) }, [])
      assert.equal(cambiata.propostaBassa, undefined)
      assert.match(impedimento(cambiata), /Piani alti da determinare/)
    }
  }
})

test('quote basse, poche rilevazioni e coperture non dimostrano l’assenza di un piano alto', async () => {
  for (const [muro, caso] of [
    [loreto08, { crop: true }], [loreto04, { senzaSoglia: true }], [loreto04, { ostacolo: true }],
    [loreto08, { puntiLocali: true }], [loreto08, { deriva: .65 }], [loreto08, { cropBase: true }],
  ]) {
    const { gruppi: [g] } = await leggi(muro, caso)
    assert.equal(g.propostaBassa, undefined, JSON.stringify(caso))
    assert.ok(g.motivi.length)
  }
  for (const caso of [{}, { solai: [3], altaSingola: true }]) {
    const { gruppi: [g] } = await leggi(loreto08, caso)
    assert.ok(g.propostaBassa?.pianoTerra, g.motivi.join('/'))
    assert.equal(g.propostaBassa.pianiAlti, undefined)
  }
})

test('una posa candidata per il fronte basso con due sole finestre ordinarie resta in revisione', async () => {
  const esito = await leggi(misasi04, { solai: [2.9, 6.28], serrande: true })
  const { gruppi: [g], fronti: [r], carta } = esito
  assert.equal(misuraFile(r, g.riferimento).prospetto?.floors, 2)
  assert.ok(g.propostaBassa?.pianoTerra)
  assert.equal(g.propostaBassa.pianiAlti, undefined)

  assert.match(impedimento(carta), /Piani alti da determinare/)
  assert.equal(carta.aperture.length, 0)
  const altra = (await leggi(loreto04)).carta
  assert.deepEqual(daRivedere([carta, altra]), [carta, altra])
})
