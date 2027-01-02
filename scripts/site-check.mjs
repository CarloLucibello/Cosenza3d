import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { unzipSync, strFromU8 } from 'fflate'
import { launch, launchProfile } from './browser.mjs'
import { fakeCamera, frame, withExif } from '../tests/fotocamera-browser.mjs'

const host = await preview({
  base: '/',
  preview: { host: '127.0.0.1', port: 4192, strictPort: false, open: false },
})
const url = host.resolvedUrls.local[0]
const browser = await launch()
const errors = []

const noOverflow = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'La pagina entra in larghezza')
const mapBelowCapture = async page => assert.ok(await page.locator('.capture-panel').evaluate(panel =>
  panel.getBoundingClientRect().bottom <= document.querySelector('.photo-map-panel').getBoundingClientRect().top
), 'La mappa è sotto i comandi per le foto')
const mapSection = async page => {
  const section = page.getByRole('region', { name: 'Mappatura fotografica', exact: true })
  assert.equal(await section.locator('#photo-map, #place-card').count(), 2, 'Mappa e scheda dell’edificio sono nella stessa sezione')
  const { width, height } = await section.locator('#photo-map').boundingBox()
  assert.ok(width / height < 2, 'La mappa non è una striscia: ' + width + '×' + height)
}
const link = (page, name) => page.getByRole('link', { name, exact: true })
async function open(options) {
  const page = await browser.newPage(options)
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  return page
}

async function home(page) {
  const requests = []
  page.on('request', r => requests.push(new URL(r.url()).pathname))
  await page.goto(url)
  assert.match(await page.locator('.site-footer').innerText(), /Versione (?:\d+\.\d+\.\d+|di sviluppo)/)
  await page.locator('.hero-image').evaluate(img => img.decode())
  assert.ok(await page.locator('.hero h1').isVisible())
  assert.ok(!(await page.locator('#view').count()))
  assert.equal(await link(page, 'Mappa 3D').getAttribute('href'), './gioca.html?mappa3d')
  const cards = await page.locator('.destination').all()
  assert.equal(cards.length, 6)
  for (const card of cards) {
    const links = card.locator('.actions a')
    assert.deepEqual(await links.allTextContents(), ['Mappa 3D', 'In volo'])
    const place = new URL(await links.first().getAttribute('href'), url).searchParams.get('mappa3d')
    assert.ok(place && (await card.locator('h3').innerText()).startsWith(place))
    const flight = await links.last().getAttribute('href')
    assert.equal(flight, await card.locator('.destination-photo').getAttribute('href'))
    const params = new URL(flight, url).searchParams
    assert.ok(params.has('view') && !params.has('piedi') && !params.has('mappa3d'))
  }
  assert.equal(await page.locator('a[href*="tour"]').count(),0)
  assert.equal(await page.locator('a[href*="contribuisci.html"], a[href*="segnala.html"]').count(), 0)
  assert.equal(await page.getByRole('link', { name: /^Issue su GitHub/ }).getAttribute('href'), 'https://github.com/CarloLucibello/Cosenza3d/issues')
  assert.ok(requests.every(path => !path.includes('/data/') && !path.includes('/three-') && !path.includes('/gioca-')))
  await noOverflow(page)
}

