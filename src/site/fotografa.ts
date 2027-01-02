import type { Session } from '@supabase/supabase-js'
import { cityPosition } from '../coordinate.ts'
import type { NewShot } from './bozza-foto.ts'
import { preparePhoto, type PreparedPhoto } from './foto.ts'
import { openCamera, type Capture } from './fotocamera.ts'
import { acceptedTerms, acceptTerms, creditName, downloadCollection, sendCollection } from './invio-serie.ts'
import { gameHref, readReference, readView, rememberPhotos, verificationHref } from './links.ts'
import { approvedPhotos, missingText, photoCoverage, refersToOneBuilding, sectorName, whereIs, type Place, type Sector } from './luogo.ts'
import { photoMap } from './mappa-foto.ts'
import { collectionClient, collectionEnabled, watchSession } from './raccolta.ts'
import { bytes, consentFor, drafts, maxBytes, maxShots, newConsent, regroup, type Collection, type Fix, type Series, type Shot } from './serie.ts'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => el<HTMLButtonElement>(id)
const camera = button('open-camera'), gallery = button('pick-photos'), send = button('send')
const sending = el('sending'), sent = el<HTMLProgressElement>('sent')
const input = el<HTMLInputElement>('gallery')
const accept = el<HTMLInputElement>('accept-photos'), terms = el<HTMLDetailsElement>('photo-consent')
const account = el<HTMLAnchorElement>('photo-account'), credit = el<HTMLAnchorElement>('credit')
const strip = el('strip')
const mapHint = el('map-hint')
const status = el('capture-status')
const allowLocation = button('allow-location'), locationHelp = el<HTMLDetailsElement>('location-help')
const fragment = new URLSearchParams(location.hash.slice(1))
const fromApp = fragment.get('ios') === '1'
const address = fromApp || fragment.has('view') ? fragment : new URLSearchParams(location.search)
const view = readView(address)
const invitation = address.get('verifica')?.slice(0, 140)
const retryLocation: { series?: string } | undefined = history.state?.retryLocation
if (retryLocation) history.replaceState(null, '')

if (view) {
  const game = el<HTMLAnchorElement>('photo-game')
  game.href = fromApp ? 'cosenza3d://gioco' : gameHref(view, address.has('piedi'), address)
  game.textContent = 'Torna al gioco'
  game.classList.add('return')
  if (!fromApp && document.referrer === game.href && history.length > 1) {
    game.onclick = event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      history.back()
    }
  }
}

const urls = new Map<string, string>()
let selection: string | undefined
let index = 0, busy = true, locating = false, asked = false
let map: Awaited<ReturnType<typeof photoMap>> | undefined
let session: Session | null = null
let accepted = new Set<string>()
let photos = new Map<string, PreparedPhoto>()
let draft = newCollection(invitation)
let gps: Fix | undefined, watch: number | undefined
let pending = Promise.resolve()
let mapLoading: Promise<unknown> = Promise.resolve()
let offer: string | undefined
let sector: Sector | undefined
let street: string | undefined
let receipt: { count: number; codes: string[] } | undefined

function newCollection(walk?: string): Collection {
  return { id: crypto.randomUUID?.() ?? '', owner: null, started: null, groups: [], credit: '', walk }
}
function message(text = '', error = false) {
  accept.removeAttribute('aria-invalid')
  status.textContent = text
  status.dataset.error = String(error)
  locationHelp.hidden = true
  locationHelp.open = false
}
function failure(error: unknown) {
  message(error instanceof Error ? error.message : 'Operazione non riuscita. Riprova.', true)
}
function save(change?: NewShot | string) {
  if (!draft.owner && session) draft.owner = session.user.id
  const snapshot = structuredClone(draft)
  pending = pending.catch(() => {}).then(() => drafts.save(snapshot, change))
  return pending
}
function allowed() { return !draft.owner || draft.owner === session?.user.id }
function mutable() { return !busy && allowed() && !draft.started && !receipt }
function group(): Series | undefined { return draft.groups[index] }
function reference(series: Series) {
  for (const { id } of series.shots) {
    const p = photos.get(id)
    const point = p?.gps && cityPosition(p.gps.latitude, p.gps.longitude)
    if (p?.gps && point) return { gps: p.gps, direction: p.direction, point }
  }
}
function unlocated(series: Series) { return !series.building && !reference(series) }
function nextUnlocated() {
  const count = draft.groups.length
  for (let step = 1; step < count; step++) {
    const i = (index + step) % count
    if (unlocated(draft.groups[i])) return i
  }
  return -1
}
function total() { return draft.groups.reduce((n, series) => n + series.shots.length, 0) }
function where(series: Series) {
  if (!map) return { luogo: 'Cosenza' }
  const point = (series.building && map.centerOf(series.building)) || reference(series)?.point
  return whereIs(map.atlas, { building: series.building, point, hint: draft.hint })
}
function showGroup(i: number) {
  if (asked) stopGps()
  index = i
  message()
  render()
  const series = group()
  if (series) map?.focus(reference(series)?.gps)
}

