import type { Session } from '@supabase/supabase-js'
import { cityPosition } from '../geo.ts'
import { preparePhoto, type PreparedPhoto } from './foto.ts'
import { openCamera, type Capture } from './fotocamera.ts'
import { creditName, downloadCollection, sendCollection } from './invio-serie.ts'
import { photoMap } from './mappa-foto.ts'
import { collectionClient, collectionEnabled, watchSession } from './raccolta.ts'
import { bytes, drafts, groupGallery, maxBytes, maxShots, modes, steps, type Collection, type Fix, type Mode, type Series, type Shot } from './serie.ts'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => el<HTMLButtonElement>(id)
const camera = button('open-camera'), gallery = button('pick-photos'), send = button('send')
const input = el<HTMLInputElement>('gallery'), wifi = el<HTMLInputElement>('wifi')
const account = el<HTMLAnchorElement>('photo-account'), credit = el<HTMLAnchorElement>('credit')
const strip = el('strip'), measure = el<HTMLInputElement>('measure')
const connection = (navigator as Navigator & { connection?: EventTarget & { type?: string } }).connection
const urls = new Map<string, string>()
const tips = {
  libera: 'Inquadra un palazzo, dal portone al tetto.',
  palazzo: 'Quattro viste in un minuto. Parti dall’angolo sinistro.',
  strada: 'Cammina sul marciapiede opposto. Fermati agli attraversamenti.',
  rilievo: 'Gira intorno a un dettaglio con 20–60 scatti sovrapposti.',
  galleria: 'Le foto vicine per luogo e ora formano una serie.',
}
let mode: Mode = 'libera'
let selection: string | undefined
let index = 0, busy = true, locating = false
let map: Awaited<ReturnType<typeof photoMap>> | undefined
let session: Session | null = null
let photos = new Map<string, PreparedPhoto>()
let draft = newCollection()
let gps: Fix | undefined, watch: number | undefined
let pending = Promise.resolve()

function newCollection(): Collection {
  return { id: crypto.randomUUID?.() ?? '', owner: null, started: null, groups: [], credit: '', wifi: false }
}
function message(text = '', error = false) {
  el('capture-status').textContent = text
  el('capture-status').dataset.error = String(error)
}
function failure(error: unknown) {
  message(error instanceof Error ? error.message : 'Operazione non riuscita. Riprova.', true)
}
function save(change?: { id: string; photo: PreparedPhoto } | string) {
  if (!draft.owner && session) draft.owner = session.user.id
  const snapshot = structuredClone(draft)
  pending = pending.catch(() => {}).then(() => drafts.save(snapshot, change))
  return pending
}
function allowed() { return !draft.owner || draft.owner === session?.user.id }
function mutable() { return !busy && allowed() && !draft.started }
function group(): Series | undefined { return draft.groups[index] }
function reference(series: Series) {
  return series.shots.map(s => photos.get(s.id)!).find(p => p?.gps && cityPosition(p.gps.latitude, p.gps.longitude))
}
function unlocated(series: Series) { return !series.building && !reference(series) }
function total() { return draft.groups.reduce((n, series) => n + series.shots.length, 0) }
function completed() {
  try { return Number(localStorage.getItem('cosenza3d-palazzi-' + session?.user.id)) || 0 } catch { return 0 }
}
function showGroup(i: number) {
  index = i
  message()
  render()
  const series = group()
  if (series) map?.focus(reference(series)?.gps)
}

