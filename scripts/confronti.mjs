import { mkdtemp, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { city, contains } from '../src/areas.ts'
import { catalogo } from './riferimenti.mjs'

const manifest = new URL('../docs/riferimenti/confronti/issue-61.json', import.meta.url)
const inizio = '<!-- confronti:inizio -->', fine = '<!-- confronti:fine -->'
const label = value => typeof value === 'string' && value.trim() && !/[|\r\n]/.test(value)
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const gioco = 'https://carlolucibello.github.io/cosenza3d-play/gioca.html'

function cameraValida(camera) {
  const { pose, size, fov, roll = 0, centro = [.5, .5] } = camera ?? {}
  return Array.isArray(pose) && pose.length === 5 && pose.every(Number.isFinite)
    && contains(city, pose[0], pose[2]) && pose[1] >= 180 && pose[1] <= 550 && Math.abs(pose[4]) <= 90
    && Array.isArray(size) && size.length === 2 && size.every(n => Number.isSafeInteger(n) && n > 0)
    && Number.isFinite(fov) && fov > 0 && fov < 180 && Number.isFinite(roll) && Array.isArray(centro) && centro.length === 2 && centro.every(Number.isFinite)
}

export function leggiCoppie(zones = catalogo()) {
  const foto = new Map(zones.flatMap(zone => zone.foto.map(photo => [photo.id, photo])))
  const used = new Set()
  return JSON.parse(readFileSync(manifest, 'utf8')).map(coppia => {
    const { id, zona, titolo, nota, camera, scatto } = coppia
    if (typeof id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || used.has(id) || !foto.has(coppia.foto)
      || ![zona, titolo, nota].every(label) || !cameraValida(camera)
      || (scatto !== undefined && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(scatto))) throw new Error('Coppia non valida: ' + id)
    used.add(id)
    return { ...coppia, foto: foto.get(coppia.foto) }
  })
}

export function seleziona(coppie, ids) {
  if (!ids.length) return coppie
  const validi = new Set(coppie.map(coppia => coppia.id))
  for (const id of ids) if (!validi.has(id)) throw new Error('Coppia sconosciuta: ' + id)
  const richieste = new Set(ids)
  return coppie.filter(coppia => richieste.has(coppia.id))
}

function immagini(base) {
  if (!base) return id => `${id}.jpg`
  const url = new URL(base)
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw new Error('Indica un URL HTTPS di cartella per le catture')
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  const raw = url.hostname === 'github.com' && url.pathname.includes('/blob/') ? '?raw=true' : ''
  return id => `${new URL(`${id}.jpg`, url).href}${raw}`
}

function riga({ id, titolo, nota, foto, camera, scatto }, schermata) {
  const image = (url, alt) => `<img src="${escape(url)}" alt="${escape(alt)}" width="340">`
  const tipoData = { scatto: 'scatto', pubblicazione: 'pubblicata', intervento: 'intervento', caricamento: 'caricata' }
  const data = foto.data ? `${foto.data} (${tipoData[foto.tipoData]})` : null
  const crediti = [foto.autore, foto.fonte, data, foto.licenza].filter(Boolean).join(' · ')
  const [giorno, ora] = scatto?.split('T') ?? []
  const view = `${gioco}?view=${camera.pose.join(',')}&hud=0${scatto ? `&ora=${ora}&giorno=${giorno}` : ''}`
  const fonte = `[${escape(crediti)}](<${foto.url}>)`
  const riferimento = `<!-- confronto:${id} --> **${escape(titolo)}**<br>${image(foto.immagine, 'Foto · '+titolo)}<br>${fonte}`
  const app = `<br>${image(schermata(id), 'Cosenza3d · '+titolo)}<br>${escape(nota)} [Apri nel gioco](<${view}>)`
  return `| ${riferimento} | ${app} |`
}

export function markdown(coppie, base) {
  const schermata = immagini(base), gruppi = new Map()
  for (const coppia of coppie) {
    if (!gruppi.has(coppia.zona)) gruppi.set(coppia.zona, [])
    gruppi.get(coppia.zona).push(riga(coppia, schermata))
  }
  const sections = [...gruppi].map(([zona, righe]) => [
    '<details>', `<summary>${escape(zona)} · ${righe.length === 1 ? '1 coppia' : `${righe.length} coppie`}</summary>`, '',
    '| Foto di riferimento | Inquadratura nel gioco |', '| :---: | :---: |', ...righe, '', '</details>', '',
  ].join('\n'))
  return [inizio, '', ...sections, fine, ''].join('\n')
}

export function aggiorna(corpo, coppie, base) {
  if (!base) throw new Error('Per aggiornare un issue serve l’URL delle nuove catture')
  const start = corpo.indexOf(inizio), end = corpo.indexOf(fine)
  if (start < 0 || end <= start || start !== corpo.lastIndexOf(inizio) || end !== corpo.lastIndexOf(fine))
    throw new Error('Sezione dei confronti assente o ambigua')
  const schermata = immagini(base), richieste = new Map(coppie.map(coppia => [coppia.id, coppia]))
  const aggiornate = new Set()
  const blocco = corpo.slice(start, end).replace(/^\| <!-- confronto:([a-z0-9-]+) -->[^\r\n]*/gm, (line, id) => {
    const coppia = richieste.get(id)
    if (!coppia) return line
    if (aggiornate.has(id)) throw new Error('Riga duplicata nel confronto: ' + id)
    aggiornate.add(id)
    return riga(coppia, schermata)
  })
  const mancanti = [...richieste.keys()].filter(id => !aggiornate.has(id))
  if (mancanti.length) throw new Error('Righe assenti dal corpo dell’issue: ' + mancanti.join(', '))
  return corpo.slice(0, start)+blocco+corpo.slice(end)
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    elenco: { type: 'boolean' }, markdown: { type: 'string' }, aggiorna: { type: 'string' },
  } })
  const coppie = seleziona(leggiCoppie(), positionals)
  if (values.elenco) {
    for (const { id, zona, titolo } of coppie) console.log(`${id}\t${zona}\t${titolo}`)
  } else if (values.aggiorna !== undefined) {
    process.stdout.write(aggiorna(readFileSync(values.aggiorna, 'utf8'), coppie, values.markdown))
  } else if (values.markdown !== undefined) {
    process.stdout.write(markdown(coppie, values.markdown))
  } else {
    const { captureViews } = await import('./views.mjs')
    const out = resolve('.cache/confronti')
    await mkdir(out, { recursive: true })
    const temporary = await mkdtemp(resolve(out, '.cattura-'))
    try {
      await captureViews(temporary, coppie.map(({ id, camera, scatto }) => [id, { ...camera, scatto }]), { photographic: true })
      for (const { id } of coppie) await rename(resolve(temporary, `${id}.jpg`), resolve(out, `${id}.jpg`))
      await writeFile(resolve(temporary, 'README.md'), markdown(coppie))
      await rename(resolve(temporary, 'README.md'), resolve(out, 'README.md'))
      console.log('Confronti in '+resolve(out, 'README.md'))
    } finally {
      await rm(temporary, { recursive: true, force: true })
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