function renderCard(label: string | undefined, hasPhotos: boolean) {
  const place = map && (label ? map.buildingPlace(label) : map.atlas.places.find(p => p.id === draft.hint))
  const areaOnly = !place && !label && !hasPhotos ? sector : undefined
  const lines: [string, string, string] | undefined = place ? [place.nome, missingText(place), place.nota]
    : label && map ? ['Edificio selezionato', 'Copertura fotografica da censire.', '']
    : areaOnly ? [sectorName(areaOnly), areaNeeds(areaOnly), ''] : undefined
  const card = el('place-card')
  card.hidden = !lines || receipt !== undefined || (hasPhotos && !label)
  if (!lines) return
  card.dataset.coverage = photoCoverage(place)
  el('place-name').textContent = lines[0]
  el('place-missing').textContent = lines[1]
  el('place-note').textContent = lines[2]
  el('place-note').hidden = !lines[2]
  const approved = place?.fotoApprovate ?? areaOnly?.fotoApprovate ?? 0
  el('place-approved').textContent = approved ? approvedPhotos(approved, (place ?? areaOnly)?.visteApprovate) : ''
  el('place-approved').hidden = !approved
  const sources = el('place-sources'), id = place?.id ?? ''
  if (sources.dataset.place !== id) {
    sources.dataset.place = id
    sources.replaceChildren(...(place ? placeSources(place) : []))
    sources.hidden = !sources.childElementCount
  }
}

function placeSources(place: Place): HTMLElement[] {
  const items: HTMLElement[] = []
  if (place.gioco) {
    const game = document.createElement('a')
    game.className = 'text-link'
    game.href = gameHref(place.gioco)
    game.target = '_blank'
    game.rel = 'noopener'
    game.textContent = 'Vedi nel gioco ↗'
    items.push(game)
  }
  if (!place.fonti?.length) return items
  const details = document.createElement('details'), summary = document.createElement('summary')
  summary.textContent = 'Fonti fotografiche'
  const list = document.createElement('ul')
  const kinds = { frontale: 'Frontale', scorcio: 'Scorcio', alto: 'Dall’alto', dettaglio: 'Dettaglio' }
  const dates: Record<string, string> = { scatto: 'Scatto', caricamento: 'Caricamento', pubblicazione: 'Pubblicazione', intervento: 'Intervento' }
  for (const source of place.fonti) {
    const item = document.createElement('li'), link = document.createElement('a'), credit = document.createElement('small')
    link.href = source.url
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.textContent = kinds[source.kind] + ' · ' + source.fonte + ' ↗'
    credit.textContent = [source.autore ?? 'Autore ignoto', source.licenza ?? 'Licenza da verificare',
      source.data && (dates[source.tipoData] ?? '') + ' ' + source.data, source.storica && 'Foto storica'].filter(Boolean).join(' · ')
    item.append(link, credit)
    list.append(item)
  }
  details.append(summary, list)
  items.push(details)
  return items
}