function render() {
  const current = group()
  const locked = !allowed(), frozen = !!draft.started
  const hasPhotos = !!current && !locked
  const count = current?.shots.length ?? 0
  const missing = hasPhotos && unlocated(current)
  const label = current ? current.building : selection
  const totalGroups = draft.groups.length
  account.hidden = !collectionEnabled
  account.textContent = session ? 'Account' : 'Accedi'
  el('offline').hidden = collectionEnabled
  el('groups').hidden = !hasPhotos
  el('modes').hidden = locked || !!current
  el('capture-actions').hidden = locked || frozen || mode === 'galleria' && hasPhotos
    || mode === 'palazzo' && count >= 4 || count >= maxShots
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
    b.setAttribute('aria-pressed', String(mode === b.dataset.mode))
    b.disabled = busy
    if (b.dataset.mode === 'rilievo') b.hidden = completed() < 3
  }
  camera.disabled = gallery.disabled = !mutable()
  gallery.hidden = hasPhotos
  camera.querySelector('span')!.textContent = hasPhotos ? 'Aggiungi uno scatto' : 'Fotografa'
  el('kicker').textContent = hasPhotos ? modes[mode] + ' · ' + total() + ' foto' : 'Cosenza · Raccolta fotografica'
  el('capture-title').textContent = locked ? 'Bozza privata' : missing ? 'Quale palazzo è?'
    : hasPhotos ? (mode === 'palazzo' && count === 4 ? 'Quattro viste pronte' : 'Le tue foto') : 'Fotografa la città'
  el('tip').textContent = locked ? 'Accedi con lo stesso account per riprendere la bozza.'
    : missing ? 'Toccalo sulla mappa per tutta la serie.'
    : hasPhotos ? (mode === 'palazzo' && count < 4 ? steps[count] + '. Puoi anche finire qui.'
      : mode === 'libera' && count === 1 ? 'Ora dall’altro angolo?' : label ? 'Palazzo selezionato sulla mappa.' : 'Controlla la zona. Tocca la sagoma per indicare il palazzo.')
    : label ? 'Palazzo selezionato. ' + tips[mode] : tips[mode]
  map?.select(locked ? undefined : label, mode === 'palazzo' ? count : 0)
  strip.replaceChildren()
  el('unselect').hidden = !label || frozen || locked
  button('unselect').disabled = busy
  el('measure-label').hidden = mode !== 'rilievo'
  if (hasPhotos) {
    measure.value = current.measures ?? ''
    measure.disabled = frozen || busy
    button('previous').hidden = button('next').hidden = totalGroups < 2
    button('previous').disabled = busy || !index
    button('next').disabled = busy || index === totalGroups - 1
    const noDate = current.shots.every(s => !photos.get(s.id)?.date)
    el('group-label').textContent = (totalGroups > 1 ? 'Serie ' + (index + 1) + ' di ' + totalGroups + ' · ' : '')
      + count + ' foto' + (noDate ? ' · Data ignota' : '')
    current.shots.forEach(({ id }, i) => {
      const photo = photos.get(id)
      if (!photo) return
      if (!urls.has(id)) urls.set(id, URL.createObjectURL(photo.preview ?? photo.review))
      const item = document.createElement('button')
      item.disabled = busy || frozen
      item.setAttribute('aria-label', frozen ? 'Foto ' + (i + 1) : 'Rimuovi foto ' + (i + 1))
      const image = new Image()
      image.src = urls.get(id)!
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
  credit.hidden = !session || !draft.credit || locked
  credit.textContent = credit.hidden ? '' : draft.credit
  el('wifi-label').hidden = !collectionEnabled || (!connection?.type && !draft.wifi)
  wifi.checked = draft.wifi
  wifi.disabled = busy
  el('photo-consent').textContent = collectionEnabled ? consent : 'Lo ZIP contiene copie JPEG e un elenco con gli eventuali dati di posizione. Tienilo privato.'
  send.disabled = busy || !hasPhotos
  send.textContent = !collectionEnabled ? 'Scarica serie in ZIP' : !session ? 'Accedi per inviare'
    : frozen ? 'Riprendi invio' : 'Invia ' + total() + ' foto'
}
const consent = el('photo-consent').textContent!

function revoke(id: string) {
  if (urls.has(id)) URL.revokeObjectURL(urls.get(id)!)
  urls.delete(id)
  photos.delete(id)
}
async function clear() {
  await pending.catch(() => {})
  await drafts.discard(draft.id)
  photos.forEach((_, id) => revoke(id))
  draft = newCollection()
  index = 0
  mode = 'libera'
  selection = undefined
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

function choose(id?: string) {
  if (!mutable()) return
  const current = group()
  if (current) {
    current.building = id
    void save().catch(failure)
  } else selection = id
  message()
  render()
}
function locationFix() { return gps && Date.now() - gps.timestamp < 12_000 ? gps : undefined }
function locate(follow: boolean) {
  if (!navigator.geolocation) { message('GPS non disponibile. Scegli il palazzo sulla mappa.'); return }
  locating = follow
  if (watch !== undefined) {
    if (follow && locationFix()) {
      if (!map?.locate(gps!, true)) message('Sei fuori dall’area della città.')
      locating = false
    }
    return
  }
  watch = navigator.geolocation.watchPosition(p => {
    const { latitude, longitude, accuracy, speed } = p.coords
    gps = { latitude, longitude, accuracy, speed, timestamp: p.timestamp }
    const inside = map?.locate(gps, locating)
    if (locating) message(inside ? '' : 'Sei fuori dall’area della città. Scegli il palazzo sulla mappa.')
    locating = false
  }, () => {
    stopGps()
    if (locating) message('Posizione non disponibile. Puoi scegliere il palazzo sulla mappa.')
  }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 12_000 })
}
function stopGps() {
  if (watch !== undefined) navigator.geolocation.clearWatch(watch)
  watch = undefined
  gps = undefined
}

async function add(file: File, live?: Capture) {
  if (!file.size || file.size > 30_000_000) throw new Error('Scegli una foto non vuota di massimo 30 MB.')
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))
  const fingerprint = Array.from(digest, n => n.toString(16).padStart(2, '0')).join('')
  if (draft.groups.some(g => g.shots.some(s => s.fingerprint === fingerprint))) throw new Error('Foto già presente.')
  const photo = await preparePhoto(file, 320)
  if (photo.review.size > 30_000_000) throw new Error('La copia supera 30 MB.')
  if (total() >= maxShots || [...photos.values()].reduce((sum, p) => sum + bytes(p), bytes(photo)) > maxBytes) {
    throw new Error('Limite della bozza raggiunto. Invia queste foto prima di aggiungerne altre.')
  }
  if (live) {
    photo.instant = live.instant
    photo.date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date(live.instant))
    photo.gps = live.fix ? { latitude: live.fix.latitude, longitude: live.fix.longitude } : null
    photo.direction = live.direction
    photo.north = ''
  }
  const shot: Shot = { id: crypto.randomUUID(), fingerprint, pitch: live?.pitch, accuracy: live?.fix?.accuracy, warning: live?.warning }
  const previous = draft.groups
  photos.set(shot.id, photo)
  if (live) {
    const current = group() ?? { id: crypto.randomUUID(), mode, shots: [], building: selection }
    draft.groups = [{ ...current, shots: [...current.shots, shot] }]
  } else {
    draft.groups = groupGallery([...previous.flatMap(g => g.shots), shot], photos)
    const target = draft.groups.length === 1 ? draft.groups[0] : draft.groups.find(unlocated)
    if (target) target.building = selection
  }
  for (const series of draft.groups) {
    if (series.mode === 'strada' || series.building) continue
    const first = reference(series)
    if (first) series.building = map?.aim(first.gps, first.direction)?.id
  }
  try {
    if (!allowed()) throw new Error()
    await save({ id: shot.id, photo })
  } catch {
    draft.groups = previous
    photos.delete(shot.id)
    throw new Error('Bozza non salvata. Controlla l’account e lo spazio disponibile.')
  }
}

