import { gameHref, publicViewHref, readView } from './links.ts'

const query = new URLSearchParams(location.search)
const form = document.querySelector<HTMLFormElement>('#report-form')!
const kind = form.elements.namedItem('tipo') as HTMLSelectElement
const place = form.elements.namedItem('luogo') as HTMLInputElement
const description = form.elements.namedItem('descrizione') as HTMLTextAreaElement
const source = form.elements.namedItem('fonte') as HTMLInputElement
const status = document.getElementById('report-status')!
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
    ? 'Indica cosa puoi fotografare o condividi un riferimento al luogo nel catalogo.'
    : 'Indica cosa possiamo migliorare. Basta una descrizione del luogo e del particolare che hai notato.'
  description.placeholder = photo ? 'Indica cosa puoi fotografare o quali riferimenti hai per questo luogo.' : 'Descrivi cosa andrebbe corretto o migliorato.'
}
kind.onchange = updateKind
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

function reportText() {
  description.setCustomValidity(description.value.trim() ? '' : 'Descrivi cosa vuoi segnalare.')
  source.setCustomValidity('')
  if (source.value.trim()) {
    try {
      if (!['http:', 'https:'].includes(new URL(source.value).protocol)) throw new Error()
    } catch {
      source.setCustomValidity('Usa un indirizzo web HTTP o HTTPS.')
    }
  }
  if (!form.reportValidity()) return null
  const lines = [
    'Cosenza3d — ' + kind.selectedOptions[0].textContent,
    place.value.trim() ? 'Luogo: ' + place.value.trim() : '',
    reference ? 'Riferimento: ' + reference : '',
    view ? 'Vista nel gioco: ' + publicViewHref(view, walking) : '',
    source.value.trim() ? 'Fonte: ' + source.value.trim() : '',
  ].filter(Boolean)
  return lines.join('\n') + '\n\n' + description.value.trim() + '\n'
}

description.oninput = () => description.setCustomValidity('')
source.oninput = () => source.setCustomValidity('')
form.onsubmit = event => {
  event.preventDefault()
  const report = reportText()
  if (!report) return
  const url = URL.createObjectURL(new Blob([report], { type: 'text/plain;charset=utf-8' }))
  const download = document.createElement('a')
  download.href = url
  download.download = 'cosenza3d-segnalazione.txt'
  document.body.append(download)
  download.click()
  download.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
  status.textContent = 'Scheda pronta. Puoi condividere il file con chi lavora al progetto.'
}
document.getElementById('copy-report')!.onclick = async () => {
  const report = reportText()
  if (!report) return
  try {
    await navigator.clipboard.writeText(report)
    status.textContent = 'Segnalazione copiata.'
  } catch {
    status.textContent = 'Copia non disponibile in questo browser. Puoi scaricare la scheda.'
  }
}
for (const control of form.querySelectorAll<HTMLButtonElement>('button')) control.disabled = false