async function legacyAddresses(page) {
  const view = '75.6,242.19,-36.5,-20,58'
  const target = async address => {
    await page.goto(url)
    await page.goto(new URL(address, url).href)
    await page.waitForURL(uri => uri.pathname.endsWith('/fotografa.html'))
    await page.locator('#photo-map[data-ready]').waitFor()
    const { searchParams } = new URL(page.url())
    await page.goBack()
    await page.waitForURL(url)
    return searchParams
  }
  assert.equal((await target('contribuisci.html?luogo=quartieri-centro_misasi#map')).get('riferimento'), 'quartieri-centro_misasi')
  assert.equal((await target('contribuisci.html?settore=d1')).get('riferimento'), 'settore-d1')
  assert.equal((await target('contribuisci.html?scatto=bilotti-da-sud')).get('scatto'), 'bilotti-da-sud')
  const full = await target('segnala.html?tipo=foto&riferimento=citta-2000_negozi-g22&view=' + view + '&luogo=Altro&piedi')
  assert.deepEqual([...full.keys()].sort(), ['riferimento', 'view'])
  assert.equal(full.get('riferimento'), 'citta-2000_negozi-g22')
  assert.equal(full.get('view'), view)
  assert.deepEqual([...(await target('segnala.html?rilievo&riferimento=settore-d1')).entries()], [['riferimento', 'settore-d1']])
  assert.equal((await target('segnala.html?rilievo&riferimento=NON%20VALIDO&view=1,2,3')).size, 0)
  assert.equal((await target('segnala.html?tipo=foto&view=99999,0,0,0,0')).size, 0)

  const issues = 'https://github.com/CarloLucibello/Cosenza3d/issues'
  await page.route(issues, route => route.fulfill({ contentType: 'text/html', body: '<title>Issue pubbliche</title>' }))
  await page.goto(new URL('segnala.html?tipo=tecnico', url).href)
  await page.waitForURL(issues)

  await page.goto(url)
  await page.evaluate(() => sessionStorage.setItem('cosenza3d-bozza', JSON.stringify({ place: 'Via', description: 'Bozza precedente' })))
  await page.goto(new URL('segnala.html?riprendi', url).href)
  assert.equal(await page.locator('#report-form').count(), 0)
  const download = page.waitForEvent('download')
  await link(page, 'Scarica la tua bozza').click()
  assert.equal(await readFile(await (await download).path(), 'utf8'), 'Via\n\nBozza precedente')
}

async function referenceLocation(page) {
  await page.goto(new URL('fotografa.html?riferimento=quartieri-centro_misasi', url).href)
  await page.locator('#photo-map[data-ready]').waitFor()
  assert.match(await page.locator('#place-missing').textContent(), /Posizione indicativa/)
  assert.ok(new URL(await link(page, 'Vedi nel gioco ↗').getAttribute('href'), url).searchParams.has('view'))
  assert.ok(await page.locator('#photo-legend').isVisible())
  await noOverflow(page)
  await page.goto(new URL('privacy.html', url).href)
  assert.ok(await page.locator('#privacy-offline').isVisible())
  assert.ok(await page.locator('#privacy-online').isHidden())
  await noOverflow(page)
}

const isFull = () => document.fullscreenElement === document.documentElement
const gameReady = page => page.waitForFunction(() => document.body.dataset.ready === 'true')

// The map ignores for a moment the taps that follow a change of view.
const pause = page => page.waitForTimeout(450)

const mapAtRest = async page => {
  // A command shows its effect in the next frames.
  await page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame) })
  await page.locator('#map3d:not([data-moving])').waitFor()
}
const mapPose = async page => {
  await mapAtRest(page)
  return page.evaluate(() => history.state.pose)
}

async function fingers(page) {
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  // Each finger goes from its first point to its second.
  const swipe = async (...paths) => {
    const at = k => paths.map(([[x, y], [u, v]], id) => ({ x: x + k * (u - x), y: y + k * (v - y), id }))
    await touch('touchStart', at(0))
    for (let i = 1; i <= 8; i++) await touch('touchMove', at(i / 8))
    await page.waitForTimeout(100)
    await touch('touchEnd', [])
  }
  return { touch, swipe }
}