async function take() {
  if (!mutable()) return
  busy = true
  render()
  locate(!selection && !group())
  let active = true
  function done() {
    if (!active) return
    active = busy = false
    stopGps()
    showGroup(0)
    const warning = group()?.shots.at(-1)?.warning
    if (warning) message(warning, true)
  }
  try {
    await openCamera({
      mode, count: total, fix: locationFix, done,
      wallDistance: (p, angle) => map?.aim(p, angle)?.distance,
      save: live => add(live.file, live),
    })
  } catch (error) {
    done()
    failure(error)
  }
}

async function importPhotos(files: File[]) {
  if (!mutable() || !files.length || total()) return
  busy = true
  const errors: string[] = []
  render()
  try {
    for (const [i, file] of files.entries()) {
      message('Preparazione foto ' + (i + 1) + ' di ' + files.length + '…')
      if (total() >= maxShots) { errors.push('Limite di 60 foto per bozza raggiunto.'); break }
      try { await add(file) } catch (error) { errors.push((error as Error).message) }
    }
  } finally {
    mode = group()?.mode ?? 'libera'
    busy = false
    input.value = ''
    showGroup(0)
    if (errors.length) message(errors.length + ' problemi · ' + [...new Set(errors)].slice(0, 3).join(' '), true)
  }
}

