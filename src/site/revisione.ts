import type { Session } from '@supabase/supabase-js'
import { gameHref, reportLabels, webLink, type ReportKind, type View } from './links.ts'
import { placeName, postContribution, RequestError, statuses } from './raccolta.ts'
import { modes, type Mode } from './serie.ts'

type State = 'ricevuto' | 'in_revisione' | 'approvato' | 'respinto'
type Item = {
  id: string; codice: string; tipo: ReportKind; stato: State; luogo: string | null; descrizione: string | null
  fonte: string | null; riferimento: string | null; modo: Mode | null; edificio: string | null; vista: View | null
  a_piedi: boolean; creato_il: string; credito: string | null; foto: string[]; usate: number
}
type Page = { contributi: Item[]; altri: boolean; archivio: { byte: number; limite: number } }
type ReviewSeries = { id: string; modo: string; edificio: string | null; misure: string | null; scatti?: string[] }
type ReviewFile = {
  nome: string; url: string
  metadati?: { serie: ReviewSeries; foto: Record<string, unknown> & { id: string; ordine: number } }
}
type Viewer = {
  element: HTMLElement; image: HTMLImageElement; counter: HTMLElement; status: HTMLElement
  previous: HTMLButtonElement; next: HTMLButtonElement; original: HTMLButtonElement; zip: HTMLButtonElement | null
  index: number; busy: boolean; url: string | null; lifetime: AbortController; loading: AbortController | null
}

const filters = {
  open: ['ricevuto', 'in_revisione'], all: ['ricevuto', 'in_revisione', 'approvato', 'respinto'],
} as const
const dateFormat = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeStyle: 'short' })
const sizeFormat = new Intl.NumberFormat('it-IT', { maximumSignificantDigits: 2 })
const gigabytes = (bytes: number) => sizeFormat.format(bytes / 1e9)

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text) element.textContent = text
  return element
}

function button(text: string, label: string, className = 'button secondary') {
  const element = node('button', className, text)
  element.type = 'button'
  element.setAttribute('aria-label', label)
  return element
}

function link(text: string, href: string, external = false) {
  const element = node('a', 'text-link', text)
  element.href = href
  if (external) {
    element.target = '_blank'
    element.rel = 'noopener noreferrer'
  }
  return element
}

const atlasHref = (reference: string) => './contribuisci.html?' + new URLSearchParams(
  reference.startsWith('settore-') ? { settore: reference.slice(8) } : { luogo: reference })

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