// From the map to the street and back: to turn, to move near the ground, to come closer with a tap, to rise again.
async function mapNavigation(page, options, press, back) {
  const { width, height } = page.viewportSize(), x = width / 2, y = height / 2
  const { swipe } = options.hasTouch ? await fingers(page) : {}
  const drag = async ([a, b], [c, d], button = 'left') => {
    if (options.hasTouch) return button === 'left' ? swipe([[a, b], [c, d]]) : swipe([[a - 50, b], [c - 50, d]], [[a + 50, b], [c + 50, d]])
    await page.mouse.move(a, b)
    await page.mouse.down({ button })
    await page.mouse.move(c, d, { steps: 8 })
    await page.waitForTimeout(100)
    await page.mouse.up({ button })
  }
  const dial = page.locator('#map-turn'), metres = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
  const first = await mapPose(page)
  await drag([x, y], [x + 80, y - 80], 'right')
  const turned = await mapPose(page)
  assert.ok(turned.heading > 15 && turned.pitch > first.pitch + 10 && turned.y < first.y, 'La vista gira e si inclina')
  const box = await dial.boundingBox(), middle = [box.x + box.width / 2, box.y + box.height / 2]
  await drag(middle, [middle[0] - 60, middle[1]])
  assert.ok((await mapPose(page)).heading < turned.heading - 10, 'La bussola gira la vista con un dito')
  await press(dial)
  assert.ok(Math.abs((await mapPose(page)).heading) < .01, 'La bussola rimette il nord in alto')
  if (options.hasTouch) await page.touchscreen.tap(middle[0] + 26, middle[1])
  else await page.mouse.click(middle[0] + 26, middle[1])
  assert.ok(Math.abs((await mapPose(page)).heading - 30) < .01, 'Ogni freccia della bussola gira di uno scatto')
  await press(dial)
  await mapAtRest(page)
  if (options.hasTouch) {
    await swipe([[x - 70, y], [x, y - 70]], [[x + 70, y], [x, y + 70]])
    assert.ok(Math.abs((await mapPose(page)).heading) > 30, 'Due dita che ruotano girano la mappa')
    await press(dial)
    await mapAtRest(page)
  }
  assert.ok(await back.isHidden(), 'Girare la vista non apre un luogo')
  await press(page.locator('#map-list'))
  await page.evaluate(() => {
    const angle = () => Number(document.querySelector('#map-needle').style.transform.match(/rotate\((.*)deg/)[1])
    let before = angle()
    window.turned = 0
    const follow = () => { window.turned += Math.abs(angle() - before); before = angle(); requestAnimationFrame(follow) }
    follow()
  })
  await press(page.locator('#map-places').getByRole('button', { name: 'Corso Mazzini' }))
  await back.waitFor()
  const high = await mapPose(page)
  assert.ok(await page.evaluate(() => window.turned) < 60, 'Durante il viaggio la vista non gira su sé stessa')
  if (options.hasTouch) await page.touchscreen.tap(x, height * .66)
  else await page.mouse.click(x, height * .66)
  const street = await mapPose(page)
  assert.ok(street.y < high.y - 10 && metres(street, high) > 15, 'Un tocco sulla strada porta più vicino')
  await drag([x, height * .7], [x, height * .8])
  const ahead = await mapPose(page)
  assert.ok(metres(ahead, street) > 1 && Math.abs(ahead.y - street.y) < 3, 'Trascinando si avanza lungo la strada')
  await drag([x, y], [x + 60, y], 'right')
  const around = await mapPose(page)
  assert.ok(metres(around, ahead) < .1 && around.heading > ahead.heading + 10, 'Dalla strada ci si guarda intorno sul posto')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowUp')
  await mapAtRest(page)
  for (let i = 0; i < 4; i++) await page.keyboard.press('+')
  const sky = await mapPose(page)
  assert.ok(sky.pitch > 15 && sky.y < around.y + 40, 'Guardando il cielo lo zoom non fa decollare')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowDown')
  await mapAtRest(page)
  // Along the street and against the houses, more than once.
  let steepest = 0
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('ArrowUp')
    if (i % 4 === 3) steepest = Math.min(steepest, (await mapPose(page)).pitch)
  }
  assert.ok(steepest > -45, 'Passando sopra le case lo sguardo non finisce a terra')
  assert.ok(await back.isVisible())
  const low = await mapPose(page)
  for (let i = 0; i < 12 && await back.isVisible(); i++) {
    if (options.hasTouch) await swipe([[x - 120, y], [x - 20, y]], [[x + 120, y], [x + 20, y]])
    else { await page.mouse.move(x, y); await page.mouse.wheel(0, 400) }
    await mapAtRest(page)
  }
  assert.ok(await page.locator('#map-home').isVisible(), 'Allontanandosi dalla strada si torna alla mappa')
  assert.ok((await mapPose(page)).y > around.y + 300)
  await page.goForward()
  await back.waitFor()
  assert.ok((await mapPose(page)).y < low.y + 350, 'Avanti riporta vicino al luogo')
  await page.goBack()
  await page.locator('#map-home').waitFor()
  await pause(page)
  await press(page.locator('#map-centre'))
  await mapAtRest(page)
  for (let i = 0; i < 8 && await back.isHidden(); i++) {
    await press(page.getByRole('button', { name: 'Avvicina' }))
    await mapAtRest(page)
  }
  assert.ok(await back.isVisible(), 'Anche scendendo con lo zoom si arriva a una vista da vicino, con il suo indirizzo')
  await page.waitForFunction(() => document.querySelector('#map-name').textContent.startsWith('Vicino a '))
  await page.waitForTimeout(650)
  await press(back)
  await page.locator('#map-home').waitFor()
}

