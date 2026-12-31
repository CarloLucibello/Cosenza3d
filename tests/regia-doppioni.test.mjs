import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { filtraInvio } from '../scripts/regia/doppioni.mjs'
import { confrontoVisivo, improntaVisiva, indiceVisivo, suggerisciConfronti } from '../scripts/regia/impronta-visiva.mjs'

const viste = [
  'campagna-gaetano-scala.jpg', 'corso-adige-dopo.jpg', 'campagna-duomo-ante.jpg',
  'campagna-vergini-cancello.jpg', 'regia/muri.jpg', 'corso-adige-prima.jpg', 'campagna-vergini-atrio.jpg',
]
const fotografia = file => loadImage(new URL('../docs/volo/' + file, import.meta.url))
const riduci = (image, [x, y, w, h, scala, qualità]) => {
  const tela = createCanvas(Math.round(image.width * w * scala), Math.round(image.height * h * scala))
  tela.getContext('2d').drawImage(image, x * image.width, y * image.height, w * image.width, h * image.height, 0, 0, tela.width, tela.height)
  return tela.toBuffer('image/jpeg', qualità)
}
const piena = [0, 0, 1, 1, .65, 52], ritaglio = [.1, .09, .81, .76, .9, 64]

test('ricompressioni e ritagli delle viste di lavoro si distinguono dalle altre inquadrature', async t => {
  const archivio = [], nuove = []
  for (const [i, file] of viste.entries()) {
    const image = await fotografia(file)
    const impronta = await improntaVisiva(image.src)
    archivio.push({ i, impronta, indice: indiceVisivo(impronta) })
    for (const [j, modifica] of [piena, ritaglio, [.02, .04, .68, .78, 1, 62], [.23, .13, .69, .79, .68, 52], [.1, .2, .6, .62, 1, 78]].entries())
      nuove.push({ i, j, indice: indiceVisivo(await improntaVisiva(riduci(image, modifica))) })
  }
  const vicine = suggerisciConfronti(nuove, archivio)
  const esiti = nuove.map(({ i, j, indice }, k) => ({
    j, esito: vicine[k].some(a => i === a.i && confrontoVisivo(indice, a.indice) === 'copia'),
  }))
  const conta = condizione => esiti.filter(e => condizione(e.j) && e.esito).length
  assert.equal(conta(j => j === 0), 7)
  assert.ok(conta(j => j > 0 && j < 4) >= 17)
  assert.equal(conta(j => j === 4), 0)
  t.diagnostic(`7/7 ridimensionate e ricompresse, ${conta(j => j > 0 && j < 4)}/21 ritagli moderati, 0/7 ritagli con meno del 45% di area comune`)
  for (const [i, a] of archivio.entries()) for (const b of archivio.slice(i + 1)) {
    assert.equal(confrontoVisivo(a.indice, b.indice), null)
    assert.equal(confrontoVisivo(b.indice, a.indice), null)
  }
  t.diagnostic('0/21 accorpamenti fra viste distinte, comprese due inquadrature vicine di via Adige')
  const sfondo = await fotografia(viste[0])
  const prima = indiceVisivo(await improntaVisiva(riduci(sfondo, [0, 0, .86, 1, 1, 90])))
  const dopo = indiceVisivo(await improntaVisiva(riduci(sfondo, [.14, 0, .86, 1, 1, 90])))
  assert.equal(confrontoVisivo(prima, dopo), null)
  assert.equal(confrontoVisivo(prima, dopo, { vicine: true, tempiDiversi: true }), null)
})

test('una copia di verifica già eliminata resta esclusa e le raffiche contano una volta', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'regia-doppioni-')), file = join(dir, 'impronte-foto.json')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const aggiungi = (id, dati, ruolo = 'rilievo') => {
    const file = join(dir, id + '.jpg')
    writeFileSync(file, dati)
    return { id, file, sha256: createHash('sha256').update(dati).digest('hex'), ruolo, riservata: ruolo === 'verifica', esclusaStime: ruolo === 'verifica' }
  }
  const gaetano = await fotografia(viste[0]), adige = await fotografia(viste[1]), vergini = await fotografia(viste[3])
  const prima = aggiungi('verifica', riduci(gaetano, piena), 'verifica')
  await filtraInvio([prima], { id: 'prima-serie', foto: [{ istante: '2026-12-31T12:00:00Z' }] }, file)
  rmSync(prima.file)
  assert.equal(statSync(file).mode & 0o777, 0o600)
  const riservata = JSON.parse(readFileSync(file, 'utf8')).scatti[prima.sha256]
  assert.deepEqual(Object.keys(riservata).sort(), ['impronta', 'riservata'])
  assert.deepEqual(Object.keys(riservata.impronta).sort(), ['h', 'punti', 'w'])

  const copiaVerifica = aggiungi('ritaglio-verifica', riduci(gaetano, ritaglio))
  const primaAdige = aggiungi('adige', riduci(adige, piena))
  const raffica = aggiungi('raffica', riduci(adige, [0, 0, 1, 1, .8, 84]))
  const primaVergini = aggiungi('vergini', riduci(vergini, piena))
  const copiaVergini = aggiungi('ritaglio-vergini', riduci(vergini, ritaglio))
  const foto = [copiaVerifica, primaAdige, raffica, primaVergini, copiaVergini]
  const conti = await filtraInvio(foto, { id: 'seconda-serie', foto: [{}, { istante: '2026-12-31T12:00:01Z' }, { istante: '2026-12-31T12:00:02Z' }, {}, {}] }, file)
  assert.deepEqual(conti, { copie: 1, raffiche: 1, riservate: 1, precedenti: 0 })
  assert.deepEqual(foto.filter(f => !f.esclusaStime).map(f => f.id), ['adige', 'vergini'])
  assert.equal(copiaVerifica.riservata, true)
  assert.equal(copiaVerifica.ruolo, 'rilievo')

  const nuovaAdige = aggiungi('adige-ancora', riduci(adige, ritaglio))
  assert.deepEqual(await filtraInvio([nuovaAdige], { id: 'terza-serie', foto: [{}] }, file), { copie: 0, raffiche: 0, riservate: 0, precedenti: 1 })
  assert.equal(nuovaAdige.esclusaStime, false)
})