export function bindReview() {
  const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
  const panel = byId('review-panel')
  const toolbar = panel.querySelector<HTMLElement>('.review-toolbar')!
  const filterButtons = [...panel.querySelectorAll<HTMLButtonElement>('[data-filter]')]
  const refresh = byId<HTMLButtonElement>('review-refresh')
  const storage = byId('review-storage')
  const status = byId('review-status')
  const list = byId('review-list')
  const more = byId<HTMLButtonElement>('review-more')
  let session: Session | null = null
  let filter: keyof typeof filters = 'open'
  let scope = new AbortController()
  let listing: AbortController | null = null
  let last: string | undefined
  let opened: { closeViewer(): void } | null = null
  const shown = new Set<string>()
  const downloads = new Set<string>()

  const current = () => {
    if (!session) throw new Error('Accedi di nuovo per continuare.')
    return session
  }

  function showStatus(text: string, error = false) {
    status.textContent = text
    status.dataset.error = String(error)
  }

  function forget(url: string) {
    URL.revokeObjectURL(url)
    downloads.delete(url)
  }

  function save(blob: Blob, name: string) {
    const anchor = node('a')
    anchor.href = URL.createObjectURL(blob)
    anchor.download = name
    anchor.click()
    downloads.add(anchor.href)
    setTimeout(forget, 30_000, anchor.href)
  }

  function createCard(item: Item) {
    const photos = item.foto.length
    const element = node('li', 'review-card')
    const badge = node('span', 'review-badge')
    const head = node('div', 'review-head')
    const kind = item.modo ? modes[item.modo] : reportLabels[item.tipo]
    head.append(node('h3', '', placeName(item.luogo, item.edificio) ?? kind), badge)
    const count = photos ? `${photos} foto` + (item.usate ? ` (${item.usate} nel gioco)` : '') : null
    element.append(head,
      node('p', 'review-meta', [kind, count, dateFormat.format(new Date(item.creato_il))].filter(Boolean).join(' · ')),
      node('p', 'review-meta', [item.codice, item.credito && 'Credito: ' + item.credito].filter(Boolean).join(' · ')))
    if (item.descrizione) element.append(node('p', 'review-text', item.descrizione))
    const links = node('p', 'review-links')
    const source = item.fonte && webLink(item.fonte, 1000)
    if (item.vista) links.append(link('Vedi nel gioco', gameHref(item.vista, item.a_piedi)))
    if (item.riferimento) links.append(link('Vedi nell’atlante', atlasHref(item.riferimento)))
    if (source) links.append(link('Fonte', source, true))
    if (links.childElementCount) element.append(links)

    const toggle = button('Apri', 'Apri ' + item.codice, 'button primary')
    const stateButtons = {
      in_revisione: button('In revisione', 'In revisione ' + item.codice),
      approvato: button('Approva', 'Approva ' + item.codice),
      respinto: button('Respingi', 'Respingi ' + item.codice),
    }
    const actions = node('div', 'review-actions')
    const states = node('div', 'review-states')
    states.append(...Object.values(stateButtons))
    if (photos) actions.append(toggle)
    actions.append(states)
    const note = node('p', 'site-status')
    note.setAttribute('role', 'status')
    element.append(actions, note)
    let changing = false
    let viewer: Viewer | null = null

    function sync() {
      element.dataset.state = item.stato
      badge.textContent = statuses[item.stato]
      for (const [state, control] of Object.entries(stateButtons)) control.disabled = changing || item.stato === state
    }

    function say(text: string, error = false) {
      note.textContent = text
      note.dataset.error = String(error)
    }

    async function change(state: State) {
      if (changing || item.stato === state) return
      if (state === 'respinto' && !confirm(`Respingere il contributo ${item.codice}?`)) return
      changing = true
      say('')
      sync()
      const active = scope
      try {
        const result = await postContribution<{ stato: State }>({ id: item.id, stato: state }, current(), '/revisione/stato', active.signal)
        if (active.signal.aborted) return
        item.stato = result.stato
        say('Stato aggiornato: ' + statuses[item.stato] + '.')
        if (item.stato === 'approvato' || item.stato === 'respinto') closeViewer()
      } catch (error) {
        if (!active.signal.aborted) say((error as Error).message, true)
      } finally {
        changing = false
        if (!active.signal.aborted) sync()
      }
    }

    async function showPhoto(index: number) {
      const open = viewer
      if (!open) return
      open.loading?.abort()
      const loading = open.loading = new AbortController()
      const signal = AbortSignal.any([open.lifetime.signal, loading.signal])
      open.index = index
      open.image.setAttribute('aria-busy', 'true')
      open.counter.textContent = `Foto ${index + 1} di ${photos}`
      open.status.textContent = ''
      syncViewer()
      try {
        const { blob } = await load(item.foto[index], 'revisione', current(), signal)
        if (open.url) URL.revokeObjectURL(open.url)
        open.url = URL.createObjectURL(blob)
        open.image.src = open.url
        open.image.alt = `Foto ${index + 1} di ${photos}`
        open.image.removeAttribute('aria-busy')
      } catch (error) {
        if (signal.aborted) return
        open.image.removeAttribute('aria-busy')
        open.status.textContent = (error as Error).message
        open.status.dataset.error = 'true'
      }
    }

    function syncViewer() {
      if (!viewer) return
      viewer.previous.disabled = viewer.busy || viewer.index === 0
      viewer.next.disabled = viewer.busy || viewer.index === photos - 1
      viewer.original.disabled = viewer.busy
      if (viewer.zip) viewer.zip.disabled = viewer.busy
    }

    async function work(task: (signal: AbortSignal) => Promise<void>) {
      const open = viewer
      if (!open || open.busy) return
      open.busy = true
      open.status.dataset.error = 'false'
      syncViewer()
      try {
        await task(open.lifetime.signal)
      } catch (error) {
        if (!open.lifetime.signal.aborted) {
          open.status.textContent = (error as Error).message
          open.status.dataset.error = 'true'
        }
      } finally {
        open.busy = false
        syncViewer()
      }
    }

    async function downloadOriginal() {
      await work(async signal => {
        const open = viewer!
        open.status.textContent = 'Scarico l’originale…'
        const { file, blob } = await load(item.foto[open.index], 'originale', current(), signal)
        save(blob, file.nome)
        open.status.textContent = 'Originale scaricato. Può contenere coordinate: tienilo privato.'
      })
    }

    async function downloadSeries() {
      await work(async signal => {
        const open = viewer!
        const { id, modo, edificio, foto: scatti } = item
        open.status.textContent = `Scarico la foto 1 di ${scatti.length}…`
        const first = await load(scatti[0], 'revisione', current(), signal)
        const serie = first.file.metadati?.serie
        if (!modo || !serie) throw new Error('Questa scheda non è una serie.')
        const { zipSeries } = await import('./zip-serie.ts')
        await zipSeries([{ id, modo, edificio: edificio ?? undefined, misure: serie.misure ?? undefined, scatti }], async (shot, index) => {
          open.status.textContent = `Scarico la foto ${index + 1} di ${scatti.length}…`
          const { file, blob } = index === 0 ? first : await load(shot, 'revisione', current(), signal)
          const data = file.metadati
          if (data?.serie.id !== id || data.foto.id !== shot || data.foto.ordine !== index + 1) {
            throw new Error('La sequenza delle foto è cambiata. Ricarica la serie.')
          }
          const { ruolo, larghezza, altezza, scattata_il, istante, direzione, nord, inclinazione,
            latitudine, longitudine, gps_origine, gps_precisione } = data.foto
          return { blob, photo: { id: shot, ruolo, larghezza, altezza, scattata_il, istante, direzione,
            nord, inclinazione, latitudine, longitudine, gps_origine, gps_precisione } }
        }, signal)
        open.status.textContent = 'ZIP pronto. Contiene le copie JPEG e le coordinate: conservalo in un archivio privato.'
      })
    }

    function openViewer() {
      if (viewer) return
      opened?.closeViewer()
      opened = card
      const image = node('img')
      const figure = node('figure', 'review-photo')
      figure.append(image)
      const previous = button('‹ Indietro', 'Foto precedente')
      const next = button('Avanti ›', 'Foto successiva')
      const counter = node('span', 'review-counter')
      const nav = node('div', 'review-nav')
      nav.append(previous, counter, next)
      const original = button('Scarica originale', 'Scarica l’originale di questa foto')
      const zip = item.modo ? button('Scarica serie in ZIP', 'Scarica la serie in ZIP') : null
      const tools = node('div', 'review-tools')
      tools.append(original)
      if (zip) tools.append(zip)
      const text = node('p', 'site-status')
      text.setAttribute('role', 'status')
      const container = node('div', 'review-viewer')
      container.append(figure, nav, tools, text)
      container.tabIndex = -1
      viewer = { element: container, image, counter, status: text, previous, next, original, zip,
        index: 0, busy: false, url: null, lifetime: new AbortController(), loading: null }
      previous.onclick = () => void showPhoto(viewer!.index - 1)
      next.onclick = () => void showPhoto(viewer!.index + 1)
      original.onclick = () => void downloadOriginal()
      if (zip) zip.onclick = () => void downloadSeries()
      container.onkeydown = event => {
        if (event.key === 'ArrowLeft' && !previous.disabled) void showPhoto(viewer!.index - 1)
        if (event.key === 'ArrowRight' && !next.disabled) void showPhoto(viewer!.index + 1)
        if (event.key === 'Escape') closeViewer()
      }
      actions.before(container)
      toggle.textContent = 'Chiudi'
      toggle.setAttribute('aria-label', 'Chiudi ' + item.codice)
      element.dataset.open = ''
      element.scrollIntoView({ block: 'start' })
      void showPhoto(0)
    }

    function closeViewer() {
      if (!viewer) return
      viewer.lifetime.abort()
      if (viewer.url) URL.revokeObjectURL(viewer.url)
      viewer.element.remove()
      viewer = null
      if (opened === card) opened = null
      toggle.textContent = 'Apri'
      toggle.setAttribute('aria-label', 'Apri ' + item.codice)
      delete element.dataset.open
    }

    const card = { element, closeViewer }
    toggle.onclick = () => viewer ? closeViewer() : openViewer()
    for (const [state, control] of Object.entries(stateButtons)) control.onclick = () => void change(state as State)
    sync()
    return card
  }

  function showArchive({ byte, limite }: Page['archivio']) {
    const share = byte / limite
    storage.textContent = `Archivio: ${gigabytes(byte)} di ${gigabytes(limite)} GB` + (share >= 1 ? ' · pieno' : share > .8 ? ' · quasi pieno' : '')
    storage.dataset.warn = String(share > .8)
  }

  async function loadPage(next: boolean) {
    listing?.abort()
    const request = listing = new AbortController()
    const signal = AbortSignal.any([scope.signal, request.signal])
    refresh.disabled = more.disabled = true
    showStatus(next ? '' : 'Caricamento dei contributi…')
    try {
      const page = await postContribution<Page>({ stati: filters[filter], ...next && last ? { prima_di: last } : {} },
        current(), '/revisione/elenco', signal)
      if (signal.aborted) return
      for (const item of page.contributi) {
        if (shown.has(item.id)) continue
        shown.add(item.id)
        list.append(createCard(item).element)
      }
      last = page.contributi.at(-1)?.creato_il ?? last
      showArchive(page.archivio)
      more.hidden = !page.altri
      more.textContent = 'Carica altri'
      showStatus(list.childElementCount ? '' : filter === 'open' ? 'Niente da rivedere.' : 'Nessun contributo.')
    } catch (error) {
      if (signal.aborted) return
      if (error instanceof RequestError && error.status === 403) {
        toolbar.hidden = more.hidden = true
        showStatus('Questo account non è abilitato alla revisione.', true)
      } else {
        showStatus((error as Error).message, true)
        if (next) {
          more.hidden = false
          more.textContent = 'Riprova'
        }
      }
    } finally {
      if (listing === request) {
        listing = null
        refresh.disabled = more.disabled = false
      }
    }
  }

  function clear() {
    opened?.closeViewer()
    listing?.abort()
    listing = null
    last = undefined
    shown.clear()
    list.replaceChildren()
    more.hidden = true
    showStatus('')
  }

  function stop() {
    scope.abort()
    clear()
    for (const url of downloads) forget(url)
  }

  function start() {
    scope = new AbortController()
    toolbar.hidden = false
    storage.textContent = ''
    void loadPage(false)
  }

  for (const control of filterButtons) {
    control.onclick = () => {
      const next = control.dataset.filter as keyof typeof filters
      if (next === filter) return
      filter = next
      for (const other of filterButtons) other.setAttribute('aria-pressed', String(other === control))
      clear()
      void loadPage(false)
    }
  }
  refresh.onclick = () => {
    clear()
    void loadPage(false)
  }
  more.onclick = () => void loadPage(true)
  window.addEventListener('pagehide', stop)
  window.addEventListener('pageshow', event => {
    if (event.persisted && session) start()
  })

  return (next: Session | null) => {
    const changed = session?.user.id !== next?.user.id
    session = next
    if (!changed) return
    stop()
    panel.hidden = !next
    if (next) start()
  }
}