async function mapTouches(page, back) {
  const { touch } = await fingers(page)
  await page.locator('#map-out').evaluate(button => button.addEventListener('click', () => { button.dataset.pressed = 'true' }))
  await touch('touchStart', [{ x: 300, y: 500 }])
  for (const x of [220, 140, 60]) await touch('touchMove', [{ x, y: 500 }])
  await touch('touchEnd', [])
  await page.locator('#map-out').tap()
  await page.waitForTimeout(100)
  assert.equal(await page.locator('#map-out').getAttribute('data-pressed'), 'true', 'I comandi rispondono subito dopo una strisciata')
  await page.touchscreen.tap(160, 45)
  await pause(page)
  assert.ok(await back.isVisible(), 'Un tocco accanto a Home apre la vista da vicino e la lascia aperta')
  const { x, y, height } = await back.boundingBox()
  await page.touchscreen.tap(x + 40, y + height / 2)
  await page.waitForTimeout(120)
  await page.touchscreen.tap(x + 40, y + height / 2)
  await pause(page)
  assert.ok(await page.locator('#map-home').isVisible(), 'Un doppio tocco su Torna alla mappa non apre la home')
}

async function mapHistory(page, back) {
  await page.evaluate(() => { for (let i = 0; i < 2; i++) dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) })
  await pause(page)
  assert.ok(await page.locator('#map-centre').isVisible(), 'Premendo due volte Esc si resta sulla mappa')
  await page.goForward()
  await back.waitFor()
  await page.reload({ waitUntil: 'commit' })
  const loading = await page.waitForFunction(() => {
    if (!document.querySelector('#map-surface button')) return null
    history.back()
    return { ready: document.body.dataset.ready === 'true' }
  })
  assert.deepEqual(await loading.jsonValue(), { ready: false })
  await gameReady(page)
  assert.ok(await back.isHidden(), 'Tornando indietro durante il caricamento si apre la mappa')
}

// The first time a card teaches one gesture after the other, and goes on when they are tried.
async function mapLessons(page, options, press) {
  const card = page.locator('#map-lesson'), start = page.url()
  const lesson = text => card.filter({ hasText: text }).waitFor()
  await lesson('1/4 · Spostati')
  const { width, height } = page.viewportSize(), x = width / 2, y = height * .6
  if (options.hasTouch) await (await fingers(page)).swipe([[x, y], [x + 50, y - 30]])
  else {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 50, y - 30, { steps: 5 })
    await page.mouse.up()
  }
  await lesson('2/4 · Avvicinati')
  await pause(page)
  await press(card.getByRole('button', { name: 'Avanti' }))
  await lesson('3/4 · Gira e inclina')
  await press(card.getByRole('button', { name: 'Chiudi il tutorial' }))
  await card.waitFor({ state: 'hidden' })
  await page.goto(start)
  await gameReady(page)
  await mapAtRest(page)
  assert.ok(await card.isHidden(), 'Il tutorial si apre da solo soltanto la prima volta')
  await pause(page)
  await press(page.getByRole('button', { name: 'Comandi' }))
  await press(page.getByRole('button', { name: 'Avvia il tutorial' }))
  await lesson('1/4 · Spostati')
  await press(card.getByRole('button', { name: 'Chiudi il tutorial' }))
}

// As in the game: on a phone the first touch brings fullscreen back, and who leaves it with the button stays out.
async function mapFullscreen(page, options, press) {
  const button = name => page.getByRole('button', { name, exact: true })
  if (!options.hasTouch) await press(button('Schermo intero'))
  await page.waitForFunction(isFull)
  await pause(page)
  await press(button('Esci dallo schermo intero'))
  await page.waitForFunction(() => !document.fullscreenElement)
  await press(page.locator('#map-centre'))
  await mapAtRest(page)
  assert.ok(await page.evaluate(() => !document.fullscreenElement), 'Dopo l’uscita la mappa resta nella finestra')
}