function signedIn() {
  if (!session || draft.owner !== session.user.id) throw new Error('Accedi con lo stesso account per riprendere l’invio.')
  if (draft.wifi && connection?.type !== 'wifi') throw new Error('Invio in pausa. Collegati al Wi-Fi oppure togli il limite.')
  return session
}
async function submit() {
  if (busy || !group() || !allowed()) return
  const missing = draft.groups.findIndex(unlocated)
  if (missing >= 0) {
    showGroup(missing)
    el('photo-map').focus()
    message('Scegli il palazzo per la serie ' + (missing + 1) + '.')
    return
  }
  busy = true
  render()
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
      location.assign('./account.html?foto')
      return
    }
    draft.owner = session.user.id
    const current = signedIn()
    if (!draft.started) {
      draft.credit = await creditName(current.user.id, draft.credit, true)
      signedIn()
      draft.started = Date.now()
      try { await save() } catch (error) { draft.started = null; throw error }
    }
    render()
    message('Preparazione dell’invio…')
    const codes = await sendCollection(draft, photos, signedIn, message)
    const complete = mode === 'palazzo' && total() === 4
    await clear()
    if (complete) {
      try { localStorage.setItem('cosenza3d-palazzi-' + current.user.id, String(completed() + 1)) } catch {}
    }
    message('Foto ricevute · ' + codes.join(' · '))
  } catch (error) { failure(error) }
  finally { busy = false; render() }
}

async function start() {
  if (!draft.id || !crypto.subtle) {
    message('Per scattare e preparare le foto apri il sito in HTTPS o su localhost.', true)
    return
  }
  el('locate').onclick = () => locate(true)
  el('unselect').onclick = () => choose()
  camera.onclick = () => void take()
  gallery.onclick = () => input.click()
  input.onchange = () => void importPhotos([...input.files ?? []])
  button('previous').onclick = () => showGroup(index - 1)
  button('next').onclick = () => showGroup(index + 1)
  send.onclick = () => void submit()
  wifi.onchange = () => {
    draft.wifi = wifi.checked
    void save().catch(failure)
  }
  measure.onchange = () => {
    const series = group()
    if (series && mutable()) {
      series.measures = measure.value.trim()
      void save().catch(failure)
    }
  }
  const question = el<HTMLDialogElement>('confirm-discard')
  button('discard').onclick = () => { question.returnValue = ''; question.showModal() }
  question.onclose = async () => {
    if (question.returnValue !== 'discard' || !allowed() || busy) return
    busy = true
    try { await clear(); message('Bozza rimossa dal dispositivo.') }
    catch (error) { failure(error) }
    finally { busy = false; render() }
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
    b.onclick = () => {
      if (!mutable() || total()) return
      mode = b.dataset.mode as Mode
      message()
      render()
    }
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
  const saved = await drafts.read(session?.user.id)
  if (saved) {
    draft = saved.draft
    photos = saved.photos
    mode = group()?.mode ?? 'libera'
    if (session && !draft.owner) await save()
  }
  if (session && allowed() && !draft.started) {
    draft.credit = await creditName(session.user.id, draft.credit).catch(() => '')
  }
  busy = false
  render()
  try {
    map = await photoMap(el<HTMLCanvasElement>('photo-map'), choose)
    render()
    if (allowed() && group()) map.focus(reference(group()!)?.gps)
    else if (!group() && navigator.permissions) {
      const permission = await navigator.permissions.query({ name: 'geolocation' }).catch(() => null)
      if (permission?.state === 'granted') locate(true)
    }
  } catch { message('Mappa non disponibile. Ricarica la pagina per scegliere il palazzo.', true) }
}

void start().catch(() => message('Impossibile aprire la bozza. Controlla lo spazio nel browser e ricarica la pagina.', true))