function inspectPlaces(places: Place[]) {
  const rows = places.sort((a, b) => a.nome.localeCompare(b.nome, 'it')).map(place => {
    const row = document.createElement('article')
    row.dataset.coverage = photoCoverage(place)
    const name = document.createElement('strong')
    name.textContent = place.nome
    const status = document.createElement('p')
    status.textContent = missingText(place)
    row.append(name, status)
    if (place.fotoApprovate) {
      const count = document.createElement('small')
      count.textContent = approvedPhotos(place.fotoApprovate, place.visteApprovate)
      row.append(count)
    }
    if (place.nota) {
      const note = document.createElement('small')
      note.textContent = place.nota
      row.append(note)
    }
    row.append(...placeSources(place))
    return row
  })
  el('coverage-places').replaceChildren(...rows)
  el<HTMLDialogElement>('map-coverage').showModal()
}
function renderStreets(idle: boolean) {
  const card = el('street-card'), names = idle && map ? map.streets().slice(0, 3) : []
  card.hidden = !names.length
  card.lastElementChild!.replaceChildren(...names.map(name => {
    const item = document.createElement('button')
    item.type = 'button'
    item.textContent = name
    item.disabled = busy
    item.setAttribute('aria-pressed', String(name === street))
    item.onclick = () => {
      if (!mutable()) return
      street = name
      map!.showStreet(name)
      render()
    }
    return item
  }))
}
function areaNeeds({ x, z, width, depth, visteDaTerra }: Sector) {
  const count = map!.atlas.places.filter(p => p.manca && !p.puntoIndicativo && p.punto
    && Math.abs(p.punto[0] - x) < width / 2 && Math.abs(p.punto[1] - z) < depth / 2).length
  const views = visteDaTerra === undefined ? '' : visteDaTerra + (visteDaTerra === 1 ? ' riferimento da terra. ' : ' riferimenti da terra. ')
  const missing = count ? count + (count === 1 ? ' luogo da documentare.' : ' luoghi da documentare.') : 'Tocca un palazzo per sceglierlo.'
  return views + missing
}

function thumbnail(id: string) {
  const photo = photos.get(id)
  if (!photo) return
  if (!urls.has(id)) urls.set(id, URL.createObjectURL(photo.preview ?? photo.review))
  return urls.get(id)!
}

