import type { Area } from '../areas.ts'
import { gameHref, photoHref, reportHref, type View } from './links.ts'

type Kind = 'frontale' | 'scorcio' | 'alto' | 'dettaglio'
type Photo = {
  id: string, fonte: string, url: string, immagine: string, autore: string | null, licenza: string | null,
  data: string | null, tipoData: string, direzione: string, nota: string, storica: boolean
}
type Place = {
  id: string, nome: string, tipo: 'isolato' | 'luogo', zona: string, punto: [number, number] | null, puntoIndicativo?: boolean,
  gioco: View | null, sopralluogo: string, outline: string, bounds: [number, number, number, number] | null, counts: Record<Kind, number>,
  shots: { id: string, kind: Kind }[], fotoApprovate?: number
}
type ShotPoint = { id: string, nome: string, punto: [number, number], azimut: number | null }
type Cell = Area & { key: string, nome: string, gioco: View, ground: number, places: string[], aerial: string, scatti?: ShotPoint[], fotoApprovate?: number }
type MapLine = { width: number, path: string }
type Atlas = {
  city: Area, checkedOn: string, cells: Cell[], places: Place[], photos: Record<string, Photo>,
  map: { buildings: string, roads: MapLine[], rivers: MapLine[] }
}

const kinds: Record<Kind, string> = { frontale: 'Frontale', scorcio: 'Scorcio', alto: 'Dall’alto', dettaglio: 'Dettaglio' }
const dateKinds: Record<string, string> = { scatto: 'scatto', pubblicazione: 'pubblicazione', caricamento: 'caricamento', intervento: 'intervento' }
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const formatNumber = new Intl.NumberFormat('it-IT')
const repository = import.meta.env.VITE_REPOSITORY_URL
if (repository?.startsWith('https://github.com/')) {
  const source = el<HTMLAnchorElement>('repository-link')
  source.href = repository
  source.hidden = false
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const element = document.createElement(tag)
  element.textContent = text
  if (className) element.className = className
  return element
}
function anchor(text: string, href: string, className = 'text-link', external = false) {
  const a = node('a', text, className)
  a.href = href
  if (external) {
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
  }
  return a
}
function button(text: string, callback: () => void, className = '') {
  const b = node('button', text, className)
  b.type = 'button'
  b.onclick = callback
  return b
}
function svgPath(parent: SVGElement, d: string, attributes: Record<string, string | number>) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', d)
  for (const [name, value] of Object.entries(attributes)) path.setAttribute(name, String(value))
  parent.append(path)
  return path
}

function coverage(place: Place) {
  return Number(place.counts.frontale > 0) + Number(place.counts.scorcio > 0)
}
function needsPhoto(place: Place) {
  return !!place.puntoIndicativo || coverage(place) < (place.tipo === 'isolato' ? 2 : 1)
}
function status(place: Place) {
  if (!place.punto) return 'Posizione da verificare'
  if (place.puntoIndicativo) return 'Posizione di zona'
  if (place.tipo === 'luogo') return coverage(place) ? 'Riferimenti da terra' : 'Da fotografare da terra'
  if (coverage(place) === 2) return 'Frontale e scorcio presenti'
  if (coverage(place) === 0) return 'Servono frontale e scorcio'
  return place.counts.frontale ? 'Manca uno scorcio' : 'Manca una frontale'
}

function collectedPhotos(count: number) {
  return count === 1 ? '1 foto approvata dalla raccolta' : count + ' foto approvate dalla raccolta'
}

