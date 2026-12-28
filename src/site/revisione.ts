import type { Session } from '@supabase/supabase-js'
import { postContribution } from './raccolta.ts'

type ReviewSeries = { id: string; modo: string; edificio: string | null; misure: string | null; scatti?: string[] }
type ReviewFile = {
  nome: string; url: string
  metadati?: { serie: ReviewSeries; foto: Record<string, unknown> & { id: string; ordine: number } }
}

async function load(id: string, versione: string, session: Session, signal: AbortSignal) {
  const file = await postContribution<ReviewFile>({ id, versione }, session, '/revisione', signal)
  const blob = await fetch(file.url, {
    cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
  }).then(response => response.ok ? response.blob() : null).catch(() => null)
  signal.throwIfAborted()
  if (!blob) throw new Error('Impossibile leggere il file in archivio. Riprova.')
  return { file, blob }
}

export function bindPhotoReview() {
  const form = document.querySelector<HTMLFormElement>('#review-form')!
  const id = form.querySelector<HTMLInputElement>('#review-id')!
  const version = form.querySelector<HTMLSelectElement>('#review-version')!
  const submit = form.querySelector('button')!
  const status = form.querySelector<HTMLElement>('#review-status')!
  const preview = form.querySelector<HTMLElement>('#review-preview')!
  const image = preview.querySelector('img')!
  const download = form.querySelector<HTMLAnchorElement>('#review-download')!
  const archive = form.querySelector<HTMLButtonElement>('#review-series')!
  let series: ReviewSeries | undefined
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
    series = undefined
    download.hidden = preview.hidden = archive.hidden = true
    showStatus('')
  }

  function reset() {
    request?.abort()
    request = null
    submit.disabled = id.disabled = version.disabled = archive.disabled = false
    clearFile()
  }

  form.addEventListener('input', clearFile)
  window.addEventListener('pagehide', reset)
  async function run(task: (session: Session, signal: AbortSignal) => Promise<void>) {
    if (!session || request) return
    const active = request = new AbortController()
    submit.disabled = id.disabled = version.disabled = archive.disabled = true
    try {
      await task(session, active.signal)
    } catch (error) {
      if (!active.signal.aborted) showStatus((error as Error).message, true)
    } finally {
      if (request === active) {
        request = null
        submit.disabled = id.disabled = version.disabled = archive.disabled = false
      }
    }
  }
  form.onsubmit = event => {
    event.preventDefault()
    void run(async (user, signal) => {
      const versione = version.value
      clearFile()
      showStatus('Caricamento della foto…')
      const { file, blob } = await load(id.value.trim().toLowerCase(), versione, user, signal)
      const url = URL.createObjectURL(blob)
      download.href = url
      download.download = file.nome
      download.hidden = false
      if (versione === 'revisione') {
        image.src = url
        preview.hidden = false
        series = file.metadati?.serie
        archive.hidden = !series?.scatti?.length
      }
      showStatus(archive.hidden ? 'File pronto.' : 'Lo ZIP contiene le copie JPEG e le eventuali coordinate. Tienilo privato.')
    })
  }
  archive.onclick = () => void run(async (user, signal) => {
    if (!series?.scatti) return
    const { id, modo, edificio, misure, scatti } = series
    const { zipSeries } = await import('./zip-serie.ts')
    await zipSeries([{ id, modo, edificio: edificio ?? undefined, misure: misure ?? undefined, scatti }], async (shot, index) => {
      showStatus('Scarico la foto ' + (index + 1) + ' di ' + scatti.length + '…')
      const { file, blob } = await load(shot, 'revisione', user, signal)
      const data = file.metadati
      if (data?.serie.id !== id || data.foto.id !== shot || data.foto.ordine !== index + 1) {
        throw new Error('La sequenza delle foto è cambiata. Ricarica la serie.')
      }
      const { ruolo, larghezza, altezza, scattata_il, istante, direzione, nord, inclinazione,
        latitudine, longitudine, gps_origine, gps_precisione } = data.foto
      return { blob, photo: { id: shot, ruolo, larghezza, altezza, scattata_il, istante, direzione,
        nord, inclinazione, latitudine, longitudine, gps_origine, gps_precisione } }
    }, signal)
    showStatus('ZIP pronto. Conserva la serie in un archivio privato.')
  })

  return (next: Session | null) => {
    if (session?.user.id !== next?.user.id) {
      reset()
      form.reset()
    }
    session = next
    form.hidden = !next
  }
}