function render() {
  const current = group()
  const locked = !allowed(), frozen = !!draft.started
  const hasPhotos = !!current && !locked
  const invited = draft.walk !== undefined
  const galleryDraft = hasPhotos && current.mode === 'galleria'
  const count = current?.shots.length ?? 0
  const missing = hasPhotos && unlocated(current)
  const label = current ? current.building : selection
  const totalGroups = draft.groups.length
  const photoCount = total()
  el('controls').dataset.state = receipt ? 'thanks' : ''
  el('thanks').hidden = !receipt
  account.hidden = !collectionEnabled
  account.textContent = session ? 'Account' : 'Accedi'
  account.href = (view || invited) && !session ? './account.html?foto' : './account.html'
  account.onclick = (view || invited) && !session ? rememberPhotos : null
  el('groups').hidden = !hasPhotos
  el('capture-actions').hidden = locked || frozen || photoCount >= maxShots
  camera.disabled = gallery.disabled = !mutable()
  camera.hidden = galleryDraft
  gallery.hidden = invited || (hasPhotos && !galleryDraft)
  gallery.querySelector('span')!.textContent = galleryDraft ? 'Aggiungi altre foto' : 'Carica dalla galleria'
  camera.querySelector('span')!.textContent = hasPhotos ? 'Scatta ancora' : invited ? 'Fotografa per la verifica' : 'Fotografa'
  el('kicker').textContent = invited ? 'Cosenza · Verifica privata'
    : hasPhotos ? (galleryDraft ? 'Galleria' : 'Fotocamera') + ' · ' + photoCount + ' foto' : 'Cosenza · Raccolta fotografica'
  el('capture-title').textContent = locked ? 'Bozza privata' : missing ? 'Dove hai scattato?'
    : hasPhotos ? 'Le tue foto' : invited ? 'Seconda passeggiata' : 'Fotografa la città'
  el('photo-tips').hidden = locked || hasPhotos || invited
  el('walk-tips').hidden = locked || hasPhotos || !invited
  el('again').textContent = invited ? 'Altra serie di verifica' : 'Fotografa ancora'
  el('tip').textContent = locked ? 'Accedi con lo stesso account per riprendere la bozza.'
    : !hasPhotos ? ''
    : missing ? 'Tocca sulla mappa un palazzo che si vede nelle foto.'
    : label ? 'Palazzo selezionato sulla mappa.' : 'Controlla la zona. Tocca la sagoma per indicare il palazzo.'
  map?.select(locked ? undefined : label)
  renderCard(locked ? undefined : label, hasPhotos)
  renderStreets(!invited && !locked && !hasPhotos && !label && !receipt && el('place-card').hidden)
  strip.replaceChildren()
  el('unselect').hidden = !label || frozen || locked || !!receipt
  mapHint.hidden = locked || frozen || !!receipt || !el('place-card').hidden
  mapHint.dataset.required = String(missing)
  mapHint.textContent = missing && totalGroups > 1 ? 'Serie ' + (index + 1) + ' di ' + totalGroups + ' · Tocca un palazzo visibile in questa serie.'
    : hasPhotos ? 'Tocca un palazzo che si vede nelle foto.'
    : 'Tocca un edificio o un pallino per vedere quali foto mancano.'
  button('unselect').disabled = busy
  button('same').hidden = !(missing && offer && !frozen)
  button('same').disabled = busy
  if (hasPhotos) {
    button('previous').hidden = button('next').hidden = totalGroups < 2
    button('previous').disabled = busy || !index
    button('next').disabled = busy || index === totalGroups - 1
    const noDate = current.shots.every(s => !photos.get(s.id)?.date)
    el('group-label').textContent = (totalGroups > 1 ? 'Serie ' + (index + 1) + ' di ' + totalGroups + ' · ' : '')
      + count + ' foto' + (current.checkOnly ? ' · Riservate alla verifica' : '') + (noDate ? ' · Data ignota' : '')
    current.shots.forEach(({ id }, i) => {
      const url = thumbnail(id)
      if (!url) return
      const item = document.createElement('button')
      item.disabled = busy || frozen
      item.setAttribute('aria-label', frozen ? 'Foto ' + (i + 1) : 'Rimuovi foto ' + (i + 1))
      const image = new Image()
      image.src = url
      image.alt = ''
      const cross = document.createElement('span')
      cross.textContent = '×'
      cross.hidden = frozen
      item.append(image, cross)
      item.onclick = () => void remove(id)
      strip.append(item)
    })
  }
  el('discard').hidden = locked || !current
  button('discard').disabled = busy
  el('submission').hidden = !hasPhotos
  renderLocation()
  credit.hidden = !session || !draft.credit || locked
  credit.textContent = credit.hidden ? '' : 'Firma: ' + draft.credit
  const consent = collectionEnabled ? consentFor(draft) : 'zip'
  for (const p of document.querySelectorAll<HTMLElement>('[data-consent]')) p.hidden = p.dataset.consent !== consent
  const known = accepted.has(consent), shown = consent + ' ' + known
  if (terms.dataset.shown !== shown) {
    terms.dataset.shown = shown
    terms.open = !known
    terms.querySelector('summary')!.hidden = !known
    accept.checked = false
  }
  el('accept-terms').hidden = !collectionEnabled || !session || frozen || known
  accept.disabled = busy
  send.disabled = busy || !hasPhotos
  send.textContent = hasPhotos && draft.groups.some(unlocated) ? 'Scegli il palazzo sulla mappa'
    : !collectionEnabled ? 'Scarica serie in ZIP' : !session ? 'Accedi per inviare'
    : frozen ? 'Riprendi invio' : 'Invia ' + photoCount + ' foto'
}
function needsConsent() {
  return collectionEnabled && !!session && !draft.started && !accept.checked && !accepted.has(newConsent(draft))
}

