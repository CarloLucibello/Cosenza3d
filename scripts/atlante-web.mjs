import { existsSync, readFileSync } from 'node:fs'
import { city } from '../src/areas.ts'
import { catalogo, copertura } from './riferimenti.mjs'
import { griglia, settore } from './settori.mjs'
import { coperturaPubblica, coperturaRaccoltaFile } from './copertura-raccolta.mjs'

const root = new URL('../public/data/', import.meta.url)
const read = file => JSON.parse(readFileSync(new URL(file + '.json', root), 'utf8'))
const round = value => Math.round(value * 10) / 10
const path = (points, close = false) => 'M' + points.map(p => p.map(round).join(',')).join('L') + (close ? 'Z' : '')
const outline = b => [b.ring, ...(b.holes ?? [])].map(ring => path(ring, true)).join('')

function visible(points) {
  const left = city.x - city.width / 2, right = left + city.width
  const top = city.z - city.depth / 2, bottom = top + city.depth
  return points.some(p => p[0] >= left) && points.some(p => p[0] <= right)
    && points.some(p => p[1] >= top) && points.some(p => p[1] <= bottom)
}

function mapLines(lines) {
  return [...Map.groupBy(lines.filter(([points]) => visible(points)), ([, width]) => width)]
    .map(([width, entries]) => ({ width, path: entries.map(([points]) => path(points)).join('') }))
}

function bounds(shapes) {
  const points = shapes.flatMap(shape => shape.ring)
  if (!points.length) return null
  const xs = points.map(p => p[0]), zs = points.map(p => p[1])
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]
}

export function vieSullaMappa(nomi) {
  const vie = new Map(read('vie').map(v => [v.nome, v.tratti]))
  return nomi.filter(nome => vie.has(nome)).map(nome => {
    const tratti = vie.get(nome)
    return { nome, path: tratti.map(t => path(t)).join(''), bounds: bounds(tratti.map(ring => ({ ring }))).map(round) }
  })
}

function publicPhoto(p) {
  const { id, fonte, url, immagine, autore, licenza, data, tipoData, direzione, nota, storica } = p
  return { id, fonte, url, immagine, autore, licenza, data, tipoData, direzione, nota, storica: !!storica }
}

function geometry() {
  const west = read('ovest'), link = read('collegamento'), uptown = read('nord'), hillside = read('est'), suburb = read('rende')
  const buildings = [...read('buildings'), ...west.buildings, ...link.buildings, ...uptown.buildings, ...hillside.buildings, ...suburb.buildings]
    .filter(b => visible(b.ring))
  const networks = [read('network'), west.network, link.network, uptown.network, hillside.network, suburb.network]
  return {
    buildings,
    roads: mapLines(networks.flatMap(n => n.roads)),
    rivers: mapLines(networks.flatMap(n => n.rivers.map(r => [r.p, r.w]))),
  }
}

// A block needs a front and a corner view, any other place one of the two. A zone-level position proves nothing.
function manca({ tipo, views, puntoIndicativo }) {
  const [front, corner] = [views.frontale, views.scorcio].map(photos => photos.length > 0 && !puntoIndicativo)
  if (tipo === 'isolato') return front && corner ? null : front ? 'scorcio' : corner ? 'frontale' : 'entrambe'
  return front || corner ? null : 'entrambe'
}

export function mappaFoto() {
  // Streets where the site asks for photos, chosen in the Regia.
  const richieste = existsSync(new URL('richieste-foto.json', root)) ? vieSullaMappa(read('richieste-foto').vie) : []
  const { buildings, roads, rivers } = geometry()
  const catalog = catalogo()
  const atlas = catalog.find(z => z.id === 'atlante')
  const entries = catalog.filter(zone => zone !== atlas).flatMap(copertura)
  const labels = entries
    .filter(p => p.punto && /^(Piazza |Via |Corso |Viale |Largo |Stadio |Parco |Duomo|Chiesa )/.test(p.nome))
    .map(p => [p.nome.split(',')[0], ...p.punto])
  const places = entries.filter(p => p.punto || p.sagome.length).map(p => ({
    id: p.id, nome: p.nome, tipo: p.tipo, punto: p.punto ?? null, edifici: p.sagome, manca: manca(p), nota: p.sopralluogo,
  }))
  const sectors = griglia(entries).map(({ key, x, z, width, depth }) =>
    ({ key, nome: atlas.luoghi[key].nome, x: round(x), z: round(z), width: round(width), depth: round(depth) }))
  return { buildings: buildings.map(b => [b.id, outline(b), ...bounds([b]).map(round)]), roads, rivers, labels, places, sectors, richieste }
}

export function atlanteWeb(snapshot = JSON.parse(readFileSync(coperturaRaccoltaFile, 'utf8'))) {
  const catalog = catalogo()
  const coverage = coperturaPubblica(snapshot, catalog)
  const atlas = catalog.find(z => z.id === 'atlante')
  const zones = catalog.filter(z => z !== atlas)
  const { buildings, roads, rivers } = geometry()
  const byId = new Map(buildings.map(b => [b.id, b]))
  const byBase = Map.groupBy(buildings, b => b.id.split(':')[0])

  const entries = zones.flatMap(zone => copertura(zone).map(place => ({ ...place, zona: zone.zona })))
  const places = entries.map(place => {
    const { id, nome, tipo, punto, puntoIndicativo, gioco, sopralluogo, views, shots, sagome } = place
    const shapes = sagome.flatMap(code => code.includes(':') ? [byId.get(code)].filter(Boolean) : byBase.get(code) ?? [])
    const counts = Object.fromEntries(Object.entries(views).map(([kind, photos]) => [kind, photos.length]))
    return {
      id, nome, tipo, zona: place.zona, punto: punto ?? null, puntoIndicativo, gioco, sopralluogo,
      counts, shots: shots.map(p => ({ id: p.id, kind: p.kind })),
      outline: shapes.map(outline).join(''), bounds: bounds(shapes),
      fotoApprovate: coverage[id] ?? 0,
    }
  })
  const cameras = zones.flatMap(zone => zone.foto.filter(photo => photo.scatto).map(photo => ({
    id: photo.id,
    nome: Object.keys(photo.viste).map(key => zone.luoghi[key].nome).join(' · '),
    punto: photo.scatto.punto,
    azimut: photo.scatto.azimut ?? null,
  })))
  const bySector = Map.groupBy(cameras, camera => settore(camera.punto))
  const cells = griglia(entries).map(cell => {
    const l = atlas.luoghi[cell.key]
    return {
      key: cell.key, x: cell.x, z: cell.z, width: cell.width, depth: cell.depth,
      nome: l.nome, gioco: l.gioco, ground: cell.ground.size,
      places: cell.places.map(p => p.id), aerial: 'settore-' + cell.key,
      scatti: bySector.get(cell.key) ?? [],
      fotoApprovate: cell.places.filter(place => !place.puntoIndicativo)
        .reduce((total, place) => total + (coverage[place.id] ?? 0), coverage['settore-' + cell.key] ?? 0),
    }
  })
  return {
    city,
    checkedOn: catalog.map(z => z.verifica).sort().at(-1),
    cells,
    places,
    photos: Object.fromEntries(catalog.flatMap(z => z.foto).map(p => [p.id, publicPhoto(p)])),
    map: {
      buildings: buildings.map(outline).join(''),
      roads, rivers,
    },
  }
}