function start(data: Atlas) {
  const places = new Map(data.places.map(place => [place.id, place]))
  const sectors = new Map(data.cells.map(cell => [cell.key, cell]))
  const placeCell = new Map(data.cells.flatMap(cell => cell.places.map(id => [id, cell] as const)))
  const shots = (entry?: Cell) => entry?.scatti ?? []
  const shotById = new Map(data.cells.flatMap(entry => shots(entry).map(shot => [shot.id, { shot, entry }] as const)))
  const cellsWithoutPhotos = data.cells.filter(cell => cell.ground === 0)
  const blocks = data.places.filter(place => place.tipo === 'isolato')
  const getPlaces = (cell: Cell) => cell.places.map(id => places.get(id)!)
  const missing = (cell: Cell) => getPlaces(cell).filter(place => place.tipo === 'isolato' && needsPhoto(place)).length
  const priority = (cell: Cell) => cell.ground === 0 || getPlaces(cell).some(needsPhoto)
  const toLocate = data.places.filter(place => !place.punto || place.puntoIndicativo)
  const panel = el('atlas-panel')
  const frame = el('map-frame')
  const drawing = document.getElementById('map-drawing') as unknown as SVGSVGElement
  const blockLayer = document.getElementById('block-layer') as unknown as SVGGElement
  const sectorLayer = el('map-sectors')
  const pinLayer = el('map-pins')
  const shotLayer = el('map-shot-pins')
  const selector = el<HTMLSelectElement>('sector-select')
  const filter = el<HTMLInputElement>('missing-only')
  const showShots = el<HTMLInputElement>('show-shots')
  let cell: Cell | undefined
  let selected: Place | undefined
  let selectedShot: ShotPoint | undefined

  const stats = [
    [Object.keys(data.photos).length, 'Riferimenti fotografici'],
    [cellsWithoutPhotos.length + ' / ' + data.cells.length, 'Settori senza frontali né scorci'],
    [blocks.filter(needsPhoto).length + ' / ' + blocks.length, 'Isolati censiti da completare'],
  ] as const
  for (const [count, label] of stats) {
    const stat = node('div', '', 'atlas-stat')
    stat.append(node('strong', typeof count === 'number' ? formatNumber.format(count) : count), node('span', label))
    el('atlas-stats').append(stat)
  }

  const water = document.getElementById('water-layer') as unknown as SVGGElement
  const buildings = document.getElementById('building-layer') as unknown as SVGGElement
  const roads = document.getElementById('road-layer') as unknown as SVGGElement
  for (const line of data.map.rivers) svgPath(water, line.path, { stroke: '#92bfcc', 'stroke-width': line.width, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
  svgPath(buildings, data.map.buildings, { fill: '#bcc5bf', 'fill-rule': 'evenodd' })
  for (const line of data.map.roads) svgPath(roads, line.path, { stroke: '#fffaf1', 'stroke-width': line.width, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })

  for (const entry of data.cells) selector.add(new Option(entry.nome, entry.key))
  for (const entry of data.cells) {
    const tile = button('', () => chooseSector(entry), 'sector')
    tile.dataset.sector = entry.key
    tile.dataset.level = entry.ground === 0 ? 'zero' : entry.ground < 5 ? 'few' : 'many'
    tile.append(node('span', entry.key.toUpperCase()), node('strong', String(entry.ground)))
    tile.setAttribute('aria-label', entry.nome + ', ' + entry.ground + ' foto da terra' + (missing(entry) ? ', ' + missing(entry) + ' isolati da completare' : ''))
    tile.title = entry.nome
    const share = (from: number, size: number, start: number, whole: number) => [(from - size / 2 - start + whole / 2) / whole * 100 + '%', size / whole * 100 + '%']
    ;[tile.style.left, tile.style.width] = share(entry.x, entry.width, data.city.x, data.city.width)
    ;[tile.style.top, tile.style.height] = share(entry.z, entry.depth, data.city.z, data.city.depth)
    sectorLayer.append(tile)
  }

  function legend(detail: boolean) {
    const entries = detail
      ? [['zero', 'Mancano entrambe'], ['one', 'Manca una vista'], ['both', 'Frontale e scorcio'], ['other', 'Edifici da censire'], ['place', 'Luoghi fotografati']]
      : [['zero', '0 foto'], ['few', '1–4 foto'], ['many', '5 o più foto']]
    if (showShots.checked) {
      entries.push(['shot', detail ? 'Punto di scatto' : 'Settori con punti di scatto'])
      if (detail) entries.push(['shot-direction', 'Direzione di ripresa'])
    }
    el('map-legend').replaceChildren(...entries.map(([key, label]) => {
      const item = node('span')
      const symbol = node('i', key === 'shot-direction' ? '↑' : '', 'legend-symbol ' + key)
      symbol.setAttribute('aria-hidden', 'true')
      item.append(symbol, document.createTextNode(label))
      return item
    }))
    el('map-description').textContent = detail
      ? 'Le sagome colorate riguardano gli isolati già censiti. I punti dei luoghi indicano i soggetti delle foto.'
      : 'Foto frontali e di scorcio, conteggiate una volta per settore. Foto storiche, dettagli e viste dall’alto sono consultabili a parte. Seleziona un riquadro per ingrandirlo.'
  }

  function visiblePlaces() {
    return cell ? getPlaces(cell).filter(p => !filter.checked || needsPhoto(p)) : []
  }

  function detailArea(entry: Cell): Area {
    let left = entry.x - entry.width / 2, right = left + entry.width
    let top = entry.z - entry.depth / 2, bottom = top + entry.depth
    for (const place of getPlaces(entry)) {
      if (!place.bounds) continue
      left = Math.min(left, place.bounds[0])
      top = Math.min(top, place.bounds[1])
      right = Math.max(right, place.bounds[2])
      bottom = Math.max(bottom, place.bounds[3])
    }
    const margin = 35
    return { x: (left + right) / 2, z: (top + bottom) / 2, width: right - left + 2 * margin, depth: bottom - top + 2 * margin }
  }

  function renderMap() {
    const area = cell ? detailArea(cell) : data.city
    const left = area.x - area.width / 2, top = area.z - area.depth / 2
    function position(mark: HTMLElement, [x, z]: [number, number]) {
      mark.style.left = (x - left) / area.width * 100 + '%'
      mark.style.top = (z - top) / area.depth * 100 + '%'
    }
    drawing.setAttribute('viewBox', [left, top, area.width, area.depth].join(' '))
    const ratio = area.width / area.depth
    frame.style.aspectRatio = String(ratio)
    frame.style.setProperty('--map-ratio', String(ratio))
    sectorLayer.hidden = !!cell
    pinLayer.hidden = !cell
    shotLayer.hidden = !cell || !showShots.checked
    frame.classList.toggle('detail-map', !!cell)
    selector.value = cell?.key ?? ''
    for (const option of selector.options) {
      const entry = sectors.get(option.value)
      option.disabled = !!entry && filter.checked && !priority(entry) && entry !== cell
    }
    for (const tile of sectorLayer.querySelectorAll<HTMLButtonElement>('button')) {
      const entry = sectors.get(tile.dataset.sector!)!
      const excluded = filter.checked && !priority(entry)
      tile.disabled = excluded
      tile.classList.toggle('filtered', excluded)
      const count = shots(entry).length
      const hasShots = showShots.checked && !excluded && count > 0
      tile.classList.toggle('has-shots', hasShots)
      if (hasShots) tile.setAttribute('aria-description', count === 1 ? '1 punto di scatto' : count + ' punti di scatto')
      else tile.removeAttribute('aria-description')
    }
    blockLayer.replaceChildren()
    pinLayer.replaceChildren()
    shotLayer.replaceChildren()
    if (cell) {
      const { x, z, width, depth } = cell
      const l = x - width / 2, t = z - depth / 2
      svgPath(blockLayer, 'M' + l + ',' + t + 'h' + width + 'v' + depth + 'h' + -width + 'Z', {
        fill: 'none', stroke: '#62786c', 'stroke-width': 1, 'stroke-dasharray': '5 4', 'vector-effect': 'non-scaling-stroke',
      })
      for (const place of blocks) {
        if (filter.checked && !needsPhoto(place)) continue
        const path = svgPath(blockLayer, place.outline, {
          class: 'block-shape coverage-' + coverage(place) + (place === selected ? ' selected-shape' : ''),
          'fill-rule': 'evenodd', 'vector-effect': 'non-scaling-stroke',
        })
        path.addEventListener('click', () => choosePlace(place, true))
      }
      if (selected?.tipo === 'luogo' && selected.outline) svgPath(blockLayer, selected.outline, {
        class: 'selected-place-shape', 'fill-rule': 'evenodd', 'vector-effect': 'non-scaling-stroke',
      })
      for (const place of visiblePlaces()) {
        if (!place.punto) continue
        const mark = button('', () => choosePlace(place, true), 'map-pin')
        mark.classList.add(place.tipo === 'isolato' ? 'coverage-' + coverage(place) : 'location-pin')
        mark.dataset.place = place.id
        mark.setAttribute('aria-label', place.nome + ' · ' + status(place))
        mark.setAttribute('aria-pressed', String(place === selected))
        mark.title = place.nome
        position(mark, place.punto)
        mark.append(node('span', place.tipo === 'isolato' ? String(coverage(place)) : '•'))
        pinLayer.append(mark)
      }
    }
    if (!shotLayer.hidden) {
      for (const shot of shots(cell)) {
        const mark = button('', () => chooseShot(shot), 'map-pin shot-pin')
        mark.dataset.shot = shot.id
        mark.setAttribute('aria-label', 'Punto di scatto · ' + shot.nome)
        mark.setAttribute('aria-pressed', String(shot === selectedShot))
        mark.title = shot.nome
        position(mark, shot.punto)
        const symbol = node('span')
        const direction = node('i', shot.azimut === null ? '•' : '↑')
        if (shot.azimut !== null) direction.style.rotate = shot.azimut + 'deg'
        symbol.append(direction)
        mark.append(symbol)
        shotLayer.append(mark)
      }
    }
    const scale = cell ? 100 : 500
    el('map-scale').style.width = scale / area.width * 100 + '%'
    el('map-scale').textContent = scale + ' m'
    legend(!!cell)
  }

  function placeList(list: Place[]) {
    const container = node('div', '', 'subject-list')
    const sorted = [...list].sort((a, b) => Number(needsPhoto(b)) - Number(needsPhoto(a)) || a.nome.localeCompare(b.nome, 'it'))
    for (const place of sorted) {
      const item = button('', () => choosePlace(place, true), 'subject')
      item.dataset.subject = place.id
      item.setAttribute('aria-pressed', String(place === selected))
      const name = node('span', '', 'subject-name')
      name.append(node('strong', place.nome), node('small', status(place)))
      const marker = node('i', '', 'subject-symbol ' + (place.tipo === 'isolato' ? 'coverage-' + coverage(place) : 'location-pin'))
      marker.setAttribute('aria-hidden', 'true')
      item.append(marker, name, node('span', String(place.shots.length), 'subject-count'))
      container.append(item)
    }
    return container
  }

  function photoRow(photo: Photo, kind?: Kind) {
    const row = node('article', '', 'photo-reference')
    row.append(anchor((kind ? kinds[kind] + ' · ' : '') + photo.fonte + ' ↗', photo.url, 'reference-title', true))
    const attribution = [
      photo.autore ?? 'Autore ignoto',
      photo.data ? (dateKinds[photo.tipoData] ?? photo.tipoData) + ' ' + photo.data : 'Data ignota',
      photo.licenza ?? 'Licenza da verificare',
    ]
    row.append(node('small', attribution.join(' · ')))
    row.append(node('p', photo.direzione), node('p', photo.nota, 'muted'))
    row.append(anchor('Apri immagine ↗', photo.immagine, 'quiet-link', true))
    if (kind && shotById.has(photo.id)) row.append(anchor('Punto di scatto →', '?scatto=' + photo.id + '#mappa', 'quiet-link'))
    return row
  }

  function shotDetail(shot: ShotPoint) {
    const detail = node('div', '', 'place-detail')
    detail.id = 'shot-detail'
    detail.tabIndex = -1
    detail.append(node('p', 'Punto di scatto', 'eyebrow muted'), node('h3', shot.nome))
    if (shot.azimut !== null) detail.append(node('p', 'Direzione indicativa · ' + formatNumber.format(shot.azimut) + '° dal nord', 'coverage-label'))
    detail.append(photoRow(data.photos[shot.id]))
    return detail
  }

  function shotList(list: ShotPoint[]) {
    const container = node('div', '', 'subject-list')
    for (const shot of list) {
      const item = button('', () => chooseShot(shot), 'subject')
      item.setAttribute('aria-pressed', String(shot === selectedShot))
      const name = node('span', '', 'subject-name')
      name.append(node('strong', shot.nome), node('small', data.photos[shot.id].direzione))
      item.append(node('i', '', 'subject-symbol shot'), name)
      container.append(item)
    }
    return container
  }

  function placeDetail(place: Place) {
    const detail = node('div', '', 'place-detail')
    detail.id = 'place-detail'
    detail.append(node('p', place.zona, 'eyebrow muted'), node('h3', place.nome), node('p', status(place), 'coverage-label ' + (place.tipo === 'isolato' ? 'coverage-' + coverage(place) : 'location-pin')))
    if (place.fotoApprovate) detail.append(node('p', collectedPhotos(place.fotoApprovate), 'muted'))
    const counts = node('div', '', 'view-counts')
    for (const kind of Object.keys(kinds) as Kind[]) {
      const item = node('div')
      item.append(node('strong', String(place.counts[kind])), node('span', kinds[kind]))
      counts.append(item)
    }
    detail.append(counts, node('h4', 'Sul posto'), node('p', place.sopralluogo))
    const actions = node('div', '', 'actions')
    actions.append(anchor('Fotografa qui →', photoHref({ reference: place.id }), 'button primary'))
    if (place.gioco) actions.append(anchor('Vedi nel gioco ↗', gameHref(place.gioco), 'button secondary'))
    actions.append(anchor('Segnala un errore', reportHref({ name: place.nome, reference: place.id, view: place.gioco }), 'quiet-link'))
    detail.append(actions)
    const current = place.shots.filter(ref => !data.photos[ref.id].storica)
    const historical = place.shots.filter(ref => data.photos[ref.id].storica)
    for (const kind of Object.keys(kinds) as Kind[]) {
      const entries = current.filter(ref => ref.kind === kind)
      if (!entries.length) continue
      const group = node('details', '', 'photo-group')
      group.open = kind === 'frontale' || (!place.counts.frontale && kind === 'scorcio')
      group.append(node('summary', kinds[kind] + ' (' + entries.length + ')'))
      for (const ref of entries) group.append(photoRow(data.photos[ref.id], ref.kind))
      detail.append(group)
    }
    if (historical.length) {
      const group = node('details', '', 'photo-group')
      group.append(node('summary', 'Foto storiche (' + historical.length + ')'))
      for (const ref of historical) group.append(photoRow(data.photos[ref.id], ref.kind))
      detail.append(group)
    }
    return detail
  }

  function renderPanel() {
    panel.replaceChildren()
    if (cell) {
      panel.append(button('← Tutta la città', () => chooseSector(), 'text-link'))
      panel.append(node('h2', cell.nome), node('p', cell.ground + ' foto da terra · ' + getPlaces(cell).length + ' luoghi nel catalogo', 'muted'))
      if (cell.fotoApprovate) panel.append(node('p', collectedPhotos(cell.fotoApprovate), 'muted'))
      if (missing(cell)) panel.append(node('p', missing(cell) + ' isolati censiti da completare', 'panel-alert'))
      if (selected) panel.append(placeDetail(selected))
      if (showShots.checked) {
        if (selectedShot) panel.append(shotDetail(selectedShot))
        const points = shots(cell)
        panel.append(node('h3', 'Punti di scatto nel settore'))
        panel.append(points.length ? shotList(points) : node('p', 'Nessun punto di scatto documentato in questo settore.'))
      }
      const actions = node('div', '', 'actions')
      actions.append(anchor('Vedi dall’alto nel gioco ↗', gameHref(cell.gioco), 'text-link'))
      actions.append(anchor('Foto aerea ↗', data.photos[cell.aerial].immagine, 'text-link', true))
      panel.append(actions)
      const aerial = data.photos[cell.aerial]
      const credit = node('p', '', 'map-credit')
      credit.append(document.createTextNode((aerial.autore ?? aerial.fonte) + ' · ' + (aerial.data ?? 'Data ignota') + ' · '), anchor('Metadati della vista aerea ↗', aerial.url, '', true))
      panel.append(credit)
      const list = visiblePlaces()
      panel.append(node('h3', 'Luoghi del settore'))
      if (list.length) panel.append(placeList(list))
      else panel.append(node('p', cell.places.length ? 'Nessun luogo corrisponde al filtro.' : 'Cerchiamo riferimenti da terra per questo settore. Puoi indicare una via o un edificio da documentare.'))
      panel.append(anchor('Fotografa in questo settore →', photoHref({ reference: 'settore-' + cell.key }), 'button secondary'))
    } else if (selected) {
      panel.append(button('← Tutta la città', () => chooseSector(), 'text-link'), placeDetail(selected))
    } else {
      panel.append(node('h2', 'Dove puoi aiutarci'), node('p', 'Scegli un settore sulla mappa. Nei riquadri con zero foto cerchiamo riferimenti da terra. Per gli isolati già censiti servono una frontale e uno scorcio.'))
      panel.append(node('h3', 'Isolati da completare'))
      const candidates = data.cells.filter(entry => missing(entry) > 0)
        .sort((a, b) => missing(b) - missing(a) || a.ground - b.ground)
      const priorities = node('div', '', 'subject-list')
      for (const entry of candidates) {
        const item = button('', () => chooseSector(entry), 'subject')
        const name = node('span', '', 'subject-name')
        name.append(node('strong', entry.nome), node('small', entry.ground + ' foto da terra'))
        item.append(name, node('span', String(missing(entry)), 'priority-count'), node('span', '→'))
        priorities.append(item)
      }
      panel.append(priorities)
      panel.append(anchor('Hai una zona in mente? →', photoHref(), 'text-link'))
      panel.append(node('p', 'Mappa aggiornata al ' + data.checkedOn.split('-').reverse().join('/') + '.', 'map-credit'))
    }
  }

  function refresh(updateUrl = true) {
    if (filter.checked && selected && !needsPhoto(selected)) selected = undefined
    renderMap()
    renderPanel()
    el('unlocated-places').replaceChildren(placeList(toLocate))
    if (updateUrl) {
      const query = new URLSearchParams(location.search)
      if (cell) query.set('settore', cell.key)
      else query.delete('settore')
      if (selected) query.set('luogo', selected.id)
      else query.delete('luogo')
      if (showShots.checked) query.set('scatti', '')
      else query.delete('scatti')
      if (selectedShot) query.set('scatto', selectedShot.id)
      else query.delete('scatto')
      history.replaceState(null, '', location.pathname + (query.size ? '?' + query.toString() : '') + location.hash)
    }
  }

  function chooseSector(entry?: Cell) {
    cell = entry
    selected = undefined
    selectedShot = undefined
    refresh()
  }
  function choosePlace(place: Place, reveal = false) {
    if (filter.checked && !needsPhoto(place)) filter.checked = false
    selected = place
    selectedShot = undefined
    cell = placeCell.get(place.id)
    refresh()
    if (reveal && matchMedia('(max-width: 850px)').matches) el('place-detail').scrollIntoView({ block: 'start' })
  }
  function chooseShot(shot: ShotPoint) {
    selected = undefined
    selectedShot = shot
    refresh()
    const detail = el('shot-detail')
    detail.focus({ preventScroll: true })
    if (matchMedia('(max-width: 850px)').matches) detail.scrollIntoView({ block: 'start' })
  }
  selector.onchange = () => chooseSector(sectors.get(selector.value))
  filter.onchange = () => refresh()
  showShots.onchange = () => {
    if (!showShots.checked) selectedShot = undefined
    refresh()
  }
  el('unlocated-count').textContent = '(' + toLocate.length + ' luoghi)'

  const query = new URLSearchParams(location.search)
  const point = shotById.get(query.get('scatto') ?? '')
  if (point) {
    cell = point.entry
    selectedShot = point.shot
  } else {
    selected = places.get(query.get('luogo') ?? '')
    cell = selected ? placeCell.get(selected.id) : sectors.get(query.get('settore') ?? '')
  }
  showShots.checked = !!point || query.has('scatti')
  el('atlas-loading').hidden = true
  el('atlas-app').hidden = false
  refresh(false)
  if (location.hash === '#mappa' || ((cell || selected) && !scrollY)) el('mappa').scrollIntoView()
  document.body.dataset.atlasReady = 'true'
}

async function load() {
  const response = await fetch(import.meta.env.BASE_URL + 'data/atlante-web.json')
  if (!response.ok) throw new Error('Dati dell’atlante mancanti')
  start(await response.json() as Atlas)
}

load().catch(error => {
  console.error(error)
  el('atlas-app').hidden = true
  el('atlas-loading').hidden = false
  el('atlas-loading').replaceChildren(node('p', 'Non è stato possibile caricare la mappa fotografica.'), button('Riprova', () => location.reload(), 'button secondary'))
})