function revoke(id: string) {
  if (urls.has(id)) URL.revokeObjectURL(urls.get(id)!)
  urls.delete(id)
  photos.delete(id)
}
async function clear() {
  if (asked) stopGps()
  await pending.catch(() => {})
  await drafts.discard(draft.id)
  photos.forEach((_, id) => revoke(id))
  draft = newCollection(draft.walk)
  accept.checked = false
  index = 0
  selection = offer = undefined
}
async function remove(id: string) {
  const current = group()
  if (!current || !mutable()) return
  busy = true
  const previous = structuredClone(draft)
  try {
    current.shots = current.shots.filter(s => s.id !== id)
    if (!current.shots.length) draft.groups.splice(index, 1)
    if (!draft.groups.length) await clear()
    else {
      await save(id)
      revoke(id)
      index = Math.min(index, draft.groups.length - 1)
    }
    message()
  } catch (error) {
    draft = previous
    failure(error)
  } finally { busy = false; render() }
}

async function choose(id?: string) {
  if (!mutable()) return
  if (asked) stopGps()
  const current = group()
  message()
  if (!current) {
    selection = id
    render()
    return
  }
  const asking = !!id && unlocated(current)
  const previous = current.building, previousSave = pending
  // Show the confirmation only after a reload can recover the choice.
  busy = true
  render()
  current.building = id
  try { await save() }
  catch (error) {
    current.building = previous
    pending = previousSave
    failure(error)
  } finally { busy = false }
  const next = asking && current.building ? nextUnlocated() : -1
  if (next >= 0) {
    offer = id
    showGroup(next)
    el('groups').scrollIntoView({ block: 'center' })
  } else {
    render()
    if (asking && current.building) el('submission').scrollIntoView({ block: 'center' })
  }
}
function sameBuilding() {
  if (!offer || !mutable()) return
  for (const series of draft.groups) if (unlocated(series)) series.building = offer
  offer = undefined
  void save().catch(failure)
  message()
  render()
  el('submission').scrollIntoView({ block: 'center' })
}

function showMap() {
  el('photo-map').focus({ preventScroll: true })
  mapHint.scrollIntoView({ block: 'start' })
}
function renderLocation() {
  const current = group()
  const suggest = !gps && current && allowed() && !draft.started && unlocated(current)
  el('location-access').hidden = !navigator.geolocation || (!suggest && locationHelp.hidden)
  el('location-note').hidden = !locationHelp.hidden
  allowLocation.disabled = button('locate').disabled = busy || !map
  button('retry-location').disabled = busy
}
function locationFix() { return gps && Date.now() - gps.timestamp < 12_000 ? gps : undefined }
function showPosition(fix: Fix) {
  const inside = map?.locate(fix, locating)
  if (!locating) return
  const focusMap = asked && inside && !busy
  locating = asked = false
  message(inside ? '' : 'Sei fuori dall’area della città. Scegli il palazzo sulla mappa.')
  renderLocation()
  if (focusMap) showMap()
}
function locate(follow: boolean, ask = false) {
  if (!navigator.geolocation) {
    if (ask) message('GPS non disponibile. Scegli il palazzo sulla mappa.')
    return
  }
  locating = follow
  asked = ask
  if (ask) message('Cerco la tua posizione…')
  if (watch !== undefined) {
    const fix = locationFix()
    if (follow && fix) showPosition(fix)
    return
  }
  watch = navigator.geolocation.watchPosition(p => {
    const { latitude, longitude, accuracy } = p.coords
    gps = { latitude, longitude, accuracy, timestamp: p.timestamp }
    showPosition(gps)
  }, error => {
    // A timeout or a missing fix is passing: the watch goes on and the next position arrives by itself.
    if (error.code !== 1) {
      if (asked) message('Posizione non disponibile. Puoi scegliere il palazzo sulla mappa.')
      return
    }
    const explain = asked
    stopGps()
    if (!explain) return
    message('Accesso alla posizione negato. Puoi riattivarlo nelle impostazioni del sito o scegliere il palazzo sulla mappa.', true)
    locationHelp.hidden = false
    renderLocation()
    status.scrollIntoView({ block: 'start' })
  }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 12_000 })
}
function stopGps() {
  if (watch !== undefined) navigator.geolocation.clearWatch(watch)
  watch = undefined
  gps = undefined
  locating = asked = false
}

