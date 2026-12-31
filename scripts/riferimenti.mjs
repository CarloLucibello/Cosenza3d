import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { city, contains } from '../src/areas.ts'
import { indicizza, sagoma } from '../src/edifici.ts'
import { partiCitta, registro } from './registro.mjs'
import { atlante, griglia, griglie, settore } from './settori.mjs'
import { coperturaPubblica, coperturaRaccoltaFile } from './copertura-raccolta.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const directory = resolve(root, 'docs/riferimenti')
const cache = resolve(root, '.cache/riferimenti')
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const kinds = ['frontale', 'scorcio', 'alto', 'dettaglio']
const streetView = new Set([
  // Via Misasi: probabili fotogrammi di un panorama stradale.
  '2e1d6317c3af5dc9e40d2038e188a5228e069865c0cbc87c48fb13bca8b4e3e5',
  '0636683e22596cd6597db280d7508914a9940eac23b31287a5940a69f25ba7f2',
  // Via Galluppi e piazza Kennedy: targhe o volti sfocati e resa da panorama stradale.
  '99380c1272ec6f114d0a742803afea9239b0667195ff5736d93ec2b190e184f4',
  '0134e6e9d2fe917a4e9668c26b9310fa432605d9a8db0126923b32dca1272723',
  // Corso Umberto I: targhe sfocate e resa da panorama stradale.
  '3c1313a332473789a808155ff855a31792a073acd3ff0c6d0af96897e7f3b8f7',
  // Croce di navigazione sul selciato di piazza Kennedy.
  '4dc659e895c9a24aad9783806b2f9bc8b8db4346159a006309bd2210007c5ff9',
  // Filigrana di Google nel cielo.
  'bd4065ca58317ffbe806e156f986add23991fafca9b7309a4e102aea5e62588c',
  '113d7c2f9eb949739bfabe1e48dec75943d236798447f519ec225061b20bb470',
  '7111c0df9c87c031eaa02b846b4e599f5865d5eb21c8c14a87fbc60161555214',
  'b1b205b9148ddc56aaa683346c7c1cf392769cd3e964ea056bc4059275c085e8',
  'cd7ff9aa647005dca069eac5b0e469cd6e81b256357192a4a6dad54dc0a74490',
  'edc8f759ca97e68c4b57ffdb106d9d0309aeec59d8e4736888093a7bbe5e9d5b',
  'ef36b83a56a697ae60dced150e9a084b1fad91bd64d791af56c0418d1962e338',
  '8810346a45284ea5bf2c22d3a2daa447c1ce92ed30c2c97f9b467141baaa7a60',
  'c7679089d944102888eee6fbc84e716e8333ad27ee9ec656315d9215c2a5aeed',
  '08b5de3afcb07f67e98db7eec77e6c07421c35c2462103f62bfc632fe4fa47f1',
  'd992cfdbec9c21a9067647c4614a8af2a80b6dec7c8442e47cf388e56575e77b',
  '14d8ef0f9b91deceb51abcef4ab84b79e5e22630e9bb707674f41d89c18884d6',
])
export const fotoEsclusa = sha256 => streetView.has(sha256)
const slug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
const label = value => typeof value === 'string' && value.trim() && !/[|\r\n]/.test(value)
const date = value => typeof value === 'string' && /^\d{4}(-\d\d(-\d\d)?)?$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value)
const link = value => label(value) && !/[<>\s]/.test(value) && URL.canParse(value) && new URL(value).protocol === 'https:'
const inAtlas = point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) && !!settore(point)

export function catalogo(indice = indicizza(registro(), partiCitta())) {
  const zones = readdirSync(directory).filter(name => name.endsWith('.json')).sort()
    .map(name => ({ ...json(resolve(directory, name)), id: name.slice(0, -5) }))
  zones.push(atlante(json(resolve(directory, 'atlante/settori.json'))))
  for (const zone of zones) for (const luogo of Object.values(zone.luoghi)) {
    if (!('edificio' in luogo || 'complesso' in luogo)) continue
    const id = luogo.edificio ?? luogo.complesso
    const e = indice.edifici.get(id)
    if (!e || e.tipo === 'provvisorio' || (e.tipo === 'complesso') !== ('complesso' in luogo) ||
        ('edificio' in luogo && 'complesso' in luogo) || 'sagome' in luogo || luogo.puntoIndicativo)
      throw new Error('Riferimento di edificio non valido: ' + zone.id + ' / ' + id)
    luogo.sagome = e.componenti ? e.componenti.flatMap(c => indice.edifici.get(c).parti) : e.parti
  }
  const ids = new Set([...indice.perParte.keys()].flatMap(id => [id, sagoma(id)]))
  verifica(zones, ids)
  return zones
}

