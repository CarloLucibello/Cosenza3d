import type { View } from './site/links.ts'
import { collectionEnabled, postContribution } from './site/raccolta.ts'

const jpegPrefix = 'data:image/jpeg;base64,'

export function captureFrame(source: HTMLCanvasElement) {
  const image = document.createElement('canvas'), context = image.getContext('2d', { alpha: false })
  if (!context) return null
  for (const [side, quality] of [[1280, .85], [900, .75], [640, .65]]) {
    const scale = Math.min(1, side / Math.max(source.width, source.height))
    image.width = Math.max(1, Math.round(source.width * scale))
    image.height = Math.max(1, Math.round(source.height * scale))
    context.drawImage(source, 0, 0, image.width, image.height)
    const data = image.toDataURL('image/jpeg', quality)
    if (data.startsWith(jpegPrefix) && data.length <= jpegPrefix.length + 320_000) return data
  }
  return null
}

type ViewDetails = { vista: View, a_piedi: boolean, luogo: string }

export function showReport(body: HTMLElement, view: ViewDetails, capture: string | null, busy: (sending: boolean) => void) {
  const template = document.querySelector<HTMLTemplateElement>('#report-template')!
  const form = template.content.querySelector('form')!.cloneNode(true) as HTMLFormElement
  const preview = form.querySelector('figure')!, description = form.querySelector('textarea')!
  const submit = form.querySelector('button')!, status = form.querySelector('#report-status')!
  if (capture) {
    preview.querySelector('img')!.src = capture
    preview.hidden = false
  } else form.querySelector<HTMLElement>('#report-preview-status')!.hidden = false

  let submission: { id: string, descrizione: string } | undefined
  description.oninput = () => description.setCustomValidity('')
  submit.disabled = !collectionEnabled
  if (!collectionEnabled) status.textContent = 'L’invio è disponibile nella versione online del gioco.'
  form.onsubmit = async event => {
    event.preventDefault()
    if (submit.disabled) return
    const text = description.value.trim()
    if (!text) {
      description.setCustomValidity('Descrivi il problema.')
      description.reportValidity()
      return
    }
    submit.disabled = description.readOnly = true
    busy(true)
    status.textContent = 'Invio della segnalazione…'
    try {
      if (submission?.descrizione !== text) submission = { id: crypto.randomUUID(), descrizione: text }
      const fields = { ...submission, ...view }
      const { codice } = capture ? await postContribution<{ codice: string }>({ ...fields, jpeg: capture.slice(jpegPrefix.length) }, null, '/segnalazione')
        : await postContribution<{ codice: string }>({ ...fields, tipo: 'tecnico' }, null)
      status.textContent = 'Segnalazione ricevuta · ' + codice
      submit.hidden = true
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : 'Invio non riuscito. Riprova tra poco.'
      submit.disabled = description.readOnly = false
    } finally {
      busy(false)
    }
  }
  body.append(form)
}
