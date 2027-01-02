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
const piena = [0, 0, 1, 1, .65, 52], ritaglio = [.1, .09, .81, .76, .9, 64], stretto = [.1, .2, .6, .62, 1, 78]
const riduzioni = [piena, ritaglio, [.02, .04, .68, .78, 1, 62], [.23, .13, .69, .79, .68, 52], stretto,
  [.36, .13, .48, .64, 1, 63], [.22, .24, .52, .52, .9, 58], [.24, .27, .39, .4, 1, 72]]
const verifiche = { riservata: true, tempiDiversi: true }

async function campione(immagini) {
  const archivio = [], nuove = []
  for (const [i, image] of immagini.entries()) {
    const impronta = await improntaVisiva(image.src)
    archivio.push({ i, impronta, indice: indiceVisivo(impronta) })
    for (const [j, modifica] of riduzioni.entries())
      nuove.push({ i, j, indice: indiceVisivo(await improntaVisiva(riduci(image, modifica))) })
  }
  const vicine = suggerisciConfronti(nuove, archivio)
  const esiti = opzioni => {
    const conti = Array(riduzioni.length).fill(0)
    for (const [k, { i, j, indice }] of nuove.entries()) {
      if (vicine[k].includes(archivio[i]) && confrontoVisivo(indice, archivio[i].indice, opzioni) === 'copia') conti[j]++
    }
    return conti
  }
  return { archivio, nuove, esiti }
}

function separaViste(archivio) {
  for (const [i, a] of archivio.entries()) for (const b of archivio.slice(i + 1)) {
    assert.equal(confrontoVisivo(a.indice, b.indice, verifiche), null)
    assert.equal(confrontoVisivo(b.indice, a.indice, verifiche), null)
  }
}

test('la verifica riconosce le copie con un orario diverso e separa le inquadrature vicine', async t => {
  const { archivio, esiti } = await campione(await Promise.all(viste.map(fotografia)))
  assert.deepEqual(esiti(), [7, 6, 6, 6, 0, 0, 0, 0])
  assert.deepEqual(esiti(verifiche), [7, 7, 7, 7, 7, 6, 6, 0])
  t.diagnostic('7/7 ricompressioni, 21/21 ritagli moderati e 19/21 al 27–37% con orari discordanti')
  separaViste(archivio)
  t.diagnostic('0/21 accorpamenti fra viste distinte, comprese due inquadrature vicine di via Adige')
  const sfondo = await fotografia(viste[0])
  const prima = indiceVisivo(await improntaVisiva(riduci(sfondo, [0, 0, .86, 1, 1, 90])))
  const dopo = indiceVisivo(await improntaVisiva(riduci(sfondo, [.14, 0, .86, 1, 1, 90])))
  assert.equal(confrontoVisivo(prima, dopo, verifiche), null)
  assert.equal(confrontoVisivo(prima, dopo, { riservata: true, vicine: true, tempiDiversi: true }), null)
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

  const copiaVerifica = aggiungi('ritaglio-verifica', riduci(gaetano, stretto))
  const fronte = { ...copiaVerifica }, stato = readFileSync(file, 'utf8')
  await filtraInvio([fronte], { id: 'fronte', foto: [{}] }, file, { soloLettura: true })
  assert.equal(fronte.esclusaStime, true)
  assert.equal(readFileSync(file, 'utf8'), stato)
  const primaAdige = aggiungi('adige', riduci(adige, piena))
  const raffica = aggiungi('raffica', riduci(adige, [0, 0, 1, 1, .8, 84]))
  const primaVergini = aggiungi('vergini', riduci(vergini, piena))
  const copiaVergini = aggiungi('ritaglio-vergini', riduci(vergini, ritaglio))
  const foto = [copiaVerifica, primaAdige, raffica, primaVergini, copiaVergini]
  const conti = await filtraInvio(foto, { id: 'seconda-serie', foto: [{ istante: '2026-12-30T12:00:00Z' }, { istante: '2026-12-31T12:00:01Z' }, { istante: '2026-12-31T12:00:02Z' }, {}, {}] }, file)
  assert.deepEqual(conti, { copie: 1, raffiche: 1, riservate: 1, precedenti: 0 })
  assert.deepEqual(foto.filter(f => !f.esclusaStime).map(f => f.id), ['adige', 'vergini'])
  assert.equal(copiaVerifica.riservata, true)
  assert.equal(copiaVerifica.ruolo, 'rilievo')

  const nuovaAdige = aggiungi('adige-ancora', riduci(adige, ritaglio))
  assert.deepEqual(await filtraInvio([nuovaAdige], { id: 'terza-serie', foto: [{}] }, file), { copie: 0, raffiche: 0, riservate: 0, precedenti: 1 })
  assert.equal(nuovaAdige.esclusaStime, false)

  const verifica = [aggiungi('verifica-vergini', riduci(vergini, stretto), 'verifica'),
    aggiungi('verifica-adige', riduci(adige, piena), 'verifica'), aggiungi('verifica-gaetano', riduci(gaetano, piena), 'verifica')]
  assert.ok(foto.every(f => f.sha256 !== verifica[0].sha256))
  await filtraInvio(verifica, { id: 'uscita-di-controllo', foto: [{}, {}, {}] }, file)
  assert.deepEqual(verifica.map(f => f.giaLetta), [true, true, false])
  const ripetuta = aggiungi('verifica-adige-bis', riduci(adige, piena), 'verifica')
  await filtraInvio([ripetuta], { id: 'altra-verifica', foto: [{}] }, file)
  assert.equal(ripetuta.giaLetta, true)
})

