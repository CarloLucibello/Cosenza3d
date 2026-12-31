import test from 'node:test'
import assert from 'node:assert/strict'
import { daRivedere } from '../scripts/regia/leggi.mjs'
import { componi, impedimento, pianiMassimi, proiezione, prospettoDi } from '../scripts/regia/muro.mjs'
import { descrivi, unisciProspetti } from '../scripts/regia/pubblica.mjs'
import { applica } from '../scripts/facciate/geometria.mjs'
import { misuraFile } from '../scripts/serie/prospetti.mjs'
import { leggi, loreto04, loreto05, loreto08, misasi04, misasi06 } from './serie-bassi.mjs'

const muri = [[loreto04, [], 'PS'], [loreto05, [], 'PSPSPS'], [loreto08, [3], 'PSPSP'], [misasi04, [4.6], 'PSPSP'], [misasi06, [4], 'PS']]

test('due pose distinte leggono i cinque muri senza ritocchi e richiedono approvazione individuale', async () => {
  for (const [muro, solai, ground] of muri) {
    const { gruppi: [g], carta } = await leggi(muro, { solai, distinte: true })
    assert.equal(g.letturaBassa?.scartoAngoliPx, 0, muro.join('/'))
    assert.equal(g.propostaBassa, undefined)
    assert.equal(g.prospetto.ground, ground)
    assert.equal(g.prospetto.bayWidths.length, ground.length)
    assert.equal(g.prospetto.floors, solai.length)
    assert.deepEqual(g.prospetto.rows, solai.map(() => 'W'.repeat(ground.length)))
    assert.equal(carta.fiducia, 'media')
    assert.equal(impedimento(carta), null)
    assert.deepEqual(prospettoDi(carta), g.prospetto)
    const parziale = { ...carta, letturaBassa: undefined, propostaBassa: { pianiAlti: 1 } }
    assert.deepEqual(daRivedere([parziale, carta]), [carta])
    const angoli = carta.angoli.map(([x, y]) => [x + 1, y])
    const spostata = componi(carta, { angoli }, [])
    assert.equal(spostata.letturaBassa, undefined)
    if (!solai.length) assert.match(impedimento(spostata), /Piani alti da determinare/)
    else {
      const [a] = carta.aperture, pixel = applica(proiezione(carta).H, [a.s, (a.alto + a.basso) / 2])
      const corretta = componi(carta, { ritocchi: [{ pixel, tipo: 'B' }] }, [])
      assert.equal(prospettoDi(corretta).ground, undefined)
      assert.ok(prospettoDi(corretta).rows[0].startsWith('B'))
    }
  }
})

test('piccoli errori di posa e contorno lasciano due campate e solo il piano terra fino alla pubblicazione', async () => {
  const { carta } = await leggi(loreto04, { distinte: true, prepara([, b], [, camera]) {
    camera.fov += .1
    b.proposte.oggetti.forEach((o, i) => { for (const p of o.contorno) p[0] += i % 2 ? 2 : -2 })
  } })
  assert.ok(carta.letturaBassa.scartoAngoliPx > 0)
  assert.equal(pianiMassimi(carta.muro), 0)
  const soglia = { ...carta.muro, basso: 237.44, alto: 242.34 }
  assert.equal(pianiMassimi(soglia), 1)
  assert.match(impedimento({ ...carta, muro: soglia }), /Piani alti da determinare/)
  const { sagoma, lato } = carta, muri = [{ sagoma, lato, prospetto: prospettoDi(carta) }]
  const aggiornato = unisciProspetti({ [sagoma.split(':')[0]]: { [lato]: { floors: 2, rows: ['WW', 'WW'] } } }, muri)
  assert.deepEqual(aggiornato[sagoma][lato], { floors: 0, rows: [], ground: 'PS', bayWidths: carta.letturaBassa.pianoTerra.larghezze })
  assert.match(descrivi({ muri, vie: {}, avvisi: [] }).corpo, /solo piano terra/)
})

test('due punti di scatto vicini conservano la proposta parziale sui cinque lati', async () => {
  for (const [muro, livelli] of muri) {
    const solai = livelli.length ? livelli : undefined
    const esito = await leggi(muro, { solai })
    const [g] = esito.gruppi
    assert.equal(g.prospetto, undefined)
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
    [loreto04, { distinte: true, crop: true }], [loreto04, { distinte: true, cropBase: true }],
  ]) {
    const { gruppi: [g] } = await leggi(muro, caso)
    assert.equal(g.prospetto, undefined)
    assert.equal(g.propostaBassa, undefined, JSON.stringify(caso))
    assert.ok(g.motivi.length)
  }
  for (const caso of [{}, { solai: [3], altaSingola: true }]) {
    const { gruppi: [g] } = await leggi(loreto08, { ...caso, distinte: true })
    assert.equal(g.prospetto, undefined)
    assert.ok(g.propostaBassa?.pianoTerra, g.motivi.join('/'))
    assert.equal(g.propostaBassa.pianiAlti, undefined)
  }
})

test('anche due viste intere devono concordare su camera e singole aperture', async () => {
  const finestraSopraPorta = await leggi(loreto05, { distinte: true, solai: [2.56], altaSingola: true })
  assert.equal(finestraSopraPorta.gruppi[0].prospetto, undefined)
  for (const [motivo, prepara] of Object.entries({
    copia: ([a, b]) => { b.sha256 = a.sha256 },
    incerta: ([, b]) => { b.livello = 'incerta' },
    focale: (_, [, b]) => { b.fov += 1 },
    mancante: ([, b]) => { b.proposte.oggetti.pop() },
    coperta: ([, b]) => { b.proposte.oggetti.push({ classe: 'albero', punteggio: .92, riquadro: [580, 280, 630, 400],
      contorno: [[580, 280], [580, 400], [630, 400], [630, 280]] }) },
    tipo: ([, b]) => { b.proposte.oggetti[1].classe = 'porta' },
    larghezza: ([, b]) => { for (const p of b.proposte.oggetti[0].contorno.slice(1, 3)) p[0] += 18 },
  })) {
    const { gruppi: [g] } = await leggi(loreto05, { distinte: true, prepara })
    assert.equal(g.prospetto, undefined, motivo)
    assert.ok(g.propostaBassa, motivo)
  }
})

test('una posa candidata per il fronte basso con due sole finestre ordinarie resta in revisione', async () => {
  const esito = await leggi(misasi04, { solai: [2.9, 6.28], serrande: true })
  const { gruppi: [g], fronti: [r], carta } = esito
  assert.equal(g.prospetto, undefined)
  assert.equal(misuraFile(r, g.riferimento).prospetto?.floors, 2)
  assert.ok(g.propostaBassa?.pianoTerra)
  assert.equal(g.propostaBassa.pianiAlti, undefined)

  assert.match(impedimento(carta), /Piani alti da determinare/)
  assert.equal(carta.aperture.length, 0)
  const altra = (await leggi(loreto04)).carta
  assert.deepEqual(daRivedere([carta, altra]), [carta, altra])
})