// The commands explained, the names that can be hidden, and the page of the photos with the way back.
async function mapTools(page, options, press, back) {
  const guide = page.locator('#map-guide'), labels = page.locator('#map-labels')
  const names = page.locator('#map-surface button').filter({ visible: true })
  const labelsAre = async on => {
    assert.equal(await labels.getAttribute('aria-pressed'), String(on))
    assert.equal(await names.count() > 0, on, on ? 'I nomi dei luoghi si vedono' : 'I nomi dei luoghi sono nascosti')
  }
  await press(page.getByRole('button', { name: 'Comandi' }))
  assert.match(await guide.innerText(), options.hasTouch ? /Trascina con due dita insieme/ : /Trascina con il tasto destro/)
  await press(guide.getByRole('button', { name: 'Chiudi' }))
  await guide.waitFor({ state: 'hidden' })
  if (!options.hasTouch) {
    await page.keyboard.press('?')
    await guide.waitFor()
    await page.keyboard.press('Escape')
    await guide.waitFor({ state: 'hidden' })
    await page.keyboard.press('l')
    await labelsAre(false)
    await page.keyboard.press('l')
    await mapAtRest(page)
  }
  await labelsAre(true)
  await press(labels)
  await labelsAre(false)
  await press(page.locator('#map-list'))
  await press(page.locator('#map-places').getByRole('button', { name: 'Castello normanno-svevo' }))
  await back.waitFor()
  const left = await mapPose(page)
  await pause(page)
  await press(page.getByRole('button', { name: 'Invia foto' }))
  await page.waitForURL(/fotografa\.html/)
  await page.locator('#photo-map[data-ready]').waitFor()
  const [x, , z] = new URL(page.url()).searchParams.get('view').split(',').map(Number)
  assert.ok(Math.hypot(x + 77, z - 346) < .01, 'Le foto si aprono sul Castello, non da dove lo si guarda')
  await noOverflow(page)
  const game = link(page, 'Torna alla Mappa 3D'), address = await game.evaluate(a => a.href)
  await press(game)
  await page.waitForURL(/gioca\.html/)
  await gameReady(page)
  assert.deepEqual(await mapPose(page), left, 'Dalle foto si torna alla stessa vista')
  assert.equal(await page.locator('#map-name').innerText(), 'Castello normanno-svevo')
  await labelsAre(false)
  // The same address also works without the history, as after a login.
  await page.goto(address)
  await gameReady(page)
  const again = await mapPose(page)
  assert.ok(Math.hypot(again.x - left.x, again.y - left.y, again.z - left.z) < .01 && Math.abs(again.heading - left.heading) < .01)
  await labelsAre(false)
  await page.waitForTimeout(650)
  await press(labels)
  await press(back)
  await page.locator('#map-home').waitFor()
  await mapAtRest(page)
  await page.reload()
  await gameReady(page)
  await mapAtRest(page)
  assert.equal(await labels.getAttribute('aria-pressed'), 'true', 'La ricarica ritrova le etichette come erano')
  // In a street of Rende, far from where the map starts: the way back leads over it.
  const camera = '-1424,225,-6352,28,5'
  await page.goto(new URL('gioca.html?mappa3d=' + camera, url).href)
  await gameReady(page)
  await back.waitFor()
  await page.waitForTimeout(650)
  await press(back)
  await page.locator('#map-home').waitFor()
  const over = await mapPose(page)
  assert.ok(Math.hypot(over.x + 1424, over.z + 6352) < 600 && over.y > 400, 'Da una vista aperta con il suo indirizzo si torna sopra il luogo')
}