test('una copia più ampia esclude i reinvii identici senza allargare la vista riservata', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'regia-copia-ampia-')), file = join(dir, 'impronte-foto.json')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const im = await fotografia(viste[0])
  const invia = async (id, dati, ruolo = 'rilievo') => {
    const foto = { file: join(dir, id + '.jpg'), sha256: createHash('sha256').update(dati).digest('hex'),
      ruolo, riservata: ruolo === 'verifica', esclusaStime: ruolo === 'verifica' }
    writeFileSync(foto.file, dati)
    await filtraInvio([foto], { id, foto: [{}] }, file)
    rmSync(foto.file)
    return foto
  }
  await invia('sinistra', riduci(im, [0, 0, .55, 1, 1, 88]), 'verifica')
  const ampia = riduci(im, piena), copia = await invia('ampia', ampia)
  assert.equal(copia.riservata, true)
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')).scatti[copia.sha256], { riservata: true, copia: true })
  assert.equal((await invia('identica', ampia)).esclusaStime, true)
  const destra = await invia('destra', riduci(im, [.55, 0, .45, 1, 1, 92]))
  assert.equal(destra.esclusaStime, false)
})

test('anche nello stesso invio la data discordante lascia il ritaglio fuori dalle stime', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'regia-ritaglio-misto-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const im = await fotografia(viste[0])
  const foto = [stretto, piena].map((modifica, i) => {
    const dati = riduci(im, modifica), file = join(dir, i + '.jpg'), ruolo = i ? 'verifica' : 'rilievo'
    writeFileSync(file, dati)
    return { file, sha256: createHash('sha256').update(dati).digest('hex'), ruolo, riservata: i === 1, esclusaStime: i === 1 }
  })
  const conti = await filtraInvio(foto, { id: 'mista', foto: [
    { istante: '2026-01-02T10:00:00Z' }, { istante: '2026-01-01T10:00:00Z' },
  ] }, join(dir, 'impronte-foto.json'))
  assert.equal(conti.riservate, 1)
  assert.equal(foto[0].esclusaStime, true)
})

if (process.env.REGIA_FOTO_LAVORO === '1') test('misura su venti foto di lavoro del catalogo', async t => {
  const ids = [
    'chiesa-di-san-gaetano-cosenza-01', 'chiesa-di-san-gaetano-cosenza-02',
    'cimitero-manifesto-2025', 'comune-bruzi-panoramio', 'piazza-bruzi-2024-a',
    'palazzo-valdesi-cosenza-01', 'palazzo-valdesi-cosenza-02',
    'casali-facciata-2014', 'casali-magazzino-2017', 'casali-pensilina-2023',
    'chiesa-di-san-francesco-di-paola-cosenza-01', 'chiesa-di-san-francesco-di-paola-cosenza-05',
    'francesco-paola-cosenza-calabria-italia-archivio-di-stato-di-cosenza-jpg',
    'francesco-paola-cosenza-san-francesco-di-paola-esterno-facciata-01-jpg',
    'piazza-xvi-marzo-cosenza-01', 'rendano-ali', 'rendano-teatro-rendano-cosenza-01-jpg',
    'rendano-teatro-rendano-cosenza-02-jpg', 'rendano-teatro-rendano-cosenza-03-jpg', 'palazzetto-basamento',
  ]
  const { catalogo } = await import('../scripts/riferimenti.mjs')
  const { fotoRiservate } = await import('../scripts/facciate/riservate.mjs')
  const { percorsoFoto, radice } = await import('../scripts/facciate/archivio.mjs')
  const zone = catalogo(), riservate = fotoRiservate(radice, zone.flatMap(z => z.foto))
  assert.ok(ids.every(id => !riservate.ids.has(id)), 'Il campione contiene solo foto di lavoro')
  const { archivio, nuove, esiti } = await campione(await Promise.all(ids.map(id => loadImage(percorsoFoto(id, zone)))))
  const ordinari = esiti(), riscontri = esiti(verifiche)
  t.diagnostic('Soglie ordinarie · ' + ordinari.join(', '))
  t.diagnostic('Confronto di verifica con orari discordanti · ' + riscontri.join(', '))
  assert.deepEqual(ordinari, [20, 20, 19, 20, 0, 0, 0, 0])
  assert.deepEqual(riscontri, [20, 20, 20, 20, 20, 20, 17, 0])
  separaViste(archivio)
  for (const { i, j, indice } of nuove) if (j) for (const a of archivio) if (i !== a.i)
    assert.equal(confrontoVisivo(indice, a.indice, verifiche), null, ids[i] + ' / ' + ids[a.i] + ' / ritaglio ' + j)
  t.diagnostic('0/190 accorpamenti fra foto diverse, 0/2660 fra un ritaglio e un’altra foto')
})