export function verifica(zones, buildings) {
  const used = new Set()
  const parts = new Set()
  const check = (ok, field) => { if (!ok) throw new Error('Riferimento non valido: ' + field) }
  function unique(value, field) {
    check(!used.has(value), field + ' duplicato: ' + value)
    used.add(value)
  }
  check(zones.length, 'nessuna zona')
  for (const zone of zones) {
    const { id, zona, scheda, verifica: checkedOn, luoghi, foto } = zone
    check(slug(id) && label(zona) && date(checkedOn) && checkedOn.length === 10, id + ' / zona o verifica')
    check(slug(scheda) && existsSync(resolve(directory, '../places', scheda + '.md')), id + ' / scheda')
    check(luoghi && !Array.isArray(luoghi) && Object.keys(luoghi).length && Array.isArray(foto), id + ' / luoghi o foto')
    unique(id, 'id')
    for (const [key, { nome, tipo, sagome, punto, puntoIndicativo, gioco, sopralluogo }] of Object.entries(luoghi)) {
      check(slug(key) && label(nome) && label(sopralluogo), id + ' / ' + key)
      check(['isolato', 'luogo'].includes(tipo), key + ' / tipo')
      if (punto != null) check(inAtlas(punto), key + ' / punto')
      if (puntoIndicativo !== undefined) check(puntoIndicativo === true && tipo === 'luogo' && inAtlas(punto), key + ' / punto indicativo')
      check(Array.isArray(sagome) && (tipo !== 'isolato' || sagome.length), key + ' / sagome')
      for (const shape of sagome) {
        check(buildings.has(shape), key + ' / sagoma ' + shape)
        const base = shape.split(':')[0]
        if (base === shape) check(!parts.has(base), key + ' / sagoma già conteggiata in parte')
        else {
          check(!used.has(base), key + ' / sagoma già conteggiata per intero')
          parts.add(base)
        }
        unique(shape, 'ID EUBUCCO')
      }
      if (tipo === 'luogo' && gioco === null) continue
      check(Array.isArray(gioco) && gioco.length === 5 && gioco.every(Number.isFinite)
        && contains(city, gioco[0], gioco[2])
        && gioco[1] >= 180 && gioco[1] <= 550 && gioco[3] >= 0 && gioco[3] < 360
        && Math.abs(gioco[4]) <= 90, key + ' / gioco')
    }
    for (const p of foto) {
      const where = id + ' / ' + p.id
      check(slug(p.id), where)
      unique(p.id, 'id')
      check(p.viste && !Array.isArray(p.viste) && Object.keys(p.viste).length, where + ' / viste')
      for (const [key, kind] of Object.entries(p.viste))
        check(Object.hasOwn(luoghi, key) && kinds.includes(kind), where + ' / ' + key + ' / ' + kind)
      check(p.tipoData === 'ignota' ? p.data === null
        : ['scatto', 'pubblicazione', 'intervento', 'caricamento'].includes(p.tipoData)
          && date(p.data) && p.data <= checkedOn, where + ' / data')
      for (const key of ['direzione', 'fonte', 'nota']) check(label(p[key]), where + ' / ' + key)
      for (const key of ['autore', 'licenza']) check(p[key] === null || label(p[key]), where + ' / ' + key)
      check(p.storica === undefined || typeof p.storica === 'boolean', where + ' / storica')
      check(link(p.url) && link(p.immagine), where + ' / URL')
      if (p.scatto !== undefined) {
        check(inAtlas(p.scatto?.punto), where + ' / punto di scatto')
        const { azimut } = p.scatto
        check(azimut === undefined || (Number.isFinite(azimut) && azimut >= 0 && azimut < 360), where + ' / azimut di scatto')
      }
      check(/^[0-9a-f]{64}$/.test(p.sha256), where + ' / sha256')
      check(!fotoEsclusa(p.sha256), where + ' / schermata Street View')
      unique(p.immagine, where + ' / immagine')
      unique(p.sha256, where + ' / sha256')
    }
  }
}

/** The same shot under several names, found by scripts/facciate/doppioni.py: it counts once. */
const doppioni = json(resolve(directory, 'confronti/doppioni.json')).filter(d => d.tipo === 'stesso scatto')
export const scatto = (id, list = doppioni) => { const [primo] = list.find(d => d.foto.includes(id))?.foto ?? [id]; return primo }

export function copertura(zone) {
  return Object.entries(zone.luoghi).map(([key, place]) => {
    const photos = zone.foto.filter(p => Object.hasOwn(p.viste, key))
    const views = Object.fromEntries(kinds.map(kind => [kind, photos.filter(p => !p.storica && p.viste[key] === kind)]))
    const shots = photos.map(p => ({ ...p, kind: p.viste[key] }))
    const completo = views.frontale.some(f => views.scorcio.some(s => (scatto(f.id) ?? f) !== (scatto(s.id) ?? s)))
    return { ...place, key, id: zone.id + '_' + key, shots, views, completo }
  })
}