async function cityMap(page, options, press) {
  const portrait = { width: 390, height: 844 }
  if (options.hasTouch) await page.setViewportSize(portrait)
  await page.goto(url)
  await press(link(page, options.hasTouch ? 'Mappa 3D dello stadio Marulla' : 'Mappa 3D'))
  await gameReady(page)
  assert.ok(await page.locator('#hud').isHidden())
  assert.ok(await page.locator('#rotate').isHidden())
  const duomo = page.locator('#map-surface').getByRole('button', { name: 'Duomo' })
  const back = page.getByRole('button', { name: 'Torna alla mappa' })
  await mapLessons(page, options, press)
  if (options.hasTouch) {
    await page.locator('#map-surface').getByRole('button', { name: /Marulla/ }).waitFor()
    await pause(page)
    await press(page.locator('#map-centre'))
    await mapAtRest(page)
  }
  await mapFullscreen(page, options, press)
  await duomo.waitFor()
  assert.equal(await page.getByRole('link', { name: /OpenStreetMap/ }).getAttribute('href'), './crediti.html')
  await pause(page)
  if (options.hasTouch) {
    await mapTouches(page, back)
    await press(page.locator('#map-centre'))
    await mapAtRest(page)
  }
  const pin = await duomo.elementHandle()
  const start = await duomo.boundingBox()
  if (options.hasTouch) {
    await press(page.getByRole('button', { name: 'Avvicina' }))
  } else {
    const x = start.x + start.width / 2, y = start.y + start.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x - 100, y)
    await page.mouse.up()
  }
  await page.waitForFunction(({ pin, x }) => Math.abs(pin.getBoundingClientRect().x - x) > 10, { pin, x: start.x })
  assert.ok(await back.isHidden(), 'Trascinare un nome sposta la mappa senza aprire il luogo')
  await mapAtRest(page)
  const before = await duomo.boundingBox()
  await press(duomo)
  await back.waitFor()
  assert.equal(await page.locator('#map-name').innerText(), 'Duomo')
  if (options.hasTouch) {
    await page.setViewportSize(options.viewport)
    await pause(page)
    await press(back)
    await duomo.waitFor()
    await page.setViewportSize(portrait)
  } else await mapHistory(page, back)
  await duomo.waitFor()
  await page.waitForFunction(({ pin, x }) => pin.getBoundingClientRect().x === x, { pin: await duomo.elementHandle(), x: before.x })
  await pause(page)
  await press(page.locator('#map-centre'))
  await mapNavigation(page, options, press, back)
  await pause(page)
  await press(page.locator('#map-list'))
  await press(page.getByRole('button', { name: 'Campus UniCal' }))
  await back.waitFor()
  await page.goBack()
  await page.locator('#map-surface').getByText('Campus UniCal').waitFor()
  await pause(page)
  await mapTools(page, options, press, back)
  await pause(page)
  await press(page.locator('#map-centre'))
  await duomo.waitFor()
  await press(link(page, 'Home'))
  await page.locator('.hero h1').waitFor()
}

// The game takes the place of the page it is opened from, because a change of page would leave fullscreen.
async function fullscreenGame(options) {
  const context = await launchProfile(options)
  try {
    const page = await context.newPage()
    page.on('pageerror', e => errors.push(String(e)))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    const press = target => options.hasTouch ? target.tap() : target.click()
    await page.goto(url)
    await page.evaluate(() => scrollTo(0, 60))
    const index = Promise.withResolvers()
    await page.route('**/citta/indice-*.json', async route => {
      await index.promise
      await route.continue()
    }, { times: 1 })
    try {
      await press(page.locator('.hero').getByRole('link', { name: /Gioca/ }))
      await page.waitForFunction(isFull)
      const version = page.locator('#loading-version')
      await version.waitFor()
      assert.ok(await version.evaluate(label => {
        const { top, bottom } = label.getBoundingClientRect()
        const title = document.querySelector('#loading strong').getBoundingClientRect()
        const status = document.querySelector('#loading-status').getBoundingClientRect()
        return title.bottom <= top && bottom <= status.top
      }), 'La versione a schermo intero è tra il titolo e lo stato del caricamento')
    } finally { index.resolve() }
    await gameReady(page)
    assert.ok(await page.evaluate(isFull), 'Il gioco parte a schermo intero')
    assert.equal(new URL(page.url()).pathname, '/gioca.html')
    assert.equal(await page.title(), 'Cosenza3d')
    assert.equal(await page.locator('.site-header').count(), 0)
    assert.equal(await page.locator('link[rel=stylesheet]').count(), 1, 'Restano solo gli stili del gioco')
    const exit = page.getByRole('button', { name: 'Esci dallo schermo intero', exact: true })
    await press(exit)
    await page.waitForFunction(() => !document.fullscreenElement)
    await press(page.locator('#pins'))
    assert.ok(await page.evaluate(() => !document.fullscreenElement), 'Dopo l’uscita il gioco resta nella finestra')
    await page.goBack()
    await page.locator('.hero h1').waitFor()
    assert.equal(await page.locator('#view').count(), 0)
    await page.waitForFunction(() => scrollY === 60)
    await page.goForward()
    await gameReady(page)
    await page.goBack()
    await page.locator('.hero h1').waitFor()

    await press(link(page, 'In volo sul Marulla'))
    await gameReady(page)
    assert.ok(await page.evaluate(isFull))
    await page.waitForFunction(() => document.querySelector('#location').textContent.includes('Stadio Marulla'))
    await page.reload()
    await gameReady(page)
    assert.ok(await page.locator('#hud').isVisible(), 'L’indirizzo apre il gioco anche da solo')
    await page.goBack()
    await page.locator('.hero h1').waitFor()

    // Without permission for fullscreen the link still leads to the game.
    await page.goto(url)
    await page.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.reject(new TypeError('negato')) })
    await press(page.locator('.hero').getByRole('link', { name: /Gioca/ }))
    await page.waitForURL(/gioca\.html$/)
    await gameReady(page)
    assert.ok(await page.evaluate(() => !document.fullscreenElement))
    if (options.hasTouch) {
      await press(page.locator('#walk'))
      await press(page.getByRole('button', { name: 'Invia foto', exact: true }))
    } else {
      await press(page.locator('#pause'))
      await press(page.getByRole('button', { name: 'Fotografa qui', exact: true }))
    }
    await page.waitForURL(uri => uri.pathname.endsWith('/fotografa.html') && uri.searchParams.has('view'))
    await page.locator('#photo-map[data-ready]').waitFor()
    if (options.hasTouch) await page.setViewportSize({ width: 390, height: 844 })
    await noOverflow(page)
    if (options.hasTouch) await press(link(page, 'Torna al gioco'))
    else await page.goBack()
    await gameReady(page)
    if (options.hasTouch) {
      await page.locator('#rotate[open]').waitFor()
      await page.setViewportSize(options.viewport)
      await page.locator('#rotate').waitFor({ state: 'hidden' })
      await page.locator('#hud.walking').waitFor()
    }
    assert.ok(await page.locator('#panel').isHidden())
    await cityMap(page, options, press)
  } finally {
    await context.close()
  }
}

