// The whole work of the maintainer on both layouts: sign in, approve photos, correct a wall, ask for photos, publish.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'
import { launch } from '../scripts/browser.mjs'
import { radice } from '../scripts/facciate/archivio.mjs'
import { muroDi, quotaTetto, sagome } from '../scripts/facciate/citta.mjs'
import { ottica, parete } from '../scripts/facciate/geometria.mjs'
import { avvia } from '../scripts/regia/server.mjs'
import { lettura, SAGOMA, SIZE } from './regia-lettore.mjs'
import { CODICE, servizioFinto } from './regia-servizio.mjs'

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

const browser = await launch()
async function prova(nome, opzioni) {
  const dir = mkdtempSync(join(tmpdir(), 'regia-')), tocca = l => opzioni.hasTouch ? l.tap() : l.click(), comune = { fonte: null, riferimento: null, edificio: null, vista: null, a_piedi: false, usate: 0, stato: 'ricevuto' }
  symlinkSync(resolve(radice, 'public'), join(dir, 'public'))
  const contributi = [
    { ...comune, id: uuid(1), codice: 'C3D-00000001', tipo: 'foto', luogo: 'Via Prova', descrizione: '<b>Dal marciapiede</b>', modo: 'palazzo', edificio: SAGOMA, credito: 'Autrice fittizia', foto: [uuid(10), uuid(11)], creato_il: '2026-12-28T14:03:00Z' },
    { ...comune, id: uuid(2), codice: 'C3D-00000002', tipo: 'errore', luogo: 'Piazza Prova', descrizione: 'Manca un lampione.', modo: null, credito: null, foto: [], creato_il: '2026-12-27T09:00:00Z' },
  ]
  contributi.unshift({ ...comune, id: uuid(4), codice: 'C3D-00000004', tipo: 'foto', luogo: 'Via Riservata', modo: 'strada', solo_verifica: true, foto: [uuid(12)], creato_il: '2026-12-29T11:00:00Z' })
  const servizio = await servizioFinto({ contributi, foto: new Map([[uuid(10), facciata()], [uuid(11), facciata()], [uuid(12), facciata()]]) })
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
    await tocca(bottone('Collega'))
    await tocca(bottone('Errore di lettura'))
    await controllaGuida('Foto', 'lettura')
    assert.match(await guida.locator('.errore').textContent(), /@napi-rs\/canvas/)
    await tocca(bottone('Chiudi'))
    if (opzioni.hasTouch) {
      assert.ok(await bottone('Approva').isEnabled())
      assert.ok(await page.getByText('Puoi approvare anche senza indicare il palazzo.').isVisible())
    } else {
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
    const vista = page.getByRole('combobox', { name: 'Vista della foto' })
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
    // A building touched on the map stays chosen when another contribution arrives.
    const { width, height } = await pianta.boundingBox(), vicino = { position: { x: width / 2 + 45, y: height / 2 } }
    await (opzioni.hasTouch ? pianta.tap(vicino) : pianta.click(vicino))
    await tocca(bottone('Annulla scelta'))
    assert.ok(await bottone('Annulla scelta').isHidden())
    await (opzioni.hasTouch ? pianta.tap(vicino) : pianta.click(vicino))
    await cercaVia.fill('isonzo')
    contributi.push({ ...contributi[2], id: uuid(3), codice: 'C3D-00000003', creato_il: '2026-12-26T09:00:00Z' })
    await page.evaluate(async () => { await fetch('/api/stato?aggiorna'); document.dispatchEvent(new Event('visibilitychange')) })
    await page.getByText('3 altri in attesa').waitFor()
    assert.equal(await cercaVia.inputValue(), 'isonzo')
    assert.equal((await pianta.boundingBox()).width, width)
    contributi.pop()
    await tocca(bottone('Approva'))
    await page.getByText('Manca un lampione.').waitFor()
    assert.deepEqual(contributi[1].viste, { [uuid(10)]: 'dettaglio', [uuid(11)]: 'frontale' })
    assert.equal(contributi[1].soggetto, 'edificio-' + JSON.parse(readFileSync(join(dir, '.cache/regia/stato.json'), 'utf8')).contributi[uuid(1)].edificio)
    assert.ok(![undefined, SAGOMA].includes(JSON.parse(readFileSync(join(dir, '.cache/regia/stato.json'), 'utf8')).contributi[uuid(1)].edificio))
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
    assert.equal(await vista.count(), 0)
    await page.waitForFunction(() => document.querySelector('.scena > img').naturalWidth > 0)
    assert.equal(await pianta.count(), 0)
    await tocca(bottone('Nascondi le foto di verifica'))
    await verifiche.waitFor()
    assert.equal(await page.locator('main img').count(), 0)
    await tocca(mostra)
    await tocca(bottone('Approva'))
    await page.getByRole('heading', { name: 'Nessuna foto da rivedere' }).waitFor()
    await page.getByRole('combobox', { name: 'Catalogo dei contributi' }).selectOption(uuid(1))
    assert.equal(await vista.inputValue(), 'dettaglio')
    await vista.selectOption('scorcio')
    await tocca(bottone('Salva viste'))
    await page.getByRole('heading', { name: 'Nessuna foto da rivedere' }).waitFor()
    assert.equal(contributi[1].viste[uuid(10)], 'scorcio')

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

    await tocca(page.getByRole('link', { name: 'Raccolta' }))
    const cerca = page.getByLabel('Cerca una via')
    await page.getByRole('switch').first().waitFor()
    const primaDelleNote = await page.locator('#pubblica').textContent()
    for (const [via, numero] of [['Loreto', 3], ['MISASI', 1]]) {
      await cerca.fill(via)
      await tocca(page.getByText('Prima delle riprese'))
      await page.waitForFunction(() => document.querySelector('.vie img')?.naturalWidth > 0)
      assert.equal(await page.locator('.vie details p a').count(), numero)
      const sezione = page.locator('.sezioni'), cursore = sezione.getByRole('slider', { name: 'Metro da A verso B' })
      const posizione = page.locator('.pianta-sezioni .posizione'), iniziale = await posizione.getAttribute('cx')
      const misasi = via === 'MISASI'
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
    assert.equal(servizio.chiamate.filter(c => c.path === '/rest/v1/rpc/approva_catalogo').length, 2)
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
  await Promise.all([prova('desktop', { viewport: { width: 1440, height: 880 } }), prova('telefono', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })])
} finally { await browser.close() }