async function add(file: File, live?: Capture) {
  if (!file.size || file.size > 30_000_000) throw new Error('Scegli una foto non vuota di massimo 30 MB.')
  const originalBytes = await file.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', originalBytes))
  const fingerprint = Array.from(digest, n => n.toString(16).padStart(2, '0')).join('')
  if (draft.groups.some(g => g.shots.some(s => s.fingerprint === fingerprint))) throw new Error('Foto già presente.')
  const photo = await preparePhoto(file, originalBytes, 320, !!live)
  if (photo.review.size > 30_000_000) throw new Error('La copia supera 30 MB.')
  if (total() >= maxShots || [...photos.values()].reduce((sum, p) => sum + bytes(p), bytes(photo)) > maxBytes) {
    throw new Error('Limite della bozza raggiunto. Invia queste foto prima di aggiungerne altre.')
  }
  if (live) {
    photo.instant = live.instant
    if (live.lensKey) photo.lens = { key: live.lensKey }
    photo.date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date(live.instant))
    photo.gps = live.fix ? { latitude: live.fix.latitude, longitude: live.fix.longitude } : null
    photo.direction = live.direction
    photo.north = ''
  }
  const shot: Shot = { id: crypto.randomUUID(), fingerprint, pitch: live?.pitch, accuracy: live?.fix?.accuracy }
  const previous = draft.groups, previousSave = pending
  photos.set(shot.id, photo)
  if (live) {
    const current: Series = group() ?? {
      id: crypto.randomUUID(), shots: [], building: selection,
      ...(draft.walk === undefined ? { mode: 'libera' } : { mode: 'strada', checkOnly: true }),
    }
    draft.groups = [{ ...current, shots: [...current.shots, shot] }]
  } else {
    // Regrouping keeps what was already chosen for the series that survive.
    draft.groups = regroup(previous, shot, photos)
    const target = draft.groups.length === 1 ? draft.groups[0] : draft.groups.find(unlocated)
    if (target && !target.building) target.building = selection
  }
  for (const series of draft.groups) {
    if (series.mode === 'strada' || series.building) continue
    const first = reference(series)
    if (first) series.building = map?.aim(first.gps, first.direction)
  }
  try {
    if (!allowed()) throw new Error()
    await save({ id: shot.id, photo, originalBytes })
  } catch {
    draft.groups = previous
    pending = previousSave
    photos.delete(shot.id)
    throw new Error('Bozza non salvata. Controlla l’account e lo spazio disponibile.')
  }
}

function cameraDraft() {
  const current = group()
  const last = current?.shots.at(-1)
  return { count: total(), checkOnly: current?.checkOnly || draft.walk !== undefined, preview: last && thumbnail(last.id) }
}

async function take() {
  if (!mutable() || camera.hidden || total() >= maxShots) return
  busy = true
  message()
  render()
  try {
    locate(!selection && !group())
    const notice = await openCamera({ fix: locationFix, stopGps, draft: cameraDraft, save: live => add(live.file, live) })
    if (notice) message(notice, true)
  } catch (error) { failure(error) }
  finally {
    busy = false
    render()
    const current = group()
    if (current) map?.focus(reference(current)?.gps)
  }
}

function keepScreenOn() {
  let request: Promise<WakeLockSentinel | undefined> | undefined
  function release() {
    void request?.then(lock => lock?.release()).catch(() => {})
    request = undefined
  }
  function update() {
    if (document.hidden) release()
    else request ??= navigator.wakeLock?.request('screen').catch(() => undefined)
  }
  document.addEventListener('visibilitychange', update)
  update()
  return () => {
    document.removeEventListener('visibilitychange', update)
    release()
  }
}

async function importPhotos(files: File[]) {
  if (!mutable() || !files.length || gallery.hidden) return
  busy = true
  const errors: string[] = []
  const release = keepScreenOn()
  render()
  try {
    for (const [i, file] of files.entries()) {
      message('Preparazione foto ' + (i + 1) + ' di ' + files.length + '…')
      if (total() >= maxShots) { errors.push('Limite di 60 foto per bozza raggiunto.'); break }
      try { await add(file) } catch (error) { errors.push((error as Error).message) }
    }
  } finally {
    release()
    busy = false
    input.value = ''
    showGroup(Math.max(0, draft.groups.findIndex(unlocated)))
    if (errors.length) message(errors.length + ' problemi · ' + [...new Set(errors)].slice(0, 3).join(' '), true)
  }
}