async function photoWalk(page, mobile) {
  await page.context().clearPermissions()
  await page.goto(new URL('fotografa.html', url).href)
  await page.locator('#photo-map[data-ready]').waitFor()
  await mapBelowCapture(page)
  await mapSection(page)
  assert.equal(await link(page, 'Gioca').getAttribute('href'), './gioca.html')
  assert.equal(await page.getByRole('group', { name: 'Modo di scatto' }).count(), 0)
  const tips = await page.locator('#photo-tips').innerText()
  assert.match(tips, /palazzo.*portone al\stetto/)
  assert.match(tips, /vie e piazze.*da più punti/)
  assert.equal(await page.locator('#photo-account').isVisible(), false)
  const image = await page.evaluate(fakeCamera, true)
  await page.locator('#open-camera').click()
  await page.locator('#capture-status', { hasText: 'Accesso alla posizione negato' }).waitFor()
  await page.locator('#allow-location:enabled').waitFor()
  assert.equal(await page.locator('#strip img').count(), 0)
  assert.equal(await page.evaluate(() => window.fakeCamera.active), false)
  await page.evaluate(() => {
    window.watches = 0
    navigator.geolocation.watchPosition = success => {
      window.fix = (accuracy, age = 0) => success({ timestamp: Date.now() - age, coords: { latitude: 39.30224, longitude: 16.25223, accuracy } })
      return ++window.watches
    }
    navigator.geolocation.clearWatch = () => { window.fix = null }
  })
  await page.locator('#open-camera').click()
  await page.locator('#camera[open]').waitFor()
  await page.locator('#camera-tip', { hasText: 'In attesa del GPS' }).waitFor()
  await page.evaluate(() => window.fix(1, 13_000))
  assert.ok(await page.locator('#shutter').isDisabled())
  for (const [i, alpha, beta] of [[1, 90, 100], [2, 120, 80]]) {
    if (i === 2) {
      await page.evaluate(() => window.fix(1, 11_900))
      await page.waitForFunction(() => window.watches === 2)
      assert.ok(await page.locator('#shutter').isDisabled())
    }
    if (mobile && i === 2) await page.setViewportSize({ width: 844, height: 390 })
    await frame(page, i)
    await page.evaluate(({ i, alpha, beta }) => {
      window.fix(i + 2)
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', { absolute: true, alpha, beta, gamma: 0 }))
    }, { i, alpha, beta })
    await page.locator('#shutter:enabled').waitFor()
    if (mobile) await page.locator('#shutter').tap()
    else await page.keyboard.press('Space')
    await page.locator('#camera-count', { hasText: i + ' foto in bozza' }).waitFor()
    assert.ok(await page.evaluate(() => window.fakeCamera.active && !!window.fix))
    assert.ok(await page.locator('#camera-preview').evaluate(async img => { await img.decode(); return img.naturalWidth === 320 }))
  }
  await page.getByRole('button', { name: 'Fine', exact: true }).click()
  await page.locator('#strip img').nth(1).waitFor()
  assert.equal(await page.locator('#strip img').count(), 2)
  assert.ok(await page.locator('#camera').isHidden())
  assert.equal(await page.evaluate(() => !!window.fix || window.fakeCamera.active), false)
  if (mobile) await page.setViewportSize({ width: 390, height: 844 })
  const download = page.waitForEvent('download')
  await page.locator('#send').click()
  const archive = unzipSync(await readFile(await (await download).path()))
  const manifest = JSON.parse(strFromU8(archive[Object.keys(archive).find(file => file.endsWith('serie.json'))]))
  assert.equal(manifest.modo, 'libera')
  assert.deepEqual(manifest.foto.map(f => [f.direzione, f.inclinazione, f.gps_precisione]), [[270, 10, 3], [240, -10, 4]])
  assert.ok(manifest.foto.every(f => f.istante && f.gps_origine === 'attuale'))
  for (const shot of manifest.foto) {
    const file = archive[manifest.id + '/' + shot.file]
    assert.ok(file && file[0] === 0xff && file[1] === 0xd8 && !Buffer.from(file).includes('Exif'))
  }
  await page.locator('#discard').click()
  await page.locator('button[value=discard]').click()
  await page.locator('#pick-photos:enabled').waitFor()
  const jpeg = Buffer.from(image, 'base64')
  const one = { name: 'uno.jpg', mimeType: 'image/jpeg', buffer: jpeg }
  const tagged = { ...one, name: 'due.jpg', buffer: withExif(jpeg, '2025:06:07 14:32:10', true) }
  await page.locator('#gallery').setInputFiles([one, tagged, { ...tagged, name: 'copia.jpg' }])
  await page.locator('#capture-status', { hasText: 'già presente' }).waitFor()
  assert.match(await page.locator('#capture-status').textContent(), /2 foto escluse.*coordinate GPS/)
  assert.equal(await page.locator('#capture-title').textContent(), 'Le tue foto')
  await page.reload()
  await page.locator('#photo-map[data-ready]').waitFor()
  assert.equal(await page.locator('#strip img').count(), 1)
  await noOverflow(page)
  if (mobile) {
    await page.setViewportSize({ width: 844, height: 390 })
    await mapBelowCapture(page)
    await mapSection(page)
    await noOverflow(page)
    await page.setViewportSize({ width: 390, height: 844 })
  }
  const pending = page.waitForEvent('download')
  await page.locator('#send').click()
  const zip = unzipSync(await readFile(await (await pending).path()))
  const entries = Object.keys(zip).filter(name => name.endsWith('serie.json')).map(name => JSON.parse(strFromU8(zip[name])))
  assert.equal(entries.length, 1)
  assert.equal(entries[0].foto[0].scattata_il, '2025-06-07')
  assert.equal(entries[0].foto[0].direzione, 123.4)
  assert.equal(entries[0].foto[0].gps_origine, 'foto')
  assert.equal(entries[0].foto[0].longitudine, 16.25)
  for (const series of entries) {
    const file = zip[series.id + '/' + series.foto[0].file]
    assert.ok(file && !Buffer.from(file).includes('Exif'))
  }
}

try {
  const desktop = await open({ viewport: { width: 1440, height: 900 } })
  await home(desktop)
  await referenceLocation(desktop)
  await legacyAddresses(desktop)
  await photoWalk(desktop, false)
  await desktop.close()
  console.log('Sito desktop OK · home senza WebGL, fonti, copertura, rimandi a Fotografa e GitHub, GPS e ZIP')

  const mobile = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await home(mobile)
  await photoWalk(mobile, true)
  await mobile.setViewportSize({ width: 320, height: 568 })
  await noOverflow(mobile)
  await mobile.close()
  console.log('Sito touch OK · navigazione, rotazione, fotocamera simulata, galleria, GPS negato, mappa e ZIP delle serie')

  if (!process.env.SENZA_CITTA) {
    await Promise.all([
      fullscreenGame({ viewport: { width: 1440, height: 900 } }),
      fullscreenGame({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }),
    ])
    console.log('Gioca OK · schermo intero, Mappa 3D, ritorno al sito e Fotografa qui da mouse e touch')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await host.close()
}
