import { existsSync, readFileSync } from 'node:fs'
import { city } from '../src/areas.ts'
import { catalogo, copertura } from './riferimenti.mjs'
import { griglia } from './settori.mjs'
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

function publicSource({ fonte, url, autore, licenza, data, tipoData, storica, kind }) {
  return { fonte, url, autore, licenza, data, tipoData, storica: !!storica, kind }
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

export function mappaFoto(snapshot = JSON.parse(readFileSync(coperturaRaccoltaFile, 'utf8'))) {
  // Streets where the site asks for photos, chosen in the Regia.
  const richieste = existsSync(new URL('richieste-foto.json', root)) ? vieSullaMappa(read('richieste-foto').vie) : []
  const { buildings, roads, rivers } = geometry()
  const catalog = catalogo()
  const coverage = coperturaPubblica(snapshot, catalog)
  const atlas = catalog.find(z => z.id === 'atlante')
  const zones = catalog.filter(zone => zone !== atlas)
  const entries = zones.flatMap(copertura)
  const labels = entries
    .filter(p => p.punto && /^(Piazza |Via |Corso |Viale |Largo |Stadio |Parco |Duomo|Chiesa )/.test(p.nome))
    .map(p => [p.nome.split(',')[0], ...p.punto])
  const places = entries.filter(p => p.punto || p.sagome.length).map(p => ({
    id: p.id, nome: p.nome, tipo: p.tipo, punto: p.punto ?? null, puntoIndicativo: !!p.puntoIndicativo,
    edifici: p.sagome, manca: manca(p), nota: p.sopralluogo, fotoApprovate: coverage[p.id] ?? 0,
    gioco: p.gioco, fonti: p.shots.map(publicSource),
  }))
  const sectors = griglia(entries).map(({ key, x, z, width, depth, ground, places }) => ({
    key, nome: atlas.luoghi[key].nome, x: round(x), z: round(z), width: round(width), depth: round(depth),
    visteDaTerra: ground.size,
    fotoApprovate: places.filter(p => !p.puntoIndicativo)
      .reduce((total, p) => total + (coverage[p.id] ?? 0), coverage['settore-' + key] ?? 0),
  }))
  const scatti = Object.fromEntries(zones.flatMap(zone => zone.foto.filter(p => p.scatto).map(p => [p.id, p.scatto.punto])))
  return { buildings: buildings.map(b => [b.id, outline(b), ...bounds([b]).map(round)]), roads, rivers, labels, places, sectors, richieste, scatti }
}