function signedIn() {
  if (!session || draft.owner !== session.user.id) throw new Error('Accedi con lo stesso account per riprendere l’invio.')
  return session
}
function thank(count: number, codes: string[], checkOnly: boolean) {
  receipt = { count, codes }
  sector = undefined
  el('thanks-title').textContent = 'Grazie! ' + count + (count === 1 ? ' foto ricevuta' : ' foto ricevute')
  el('thanks-note').textContent = checkOnly
    ? 'Gli scatti della passeggiata sono riservati al confronto con il gioco. Puoi seguire l’invio in «I miei contributi».'
    : 'Una persona controlla le foto. Quando entrano nel gioco lo vedi in «I miei contributi».'
  el('thanks-codes').replaceChildren(codes.length === 1 ? 'Codice: ' : 'Codici: ', ...codes.flatMap((code, i) => {
    const item = document.createElement('code')
    item.textContent = code
    return [i ? ' · ' : '', item]
  }))
}
async function submit() {
  if (busy || !group() || !allowed()) return
  const missing = draft.groups.findIndex(unlocated)
  if (missing >= 0) {
    showGroup(missing)
    showMap()
    return
  }
  if (needsConsent()) {
    message('Per inviare le foto, leggi e accetta le condizioni.', true)
    accept.setAttribute('aria-invalid', 'true')
    accept.focus({ preventScroll: true })
    status.scrollIntoView({ block: 'start' })
    return
  }
  busy = true
  render()
  const count = total()
  const label = sending.querySelector('label')!
  if (collectionEnabled && session) {
    message()
    send.hidden = true
    sending.hidden = false
    sent.max = count
    sent.removeAttribute('value')
    label.textContent = 'Preparazione dell’invio…'
    sending.scrollIntoView({ block: 'nearest' })
  }
  let release: (() => void) | undefined
  try {
    await pending
    if (!collectionEnabled) {
      message('Preparazione dello ZIP…')
      await downloadCollection(draft.groups, photos)
      message('ZIP pronto. La bozza resta su questo dispositivo.')
      return
    }
    if (!session) {
      await save()
      rememberPhotos()
      location.assign('./account.html?foto')
      return
    }
    draft.owner = session.user.id
    const current = signedIn()
    release = keepScreenOn()
    if (!draft.started) {
      draft.credit = await creditName(current.user.id, draft.credit, true)
      signedIn()
      draft.consent = newConsent(draft)
      draft.started = Date.now()
      try { await save() } catch (error) { draft.started = null; delete draft.consent; throw error }
      // If this fails the upload goes on, and the next one asks again.
      if (!accepted.has(draft.consent) && await acceptTerms(draft.consent)) accepted.add(draft.consent)
    }
    render()
    sending.scrollIntoView({ block: 'nearest' })
    // The place of each series comes from the map, which may still be loading after the login.
    await Promise.race([mapLoading, new Promise(resolve => setTimeout(resolve, 20_000))])
    const codes = await sendCollection(draft, photos, signedIn, confirmed => {
      sent.value = confirmed
      label.textContent = 'Invio in corso · ' + confirmed + ' di ' + count + ' foto'
    }, where)
    const checkOnly = draft.groups.every(series => series.checkOnly)
    await clear()
    message()
    map?.clearReference()
    thank(count, codes, checkOnly)
  } catch (error) { failure(error) }
  finally {
    release?.()
    sending.hidden = true
    send.hidden = false
    busy = false
    render()
    if (receipt) el('thanks').focus()
    else if (status.dataset.error === 'true') status.scrollIntoView({ block: 'start' })
  }
}

function again() {
  receipt = undefined
  if (map && draft.walk !== undefined) applyAddress()
  render()
  camera.focus()
}

