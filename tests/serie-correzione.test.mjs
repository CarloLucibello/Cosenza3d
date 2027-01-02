import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { apertureDelCaso } from '../scripts/posa.mjs'
import { ottica, parete } from '../scripts/facciate/geometria.mjs'
import { misuraAperture } from '../scripts/serie/correzione.mjs'

const caso = JSON.parse(readFileSync(new URL('../docs/foto-citta/valdesi-aperture.json', import.meta.url)))

test('Valdesi controlla la coerenza interna delle stime archiviate e gli scatti esclusi', async () => {
  const misure = await apertureDelCaso(caso, 'persiane')
  const [sinistra, destra] = misure.aperture
  for (const a of misure.aperture) {
    assert.ok(a.correzione, JSON.stringify(a))
    assert.ok(Math.abs(a.larghezza - (a.rettangolo.destra - a.rettangolo.sinistra)) < .002)
    assert.ok(Math.abs(a.altezza - (a.rettangolo.alto - a.rettangolo.basso)) < .002)
    assert.ok(a.residui.every(r => r.usata && r.residuo.medioPx < 2 && r.indipendente.massimoPx < 4))
  }
  // With a nearly correct model even a good fit may not be an improvement.
  const variante = structuredClone(caso)
  variante.aperture.persiane[0].precedente = { ...sinistra.rettangolo, alto: 244.9 }
  variante.aperture.persiane[1].precedente = destra.rettangolo
  const { aperture: [alta, corretta] } = await apertureDelCaso(variante, 'persiane')
  assert.ok(alta.variazione.alto < -1)
  assert.equal(corretta.correzione, undefined)
  assert.match(corretta.difetti.at(-1).motivo, /senza miglioramento/)
  variante.aperture.persiane[0].precedente = { alto: 244.9 }
  const { aperture: [incompleta] } = await apertureDelCaso(variante, 'persiane')
  assert.equal(incompleta.correzione, undefined)
  assert.match(incompleta.difetti[0].motivo, /precedente non valido/)
  await assert.rejects(apertureDelCaso({ ...caso, controllo: [caso.foto[1].id] }, 'persiane'), /riservata/)
  variante.foto[0].sha256 = 'a'.repeat(64)
  await assert.rejects(apertureDelCaso(variante, 'persiane'), /Impronta/)
})

const muro = { da: [0, 0], a: [12, 0], basso: 0, alto: 12 }, { punto } = parete(muro)
const size = [1200, 900], fov = 48
const fotoDa = (id, x, z) => ({ id, sha256: id.repeat(64), livello: 'sicura', size,
  camera: { pose: [x, 5, z, Math.atan2(6 - x, z) * 180 / Math.PI, 0], fov } })
const foto = [fotoDa('a', 1, 14), fotoDa('b', 8, 11), fotoDa('c', 13, 14), fotoDa('d', 4, 13)]
const angoli = (f, errore = 0) => [[4, 7], [5.4, 7], [4, 5.2], [5.4, 5.2]].map(([s, y]) => ottica(f.camera, size).pixel(punto([s + errore, y])))
const osservazione = (f, errore) => ({ foto: f.id, angoli: angoli(f, errore) })
const calcola = (foto, osservazioni, extra = {}) => misuraAperture({ muro, foto, aperture: [{ id: 'finestra', osservazioni }], ...extra }).aperture[0]

test('due misure concordi prevalgono su una discordante e i duplicati non aggiungono un voto', () => {
  const misurata = calcola(foto, [osservazione(foto[2], 1), osservazione(foto[0]), osservazione(foto[1]), osservazione(foto[3])])
  assert.equal(misurata.correzione.sinistra, 4)
  assert.deepEqual(misurata.residui.filter(r => r.usata).map(r => r.foto), ['a', 'b', 'd'])
  assert.match(misurata.difetti[0].motivo, /discordante/)
  const copia = { ...foto[1], sha256: foto[0].sha256 }
  const duplicata = calcola([foto[0], copia], [osservazione(foto[0]), osservazione(copia)])
  assert.equal(duplicata.correzione, undefined)
  assert.match(duplicata.difetti[0].motivo, /ripetuta/)
  const discordi = calcola(foto, [osservazione(foto[0]), osservazione(foto[1], 1)])
  assert.equal(discordi.correzione, undefined)
  assert.match(discordi.difetti.at(-1).motivo, /concordi/)
})

test('rifiuta foto riservate, copie, pose incerte e pose quasi coincidenti', () => {
  const [a, b, c] = foto
  const esclusa = calcola([a, b, { ...c, sha256: b.sha256 }], foto.slice(0, 3).map(f => osservazione(f)), { riservate: [b.sha256] })
  assert.equal(esclusa.correzione, undefined)
  assert.equal(esclusa.difetti.filter(d => d.motivo === 'Foto riservata').length, 2)
  const verifica = calcola([a, { ...b, uso: 'verifica' }, { ...c, sha256: b.sha256 }], foto.slice(0, 3).map(f => osservazione(f)))
  assert.equal(verifica.correzione, undefined)
  assert.equal(verifica.difetti.filter(d => d.motivo === 'Foto riservata').length, 2)
  const incerta = calcola([a, { ...b, livello: 'incerta' }], [osservazione(a), osservazione(b)])
  assert.equal(incerta.correzione, undefined)
  assert.match(incerta.difetti[0].motivo, /Posa non affidabile/)
  const vicina = fotoDa('e', 1.1, 14)
  const raffica = calcola([a, vicina], [osservazione(a), osservazione(vicina)])
  assert.equal(raffica.correzione, undefined)
  assert.match(raffica.difetti[0].motivo, /Punto di scatto troppo vicino/)
})

test('sceglie le tre pose indipendenti anche se il primo scatto è vicino a due di loro', () => {
  const scatti = [4, 2, 6, 11].map((x, i) => fotoDa(String(i), x, 14))
  const osservazioni = scatti.map(f => osservazione(f))
  for (const ordine of [osservazioni, [...osservazioni].reverse()]) {
    const r = calcola(scatti, ordine)
    assert.deepEqual(r.correzione, { sinistra: 4, destra: 5.4, basso: 5.2, alto: 7 })
    assert.deepEqual(r.residui.filter(v => v.usata).map(v => v.foto).sort(), ['1', '2', '3'])
  }
})

test('rettifica i riquadri su viste oblique e rifiuta i riquadri tagliati', () => {
  const scatola = f => {
    const p = angoli(f), xs = p.map(v => v[0]), ys = p.map(v => v[1])
    return { foto: f.id, riquadro: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }
  }
  const misurata = calcola(foto, foto.map(scatola))
  assert.deepEqual(misurata.correzione, { sinistra: 4, destra: 5.4, basso: 5.2, alto: 7 })
  const [a, b] = foto.map(scatola)
  a.riquadro[0] = 0
  const tagliata = calcola(foto, [a, b])
  assert.equal(tagliata.correzione, undefined)
  assert.match(tagliata.difetti[0].motivo, /tagliata/)
})
