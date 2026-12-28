import { gameHref, publicViewHref, readView, webLink, type ReportKind } from './links.ts'
import { photoAttachment, photoLines, originalName, type PhotoContribution } from './allegato.ts'
import { saveDraft, takeDraft, type Attempt } from './bozza.ts'
import { photoFields, sendReport } from './invio.ts'
import { collectionClient, collectionEnabled, readProfile, watchSession } from './raccolta.ts'

const params = new URLSearchParams(location.search)
const resuming = collectionEnabled && params.has('riprendi')
const draft = resuming ? await takeDraft().catch(() => null) : null
if (resuming) params.delete('riprendi')
const query = draft ? new URLSearchParams(draft.query) : params
const form = document.querySelector<HTMLFormElement>('#report-form')!
const fields = document.querySelector<HTMLFieldSetElement>('#report-fields')!
const kind = form.elements.namedItem('tipo') as HTMLSelectElement
const place = form.elements.namedItem('luogo') as HTMLInputElement
const description = form.elements.namedItem('descrizione') as HTMLTextAreaElement
const source = form.elements.namedItem('fonte') as HTMLInputElement
const status = document.getElementById('report-status')!
const downloadButton = document.querySelector<HTMLButtonElement>('#download-report')!
const copyButton = document.querySelector<HTMLButtonElement>('#copy-report')!
const sendButton = document.querySelector<HTMLButtonElement>('#send-report')!
const accountLink = document.querySelector<HTMLAnchorElement>('#report-account')!
const removeView = document.querySelector<HTMLButtonElement>('#remove-view')!
const attachment = photoAttachment(() => {
  if (original !== attachment.original) {
    original = attachment.original
    attempt = null
  }
  updateControls()
})
let original: File | null = null
let attempt: Attempt | null = null
let busy = false
let signedIn: string | null = null
const viewSection = document.getElementById('report-view')!
const rawReference = query.get('riferimento')
const reference = rawReference && /^[a-z0-9_-]{1,140}$/.test(rawReference) ? rawReference : null
const walking = query.has('piedi')
let view = readView(query)
function surveyLink() {
  const link = document.querySelector<HTMLAnchorElement>('#report-survey')!
  const target = new URLSearchParams({ rilievo: '' })
  if (place.value.trim()) target.set('luogo', place.value.trim())
  if (reference) target.set('riferimento', reference)
  link.href = './segnala.html?' + target.toString()
}
const proposedKind = draft?.kind ?? query.get('tipo')
if ([...kind.options].some(option => option.value === proposedKind)) kind.value = proposedKind!
const proposedPlace = query.get('luogo')
if (proposedPlace !== null) place.value = proposedPlace.slice(0, place.maxLength)
if (draft) {
  place.value = draft.place
  description.value = draft.description
  source.value = draft.source
}
if (draft?.photo) attachment.restore(draft.photo)
attempt = draft?.attempt ?? null
surveyLink()
if (resuming) {
  history.replaceState(null, '', location.pathname + (query.size ? '?' + query.toString() : ''))
  showStatus(draft ? 'Bozza ripristinata. Controllala prima di inviarla.' : 'Bozza non disponibile.', !draft)
}

function showStatus(text: string, error = false) {
  status.textContent = text
  status.dataset.error = String(error)
}

function updateKind() {
  const photo = kind.value === 'foto'
  document.getElementById('report-heading')!.textContent = photo ? 'Proponi una foto' : 'Segnala un errore o un’idea'
  document.getElementById('report-intro')!.textContent = photo
    ? 'Allega una foto, indica cosa puoi fotografare o condividi un riferimento al luogo nel catalogo.'
    : 'Indica cosa possiamo migliorare. Basta una descrizione del luogo e del particolare che hai notato.'
  description.placeholder = photo ? 'Indica cosa puoi fotografare o quali riferimenti hai per questo luogo.' : 'Descrivi cosa andrebbe corretto o migliorato.'
  if (photo) attachment.section.open = true
}
kind.onchange = () => { updateKind(); updateControls() }
updateKind()

if (view) {
  viewSection.hidden = false
  document.getElementById('view-description')!.textContent = (place.value || 'Posizione nel gioco') + (walking ? ' · A piedi' : ' · In volo')
  const link = document.getElementById('view-link') as HTMLAnchorElement
  link.href = gameHref(view, walking)
}

removeView.onclick = () => {
  view = null
  viewSection.hidden = true
  query.delete('view')
  query.delete('piedi')
  history.replaceState(null, '', location.pathname + (query.size ? '?' + query.toString() : ''))
}

function updateControls() {
  place.required = attachment.attached && (kind.value === 'foto' || kind.value === 'ricostruzione')
  description.required = !place.required
  place.setCustomValidity('')
  description.setCustomValidity('')
  document.getElementById('report-place-optional')!.hidden = place.required
  document.getElementById('report-description-optional')!.hidden = description.required
  document.getElementById('download-report-label')!.textContent = attachment.attached ? 'Scarica scheda con foto' : 'Scarica segnalazione'
  fields.disabled = removeView.disabled = busy
  downloadButton.disabled = copyButton.disabled = sendButton.disabled = attachment.busy || busy
  sendButton.textContent = attachment.attached
    ? signedIn ? 'Invia contributo con foto' : 'Accedi per inviare la foto'
    : 'Invia segnalazione'
}