function applyAddress() {
  if (draft.walk !== undefined) {
    const point = map!.centerOf(draft.walk)
    if (point) map!.showPoint(point.x, point.z)
    else message('Palazzo di partenza non trovato. Sceglilo sulla mappa. Le foto restano riservate alla verifica.')
    return true
  }
  const shot = readReference(address, 'scatto')
  if (shot && map!.showShot(shot)) return true
  const ref = readReference(address)
  if (ref?.startsWith('settore-')) sector = map!.showSector(ref.slice(8))
  else if (ref) {
    const place = map!.showPlace(ref)
    const outlines = place && refersToOneBuilding(place) ? map!.buildingsOf(place.id) : []
    draft.hint = place?.id
    if (outlines.length === 1) selection = outlines[0]
  }
  const found = !!sector || !!draft.hint
  if (!found && view) map!.showPoint(view[0], view[2])
  return found || !!view
}

async function start() {
  if (!draft.id || !crypto.subtle) {
    message('Per scattare e preparare le foto apri il sito in HTTPS o su localhost.', true)
    return
  }
  allowLocation.onclick = el('locate').onclick = () => locate(true, true)
  button('retry-location').onclick = () => {
    // WebKit can keep returning the old denial until the page reloads.
    history.replaceState({ retryLocation: { series: group()?.id } }, '')
    location.reload()
  }
  el('unselect').onclick = () => choose()
  button('same').onclick = sameBuilding
  button('again').onclick = again
  camera.onclick = () => void take()
  gallery.onclick = () => input.click()
  input.onchange = () => void importPhotos([...input.files ?? []])
  button('previous').onclick = () => showGroup(index - 1)
  button('next').onclick = () => showGroup(index + 1)
  send.onclick = () => void submit()
  accept.onchange = () => { if (accept.hasAttribute('aria-invalid')) message() }
  const question = el<HTMLDialogElement>('confirm-discard')
  button('discard').onclick = () => { question.returnValue = ''; question.showModal() }
  question.onclose = async () => {
    if (question.returnValue !== 'discard' || !allowed() || busy) return
    busy = true
    try { await clear(); message('Bozza rimossa dal dispositivo.') }
    catch (error) { failure(error) }
    finally { busy = false; render() }
  }
  window.addEventListener('pagehide', stopGps)
  if (collectionEnabled) {
    const client = await collectionClient()
    const { data, error } = await client.auth.getSession()
    if (error) throw error
    session = data.session
    await watchSession(current => {
      if (current?.user.id !== session?.user.id) {
        session = current
        render()
        location.reload()
      } else session = current
    })
  }
  const resume = invitation === undefined && address.has('riprendi')
  const saved = await drafts.read(session?.user.id, d => resume || d.walk === invitation)
  if (saved) {
    draft = saved.draft
    photos = saved.photos
    if (retryLocation) index = Math.max(0, draft.groups.findIndex(series => series.id === retryLocation.series))
    if (resume && allowed() && draft.walk !== undefined) {
      history.replaceState(null, '', verificationHref(draft.walk))
    }
    if (session && !draft.owner) await save()
  }
  if (session) {
    const user = session.user.id, fresh = allowed() && !draft.started
    const [versions, name] = await Promise.all([
      acceptedTerms(user).catch(() => []), fresh ? creditName(user, draft.credit).catch(() => '') : draft.credit,
    ])
    accepted = new Set(versions)
    draft.credit = name
  }
  const place = readReference(address)
  if (draft.walk === undefined && !group() && place && !place.startsWith('settore-')) draft.hint = place
  const opening = photoMap(el<HTMLCanvasElement>('photo-map'), choose, inspectPlaces).then(loaded => { map = loaded })
  mapLoading = opening.catch(() => {})
  busy = false
  render()
  try {
    await opening
    render()
    if (allowed() && retryLocation) locate(true, true)
    else if (allowed() && group()) map!.focus(reference(group()!)?.gps)
    else if (!group()) {
      if (applyAddress()) render()
      else if (navigator.permissions) {
        const permission = await navigator.permissions.query({ name: 'geolocation' }).catch(() => null)
        if (permission?.state === 'granted') locate(true)
      }
    }
  } catch { message('Mappa non disponibile. Ricarica la pagina per scegliere il palazzo.', true) }
}

void start().catch(() => message('Impossibile aprire la bozza. Controlla lo spazio nel browser e ricarica la pagina.', true))
