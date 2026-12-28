import type { Session } from '@supabase/supabase-js'
import { discardSurveyDraft, readSurveyDraft, saveSurveyDraft, type SurveyDraft } from './bozza-rilievo.ts'
import { preparePhoto, type PreparedPhoto } from './foto.ts'
import { preparedPhotoFields, uploadPhoto, type PhotoUploads } from './invio.ts'
import { collectionClient, collectionEnabled, postContribution, watchSession } from './raccolta.ts'

const maxShots = 60
const maxVersion = 30_000_000
const maxBytes = 600_000_000
const consentVersion = '2026-12-28-rilievi'
const params = new URLSearchParams(location.search)
const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

byId('report-heading').textContent = 'Invia un rilievo fotografico'
byId('report-intro').textContent = 'Riunisci gli scatti di una facciata, di una piazza o di un dettaglio per ricostruirlo in 3D.'
document.title = 'Rilievo fotografico — Cosenza3d'
byId('single-report').hidden = true
byId('survey-layout').hidden = false

const rawReference = params.get('riferimento')
const reference = rawReference && /^[a-z0-9_-]{1,140}$/.test(rawReference) ? rawReference : null
const singleParams = new URLSearchParams({ tipo: 'foto' })
if (reference) singleParams.set('riferimento', reference)
const placeParam = (params.get('luogo') ?? '').slice(0, 160)
if (placeParam) singleParams.set('luogo', placeParam)
byId<HTMLAnchorElement>('survey-single').href = './segnala.html?' + singleParams.toString()

if (collectionEnabled) await start()
else byId('survey-offline').hidden = false

type SurveyResult = {
  codice: string
  stato: string
  foto: { id: string; ordine: number; ruolo: string; caricata_il: string | null }[]
  caricamenti?: PhotoUploads
}

function showMessage(element: HTMLElement, message: string, error = false) {
  element.textContent = message
  element.dataset.error = String(error)
}

function newDraft(): SurveyDraft {
  return {
    id: crypto.randomUUID(), reference, place: placeParam, description: '', credit: '',
    terms: '', measures: '', gaps: '', coverage: [], consent: false, shots: [],
    received: [], code: null, owner: null, started: null,
  }
}

function bytes(photo: PreparedPhoto) { return photo.original.size + photo.review.size }

function volume(total: number) {
  const format = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 })
  return total < 1e6 ? format.format(total / 1000) + ' kB' : format.format(total / 1e6) + ' MB'
}

