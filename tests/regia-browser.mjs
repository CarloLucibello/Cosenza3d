// The whole work of the maintainer on both layouts: sign in, approve photos, correct a wall, ask for photos, publish.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'
import { launch } from '../scripts/browser.mjs'
import { publicSite } from '../src/site/indirizzo.ts'
import { radice } from '../scripts/facciate/archivio.mjs'
import { citta, muroDi, quotaTetto, sagome } from '../scripts/facciate/citta.mjs'
import { ottica, parete } from '../scripts/facciate/geometria.mjs'
import { scattoDi } from '../scripts/raccolta/decisioni.mjs'
import { avvia } from '../scripts/regia/server.mjs'
import { cameraTelefono } from '../scripts/serie/inquadrati.mjs'
import { muriVisti } from '../scripts/serie/viste.mjs'
import { provaPianoTerra } from './regia-bassi-browser.mjs'
import { provaPronti } from './regia-pronti-browser.mjs'
import { LATO, lettura, SAGOMA, SIZE } from './regia-lettore.mjs'
import { CODICE, scattoVerso, servizioFinto } from './regia-servizio.mjs'

const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, catture = process.env.REGIA_CATTURE
if (catture) mkdirSync(catture, { recursive: true })
function facciata() {
  const c = createCanvas(...SIZE), g = c.getContext('2d'), { base, oggetti } = lettura(), area = (punti, colore) => { g.fillStyle = colore; g.beginPath(); punti.forEach(p => g.lineTo(...p)); g.fill() }
  g.fillStyle = '#a9c4d6'
  g.fillRect(0, 0, ...SIZE)
  area(base.angoli, '#d8c39c')
  for (const { contorno } of oggetti) area(contorno, '#4c5f66')
  return c.toBuffer('image/jpeg')
}
/** The street that a phone would photograph, with its compass off by a few degrees. */
function strada(scatto, errore = 3) {
  const s = scattoDi(scatto), camera = cameraTelefono({ ...s, direzione: s.direzione + errore }, citta().ground), { pixel } = ottica(camera, camera.size), [w, h] = camera.size
  const c = createCanvas(w, h), g = c.getContext('2d'), area = (punti, colore) => { if (!punti.every(Boolean)) return; g.fillStyle = colore; g.beginPath(); punti.forEach(p => g.lineTo(...p)); g.fill() }
  g.fillStyle = '#a9c4d6'; g.fillRect(0, 0, w, h)
  g.fillStyle = '#7d7f80'; g.fillRect(0, h * .78, w, h)
  const perId = new Map(citta().edifici.map(b => [b.id, b])), muri = muriVisti(camera, { ...citta(), muroDi }).map(m => ({ ...m, lontano: parete(muroDi(perId.get(m.id), m.lato)).coordinate(camera.pose).out }))
  for (const { id, lato, lunghezza, basso, alto } of muri.sort((a, b) => b.lontano - a.lontano)) {
    const { punto } = parete(muroDi(perId.get(id), lato)), riquadro = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]].map(p => pixel(punto(p))), n = Math.round(lunghezza / 3)
    area(riquadro(0, basso, lunghezza, alto), ['#d8c39c', '#cfa98a', '#c9cdbd'][lato % 3])
    for (let y = basso + 1.2; y + 1.6 < alto; y += 3.2) for (let i = 0; i < n; i++) area(riquadro((i + .3) * lunghezza / n, y, (i + .7) * lunghezza / n, y + 1.5), '#4c5f66')
  }
  return c.toBuffer('image/jpeg')
}
// The neighbour that the phone may have framed too: a little to the right it is only possible.
const VICINO = '1f7415110ebd4a4e-0:4', dritto = scattoVerso(SAGOMA, LATO), davanti = { ...dritto, direzione: (dritto.direzione + 3) % 360 }, via = strada(davanti)

