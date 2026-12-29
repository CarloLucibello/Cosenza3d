import { gameHref, legacyPhotoHref, photoHref, publicViewHref, readReference, readView, webLink, type ReportKind } from './links.ts'
import { saveDraft, takeDraft, type Attempt } from './bozza.ts'
import { collectionClient, collectionEnabled, postContribution, watchSession } from './raccolta.ts'

const legacy = legacyPhotoHref(location.search)
if (legacy) location.replace(legacy)
else start()

function start() {
  const params = new URLSearchParams(location.search)
  const resuming = collectionEnabled && params.has('riprendi')
  const draft = resuming ? takeDraft() : null
  if (resuming) params.delete('riprendi')
  const query = draft ? new URLSearchParams(draft.query) : params
  const form = document.querySelector<HTMLFormElement>('#report-form')!
  const fields = document.querySelector<HTMLFieldSetElement>('#report-fields')!
  const kind = form.elements.namedItem('tipo') as HTMLSelectElement
  const place = form.elements.namedItem('luogo') as HTMLInputElement
  const description = form.elements.namedItem('descrizione') as HTMLTextAreaElement
  const source = form.elements.namedItem('fonte') as HTMLInputElement
  const status = document.getElementById('report-status')!
  const sendButton = document.querySelector<HTMLButtonElement>('#send-report')!
  const downloadButton = document.querySelector<HTMLButtonElement>('#download-report')!
  const copyButton = document.querySelector<HTMLButtonElement>('#copy-report')!
  const accountLink = document.querySelector<HTMLAnchorElement>('#report-account')!
  const photoLink = document.querySelector<HTMLAnchorElement>('#report-photo')!
  const viewSection = document.getElementById('report-view')!
  const removeView = document.querySelector<HTMLButtonElement>('#remove-view')!
  const reference = readReference(query)
  const walking = query.has('piedi')
  let view = readView(query)
  let attempt: Attempt | null = draft?.attempt ?? null
  let busy = false

  const proposedKind = draft?.kind ?? query.get('tipo')
  if ([...kind.options].some(option => option.value === proposedKind)) kind.value = proposedKind!
  const proposedPlace = query.get('luogo')
  if (proposedPlace !== null) place.value = proposedPlace.slice(0, place.maxLength)
  if (draft) {
    place.value = draft.place
    description.value = draft.description
    source.value = draft.source
  }
  if (resuming) {
    history.replaceState(null, '', location.pathname + (query.size ? '?' + query.toString() : ''))
    showStatus(draft ? 'Bozza ripristinata. Controllala prima di inviarla.' : 'Bozza non disponibile.', !draft)
  }

  function showStatus(text: string, error = false) {
    status.textContent = text
    status.dataset.error = String(error)
  }

  function showView() {
    photoLink.href = photoHref({ reference, view })
    viewSection.hidden = !view
    if (!view) return
    document.getElementById('view-description')!.textContent = (place.value || 'Posizione nel gioco') + (walking ? ' · A piedi' : ' · In volo')
    ;(document.getElementById('view-link') as HTMLAnchorElement).href = gameHref(view, walking)
  }
  showView()

  removeView.onclick = () => {
    view = null
    query.delete('view')
    query.delete('piedi')
    history.replaceState(null, '', location.pathname + (query.size ? '?' + query.toString() : ''))
    showView()
  }

  function updateControls() {
    fields.disabled = removeView.disabled = busy
  }

  function report() {
    if (busy) return null
    description.setCustomValidity(description.value.trim() ? '' : 'Descrivi cosa vuoi segnalare.')
    const rawSource = source.value.trim()
    const link = webLink(rawSource, source.maxLength)
    source.setCustomValidity(rawSource && !link ? 'Usa un indirizzo web HTTP o HTTPS.' : '')
    if (!form.reportValidity()) return null
    const lines = [
      'Cosenza3d — ' + kind.selectedOptions[0].textContent,
      place.value.trim() ? 'Luogo: ' + place.value.trim() : '',
      reference ? 'Riferimento: ' + reference : '',
      view ? 'Vista nel gioco: ' + publicViewHref(view, walking) : '',
      rawSource ? 'Fonte: ' + rawSource : '',
    ].filter(Boolean)
    return {
      text: lines.join('\n') + '\n\n' + description.value.trim() + '\n',
      payload: {
        tipo: kind.value as ReportKind, luogo: place.value.trim(), descrizione: description.value.trim(),
        fonte: link, riferimento: reference, vista: view, a_piedi: view !== null && walking,
      },
    }
  }

  description.oninput = () => description.setCustomValidity('')
  source.oninput = () => source.setCustomValidity('')
  form.noValidate = true

  function download(text: string) {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'cosenza3d-segnalazione.txt'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    showStatus('Segnalazione pronta. Puoi condividere il file con chi lavora al progetto.')
  }

  async function send(payload: NonNullable<ReturnType<typeof report>>['payload']) {
    showStatus('Invio della segnalazione…')
    const client = await collectionClient()
    const { data: { session }, error } = await client.auth.getSession()
    if (error) throw new Error('Impossibile verificare l’accesso. Riprova tra poco.')
    const user = session?.user.id ?? null
    const serialized = JSON.stringify(payload)
    if (!attempt || attempt.payload !== serialized || attempt.user !== user) {
      attempt = { id: crypto.randomUUID(), user, payload: serialized }
    }
    const { codice, stato } = await postContribution<{ codice?: string; stato: string }>({ ...payload, id: attempt.id }, session)
    if (!codice || stato === 'in_attesa') throw new Error('L’invio non è completo. Riprova.')
    const receipt = document.getElementById('report-confirmation')!
    document.getElementById('report-code')!.textContent = codice
    document.getElementById('receipt-account')!.hidden = !user
    form.hidden = viewSection.hidden = true
    receipt.hidden = false
    receipt.focus()
  }

  form.onsubmit = async event => {
    event.preventDefault()
    const data = report()
    if (!data) return
    busy = true
    updateControls()
    try {
      if (collectionEnabled) await send(data.payload)
      else download(data.text)
    } catch (error) {
      showStatus(collectionEnabled ? error instanceof Error ? error.message : 'Invio non riuscito. Riprova tra poco.'
        : 'Impossibile scaricare la segnalazione. Puoi riprovare senza perdere i dati.', true)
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
      showStatus('Segnalazione copiata.')
    } catch {
      showStatus('Copia non disponibile in questo browser. Puoi scaricare la segnalazione.', true)
    }
  }

  if (collectionEnabled) {
    document.getElementById('report-offline')!.hidden = true
    for (const id of ['report-online', 'report-data-link']) document.getElementById(id)!.hidden = false
    accountLink.hidden = sendButton.hidden = false
    downloadButton.hidden = copyButton.hidden = true
    accountLink.onclick = event => {
      if (form.hidden) return
      if (busy) return event.preventDefault()
      try {
        saveDraft({
          query: query.toString(), kind: kind.value as ReportKind, place: place.value,
          description: description.value, source: source.value, attempt,
        })
      } catch {
        event.preventDefault()
        showStatus('Impossibile conservare la bozza in questo browser.', true)
      }
    }
    void watchSession(session => {
      accountLink.textContent = session ? 'I miei contributi' : 'Accedi'
    }).catch(() => {})
  }
  updateControls()
}
