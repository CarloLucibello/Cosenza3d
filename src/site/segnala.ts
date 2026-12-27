import { gameHref, publicViewHref, readView } from './links.ts'
import { photoAttachment, photoLines, originalName, type PhotoContribution } from './allegato.ts'

const query = new URLSearchParams(location.search)
const form = document.querySelector<HTMLFormElement>('#report-form')!
const kind = form.elements.namedItem('tipo') as HTMLSelectElement
const place = form.elements.namedItem('luogo') as HTMLInputElement
const description = form.elements.namedItem('descrizione') as HTMLTextAreaElement
const source = form.elements.namedItem('fonte') as HTMLInputElement
const status = document.getElementById('report-status')!
const downloadButton = document.querySelector<HTMLButtonElement>('#download-report')!
const copyButton = document.querySelector<HTMLButtonElement>('#copy-report')!
const attachment = photoAttachment(updateControls)
let downloading = false
const viewSection = document.getElementById('report-view')!
const rawReference = query.get('riferimento')
const reference = rawReference && /^[a-z0-9_-]{1,140}$/.test(rawReference) ? rawReference : null
const walking = query.has('piedi')
let view = readView(query)
const proposedKind = query.get('tipo')
if ([...kind.options].some(option => option.value === proposedKind)) kind.value = proposedKind!
place.value = (query.get('luogo') ?? '').slice(0, place.maxLength)
function updateKind() {
  const photo = kind.value === 'foto'
  document.getElementById('report-heading')!.textContent = photo ? 'Proponi un riferimento fotografico' : 'Segnala un errore'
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

document.getElementById('remove-view')!.onclick = () => {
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
  downloadButton.disabled = copyButton.disabled = attachment.busy || downloading
}

function report() {
  if (attachment.busy || downloading) return null
  description.setCustomValidity(description.required && !description.value.trim() ? 'Descrivi cosa vuoi segnalare.' : '')
  place.setCustomValidity(place.required && !place.value.trim() ? 'Indica il luogo fotografato.' : '')
  source.setCustomValidity('')
  if (source.value.trim()) {
    try {
      if (!['http:', 'https:'].includes(new URL(source.value).protocol)) throw new Error()
    } catch {
      source.setCustomValidity('Usa un indirizzo web HTTP o HTTPS.')
    }
  }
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
  return { text: lines.join('\n') + '\n\n' + description.value.trim() + '\n', photo }
}

description.oninput = () => description.setCustomValidity('')
place.oninput = () => place.setCustomValidity('')
source.oninput = () => source.setCustomValidity('')
form.noValidate = true

async function photoArchive(text: string, contribution: PhotoContribution) {
  const { strToU8, zipSync } = await import('fflate')
  const { photo, keepOriginal } = contribution
  const files: Record<string, Uint8Array> = {
    'segnalazione.txt': strToU8(text),
    'foto-revisione.jpg': new Uint8Array(await photo.review.arrayBuffer()),
  }
  if (keepOriginal) files[originalName(photo)] = new Uint8Array(await photo.original.arrayBuffer())
  return new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' })
}

form.onsubmit = async event => {
  event.preventDefault()
  const data = report()
  if (!data) return
  downloading = true
  updateControls()
  try {
    status.textContent = 'Preparazione della scheda…'
    const blob = data.photo ? await photoArchive(data.text, data.photo) : new Blob([data.text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const download = document.createElement('a')
    download.href = url
    download.download = 'cosenza3d-segnalazione.' + (data.photo ? 'zip' : 'txt')
    document.body.append(download)
    download.click()
    download.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    status.textContent = 'Scheda pronta. Puoi condividere il file con chi lavora al progetto.'
  } catch {
    status.textContent = 'Impossibile scaricare la scheda. Puoi riprovare senza perdere i dati.'
  } finally {
    downloading = false
    updateControls()
  }
}
copyButton.onclick = async () => {
  const data = report()
  if (!data) return
  try {
    await navigator.clipboard.writeText(data.text)
    status.textContent = data.photo ? 'Testo copiato. Scarica la scheda ZIP per condividere anche la foto.' : 'Segnalazione copiata.'
  } catch {
    status.textContent = 'Copia non disponibile in questo browser. Puoi scaricare la scheda.'
  }
}
updateControls()