async function start() {
  const form = byId<HTMLFormElement>('survey-form')
  const fields = byId<HTMLFieldSetElement>('survey-fields')
  const fileInput = byId<HTMLInputElement>('survey-files')
  const pick = byId<HTMLButtonElement>('survey-pick')
  const send = byId<HTMLButtonElement>('survey-send')
  const discard = byId<HTMLButtonElement>('survey-discard')
  const receipt = byId('survey-receipt')
  const status = byId('survey-status')
  const pickStatus = byId('survey-pick-status')
  const account = byId<HTMLAnchorElement>('report-account')
  const cover = [...byId('survey-coverage').querySelectorAll('input')]
  const list = byId('survey-shots')
  const consent = byId<HTMLInputElement>('survey-consent')
  const textFields = {
    place: byId<HTMLInputElement>('survey-place'),
    description: byId<HTMLTextAreaElement>('survey-description'),
    credit: byId<HTMLInputElement>('survey-credit'),
    terms: byId<HTMLTextAreaElement>('survey-terms'),
    measures: byId<HTMLTextAreaElement>('survey-measures'),
    gaps: byId<HTMLTextAreaElement>('survey-gaps-note'),
  }
  const keys = Object.keys(textFields) as (keyof typeof textFields)[]
  const previewUrls = new Map<string, string>()
  let draft = newDraft()
  let photos = new Map<string, PreparedPhoto>()
  let session: Session | null | undefined
  let work = Promise.resolve()
  let busy = false
  let local = false
  let finished = false
  let storageAvailable = true
  account.hidden = false
  try {
    const client = await collectionClient()
    const { data: { session: initial }, error } = await client.auth.getSession()
    if (error) throw error
    session = initial
  } catch {
    showMessage(status, 'Impossibile verificare l’accesso. Ricarica la pagina per riprovare.', true)
  }
  try {
    const restored = await readSurveyDraft(session?.user.id)
    if (restored) {
      draft = restored.draft
      photos = restored.photos
      local = true
      if (!draft.owner && session) {
        draft.owner = session.user.id
        await saveSurveyDraft(draft)
      }
    }
  } catch {
    storageAvailable = false
    showMessage(status, 'Impossibile leggere la bozza. Ricarica la pagina per riprovare.', true)
  }

  function showFields() {
    const allowed = sameOwner()
    keys.forEach(key => { textFields[key].value = allowed ? draft[key] : '' })
    cover.forEach(input => { input.checked = allowed && draft.coverage.includes(input.value) })
    consent.checked = allowed && draft.consent
  }

  function sameOwner() { return !draft.owner || session?.user.id === draft.owner }

  function refreshControls() {
    const allowed = sameOwner()
    if (finished) {
      form.hidden = allowed
      receipt.hidden = !allowed
    }
    fields.hidden = byId('survey-local').hidden = byId('survey-actions').hidden = !allowed
    byId('survey-access').hidden = allowed
    byId('survey-transfer').hidden = !allowed || draft.started === null
    fields.disabled = busy || draft.started !== null || !allowed || !storageAvailable
    pick.disabled = draft.shots.length >= maxShots
    send.disabled = busy || session === undefined || !allowed || !storageAvailable
    discard.disabled = busy
    discard.hidden = !local
    send.textContent = draft.started !== null ? 'Riprendi invio' : session ? 'Invia rilievo' : 'Accedi per inviare'
    account.textContent = session ? 'I miei contributi' : 'Accedi'
  }

  function missingCoverage() {
    return cover.filter(input => !draft.coverage.includes(input.value))
      .map(input => input.closest('label')!.textContent!.trim().toLowerCase())
  }

  function showCoverage() {
    const missing = missingCoverage()
    byId('survey-gaps').textContent = missing.length ? 'Da controllare · ' + missing.join(', ') : 'Tutte le viste della lista sono segnate.'
  }

  function progress() {
    const bar = byId<HTMLProgressElement>('survey-progress')
    bar.max = Math.max(1, draft.shots.length)
    bar.value = draft.received.length
    byId('survey-progress-label').textContent = `${draft.received.length} di ${draft.shots.length} foto archiviate`
    const code = byId('survey-transfer-code')
    code.hidden = !draft.code || !sameOwner()
    code.querySelector('strong')!.textContent = sameOwner() ? draft.code : ''
  }

  function action(label: string, accessible: string, disabled: boolean, onClick: () => void) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'button secondary'
    button.textContent = label
    button.setAttribute('aria-label', accessible)
    button.disabled = disabled
    button.onclick = onClick
    return button
  }

  function saveLocally(change?: { id: string; photo: PreparedPhoto } | string) {
    if (!draft.owner && session) draft.owner = session.user.id
    const snapshot = structuredClone(draft)
    work = work.catch(() => {}).then(async () => {
      await saveSurveyDraft(snapshot, change)
      local = true
    })
    return work
  }

  function saveEdits() {
    void saveLocally().then(refreshControls).catch(() => {
      showMessage(status, 'Impossibile salvare la bozza sul dispositivo. Controlla lo spazio disponibile.', true)
    })
  }

  function showShots(focusId?: string, focusClass?: string) {
    list.replaceChildren()
    if (!sameOwner()) {
      previewUrls.forEach(url => URL.revokeObjectURL(url))
      previewUrls.clear()
      byId('survey-counts').textContent = ''
      return
    }
    const count = draft.shots.length
    const review = draft.shots.filter(shot => shot.role === 'verifica').length
    const total = [...photos.values()].reduce((sum, photo) => sum + bytes(photo), 0)
    byId('survey-counts').textContent = count
      ? `${count - review} per il rilievo · ${review} per la verifica · ${volume(total)}`
      : 'Aggiungi almeno uno scatto di rilievo e una vista da riservare alla verifica.'
    list.hidden = !count
    draft.shots.forEach((shot, index) => {
      const photo = photos.get(shot.id)
      const row = document.createElement('li')
      row.dataset.shot = shot.id
      const title = document.createElement('strong')
      title.className = 'survey-shot-name'
      title.textContent = `${index + 1}. ${photo?.original.name ?? 'Foto'}`
      const preview = document.createElement('img')
      if (photo) {
        let url = previewUrls.get(shot.id)
        if (!url) {
          url = URL.createObjectURL(photo.preview ?? photo.review)
          previewUrls.set(shot.id, url)
        }
        preview.src = url
      } else preview.hidden = true
      preview.alt = ''
      preview.loading = 'lazy'
      preview.decoding = 'async'
      const body = document.createElement('div')
      body.className = 'survey-shot-body'
      body.append(title)
      if (draft.started !== null) {
        const note = document.createElement('p')
        note.className = 'photo-note muted'
        note.textContent = (shot.role === 'verifica' ? 'Riservata alla verifica' : 'Per il rilievo')
          + (draft.received.includes(shot.id) ? ' · Archiviata' : ' · Da caricare')
        body.append(note)
      } else {
        const label = document.createElement('label')
        label.className = 'check'
        const reserve = document.createElement('input')
        reserve.type = 'checkbox'
        reserve.checked = shot.role === 'verifica'
        reserve.setAttribute('aria-label', `Riserva lo scatto ${index + 1} alla verifica`)
        reserve.onchange = () => {
          shot.role = reserve.checked ? 'verifica' : 'rilievo'
          showShots(shot.id, 'input')
          saveEdits()
        }
        label.append(reserve, 'Riserva alla verifica')
        const controls = document.createElement('div')
        controls.className = 'survey-shot-actions'
        const up = action('Su', `Sposta su lo scatto ${index + 1}`, index === 0, () => move(index, -1, '.survey-up'))
        up.classList.add('survey-up')
        const down = action('Giù', `Sposta giù lo scatto ${index + 1}`, index + 1 === count, () => move(index, 1, '.survey-down'))
        down.classList.add('survey-down')
        const remove = action('Rimuovi', `Rimuovi lo scatto ${index + 1}`, false, () => void removeShot(index))
        controls.append(up, down, remove)
        body.append(label, controls)
      }
      row.append(preview, body)
      list.append(row)
    })
    if (focusId && focusClass) {
      const row = list.querySelector(`[data-shot="${focusId}"]`)
      const control = row?.querySelector<HTMLButtonElement>(focusClass)
      if (control?.disabled) row?.querySelector<HTMLInputElement>('input')?.focus()
      else control?.focus()
    }
  }

  function move(index: number, step: number, focus: string) {
    const order = draft.shots
    const destination = index + step
    const shot = order[index]
    order[index] = order[destination]
    order[destination] = shot
    showShots(shot.id, focus)
    saveEdits()
  }

  async function removeShot(index: number) {
    const [shot] = draft.shots.splice(index, 1)
    photos.delete(shot.id)
    const url = previewUrls.get(shot.id)
    if (url) URL.revokeObjectURL(url)
    previewUrls.delete(shot.id)
    showShots(draft.shots[Math.min(index, draft.shots.length - 1)]?.id, 'input')
    if (!draft.shots.length) pick.focus()
    try {
      await saveLocally(shot.id)
    } catch {
      showMessage(status, 'Impossibile aggiornare la copia locale. Riprova a scartare la bozza intera.', true)
    }
    refreshControls()
  }

  async function addPhotos(files: File[]) {
    if (busy || !sameOwner()) return
    busy = true
    refreshControls()
    let added = 0
    const problems: string[] = []
    let total = [...photos.values()].reduce((sum, photo) => sum + bytes(photo), 0)
    try {
      for (const [index, file] of files.entries()) {
        if (!sameOwner()) break
        if (draft.shots.length >= maxShots) {
          problems.push('Il rilievo può contenere al massimo 60 foto.')
          break
        }
        const duplicate = [...photos.values()].some(({ original }) =>
          original.name === file.name && original.size === file.size && original.lastModified === file.lastModified)
        if (duplicate) {
          problems.push(file.name + ' · già aggiunta.')
          continue
        }
        showMessage(pickStatus, `Preparazione foto ${index + 1} di ${files.length}…`)
        try {
          const photo = await preparePhoto(file, 320)
          if (!sameOwner()) break
          photo.gps = null
          if (photo.review.size > maxVersion) throw new Error('La copia per la revisione supera 30 MB.')
          if (total + bytes(photo) > maxBytes) throw new Error('Il rilievo supera 600 MB.')
          const id = crypto.randomUUID()
          draft.shots.push({ id, role: 'rilievo' })
          try {
            await saveLocally({ id, photo })
          } catch {
            draft.shots.pop()
            throw new Error('Spazio insufficiente per salvare questo scatto sul dispositivo.')
          }
          total += bytes(photo)
          photos.set(id, photo)
          added++
        } catch (error) {
          if (problems.length < 4) problems.push(file.name + ' · ' + (error as Error).message)
        }
      }
      showMessage(pickStatus, [added ? `Foto aggiunte · ${added}.` : '', ...problems].filter(Boolean).join(' '), problems.length > 0)
      showShots()
    } finally {
      busy = false
      refreshControls()
    }
  }

  function manifest() {
    const missing = missingCoverage()
    const summary = missing.length ? 'Viste da controllare: ' + missing.join(', ') + '.' : 'Viste della lista tutte indicate.'
    return {
      id: draft.id, luogo: draft.place.trim(), descrizione: draft.description.trim(),
      riferimento: draft.reference, credito: draft.credit.trim(), condizioni: draft.terms.trim(),
      misure: draft.measures.trim(), lacune: [summary, draft.gaps.trim()].filter(Boolean).join('\n'),
      consenso: consentVersion, foto: draft.shots.map(({ id, role }) => {
        const photo = photos.get(id)
        if (!photo) throw new Error('Una foto della bozza è mancante. Scarta la bozza e aggiungi di nuovo gli originali.')
        return {
          id, ruolo: role, ...preparedPhotoFields(photo),
          scattata_il: photo.date, direzione: photo.direction,
          nord: photo.direction === null ? undefined : photo.north,
        }
      }),
    }
  }

  function updateProgress(result: SurveyResult) {
    if (result.foto.length !== draft.shots.length || result.foto.some((shot, index) =>
      shot.id !== draft.shots[index].id || shot.ruolo !== draft.shots[index].role)) {
      throw new Error('Il rilievo sul servizio ha una sequenza diversa da questa bozza. Consulta lo storico dell’account.')
    }
    draft.received = result.foto.filter(shot => shot.caricata_il).map(shot => shot.id)
    draft.code = result.codice
    progress()
    showShots()
  }

  async function clearDraft() {
    await work.catch(() => {})
    await discardSurveyDraft(draft.id)
    previewUrls.forEach(url => URL.revokeObjectURL(url))
    previewUrls.clear()
    photos.clear()
    list.replaceChildren()
  }

  async function complete(result: SurveyResult) {
    finished = true
    try {
      await clearDraft()
    } catch {
      byId('survey-local-cleanup').hidden = false
    }
    byId('survey-code').textContent = result.codice
    refreshControls()
    if (!receipt.hidden) receipt.focus()
  }

  function validDraft() {
    for (const field of [textFields.place, textFields.credit]) {
      field.setCustomValidity(field.value.trim() ? '' : 'Compila questo campo.')
    }
    if (!form.reportValidity()) return false
    if (draft.shots.some(shot => shot.role === 'verifica') && draft.shots.some(shot => shot.role === 'rilievo')) return true
    showMessage(status, 'Aggiungi almeno uno scatto di rilievo e riserva almeno una vista alla verifica.', true)
    status.focus()
    return false
  }

  async function submit() {
    if (busy || finished || !sameOwner()) return
    if (session && draft.started === null && !validDraft()) return
    busy = true
    refreshControls()
    try {
      if (session || local) await saveLocally()
      const client = await collectionClient()
      const { data: { session: current }, error } = await client.auth.getSession()
      if (error) throw new Error('Impossibile verificare l’accesso. Riprova tra poco.')
      if (!current) {
        location.assign(account.href)
        return
      }
      if (draft.owner && draft.owner !== current.user.id) throw new Error('Accedi con lo stesso account per riprendere il rilievo.')
      if (draft.started === null && !session) throw new Error('Accesso aggiornato. Controlla il rilievo e riprova.')
      draft.owner = current.user.id
      const payload = manifest()
      if (draft.started === null) {
        draft.started = Date.now()
        try {
          await saveLocally()
        } catch {
          draft.started = null
          throw new Error('Impossibile salvare la bozza prima dell’invio.')
        }
      }
      refreshControls()
      showMessage(status, 'Preparazione dell’invio…')
      function ensureOwner() {
        if (!sameOwner()) throw new Error('Accesso cambiato. Accedi con lo stesso account per riprendere.')
      }
      let result = await postContribution<SurveyResult>(payload, current, '/rilievo')
      ensureOwner()
      updateProgress(result)
      for (const [index, shot] of draft.shots.entries()) {
        if (draft.received.includes(shot.id)) continue
        ensureOwner()
        const key = { id: draft.id, foto_id: shot.id }
        showMessage(status, `Caricamento foto ${index + 1} di ${draft.shots.length}…`)
        const loading = await postContribution<SurveyResult>(key, session ?? current, '/rilievo/carica')
        ensureOwner()
        if (loading.caricamenti) {
          await uploadPhoto(loading.caricamenti, photos.get(shot.id)!)
          ensureOwner()
          result = await postContribution<SurveyResult>(key, session ?? current, '/rilievo/conferma')
        } else result = loading
        ensureOwner()
        updateProgress(result)
      }
      if (result.stato === 'in_attesa' || draft.received.length !== draft.shots.length || !result.codice) {
        throw new Error('L’invio è incompleto. Riprendilo per caricare le foto mancanti.')
      }
      await complete(result)
    } catch (error) {
      showMessage(status, error instanceof Error ? error.message : 'Invio interrotto. Riprova tra poco.', true)
      if (draft.started !== null) await saveLocally().catch(() => {})
    } finally {
      busy = false
      refreshControls()
    }
  }

  async function refreshProgress(current: Session) {
    const id = draft.id
    try {
      const result = await postContribution<SurveyResult>({ id }, current, '/rilievo/stato')
      if (draft.id !== id || !sameOwner() || busy || finished) return
      updateProgress(result)
      if (result.stato !== 'in_attesa' && draft.received.length === draft.shots.length && result.codice) await complete(result)
    } catch {
      // The first registration may have stopped before reaching the server.
    }
  }

  keys.forEach(key => {
    textFields[key].oninput = () => {
      textFields[key].setCustomValidity('')
      draft[key] = textFields[key].value
      saveEdits()
    }
  })
  cover.forEach(input => {
    input.onchange = () => {
      draft.coverage = cover.filter(item => item.checked).map(item => item.value)
      showCoverage()
      saveEdits()
    }
  })
  consent.onchange = () => { draft.consent = consent.checked; saveEdits() }
  pick.onclick = () => fileInput.click()
  fileInput.onchange = () => {
    const files = [...(fileInput.files ?? [])]
    fileInput.value = ''
    if (files.length) void addPhotos(files)
  }
  form.onsubmit = event => {
    event.preventDefault()
    void submit()
  }
  byId('survey-clean').onclick = async () => {
    try {
      await clearDraft()
      byId('survey-local-cleanup').hidden = true
      byId('survey-receipt').focus()
    } catch {
      showMessage(byId('survey-clean-status'), 'Impossibile eliminare la bozza dal dispositivo.', true)
    }
  }
  discard.onclick = async () => {
    const prompt = draft.started === null
      ? 'Eliminare la bozza e le foto da questa scheda del browser?'
      : 'Scartare la bozza sul dispositivo? Il rilievo diventerà impossibile da riprendere. Per chiedere la cancellazione dei dati già arrivati, consulta l’informativa.'
    if (!window.confirm(prompt)) return
    busy = true
    refreshControls()
    try {
      await clearDraft()
      draft = newDraft()
      local = false
      showFields()
      showShots()
      showCoverage()
      progress()
      showMessage(pickStatus, '')
      showMessage(status, 'Bozza locale eliminata.')
      textFields.place.focus()
    } catch {
      showMessage(status, 'Impossibile eliminare la bozza dal dispositivo. Riprova.', true)
    } finally {
      busy = false
      refreshControls()
    }
  }
  showFields()
  showCoverage()
  showShots()
  progress()
  form.hidden = false
  refreshControls()
  if (session && draft.started !== null && sameOwner()) void refreshProgress(session)
  try {
    await watchSession(current => {
      const changed = current?.user.id !== session?.user.id || session === undefined
      session = current
      refreshControls()
      if (!changed) return
      if (current && sameOwner() && draft.shots.length && photos.size === 0 && !busy && !finished) {
        location.reload()
        return
      }
      showFields()
      showShots()
      progress()
      if (!sameOwner()) {
        showMessage(pickStatus, '')
        showMessage(status, '')
      }
      if (current && draft.started !== null && sameOwner() && !busy) void refreshProgress(current)
    })
  } catch {
    showMessage(status, 'Impossibile verificare l’accesso. Ricarica la pagina per riprovare.', true)
  }
}