function report() {
  if (attachment.busy || busy) return null
  description.setCustomValidity(description.required && !description.value.trim() ? 'Descrivi cosa vuoi segnalare.' : '')
  place.setCustomValidity(place.required && !place.value.trim() ? 'Indica il luogo fotografato.' : '')
  const rawSource = source.value.trim()
  const link = webLink(rawSource, source.maxLength)
  source.setCustomValidity(rawSource && !link ? 'Usa un indirizzo web HTTP o HTTPS.' : '')
  if (attachment.attached) attachment.section.open = true
  if (!form.reportValidity()) return null
  const photo = attachment.contribution()
  const lines = [
    'Cosenza3d — ' + kind.selectedOptions[0].textContent,
    place.value.trim() ? 'Luogo: ' + place.value.trim() : '',
    reference ? 'Riferimento: ' + reference : '',
    view ? 'Vista nel gioco: ' + publicViewHref(view, walking) : '',
    source.value.trim() ? 'Fonte: ' + source.value.trim() : '',
    ...(photo ? photoLines(photo) : []),
  ].filter(Boolean)
  return {
    text: lines.join('\n') + '\n\n' + description.value.trim() + '\n', photo,
    payload: {
      tipo: kind.value as ReportKind, luogo: place.value.trim(), descrizione: description.value.trim(),
      fonte: link, riferimento: reference, vista: view, a_piedi: view !== null && walking,
    },
  }
}

description.oninput = () => description.setCustomValidity('')
place.oninput = () => {
  place.setCustomValidity('')
  surveyLink()
}
source.oninput = () => source.setCustomValidity('')
form.noValidate = true

async function photoArchive(text: string, contribution: PhotoContribution) {
  const { strToU8, zipSync } = await import('fflate')
  const { photo } = contribution
  const files: Record<string, Uint8Array> = {
    'segnalazione.txt': strToU8(text),
    'foto-revisione.jpg': new Uint8Array(await photo.review.arrayBuffer()),
    [originalName(photo)]: new Uint8Array(await photo.original.arrayBuffer()),
  }
  return new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' })
}

async function download(data: NonNullable<ReturnType<typeof report>>) {
  showStatus('Preparazione della scheda…')
  const blob = data.photo ? await photoArchive(data.text, data.photo) : new Blob([data.text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'cosenza3d-segnalazione.' + (data.photo ? 'zip' : 'txt')
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
  showStatus('Scheda pronta. Puoi condividere il file con chi lavora al progetto.')
}

async function openAccount() {
  showStatus('Salvataggio della bozza su questo dispositivo…')
  try {
    await saveDraft({
      query: query.toString(), kind: kind.value as ReportKind, place: place.value,
      description: description.value, source: source.value, photo: attachment.draft(), attempt,
    })
  } catch {
    throw new Error('Impossibile salvare la bozza su questo dispositivo. Puoi scaricare la scheda.')
  }
  location.assign(accountLink.href)
}

async function send(data: NonNullable<ReturnType<typeof report>>) {
  showStatus('Invio della scheda…')
  const client = await collectionClient()
  const { data: { session }, error } = await client.auth.getSession()
  if (error) throw new Error('Impossibile verificare l’accesso. Riprova tra poco.')
  const user = session?.user.id ?? null
  const profile = data.photo && user ? await readProfile(client, user) : null
  if (data.photo && !profile) return openAccount()
  const payload = { ...data.payload, foto: data.photo && profile ? photoFields(data.photo, profile.nome) : undefined }
  const serialized = JSON.stringify(payload)
  if (!attempt || attempt.payload !== serialized || attempt.user !== user) {
    attempt = { id: crypto.randomUUID(), user, payload: serialized }
  }
  const code = await sendReport(attempt.id, payload, data.photo?.photo, session, showStatus)
  const receipt = document.getElementById('report-confirmation')!
  document.getElementById('report-code')!.textContent = code
  document.getElementById('receipt-account')!.hidden = !user
  form.hidden = true
  receipt.hidden = false
  receipt.focus()
}

form.onsubmit = async event => {
  event.preventDefault()
  const data = report()
  if (!data) return
  const online = collectionEnabled && event.submitter !== downloadButton
  busy = true
  updateControls()
  try {
    if (online) await send(data)
    else await download(data)
  } catch (error) {
    showStatus(online && error instanceof Error ? error.message
      : online ? 'Invio non riuscito. Riprova tra poco.'
        : 'Impossibile scaricare la scheda. Puoi riprovare senza perdere i dati.', true)
  } finally {
    busy = false
    updateControls()
  }
}
copyButton.onclick = async () => {
  const data = report()
  if (!data) return
  try {
    await navigator.clipboard.writeText(data.text)
    showStatus(data.photo ? 'Testo copiato. Scarica la scheda ZIP per condividere anche la foto.' : 'Segnalazione copiata.')
  } catch {
    showStatus('Copia non disponibile in questo browser. Puoi scaricare la scheda.', true)
  }
}

if (collectionEnabled) {
  document.getElementById('report-offline')!.hidden = true
  for (const id of ['report-online', 'report-data-link']) document.getElementById(id)!.hidden = false
  accountLink.hidden = sendButton.hidden = false
  downloadButton.classList.replace('primary', 'secondary')
  accountLink.onclick = async event => {
    if (form.hidden) return
    event.preventDefault()
    if (busy || attachment.busy) return
    busy = true
    updateControls()
    try { await openAccount() } catch (error) {
      showStatus((error as Error).message, true)
    } finally {
      busy = false
      updateControls()
    }
  }
  const profileCredit = document.getElementById('profile-credit')!
  void watchSession(session => {
    const user = session?.user.id ?? null
    if (signedIn === user) return
    signedIn = user
    profileCredit.hidden = true
    accountLink.textContent = user ? 'I miei contributi' : 'Accedi'
    updateControls()
    if (user) void collectionClient().then(client => readProfile(client, user)).then(profile => {
      if (profile && signedIn === user) {
        profileCredit.textContent = 'Se lasci vuoto, useremo il nome del profilo (' + profile.nome + ').'
        profileCredit.hidden = false
      }
    }).catch(() => {})
  }).catch(() => {})
}
updateControls()
