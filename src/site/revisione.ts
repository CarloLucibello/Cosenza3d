import type { Session } from '@supabase/supabase-js'
import { postContribution } from './raccolta.ts'

export function bindPhotoReview() {
  const form = document.querySelector<HTMLFormElement>('#review-form')!
  const id = form.querySelector<HTMLInputElement>('#review-id')!
  const version = form.querySelector<HTMLSelectElement>('#review-version')!
  const submit = form.querySelector('button')!
  const status = form.querySelector<HTMLElement>('#review-status')!
  const preview = form.querySelector<HTMLElement>('#review-preview')!
  const image = preview.querySelector('img')!
  const download = form.querySelector<HTMLAnchorElement>('#review-download')!
  let session: Session | null = null
  let request: AbortController | null = null

  function showStatus(text: string, error = false) {
    status.textContent = text
    status.dataset.error = String(error)
  }

  function clearFile() {
    const url = download.getAttribute('href')
    if (url) URL.revokeObjectURL(url)
    download.removeAttribute('href')
    image.removeAttribute('src')
    download.hidden = preview.hidden = true
    showStatus('')
  }

  function reset() {
    request?.abort()
    request = null
    submit.disabled = id.disabled = version.disabled = false
    clearFile()
  }

  form.addEventListener('input', clearFile)
  window.addEventListener('pagehide', reset)
  form.onsubmit = async event => {
    event.preventDefault()
    if (!session || request) return
    const active = request = new AbortController()
    const versione = version.value
    clearFile()
    showStatus('Caricamento della foto…')
    submit.disabled = id.disabled = version.disabled = true
    try {
      const file = await postContribution<{ url: string; nome: string }>(
        { id: id.value.trim().toLowerCase(), versione }, session, '/revisione', active.signal,
      )
      const blob = await fetch(file.url, {
        cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
        signal: AbortSignal.any([active.signal, AbortSignal.timeout(60_000)]),
      }).then(response => response.ok ? response.blob() : null).catch(() => null)
      if (active.signal.aborted) return
      if (!blob) throw new Error('Impossibile leggere il file in archivio. Riprova.')
      const url = URL.createObjectURL(blob)
      download.href = url
      download.download = file.nome
      download.hidden = false
      if (versione === 'revisione') {
        image.src = url
        preview.hidden = false
      }
      showStatus('File pronto.')
    } catch (error) {
      if (!active.signal.aborted) showStatus((error as Error).message, true)
    } finally {
      if (request === active) {
        request = null
        submit.disabled = id.disabled = version.disabled = false
      }
    }
  }

  return (next: Session | null) => {
    if (session?.user.id !== next?.user.id) {
      reset()
      form.reset()
    }
    session = next
    form.hidden = !next
  }
}