function totale(places) {
  const blocks = places.filter(l => l.tipo === 'isolato')
  const complete = blocks.filter(l => l.completo).length
  const partial = blocks.filter(l => !l.completo && (l.views.frontale.length || l.views.scorcio.length)).length
  return 'Isolati con frontale e scorcio **' + complete + ' su ' + blocks.length + '** · Con una sola vista **' + partial + '** · Senza nessuna delle due **' + (blocks.length - complete - partial) + '**'
}

const gameLink = place => 'https://www.cosenza3d.it/?view=' + place.gioco + '&hud=0'
const photoDate = p => p.data ? p.data + ' (' + p.tipoData + ')' : 'Data ignota'

export function indice(catalog) {
  const zones = catalog.filter(z => z.id !== 'atlante')
  const lines = [
    '# Confronti fotografici per zona', '',
    '[Atlante per settore](atlante/README.md) · [Come leggere e aggiornare il catalogo](README.md) · [Ricerca e sequenze stradali](ricerca.md)', '',
    '**' + catalog.flatMap(z => z.foto).length + ' immagini** incluse le viste dell’atlante · ' + totale(zones.flatMap(copertura)) + '.', '',
    'I nomi cliccabili aprono il gioco. I numeri aprono le foto elencate sotto ogni tabella. Per ogni isolato servono una frontale e uno scorcio. Le immagini storiche, i dettagli e le viste dall’alto restano disponibili per approfondire il confronto.', '',
    zones.map(z => '[' + z.zona + '](#' + z.id + ')').join(' · '), '',
  ]
  for (const z of zones) {
    const places = copertura(z)
    const numbers = new Map(z.foto.map((p, i) => [p, i + 1]))
    lines.push('<a id="' + z.id + '"></a>', '', '## ' + z.zona, '',
      '[Scheda](../places/' + z.scheda + '.md) · [Dati](' + z.id + '.json) · Verifica del ' + z.verifica, '')
    if (places.some(l => l.tipo === 'isolato')) lines.push(totale(places) + '.', '')
    lines.push('| Soggetto | Frontale | Scorcio | Alto | Dettaglio | Sul posto |', '|---|---|---|---|---|---|')
    for (const l of places) {
      const target = l.gioco ? '[' + l.nome + '](' + gameLink(l) + ')' : l.nome
      const codes = l.edificio ?? l.complesso ?? l.sagome.map(s => s.slice(0, 4)).join(', ')
      const subject = target + (l.tipo === 'isolato' || l.edificio || l.complesso ? ' (' + codes + ')' : ' · luogo')
      const cell = settore(l.punto)
      const area = cell ? ' · [' + cell.toUpperCase() + '](atlante/README.md#' + cell + ')' + (l.puntoIndicativo ? ' indicativo' : '') : ''
      const columns = kinds.map(k => l.views[k].map(p => '[' + numbers.get(p) + '][' + p.id + ']').join(', ') || '—')
      lines.push('| ' + ['<a id="' + l.id + '"></a>' + subject + area, ...columns, l.sopralluogo].join(' | ') + ' |')
    }
    lines.push('', '| Foto | Data | Autore e fonte | Direzione della ripresa | Elementi visibili |', '|---|---|---|---|---|')
    z.foto.forEach((p, i) => {
      const name = (i + 1) + ' · [' + p.id + ']' + (p.storica ? ' **storica**' : '')
      const credit = (p.autore ?? 'Autore ignoto') + ' · [' + p.fonte + '](<' + p.url + '>)' + (p.licenza ? ' · ' + p.licenza : '')
      lines.push('| ' + [name, photoDate(p), credit, p.direzione, p.nota].join(' | ') + ' |')
    })
    lines.push('', ...z.foto.map(p => '[' + p.id + ']: <' + p.immagine + '>'), '')
  }
  return lines.join('\n')
}