const browser = await launch()
async function prova(nome, opzioni) {
  const dir = mkdtempSync(join(tmpdir(), 'regia-')), tocca = l => opzioni.hasTouch ? l.tap() : l.click(), comune = { fonte: null, riferimento: null, edificio: null, vista: null, a_piedi: false, usate: 0, stato: 'ricevuto', riservate: [], viste: null, soggetto: null }
  symlinkSync(resolve(radice, 'public'), join(dir, 'public'))
  const contributi = [
    { ...comune, id: uuid(1), codice: 'C3D-00000001', tipo: 'foto', luogo: 'Via Prova', descrizione: '<b>Dal marciapiede</b>', modo: 'palazzo', edificio: SAGOMA, credito: 'Autrice fittizia', foto: [uuid(10), uuid(11)], creato_il: '2026-12-28T14:03:00Z' },
    { ...comune, id: uuid(2), codice: 'C3D-00000002', tipo: 'errore', luogo: 'Piazza Prova', descrizione: 'Manca un lampione.', modo: null, credito: null, foto: [], creato_il: '2026-12-27T09:00:00Z' },
  ]
  contributi.unshift({ ...comune, id: uuid(4), codice: 'C3D-00000004', tipo: 'foto', luogo: 'Via Riservata', modo: 'strada', solo_verifica: true, foto: [uuid(12)], creato_il: '2026-12-29T11:00:00Z' })
  // Already used: their walls are not read again.
  contributi.splice(2, 0, { ...comune, id: uuid(5), codice: 'C3D-00000005', tipo: 'foto', luogo: 'Via Bussola', modo: 'libera', usate: 1, foto: [uuid(13)], scatti: { [uuid(13)]: davanti }, creato_il: '2026-12-27T12:00:00Z' })
  contributi.push({ ...comune, id: uuid(6), codice: 'C3D-00000006', tipo: 'foto', luogo: 'Via Antica', modo: 'libera', usate: 1, stato: 'approvato', edificio: VICINO, soggetto: 'edificio-' + SAGOMA,
    foto: [uuid(14)], viste: { [uuid(14)]: [{ soggetto: 'edificio-' + SAGOMA, vista: 'frontale', origine: 'calcolo' }, { soggetto: 'edificio-' + VICINO, vista: 'scorcio', origine: 'calcolo' }] }, scatti: { [uuid(14)]: davanti }, creato_il: '2026-12-20T12:00:00Z' })
  const diServizio = id => contributi.find(c => c.id === id), edificioScelto = () => JSON.parse(readFileSync(join(dir, '.cache/regia/stato.json'), 'utf8')).contributi[uuid(1)].edificio
  const servizio = await servizioFinto({ contributi, foto: new Map([[uuid(10), facciata()], [uuid(11), facciata()], [uuid(12), facciata()], [uuid(13), via], [uuid(14), via]]) })
  const inviate = [], app = await avvia({ porta: 0, radice: dir, servizio, leggiSubito: false, lettore: resolve(radice, 'tests/regia-lettore.mjs'), pubblica: async (_, b) => { inviate.push(b); return { url: 'https://example.org/pull/1' } } })
  const contesto = await browser.newContext(opzioni), page = await contesto.newPage(), errori = []
  page.on('pageerror', e => errori.push(e.message))
  page.on('console', m => m.type() === 'error' && errori.push(m.text()))
  const cattura = async cosa => { assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), cosa + ': la pagina esce dallo schermo'); if (catture) { await page.waitForTimeout(500); await page.screenshot({ path: `${catture}/${nome}-${cosa}.png` }) } }
  const bottone = name => page.getByRole('button', { name, exact: true })
  const guida = page.getByRole('dialog', { name: 'Guida alla Regia' })
  async function controllaGuida(sezione, dettaglio) {
    await guida.getByRole('button', { name: sezione, exact: true, pressed: true }).waitFor({ timeout: 3000 })
    if (dettaglio) assert.ok(await guida.locator('#guida-' + dettaglio + '[open]:first-child').isVisible())
    assert.ok(await guida.evaluate(d => [d, d.querySelector('.istruzioni')].every(e => e.scrollWidth <= e.clientWidth)))
  }
  try {
    await page.goto(app.indirizzo)
    await page.getByLabel('Email').fill('collaudo@example.com')
    await cattura('accesso')
    await tocca(bottone('Invia il codice'))
    await page.getByLabel('Codice').fill(CODICE)
    await page.route('**/api/stato', async route => {
      const stato = await (await route.fetch()).json()
      stato.lettura.errore = "Cannot find package '@napi-rs/canvas'"
      const c = stato.contributi.find(c => c.id === uuid(1))
      Object.assign(c, { edificio: null, senzaPosto: !opzioni.hasTouch })
      await route.fulfill({ json: stato })
    }, { times: 1 })
    await page.route('**/palazzi', async route => {
      const serie = await (await route.fetch()).json()
      for (const f of Object.values(serie.foto)) f.palazzi = []
      await route.fulfill({ json: serie })
    }, { times: 1 })
    await tocca(bottone('Collega'))
    await tocca(bottone('Errore di lettura'))
    await controllaGuida('Foto', 'lettura')
    assert.match(await guida.locator('.errore').textContent(), /@napi-rs\/canvas/)
    await tocca(bottone('Chiudi'))
    if (opzioni.hasTouch) {
      await page.getByText('Puoi approvare anche senza indicare il palazzo.').waitFor()
      assert.ok(await bottone('Approva').isEnabled())
      assert.ok(await page.getByText('Senza un palazzo la foto resta fuori dalla mappa.').isVisible())
    } else {
      await page.getByText('Scegli una sagoma per attivare «Leggi i muri».').waitFor()
      assert.ok(await bottone('Leggi i muri').isDisabled())
      await page.getByLabel('Cerca una via').fill('Loreto')
      await tocca(bottone('Piazza Loreto'))
      await page.locator('canvas[aria-description*="Piazza Loreto"]').waitFor()
      if (catture) await page.locator('.mappa-foto').screenshot({ path: `${catture}/mappa-foto.png` })
    }
    await page.reload()

    await page.getByRole('heading', { name: 'Via Prova' }).waitFor()
    assert.equal(await page.locator('.descrizione').textContent(), '<b>Dal marciapiede</b>')
    assert.equal(await page.locator('.pellicola button').count(), 2)
    await page.waitForFunction(() => document.querySelector('.scena > img').naturalWidth > 0)
    await page.getByText('pieno al 92%').waitFor()
    const vista = page.getByRole('combobox', { name: 'Vista del palazzo A' }), vistaFoto = page.getByRole('combobox', { name: 'Vista della foto' })
    const palazzi = page.getByRole('checkbox'), spuntati = page.getByRole('checkbox', { checked: true }), sagomaDi = l => l.getAttribute('title')
    await vista.waitFor()
    assert.deepEqual([await palazzi.count(), await sagomaDi(palazzi)], [1, SAGOMA])
    assert.match(await palazzi.textContent(), /^AVia .+ \d+/)
    assert.equal(await vistaFoto.count(), 0)
    assert.equal(await vista.inputValue(), 'scorcio')
    await vista.selectOption('dettaglio')
    await tocca(bottone('Foto 2'))
    assert.equal(await vista.inputValue(), 'frontale')
    await tocca(bottone('Foto 1'))
    assert.equal(await vista.inputValue(), 'dettaglio')
    await cattura('foto')
    const pianta = page.locator('canvas.pianta'), barra = page.getByRole('separator', { name: 'Larghezza del pannello' })
    if (opzioni.hasTouch) assert.ok(await barra.isHidden())
    else {
      const prima = await pianta.boundingBox(), presa = await barra.boundingBox()
      const x = presa.x + presa.width / 2, y = presa.y + presa.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x - 180, y, { steps: 4 })
      await page.mouse.up()
      assert.equal((await pianta.boundingBox()).width, prima.width + 180)
      await barra.press('ArrowRight')
      assert.equal((await pianta.boundingBox()).width, prima.width + 148)
      assert.equal(await page.locator('.scena > img').getAttribute('alt'), 'Foto 1 di 2')
    }
    const cercaVia = page.getByRole('searchbox', { name: 'Cerca una via' })
    await cercaVia.fill('')
    await cercaVia.press('?')
    assert.equal(await cercaVia.inputValue(), '?')
    assert.ok(await guida.isHidden())
    await cercaVia.fill('via MISASI')
    await tocca(bottone('Via Riccardo Misasi'))
    await page.locator('canvas[aria-description*="Via Riccardo Misasi"]').waitFor()
    await cercaVia.fill('loreto')
    await cercaVia.press('Enter')
    await page.locator('canvas[aria-description*="Piazza Loreto"]').waitFor()
    await cattura('cerca-via')
    await tocca(bottone('Come lo trovo?'))
    await controllaGuida('Foto', 'mappa')
    await page.keyboard.press('a')
    await page.keyboard.press('r')
    await cattura('guida-mappa')
    await tocca(guida.getByRole('button', { name: 'Pubblica' }))
    await controllaGuida('Pubblica')
    if (opzioni.hasTouch) {
      for (const viewport of [{ width: 844, height: 390 }, { width: 320, height: 640 }, opzioni.viewport]) {
        await page.setViewportSize(viewport)
        await controllaGuida('Pubblica')
      }
    }
    await tocca(bottone('Chiudi'))
    assert.equal(await cercaVia.inputValue(), 'Piazza Loreto')
    assert.equal(inviate.length, 0)
    await tocca(bottone('Ingrandisci la mappa'))
    await tocca(bottone('Ricentra la mappa'))
    await page.locator('canvas[aria-description*="Via Popilia"]').waitFor()
    assert.equal(await cercaVia.inputValue(), '')
    // A building touched on the map is added to the photo, a second touch takes it away. It stays when another contribution arrives.
    const { width, height } = await pianta.boundingBox(), vicino = { position: { x: width / 2 + 45, y: height / 2 } }
    const toccaMappa = () => opzioni.hasTouch ? pianta.tap(vicino) : pianta.click(vicino)
    await toccaMappa()
    assert.deepEqual([await palazzi.count(), await spuntati.count()], [2, 2])
    const altro = await sagomaDi(palazzi.last())
    assert.ok(![null, SAGOMA].includes(altro))
    await page.waitForFunction(() => document.querySelector('.palazzi li:last-child span').textContent.startsWith('Via '))
    await toccaMappa()
    assert.equal(await spuntati.count(), 1)
    await toccaMappa()
    await cercaVia.fill('isonzo')
    contributi.push({ ...diServizio(uuid(2)), id: uuid(3), codice: 'C3D-00000003', creato_il: '2026-12-26T09:00:00Z' })
    await page.evaluate(async () => { await fetch('/api/stato?aggiorna'); document.dispatchEvent(new Event('visibilitychange')) })
    await page.getByText('4 altri in attesa').waitFor()
    assert.equal(await cercaVia.inputValue(), 'isonzo')
    assert.equal((await pianta.boundingBox()).width, width)
    contributi.pop()
    await tocca(palazzi.first())
    await tocca(bottone('Foto 2'))
    assert.deepEqual([await palazzi.count(), await spuntati.count()], [1, 1], 'ogni foto ha i suoi palazzi')
    await tocca(palazzi.first())
    await vistaFoto.waitFor()
    assert.equal(await vistaFoto.inputValue(), 'frontale')
    await tocca(bottone('Foto 1'))
    assert.deepEqual([await sagomaDi(spuntati), await spuntati.count()], [altro, 1])
    await tocca(bottone('Approva'))
    await page.getByRole('heading', { name: 'Via Bussola' }).waitFor()
    assert.deepEqual(diServizio(uuid(1)).viste, { [uuid(10)]: [{ soggetto: 'edificio-' + altro, vista: 'scorcio', origine: 'persona' }, { soggetto: 'edificio-' + SAGOMA, vista: 'assente', origine: 'persona' }], [uuid(11)]: [{ soggetto: 'edificio-' + SAGOMA, vista: 'assente', origine: 'persona' }] })
    assert.equal(diServizio(uuid(1)).soggetto, 'edificio-' + altro)
    assert.equal(edificioScelto(), altro, 'i muri si leggono sul palazzo corretto')

    // Position and compass are enough to propose the buildings of a photo and to outline them.
    await vista.waitFor()
    const contorni = page.locator('.contorni g'), scelto = contorni.and(page.locator('[data-scelto]'))
    assert.deepEqual([await sagomaDi(palazzi.first()), await sagomaDi(palazzi.nth(1)), await spuntati.count(), await vista.inputValue()], [SAGOMA, VICINO, 1, 'frontale'])
    assert.ok(await page.getByRole('heading', { name: 'Possibili' }).isVisible())
    await page.waitForFunction(() => document.querySelector('.scena > img').naturalWidth > 0)
    assert.deepEqual([await contorni.count(), await scelto.count(), await scelto.getAttribute('data-sagoma')], [2, 1, SAGOMA])
    // The outline keeps to the picture, whatever the shape of the panel around it.
    async function allineato() {
      const [quadro, muro, naturale] = await page.evaluate(() => [document.querySelector('.scena > img'), document.querySelector('.contorni [data-scelto] polygon')].map(e => e.getBoundingClientRect().toJSON()).concat([[document.querySelector('.scena > img').naturalWidth, document.querySelector('.scena > img').naturalHeight]]))
      const scala = Math.min(quadro.width / naturale[0], quadro.height / naturale[1]), sinistra = quadro.x + (quadro.width - naturale[0] * scala) / 2, alto = quadro.y + (quadro.height - naturale[1] * scala) / 2
      const { foto } = await (await page.request.get(new URL('/api/contributi/' + uuid(5) + '/palazzi', page.url()).href)).json(), punti = foto[uuid(13)].contorni[SAGOMA].flat()
      const atteso = [0, 1].map(k => Math.max(0, Math.min(...punti.map(p => p[k]))) * naturale[k] * scala + [sinistra, alto][k])
      assert.ok(Math.abs(muro.x - atteso[0]) < 4 && Math.abs(muro.y - atteso[1]) < 4, JSON.stringify([muro.x, muro.y, atteso]))
    }
    await allineato()
    await cattura('palazzi')
    const nascondi = bottone('Nascondi contorni')
    await tocca(nascondi)
    assert.equal(await contorni.count(), 0)
    await page.keyboard.press('c')
    assert.equal(await contorni.count(), 2)
    await tocca(palazzi.nth(1))
    assert.equal(await scelto.count(), 2)
    await page.getByRole('combobox', { name: 'Vista del palazzo B' }).selectOption('scorcio')
    await cattura('palazzi-confermati')
    await tocca(bottone('Come li scelgo?'))
    await controllaGuida('Foto', 'palazzi')
    await cattura('guida-palazzi')
    await tocca(bottone('Chiudi'))
    if (opzioni.hasTouch) {
      for (const viewport of [{ width: 844, height: 390 }, { width: 320, height: 640 }]) {
        await page.setViewportSize(viewport)
        await page.waitForTimeout(100)
        await allineato()
        await cattura('palazzi-' + viewport.width)
      }
      await page.locator('.palazzi').first().scrollIntoViewIfNeeded()
      await cattura('palazzi-320-elenco')
      await page.setViewportSize(opzioni.viewport)
    }
    await page.keyboard.press('a')
    await page.getByText('Manca un lampione.').waitFor()
    assert.deepEqual(diServizio(uuid(5)).viste, { [uuid(13)]: [{ soggetto: 'edificio-' + SAGOMA, vista: 'frontale', origine: 'persona' }, { soggetto: 'edificio-' + VICINO, vista: 'scorcio', origine: 'persona' }] })
    await tocca(bottone('Respingi'))
    const verifiche = page.getByRole('heading', { name: 'Passeggiate di verifica' })
    await verifiche.waitFor()
    await tocca(bottone('Aiuto'))
    await controllaGuida('Foto', 'verifica')
    await tocca(bottone('Chiudi'))
    await page.keyboard.press('a')
    assert.equal(await page.locator('main img').count(), 0)
    assert.ok(!servizio.chiamate.some(c => c.path === '/revisione' && c.corpo.id === uuid(12)))
    if (catture) await page.locator('#avviso').waitFor({ state: 'hidden' })
    await cattura('verifiche')
    const mostra = page.getByRole('button', { name: /Mostra 1 foto.*Via Riservata/ })
    await tocca(mostra)
    await page.getByText('Solo verifica', { exact: true }).waitFor()
    await page.getByText('C3D-00000004 · foto 1', { exact: true }).waitFor()
    assert.equal(await vista.count(), 0)
    await page.waitForFunction(() => document.querySelector('.scena > img').naturalWidth > 0)
    assert.equal(await pianta.count(), 0)
    await tocca(bottone('Nascondi le foto di verifica'))
    await verifiche.waitFor()
    assert.equal(await page.locator('main img').count(), 0)
    await tocca(mostra)
    await tocca(bottone('Approva'))
    await page.getByRole('heading', { name: 'Nessuna foto da rivedere' }).waitFor()
    const catalogo = page.getByRole('combobox', { name: 'Catalogo dei contributi' })
    await catalogo.selectOption(uuid(1))
    await vista.waitFor()
    assert.equal(await vista.inputValue(), 'scorcio')
    await vista.selectOption('dettaglio')
    await tocca(bottone('Salva palazzi e viste'))
    await page.getByRole('heading', { name: 'Nessuna foto da rivedere' }).waitFor()
    assert.equal(diServizio(uuid(1)).viste[uuid(10)][0].vista, 'dettaglio')

    // What is taken away here does not come back.
    await catalogo.selectOption(uuid(6))
    await vista.waitFor()
    assert.deepEqual((await Promise.all([0, 1].map(i => sagomaDi(spuntati.nth(i))))).sort(), [SAGOMA, VICINO].sort())
    await cattura('serie-approvata')
    await tocca(page.locator(`[role=checkbox][title="${VICINO}"]`))
    await tocca(bottone('Salva palazzi e viste'))
    await page.getByRole('heading', { name: 'Nessuna foto da rivedere' }).waitFor()
    assert.deepEqual(diServizio(uuid(6)).viste, { [uuid(14)]: [{ soggetto: 'edificio-' + SAGOMA, vista: 'frontale', origine: 'calcolo' }, { soggetto: 'edificio-' + VICINO, vista: 'assente', origine: 'persona' }] })
    await catalogo.selectOption(uuid(6))
    await vista.waitFor()
    assert.deepEqual([await sagomaDi(spuntati), await spuntati.count(), await palazzi.count()], [SAGOMA, 1, 2])
    await tocca(bottone('Indietro'))
    await page.getByRole('heading', { name: 'Nessuna foto da rivedere' }).waitFor()

    await page.locator('[data-conto=muri]:not([hidden])').waitFor()
    await page.route('**/api/muri/muro-*', async route => {
      const risposta = await route.fetch(), m = await risposta.json()
      const terra = m.aperture.slice(0, 2).map(a => ({ ...a, basso: m.muro.basso, alto: m.muro.basso + 2.2 }))
      await route.fulfill({ json: { ...m, fiducia: 'media', piani: m.piani.slice(0, 1), aperture: [], propostaBassa: { pianoTerra: { aperture: terra } } } })
    }, { times: 1 })
    await tocca(page.getByRole('link', { name: /Muri/ }))
    await page.getByText('Fronte basso da verificare').waitFor()
    assert.equal(await page.locator('.muro .soglia').count(), 2)
    assert.ok(await bottone('Va bene').isDisabled())
    await cattura('fronte-basso')
    await tocca(bottone('Come procedo?'))
    await controllaGuida('Muri', 'decisione')
    await tocca(bottone('Chiudi'))
    await tocca(page.getByRole('link', { name: /Foto/ }))
    await page.getByRole('heading', { name: 'Nessuna foto da rivedere' }).waitFor()
    await tocca(page.getByRole('link', { name: /Muri/ }))
    const aperture = page.locator('.muro .apertura')
    await aperture.first().waitFor()
    assert.equal(await aperture.count(), 25)
    await page.locator('.muro-riscontri summary').press('Enter')
    const segna = async p => {
      const { x, y, bersaglio } = await page.locator('.muro').evaluate((e, [u, v]) => {
        const punto = new DOMPoint(u, v).matrixTransform(e.getScreenCTM())
        return { x: punto.x, y: punto.y, bersaglio: !!document.elementFromPoint(punto.x, punto.y)?.closest('.muro') }
      }, p)
      assert.ok(bersaglio, `Punto della foto raggiungibile da ${nome}: ${x}, ${y}`)
      await (opzioni.hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
    }
    await tocca(bottone('Segna la prima coppia'))
    assert.equal(await aperture.count(), 0)
    await segna([360, 405])
    await page.getByText('Tocca lo spigolo destro', { exact: true }).waitFor({ timeout: 3000 })
    await page.keyboard.press('?')
    await controllaGuida('Muri', 'misure')
    await cattura('guida-misure')
    await page.keyboard.press('Escape')
    assert.ok(await page.getByText('Tocca lo spigolo destro', { exact: true }).isVisible())
    await segna([640, 405])
    await bottone('Risegna la prima coppia').waitFor({ timeout: 3000 })
    assert.ok(await bottone('Va bene').isDisabled())
    assert.ok(await bottone('Valuta e salva riscontri').isEnabled(), JSON.stringify(errori))
    await tocca(bottone('Valuta e salva riscontri'))
    await page.locator('.muro-esito').getByText('Incompatibile').waitFor()
    assert.ok(await bottone('Va bene').isDisabled())
    await page.locator('.muro-esito').getByText('Incompatibile').scrollIntoViewIfNeeded()
    await cattura('riscontri-incompatibili')
    const { base } = lettura(), { punto, lunghezza } = parete(base.muro), { pixel } = ottica(base.camera, SIZE)
    for (const [b, quota] of [['Risegna la prima coppia', 7], ['Segna la seconda coppia', 13]]) {
      await tocca(bottone(b))
      for (const s of [0, lunghezza]) await segna(pixel(punto([s, base.muro.basso + quota])))
    }
    await tocca(bottone('Valuta e salva riscontri'))
    await page.locator('.muro-esito').getByText('Compatibile', { exact: true }).waitFor()
    assert.ok(await bottone('Va bene').isEnabled())
    // Reprojected points agree by construction. Without a separate pose, scale must remain uncertain.
    const [vicinoLiDAR] = sagome(['88c1ca05c55c4fff-0:1']), gronda = parete(muroDi(vicinoLiDAR, 1))
    await page.getByLabel('Lato di riscontro LiDAR').selectOption(vicinoLiDAR.id + '/1')
    await page.getByLabel('Come hai riconosciuto il lato').fill('Gronda di prova sul palazzo vicino')
    await tocca(bottone('Segna la gronda'))
    for (const t of [.2, .8]) {
      const [x, , z] = gronda.punto([t * gronda.lunghezza, 0])
      await segna(pixel([x, quotaTetto(vicinoLiDAR, [x, z]), z]))
    }
    await tocca(bottone('Valuta e salva riscontri'))
    await page.getByText(/Per confermare la scala serve una posa/).waitFor()
    await page.getByText(/Quote dalla foto/).waitFor()
    assert.ok(await bottone('Va bene').isEnabled())
    await cattura('riscontri-gronda')
    await tocca(page.getByText('Larghezza e scala', { exact: true }))
    await tocca(aperture.nth(12))
    await tocca(bottone('Balcone'))
    assert.equal(await page.locator('.apertura[data-tipo=B]').count(), 1)
    await cattura('muro')
    await page.keyboard.press('?')
    await controllaGuida('Muri', 'aperture')
    await page.keyboard.press('z')
    await page.keyboard.press('x')
    await cattura('guida-aperture')
    await page.keyboard.press('Escape')
    assert.equal(await bottone('Balcone').getAttribute('aria-pressed'), 'true')
    const angolo = await page.locator('.angolo').nth(2).boundingBox(), [x, y] = [angolo.x + angolo.width / 2, angolo.y + angolo.height / 2], posto = () => page.locator('.contorno').getAttribute('points'), prima = await posto()
    const spostaAngolo = async destinazione => {
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 9, destinazione, { steps: 3 })
      await page.mouse.up()
      assert.notEqual(await posto(), prima)
    }
    await spostaAngolo(y - 7)
    assert.equal(await page.locator('.apertura[data-tipo=B]').count(), 1, 'il ritocco resta dopo aver spostato un angolo')
    await tocca(bottone('Annulla ritocco'))
    assert.equal(await posto(), prima)
    const bordo = (await page.locator('.muro image').boundingBox()).y
    await spostaAngolo(bordo - 8)
    const parziale = bottone('Come verifico un muro tagliato?'), fuori = await posto()
    await cattura('muro-parziale')
    await tocca(parziale)
    await controllaGuida('Muri', 'parziale')
    await cattura('guida-parziale')
    await tocca(bottone('Chiudi'))
    assert.equal(await posto(), fuori)
    await tocca(bottone('Annulla ritocco'))
    assert.equal(await posto(), prima)
    assert.equal(await page.locator('.apertura[data-tipo=B]').count(), 1)
    assert.ok(await parziale.isHidden())
    await tocca(bottone('Va bene'))
    await page.getByRole('heading', { name: 'Nessun muro da rivedere' }).waitFor()

    if (!opzioni.hasTouch) await provaPronti(page, catture)
    await tocca(page.getByRole('link', { name: 'Raccolta' }))
    const cerca = page.getByLabel('Cerca una via')
    await page.getByRole('switch').first().waitFor()
    const primaDelleNote = await page.locator('#pubblica').textContent()
    const titoloRapporto = 'Rapporto su Loreto e Misasi'
    const rapporto = page.getByRole('dialog', { name: titoloRapporto })
    await tocca(bottone(titoloRapporto))
    await rapporto.getByText('0 / 14').waitFor()
    assert.ok(await rapporto.getByText('—').first().isVisible())
    assert.equal(await rapporto.locator('.rapporto-elenco button').count(), 14)
    await tocca(rapporto.getByRole('button', { name: /Piazza Loreto 04/ }))
    await rapporto.getByLabel('Aggiungi foto di lavoro').selectOption(uuid(10))
    const controllo = rapporto.getByLabel('Seconda passeggiata')
    assert.equal(await controllo.locator('option').count(), 2)
    await controllo.selectOption(uuid(12))
    assert.ok(await rapporto.getByLabel('Esito').locator('option[value=primo]').evaluate(e => e.disabled))
    await rapporto.getByLabel('Esito').selectOption('insufficiente')
    await rapporto.getByLabel('Revisione (min)').fill('1.5')
    await tocca(bottone('Salva lato'))
    await rapporto.getByText('Lato salvato.').waitFor()
    await rapporto.getByText('1 / 14').waitFor()
    await rapporto.getByText('1,5 min').waitFor()
    assert.equal(await rapporto.locator('img').count(), 0)
    await tocca(rapporto.getByText('Chiudi'))
    await tocca(bottone(titoloRapporto))
    await tocca(rapporto.getByRole('button', { name: /Piazza Loreto 04 · Dati insufficienti/ }))
    assert.equal(await controllo.inputValue(), uuid(12))
    if (opzioni.hasTouch) {
      for (const viewport of [{ width: 844, height: 390 }, { width: 320, height: 640 }, opzioni.viewport]) {
        await page.setViewportSize(viewport)
        assert.ok(await rapporto.evaluate(e => e.scrollWidth === e.clientWidth))
      }
    }
    await rapporto.evaluate(e => { e.scrollTop = 0 })
    await cattura('rapporto')
    await tocca(rapporto.getByText('Chiudi'))
    for (const [via, numero] of [['Loreto', 3], ['MISASI', 1]]) {
      await cerca.fill(via)
      await tocca(page.getByText('Prima delle riprese'))
      await page.waitForFunction(() => document.querySelector('.vie img')?.naturalWidth > 0)
      assert.equal(await page.locator('.vie details p a').count(), numero)
      const sezione = page.locator('.sezioni'), cursore = sezione.getByRole('slider', { name: 'Metro da A verso B' })
      const posizione = page.locator('.pianta-sezioni .posizione'), iniziale = await posizione.getAttribute('cx')
      const misasi = via === 'MISASI'
      await tocca(bottone('Dove scattare · ' + (misasi ? 'Via Riccardo Misasi' : 'Piazza Loreto')))
      const scatti = page.getByRole('dialog', { name: 'Dove scattare' })
      const muro = scatti.getByLabel('Lato da fotografare')
      await scatti.waitFor()
      const invito = scatti.getByRole('link', { name: 'Seconda passeggiata' })
      const indirizzoVerifica = async () => new URL(await invito.getAttribute('href'))
      assert.equal((await indirizzoVerifica()).searchParams.get('verifica'), (await muro.inputValue()).split('/')[0])
      assert.equal(await muro.locator('option').count(), misasi ? 6 : 8)
      assert.equal(await scatti.locator('.celle-scatti rect').count(), 60)
      assert.equal(await scatti.locator('rect.misurata').count(), 0)
      const nuove = await scatti.locator('rect.nuova').count()
      assert.ok(nuove > 0)
      await tocca(bottone('Simula il secondo scatto'))
      assert.equal(await scatti.locator('rect.prima').count(), nuove)
      assert.ok(await scatti.locator('circle').count() > 0)
      assert.ok(await scatti.evaluate(e => e.scrollWidth === e.clientWidth))
      await cattura(misasi ? 'scatti-misasi' : 'scatti-loreto')
      await muro.selectOption(misasi ? 'c4f40c3dcc0348d8-0:8/5' : 'ef387dd1db3e48cd-0:2/1')
      const url = await indirizzoVerifica()
      assert.equal(url.origin + url.pathname, publicSite + 'fotografa.html')
      assert.deepEqual([...url.searchParams], [['verifica', (await muro.inputValue()).split('/')[0]]])
      await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
        configurable: true, value: { writeText: async url => { window.invito = url } },
      }))
      await tocca(bottone('Copia link'))
      await scatti.getByText('Link copiato.').waitFor()
      assert.equal(await page.evaluate(() => window.invito), url.href)
      assert.equal(await scatti.locator('rect.prima').count(), 0)
      assert.equal(await scatti.locator('.gps').count(), misasi ? 1 : 0)
      await tocca(scatti.getByText('Chiudi'))
      assert.equal(await cursore.getAttribute('aria-valuetext'), (misasi ? '50,0' : '10,0') + ' m da A')
      await tocca(bottone('Sezione successiva'))
      assert.equal(await cursore.getAttribute('aria-valuetext'), (misasi ? '51,0' : '11,0') + ' m da A')
      assert.notEqual(await posizione.getAttribute('cx'), iniziale)
      await tocca(bottone('Sezione precedente'))
      assert.match(await sezione.locator('.tra-cordoli').textContent(), misasi ? /9,0 m/ : /—/)
      if (misasi) {
        await tocca(bottone('Aiuto'))
        await controllaGuida('Raccolta', 'sezioni')
        await tocca(bottone('Chiudi'))
        assert.match(await sezione.getByRole('row', { name: /Dal marciapiede al muro/ }).textContent(), /18,1 m/)
      }
      await sezione.scrollIntoViewIfNeeded()
      await cattura(misasi ? 'sezioni-misasi' : 'sezioni-loreto')
      if (!misasi) {
        const { width, height } = await cursore.boundingBox(), option = { position: { x: width * .79, y: height / 2 } }
        await (opzioni.hasTouch ? cursore.tap(option) : cursore.click(option))
        await sezione.getByText('A filo muro').waitFor()
        assert.match(await sezione.getByRole('row', { name: /Dal marciapiede al muro/ }).textContent(), /0,0 m/)
        await cattura('sezioni-loreto-filo-muro')
      }
      await cursore.press(misasi ? 'Home' : 'End')
      assert.match(await cursore.getAttribute('aria-valuetext'), misasi ? /^A · 0,0 m/ : /^B · 100,7 m/)
      assert.equal(await sezione.getByText('Incrocio o raccordo sulla sezione.').count(), 1)
      assert.equal(await sezione.locator('.quote table').count(), 0)
      if (misasi) {
        await page.getByText('Possibili lati 03 e 05.').waitFor()
        await page.locator('.vie details').scrollIntoViewIfNeeded()
        await cattura('misasi')
      }
    }
    await cerca.fill('Via Isonzo')
    await tocca(bottone('Dove scattare · Via Isonzo'))
    const lato = page.getByLabel('Lato da fotografare')
    await lato.selectOption('76666e360e0a4477-0:1/0')
    assert.equal(await page.locator('rect.misurata').count(), 50)
    assert.equal(await page.locator('rect.nuova').count(), 10)
    await cattura('scatti-isonzo')
    await page.keyboard.press('Escape')
    await page.getByRole('dialog', { name: 'Dove scattare' }).waitFor({ state: 'hidden' })
    assert.equal(await page.locator('#pubblica').textContent(), primaDelleNote)
    await tocca(bottone('Scegli le 10 più utili'))
    await cerca.fill('')
    await page.waitForFunction(() => document.querySelectorAll('.vie input:checked').length === 10)
    await cattura('raccolta')
    await tocca(page.getByRole('switch').first())
    await tocca(bottone('Pubblica 10'))
    await page.getByText('Una email a chi ha inviato le foto').waitFor()
    await cattura('pubblica')
    await tocca(bottone('Apri la pull request'))
    await page.getByRole('link', { name: 'Aprila' }).waitFor()
    assert.equal(inviate[0].muri[0].prospetto.rows.join('').replaceAll('W', ''), 'B')
    assert.equal(Object.keys(inviate[0].vie).length, 9)
    assert.deepEqual(servizio.chiamate.filter(c => c.path === '/revisione/stato').map(c => c.corpo.stato), ['respinto', 'approvato'])
    assert.equal(servizio.chiamate.filter(c => c.path === '/rest/v1/rpc/approva_catalogo_atteso').length, 4)
    assert.deepEqual(errori, [])
    console.log('Regia · ' + nome + ' OK')
  } finally {
    await contesto.close()
    await app.chiudi()
    await servizio.chiudi()
    rmSync(dir, { recursive: true, force: true })
  }
}
try {
  await provaPianoTerra(browser, catture)
  await Promise.all([prova('desktop', { viewport: { width: 1440, height: 880 } }), prova('telefono', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })])
} finally { await browser.close() }
