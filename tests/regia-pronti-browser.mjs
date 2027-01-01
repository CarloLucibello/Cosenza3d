import assert from 'node:assert/strict'
import { join } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'

const muro = (sagoma, lato, x, ordine, codice) => ({ sagoma, lato, metri: 12.3, da: [x, -1000], a: [x + 12.3, -1000],
  foto: [ordine, ordine + 1].map(n => ({ contributo: 'id-' + codice, codice, foto: 'foto-' + n, ordine: n, angolo: 20, quadro: .1 })) })
const fronti = [
  { id: 'a:1/2', via: 'Viale di prova con un nome piuttosto lungo', vicino: null, metri: 1087, palazzi: 2, serie: ['C3D-PROVA001', 'C3D-PROVA002'], punteggio: 9, muri: [muro('a:1', 2, -400, 3, 'C3D-PROVA001'), muro('a:2', 0, -388, 8, 'C3D-PROVA002')] },
  { id: 'b/1', via: null, vicino: 'via Misasi', metri: 12, palazzi: 1, serie: ['C3D-PROVA002'], punteggio: 2, muri: [muro('b', 1, -700, 5, 'C3D-PROVA002')] },
]

/** Runs on a page where the Regia is already open. */
export async function provaPronti(page, catture) {
  const tela = createCanvas(90, 160), g = tela.getContext('2d')
  g.fillStyle = '#c9a27c'
  g.fillRect(0, 30, 90, 110)
  const immagine = tela.toBuffer('image/jpeg'), prima = page.viewportSize(), bottone = name => page.getByRole('button', { name })
  let risposta = { fronti: [], mancano: 3 }, chieste = 0
  const rotte = [['**/api/pronti', r => { chieste++; return r.fulfill({ json: risposta }) }], ['**/api/contributi/id-*/foto/*', r => r.fulfill({ contentType: 'image/jpeg', body: immagine })]]
  for (const [url, fai] of rotte) await page.route(url, fai)
  const apri = async () => { await page.evaluate(() => { location.hash = 'muri' }); await page.evaluate(() => { location.hash = 'pronti' }); await page.getByRole('heading', { name: 'Pronti da rifare' }).waitFor() }
  try {
    await page.evaluate(() => { navigator.clipboard.writeText = async testo => { window.copiato = testo } })
    await apri()
    await page.getByText('Sto ancora calcolando i palazzi di 3 foto.').waitFor()
    assert.equal(await page.locator('.provini').count(), 0)
    risposta = { fronti: [], mancano: 0 }
    await apri()
    await page.getByText(/Nessun fronte pronto|Collega la raccolta/).waitFor()
    risposta = { fronti, mancano: 1 }
    await apri()
    await page.getByText('2 fronti, dal più utile. Sto ancora calcolando i palazzi di 1 foto.').waitFor()
    assert.ok(await page.getByText('1087 m · 2 palazzi · 2 serie').isVisible())
    assert.ok(await page.getByText('Vicino a via Misasi', { exact: true }).isVisible())
    const provini = page.locator('.provini img')
    assert.equal(await provini.count(), 3)
    assert.equal(await provini.first().getAttribute('src'), '/api/contributi/id-C3D-PROVA001/foto/foto-3')
    assert.equal(await provini.first().getAttribute('loading'), 'lazy')
    await page.waitForFunction(() => document.querySelector('.provini img').naturalWidth === 90)
    await bottone(/^Viale di prova/).click()
    assert.equal(await bottone(/^Viale di prova/).getAttribute('aria-pressed'), 'true')
    assert.equal(await bottone(/^Vicino a via Misasi/).getAttribute('aria-pressed'), 'false')
    await bottone(/^Copia l’elenco di Viale/).click()
    const testo = await page.evaluate(() => window.copiato)
    assert.match(testo, /^Viale di prova .* · 1087 m · 2 palazzi · 2 serie\n- sagoma a:1, lato 2, 12,3 m: C3D-PROVA001 scatti 3, 4\n- sagoma a:2, lato 0, 12,3 m: C3D-PROVA002 scatti 8, 9\n$/)
    for (const [width, height] of [[1280, 800], [390, 844], [320, 568]]) {
      await page.setViewportSize({ width, height })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ' px: la pagina esce dallo schermo')
      assert.ok(await page.evaluate(() => [...document.querySelectorAll('nav a')].every(a => a.scrollWidth <= a.clientWidth && a.getBoundingClientRect().right <= innerWidth)), width + ' px: le sezioni non entrano')
      if (catture) { await page.waitForTimeout(400); await page.screenshot({ path: join(catture, `pronti-${width}.png`) }) }
    }
    const volte = chieste
    risposta = { fronti: fronti.slice(1), mancano: 0 }
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.getByText('1 fronte, dal più utile', { exact: true }).waitFor()
    assert.ok(chieste > volte)
    console.log('Regia · pronti da rifare OK')
  } finally {
    await page.setViewportSize(prima)
    await page.evaluate(() => { location.hash = 'foto' })
    for (const [url, fai] of rotte) await page.unroute(url, fai)
  }
}