export function mappa(zones) {
  const atlas = zones.find(z => z.id === 'atlante')
  const cells = griglia(zones.filter(z => z !== atlas).flatMap(copertura))
  const lines = [
    '# Atlante fotografico di Cosenza', '',
    '[Indice per luogo](../indice.md) · [Guida e criteri](../README.md) · [Dati dei riquadri](settori.json)', '',
    'Il nord è in alto. Ogni numero apre un settore e conta le **foto frontali e di scorcio** dei soggetti localizzati al suo interno. La stessa foto conta una volta per settore. Restano esclusi dettagli, foto storiche, viste dall’alto e soggetti senza posizione verificata.', '',
    '**' + cells.filter(c => c.ground.size).length + ' settori su ' + cells.length + '** hanno almeno una di queste viste. Lo zero segnala dove cercarne. Tutti i settori hanno una ripresa verticale.', '',
  ]
  // From north to south.
  for (const { columns, rows } of griglie.toSorted((a, b) => a.north - b.north)) {
    lines.push('| ↓ | ' + [...columns.toUpperCase()].join(' | ') + ' |', '|---|' + '---:|'.repeat(columns.length))
    for (let row = 1; row <= rows; row++)
      lines.push('| ' + row + ' | ' + [...columns].map(c => cells.find(cell => cell.key === c + row))
        .map(c => '[' + c.ground.size + '](#' + c.key + ')').join(' | ') + ' |')
    lines.push('')
  }
  lines.push('Le lettere da I a N coprono la zona nord, da Torre Alta a Vaglio Lise. O e P coprono la zona est, con il cimitero e Casali. Da Q a V c’è Rende, da Commenda a Villaggio Europa. Quelle da A ad H il resto della città.', '', 'I riquadri Esri World Imagery si sovrappongono ai bordi: di pochi metri in città, fino a 90 m nelle zone nord ed est e a Rende. Data, fornitore e precisione si riferiscono al centro del riquadro alla verifica del ' + atlas.verifica + '. Il gioco guarda lo stesso centro dalla quota massima. I bordi visibili dipendono da rilievo e schermo.', '')
  for (const c of cells) {
    const l = atlas.luoghi[c.key], p = atlas.foto.find(p => p.id === 'settore-' + c.key)
    const links = c.places.map(place => '[' + place.nome + '](../indice.md#' + place.id + ')')
    lines.push('<a id="' + c.key + '"></a>', '', '## ' + l.nome, '',
      '[Foto dall’alto](<' + p.immagine + '>) · [Gioco](' + gameLink(l) + ') · [' + p.autore + ', ' + p.data + '](<' + p.url + '>) · [↑ Griglia](#atlante-fotografico-di-cosenza)', '',
      p.nota, '', links.length ? links.join(' · ') : 'Nessun soggetto localizzato in questo settore.', '')
  }
  return lines.join('\n')
}

function photoPath(z, p) {
  const ext = new URL(p.immagine).pathname.match(/\.(avif|png|webp)$/i)?.[1] ?? 'jpg'
  return z.id + '/' + p.id + '.' + ext.toLowerCase()
}

function checkImage(p, data) {
  if (createHash('sha256').update(data).digest('hex') !== p.sha256)
    throw new Error('contenuto diverso da quello verificato, controlla la fonte ' + p.url)
}

export async function scarica(zones, selected, folder = cache) {
  let count = 0
  const errors = []
  for (const z of zones) {
    for (const p of z.foto) {
      if (selected && selected !== z.id && selected !== p.id
        && !Object.keys(p.viste).some(k => settore(z.luoghi[k].punto)?.toUpperCase() === selected)) continue
      count++
      const file = resolve(folder, photoPath(z, p))
      try {
        if (existsSync(file)) checkImage(p, readFileSync(file))
        else {
          const res = await fetch(p.immagine, {
            headers: { 'User-Agent': 'Cosenza3d/0.1 (https://github.com/CarloLucibello/Cosenza3d)' },
            signal: AbortSignal.timeout(30000),
          })
          if (!res.ok) throw new Error('HTTP ' + res.status)
          const data = Buffer.from(await res.arrayBuffer())
          checkImage(p, data)
          mkdirSync(resolve(folder, z.id), { recursive: true })
          writeFileSync(file, data, { flag: 'wx' })
        }
        console.log('OK', file)
      } catch (error) {
        errors.push(p.id + ' · ' + (error.cause?.message ?? error.message))
      }
    }
  }
  if (!count) throw new Error('Nessuna foto trovata per ' + selected)
  if (errors.length) throw new Error('Immagini da verificare\n' + errors.join('\n'))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, selected, extra] = process.argv.slice(2)
  const zones = catalogo()
  if (command === '--scarica' && !extra) await scarica(zones, selected)
  else if (command === '--importa-raccolta' && selected && !extra) {
    const coverage = coperturaPubblica(json(selected), zones)
    writeFileSync(coperturaRaccoltaFile, JSON.stringify(coverage, null, 2) + '\n')
    console.log(Object.keys(coverage).length + ' riferimenti pubblici aggiornati')
  }
  else if (!command) {
    writeFileSync(resolve(directory, 'indice.md'), indice(zones))
    writeFileSync(resolve(directory, 'atlante/README.md'), mappa(zones))
    console.log(totale(zones.flatMap(copertura)).replaceAll('**', ''))
  } else throw new Error('Uso: node scripts/riferimenti.mjs [--scarica [zona|foto|settore] | --importa-raccolta file.json]')
}
