import test from 'node:test'
import assert from 'node:assert/strict'
import { citta, muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { parete } from '../scripts/facciate/geometria.mjs'
import {
  candidatiDaEdificio,
  candidatiEdificio,
  fondiMaschere,
  proiettaRiquadro,
  righeFinestre,
  selezionaRuoli,
  stimaDirezione,
  verificaManifesto,
} from '../scripts/serie/analisi.mjs'
import { preparaFoto, raccogliSagome } from '../scripts/serie.mjs'
import { concordanze, leggiFronti, nomeFoto, pianoSerie, riferisci } from '../scripts/serie/fronti.mjs'
import { revisioneSerie } from '../scripts/serie/revisione.mjs'

const photo = (id, extra = {}) => ({ id, ruolo: 'rilievo', larghezza: 1200, altezza: 800, file: `${id}.jpg`, ...extra })
const manifest = foto => ({ id: '123e4567-e89b-42d3-a456-426614174000', modo: 'strada', foto })

test('il manifesto richiede ID distinti e metadati coerenti', () => {
  assert.equal(verificaManifesto(manifest([photo('a')])).foto.length, 1)
  assert.throws(() => verificaManifesto(manifest([photo('a'), photo('a')])), /ripetuto/)
  assert.throws(() => verificaManifesto(manifest([photo('a', { latitudine: 39 })])), /insieme/)
  assert.throws(() => verificaManifesto(manifest([photo('a', { latitudine: 139, longitudine: 55 })])), /intervallo/)
  assert.equal(verificaManifesto(manifest([photo('a', { latitudine: null, longitudine: null, direzione: null })])).foto.length, 1)
  assert.throws(() => verificaManifesto(manifest([photo('a', { nord: 12 })])), /nord/)
})

test('esclude ogni ottava immagine e tutte le foto marcate verifica dalle stime', () => {
  const result = selezionaRuoli(Array.from({ length: 9 }, (_, i) => photo(String(i), i === 2 ? { ruolo: 'verifica' } : {})))
  assert.deepEqual(result.map(f => f.esclusaStime), [false, false, true, false, false, false, false, true, false])
  assert.equal(result[7].ruoloSerie, 'verifica')
})

test('anche una copia precedente alla verifica e i controlli locali restano fuori dalle stime', () => {
  const file = 'docs/volo/fotografa.jpg'
  const path = 'serie.json'
  const dati = manifest([photo('prima', { file }), photo('Secondo lato', { file })])
  const lavoro = preparaFoto(dati, path, [])
  assert.deepEqual(lavoro.map(f => f.esclusaStime), [false, true])
  const alias = nomeFoto(lavoro[1])
  for (const id of ['Secondo lato', alias])
    assert.ok(preparaFoto(dati, path, [], [id]).every(f => f.esclusaStime))
  dati.foto[1].ruolo = 'verifica'
  assert.ok(preparaFoto(dati, path, []).every(f => f.esclusaStime))
})

test('la direzione viene dalla bussola e filtra le sagome fuori asse', () => {
  assert.equal(stimaDirezione({ posizione: { x: 0, z: -5 } }), null)
  const shapes = [
    { id: 'fronte', ring: [[-4,-8],[4,-8],[4,-3],[-4,-3]] },
    { id: 'retro', ring: [[0,18],[5,18],[5,20],[0,20]] },
  ]
  const result = candidatiEdificio({ x: 0, z: 0 }, stimaDirezione({ direzione: 0 }), shapes, { raggio: 20 })
  assert.deepEqual(result.map(s => s.id), ['fronte'])
  const senzaBussola = candidatiEdificio({ x: 0, z: 0 }, null, shapes, { raggio: 20 })
  assert.deepEqual(senzaBussola.map(s => s.id), ['fronte', 'retro'])
  assert.ok(senzaBussola.every(s => s.scartoDirezioneGradi === null))
  assert.deepEqual(candidatiDaEdificio('fronte', shapes).map(s => s.id), ['fronte', 'retro'])
  assert.deepEqual(candidatiDaEdificio('missing', shapes), [])
  const lungoLaVia = Array.from({ length: 7 }, (_, i) => ({
    id: 'muro-' + i, ring: shapes[0].ring.map(([x, z]) => [x + 4*i, z]),
  }))
  const prima = candidatiEdificio({ x: 0, z: 0 }, null, lungoLaVia)
  const tutti = candidatiEdificio({ x: 0, z: 0 }, null, lungoLaVia, { limite: Infinity })
  assert.equal(tutti.length, 7)
  assert.deepEqual(prima, tutti.slice(0, 5))
})

test('privilegia i muri in asse per distanza e considera anche gli estremi nel cono', () => {
  const casa = (id, x0, x1, z, party = []) => ({
    id, h: 8, party, ring: [[x0, z - 3], [x1, z - 3], [x1, z], [x0, z]],
  })
  const muro = ({ ring, h }, i) => ({ da: ring[i], a: ring[(i + 1) % ring.length], basso: 0, alto: h })
  const caseInVista = [
    casa('scorcio', 1, 19, -3, [3]),
    casa('stretta', -.5, .5, -2),
    { ...casa('bassa', -2, 2, -5), h: 1 },
    casa('lontana', -2, 2, -12),
    casa('comune', -2, 2, -1, [2]),
    casa('vicina', -2, 2, -8),
  ]
  const cerca = (raggio, precisioneM) => candidatiEdificio({ x: 0, z: 0 }, { gradi: 0 }, caseInVista, { muroDi: muro, cono: 20, raggio, precisioneM })
  const risultati = cerca(15)
  assert.deepEqual(risultati.map(c => c.id), ['vicina', 'lontana', 'scorcio'])
  assert.deepEqual(risultati[2].lati.map(l => l.lato), [2])
  assert.equal(risultati[2].scartoDirezioneGradi, 18.4)
  assert.equal(cerca(15, 5)[0].id, 'scorcio')
  assert.deepEqual(cerca(3), [])
})

test('la revisione distingue i lati per scatto e conserva i riscontri della stessa sagoma', () => {
  const [b] = candidatiDaEdificio('68e82d9e88794b87-0', citta().edifici, 0, muroDi)
  const serie = manifest([photo('uno'), photo('due'), photo('tre')])
  const foto = serie.foto.map((f, i) => ({
    id: f.id, dimensioni: [1200, 800], esclusaStime: i === 2, allineamento: { gruppo: 'uno' },
    candidati: [{ id: b.id, punteggio: .85 - i * .2, lati: [b.lati[i]] }],
  }))
  const candidatiSagome = raccogliSagome(foto.slice(0, 2), [b])
  assert.equal(candidatiSagome.length, 1)
  assert.equal(candidatiSagome[0].punteggio, .85)
  assert.deepEqual(candidatiSagome[0].riscontri.map(r => r.foto), ['uno', 'due'])
  for (const f of foto) f.candidati[0].lati = f.candidati[0].lati.map(l => l.lato)
  const { dati, percorsi } = revisioneSerie({ id: serie.id, foto, candidatiSagome }, serie, 'serie.json')
  assert.deepEqual(Object.keys(percorsi), ['uno', 'due'])
  for (const [i, id] of ['uno', 'due'].entries()) {
    const fronti = dati.fronti.filter(f => f.foto === id)
    assert.equal(fronti.length, b.lati.length)
    assert.equal(fronti[0].lato, b.lati[i].lato)
  }
})

test('ritrova i fronti di Corso Mazzini e dei Due Leoni da venti posizioni simulate', () => {
  const { edifici } = citta()
  const crema = 'faaff079c2864a60-0'
  const parti = candidatiDaEdificio(crema, edifici, 45, muroDi)
  assert.deepEqual(parti.map(p => p.id), sagome([crema]).map(p => p.id))
  assert.deepEqual(parti.find(p => p.id === crema + ':13').lati.map(l => l.lato), [0])
  const fronti = [[crema + ':12', 1], [crema + ':13', 0], [crema + ':14', 0], ['68e82d9e88794b87-0', 2]]
  for (const [id, lato] of fronti) {
    const { fuori, lunghezza, punto } = parete(muroDi(sagome([id])[0], lato))
    const gradi = Math.atan2(-fuori[0], fuori[2]) * 180 / Math.PI
    for (const t of [.1, .3, .5, .7, .9]) {
      const [x, , z] = punto([lunghezza * t, 0], 4)
      const [primo] = candidatiEdificio({ x, z }, { gradi }, edifici, { muroDi })
      assert.equal(primo.id, id)
      assert.equal(primo.lati[0].lato, lato)
      assert.equal(primo.distanzaM, 4)
      assert.equal(primo.scartoDirezioneGradi, 0)
    }
  }
})

test('l’omografia porta riquadri e contorni nel piano comune rispettando le scale', () => {
  const H = [1,0,10,0,1,5,0,0,1]
  assert.deepEqual(proiettaRiquadro([0,0,10,10], H, 1), [10,5,20,15])
  const [mask] = riferisci({ contorno: [[0,0],[20,0],[20,20],[0,20]] }, { trasformazione: H, scala: .5 }, .25)
  assert.deepEqual(mask.riquadro, [40,20,80,60])
  assert.deepEqual(riferisci(mask, { trasformazione: [1,0,0,0,1,0,-.02,0,1], scala: 1 }, 1), [])
  const groups = fondiMaschere([
    { id: 'a', letture: [{ classe: 'finestra', confidenza: .8, boxComune: [10, 5, 20, 15] }] },
    { id: 'b', letture: [{ classe: 'finestra', confidenza: .6, boxComune: [11, 5, 21, 15] }] },
  ])
  assert.equal(groups.length, 1)
  assert.deepEqual(groups[0].viste.map(v => v.foto), ['a', 'b'])
  assert.equal(groups[0].confidenza, .7)
  assert.equal(righeFinestre(groups).length, 0)
})

test('una vista interna alla seconda sequenza può guidare un muro privato senza usare la prima sequenza', () => {
  function vista(id, cifra, gruppo, dx) {
    const x = 420 + dx
    const finestra = { classe: 'finestra', punteggio: .95, riquadro: [x,150,x+90,330],
      contorno: [[x,150],[x+90,150],[x+90,330],[x,330]] }
    return {
      id, sha256: cifra.repeat(64), larghezza: 1200, altezza: 800,
      allineamento: { gruppo, scala: .5, relativa: [1,0,-dx/2,0,1,0,0,0,1] },
      proposte: { modello: { id: 'sam', revisione: 'cd353890' }, oggetti: [finestra] },
    }
  }
  const viste = [vista('uno','a',0,0), vista('due','b',1,0), vista('tre','c',1,60)]
  const isolato = {
    id: 'privato', foto: [{ id: 'tre', sha256: viste[2].sha256, size: [1200,800] }],
    fronti: [{ id: 'locale', foto: 'tre', sagoma: '68e82d9e88794b87-0', lato: 2, quote: [250,256], solai: [253],
      tolleranzaPx: 5, guide: [[250,[100,700],[1100,700]],[256,[100,100],[1100,100]]] }],
  }
  const [fronte] = leggiFronti(pianoSerie(isolato, viste, []), viste)
  assert.equal(fronte.riferimento, 'tre')
  assert.equal(fronte.aperture.length, 1)
  assert.deepEqual(fronte.aperture[0].foto, ['tre', 'due'])
  assert.deepEqual(fronte.aperturePrima[0].foto, ['tre'])
  assert.deepEqual(fronte.centri, fronte.centriPrima)
  assert.ok(Math.abs(fronte.centri[0][0] - 525) < 1)
  assert.throws(() => pianoSerie({ ...isolato, controllo: ['tre'] }, viste, []), /riservata/)
  assert.throws(() => pianoSerie(isolato, viste.slice(0, 2), []), /catalogo/)
  isolato.foto[0].size[0]++
  assert.throws(() => pianoSerie(isolato, viste, []), /Dimensione/)
  isolato.foto[0].sha256 = viste[1].sha256
  assert.throws(() => pianoSerie(isolato, viste, []), /Impronta/)
})

test('sul muro tiene distinte le file e i dubbi sulle aperture viste da due angoli', () => {
  const finestra = { piano: 1, s: 2, larghezza: 1.4, basso: 245, alto: 246, tipo: 'W', punteggio: .85 }
  const aperture = concordanze([
    { id: 'a', aperture: [finestra, { ...finestra, piano: 2 }] },
    { id: 'b', aperture: [{ ...finestra, s: 2.2, tipo: 'B' }] },
  ])
  assert.equal(aperture.length, 2)
  assert.deepEqual(aperture[0].foto, ['a', 'b'])
  assert.equal(aperture[0].s, 2.1)
  assert.deepEqual(aperture[0].dubbi, ['tipi discordanti'])
  assert.deepEqual(aperture[1].dubbi, ['una sola vista'])
})

test('registra disaccordi di classe su istanze sovrapposte invece di fonderle', () => {
  const groups = fondiMaschere([{
    id: 'a',
    letture: [
      { classe: 'finestra', confidenza: .8, boxComune: [10, 5, 20, 15] },
      { classe: 'porta', confidenza: .7, boxComune: [10, 5, 20, 15] },
    ],
  }])
  assert.equal(groups.length, 2)
  assert.ok(groups.every(group => group.dubbi.some(doubt => doubt.includes('disaccordo'))))
})

test('la sola ringhiera non sposta la finestra e non basta per confermarla', () => {
  const porta = { piano: 1, s: 2, larghezza: 1.4, basso: 245, alto: 248, tipo: 'B', punteggio: .85 }
  const parapetto = { ...porta, s: 2.5, larghezza: 3.2, alto: 246, dubbi: ['balcone senza finestra'] }
  const aperture = concordanze([
    { id: 'a', aperture: [parapetto] }, { id: 'b', aperture: [porta] },
    { id: 'c', aperture: [{ ...parapetto, s: 3.6 }] },
  ])
  assert.equal(aperture.length, 2)
  assert.deepEqual(aperture[0].foto, ['b'])
  assert.deepEqual(aperture[0].soloRinghiera, ['a'])
  assert.deepEqual(aperture[0].dubbi, ['una sola vista'])
  assert.equal(aperture[0].alto, porta.alto)
  assert.equal(aperture[0].s, porta.s)
  assert.ok(aperture[1].dubbi.includes('balcone senza finestra'))
})
