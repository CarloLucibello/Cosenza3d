import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'
import { radice } from '../scripts/facciate/archivio.mjs'
import { apriDeposito } from '../scripts/regia/deposito.mjs'
import { avvia } from '../scripts/regia/server.mjs'
import { leggi, loreto04 } from './serie-bassi.mjs'

export async function provaPianoTerra(browser, catture) {
  const { carta, base } = await leggi(loreto04, { distinte: true })
  const dir = mkdtempSync(join(tmpdir(), 'regia-bassi-'))
  symlinkSync(join(radice, 'public'), join(dir, 'public'))
  const foto = createCanvas(...carta.size), g = foto.getContext('2d')
  const area = (punti, colore) => { g.fillStyle = colore; g.beginPath(); punti.forEach(p => g.lineTo(...p)); g.fill() }
  g.fillStyle = '#a9c4d6'
  g.fillRect(0, 0, ...carta.size)
  area(carta.angoli, '#d8c39c')
  for (const { contorno } of base.proposte.oggetti) area(contorno, '#4c5f66')
  const file = join(dir, 'muro.jpg'), deposito = apriDeposito(dir)
  writeFileSync(file, foto.toBuffer('image/jpeg'))
  deposito.aggiungi({ ...carta, file, via: 'Loreto 04 · simulazione' })
  deposito.salva()
  let bozza
  const app = await avvia({ porta: 0, radice: dir, servizio: null, leggiSubito: false, pubblica: async (_, b) => { bozza = b; return { url: 'https://example.org/pull/1' } } })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const bottone = name => page.getByRole('button', { name, exact: true })
  const origine = new URL(app.indirizzo).origin
  const invia = (path, data) => page.request.post(origine + '/api/muri' + path, { data, headers: { origin: origine } })
  try {
    await page.goto(app.indirizzo)
    await page.getByText('Due pose concordano').waitFor({ timeout: 5000 })
    assert.ok(await page.getByText('Solo piano terra', { exact: true }).isVisible())
    assert.equal(await page.locator('.muro .soglia').count(), 2)
    assert.equal(await page.locator('.facciata title').count(), 2)
    assert.deepEqual(await (await invia('', { azione: 'conferma-sicuri' })).json(), [])
    const angoli = structuredClone(carta.angoli)
    angoli[0][0]++
    assert.equal((await invia('/' + carta.id, { azione: 'approva', angoli })).status(), 422)
    for (const [width, height] of [[390, 844], [844, 390], [1280, 800]]) {
      await page.setViewportSize({ width, height })
      if (width === 1280) {
        await page.reload()
        await page.getByText('Due pose concordano').waitFor()
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if (catture) await page.screenshot({ path: join(catture, 'terra-' + width + '.png') })
    }
    const angolo = page.locator('.muro .angolo').first()
    const { x, y, width, height } = await angolo.boundingBox()
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(x + width / 2 + 20, y + height / 2)
    await page.mouse.up()
    assert.ok(await bottone('Va bene').isDisabled())
    assert.ok(await page.getByText('Il ritocco ha cambiato il muro.', { exact: false }).isVisible())
    await bottone('Annulla ritocco').click()
    await bottone('Va bene').click()
    await bottone('Pubblica 1').click()
    await bottone('Apri la pull request').click()
    await page.getByRole('link', { name: 'Aprila' }).waitFor()
    assert.deepEqual(bozza.muri[0].prospetto, carta.letturaBassa.prospetto)
    console.log('Regia · solo piano terra OK')
  } finally {
    await page.close()
    await app.chiudi()
    rmSync(dir, { recursive: true, force: true })
  }
}
