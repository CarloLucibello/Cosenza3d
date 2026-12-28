// Openings of a wall from photographs, corrected by hand and exported to the generator of src/corso/. Guide in docs/facciate.md.
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { catalogo } from './riferimenti.mjs'
import { applica, parete, raddrizza, risoluzione } from './facciate/geometria.mjs'
import { allineamento, candidati, fondi, mancanze, risolviCamera } from './facciate/scheda.mjs'
import { elenco, esportaFile, leggi, percorsoFoto, proponi, proposte, radice, salva } from './facciate/archivio.mjs'

const uso = `Uso: npm run facciate -- <comando> [muro] [foto]

  elenco                      muri già descritti e quello che manca a ciascuno
  allinea <muro> [foto]       scarti dei punti di controllo; con --risolvi stima la camera e la salva
                              (--liberi azimut,inclinazione,roll,fov sceglie i parametri)
  proponi <muro> [foto]       cerca le aperture con SAM e aggiunge quelle nuove alla scheda
  prospetto <muro> [foto]     disegna in .cache/facciate/ il muro raddrizzato e la foto con le aperture
  rivedi <muro>               apre la pagina di correzione su questo computer
  esporta [muro]              scrive i dati per il gioco; con --controlla li confronta soltanto`

const COLORI = { proposta: '#ff8c1a', osservato: '#00b36b', stimato: '#3d7bff' }

async function prospetto(scheda, foto, zone, scala) {
  const { createCanvas, loadImage } = await import('@napi-rs/canvas')
  const { H } = allineamento(scheda, foto), { muro, piani, aperture = [] } = scheda, { lunghezza } = parete(muro)
  const image = await loadImage(percorsoFoto(foto.id, zone)), [w, h] = foto.size
  if (image.width !== w || image.height !== h) throw new Error(`La foto ${foto.id} misura ${image.width} × ${image.height}, la scheda dice ${w} × ${h}`)
  const photo = createCanvas(w, h), p = photo.getContext('2d')
  p.drawImage(image, 0, 0)
  const area = { da: -1, a: lunghezza + 1, basso: muro.basso - 1, alto: muro.alto + 1, scala }
  const flat = raddrizza(p.getImageData(0, 0, w, h), H, area), front = createCanvas(flat.width, flat.height), f = front.getContext('2d')
  const pixels = f.createImageData(flat.width, flat.height)
  pixels.data.set(flat.data)
  f.putImageData(pixels, 0, 0)
  const nudo = front.toBuffer('image/png')
  const views = [[f, ([s, y]) => [(s - area.da) * scala, (area.alto - y) * scala]], [p, q => applica(H, q)]]
  for (const [g, at] of views) {
    const line = (points, color, width = 1.5) => {
      g.strokeStyle = color
      g.lineWidth = width
      g.beginPath()
      points.map(at).forEach(([u, v]) => g.lineTo(u, v))
      g.stroke()
    }
    for (const y of [piani[0].da, ...piani.map(q => q.a)]) line([[0, y], [lunghezza, y]], '#e0218a')
    for (const s of [0, lunghezza]) line([[s, muro.basso], [s, muro.alto]], '#e0218a')
    g.font = '12px sans-serif'
    for (const o of aperture) {
      const [a, b] = [o.s - o.larghezza / 2, o.s + o.larghezza / 2], [u, v] = at([a, o.alto])
      line([[a, o.basso], [b, o.basso], [b, o.alto], [a, o.alto], [a, o.basso]], COLORI[o.stato])
      g.fillStyle = COLORI[o.stato]
      g.fillText(o.tipo + (o.dubbi ? '?' : ''), u + 2, v - 3)
    }
  }
  for (const { pixel: [u, v] } of foto.punti ?? []) {
    p.strokeStyle = '#ffe600'
    p.strokeRect(u - 3, v - 3, 6, 6)
  }
  const dir = resolve(radice, '.cache/facciate/prospetti')
  mkdirSync(dir, { recursive: true })
  const files = [['prospetto', nudo], ['aperture', front.toBuffer('image/png')], ['foto', photo.toBuffer('image/png')]]
  return files.map(([name, data]) => { const path = resolve(dir, `${scheda.id}-${foto.id}-${name}.png`); writeFileSync(path, data); return path })
}

async function main() {
  const { values, positionals: [comando, muro, id] } = parseArgs({ allowPositionals: true, options: {
    risolvi: { type: 'boolean' }, liberi: { type: 'string' }, scala: { type: 'string', default: '40' }, controlla: { type: 'boolean' }, porta: { type: 'string', default: '4390' }, prova: { type: 'boolean' },
  } })
  if (!comando || !['elenco', 'allinea', 'proponi', 'prospetto', 'rivedi', 'esporta'].includes(comando)) return console.log(uso)
  const zone = catalogo()
  if (comando === 'elenco') {
    for (const id of elenco()) { const s = leggi(id, zone), m = mancanze(s); console.log(`${id}\t${s.nome}\t${m.length ? m.length + ' cose da completare' : 'completa'}`) }
    return
  }
  if (comando === 'esporta') {
    const vecchi = (muro ? [muro] : elenco()).filter(id => { const s = leggi(id, zone); return s.uscita && !esportaFile(s, values.controlla) })
    console.log(vecchi.length ? `${values.controlla ? 'Da esportare di nuovo' : 'Aggiornati'}: ${vecchi.join(', ')}` : 'I dati del gioco corrispondono alle schede')
    if (values.controlla && vecchi.length) process.exitCode = 1
    return
  }
  let scheda = leggi(muro, zone)
  if (comando === 'rivedi') return (await import('./facciate/server.mjs')).servi(muro, { porta: +values.porta })
  const scelte = scheda.foto.filter(f => id ? f.id === id : true)
  if (!scelte.length) throw new Error(`La scheda ${muro} non usa la foto ${id}`)
  for (const foto of scelte) {
    if (comando === 'allinea') {
      if (values.risolvi) {
        foto.camera = risolviCamera(scheda, foto, values.liberi?.split(','))
        salva(scheda)
      }
      const a = allineamento(scheda, foto), { muro: m } = scheda, [ds, dy] = risoluzione(a.H, [parete(m).lunghezza / 2, (m.basso + m.alto) / 2])
      console.log(`\n${foto.id}${foto.camera ? ' · camera ' + JSON.stringify(foto.camera) : ' · omografia'} · un pixel copre ${ds.toFixed(2)} × ${dy.toFixed(2)} m`)
      for (const { nota, uso, pixel, metri, retta } of a.scarti) console.log(`  ${String(pixel).padStart(6)} px  ${metri === undefined ? '      ' : metri.toFixed(2) + ' m'}  ${uso.padEnd(8)}  ${retta ? `${retta}, ` : ''}${nota}`)
      if (a.specchiata !== !!foto.specchiata) console.log('  La foto sembra specchiata rispetto al muro: controlla scritte e targhe, poi indica "specchiata": true')
    } else if (comando === 'proponi') {
      const r = values.prova ? fondi(scheda, foto, candidati(scheda, foto, proposte(foto, zone).oggetti)) : proponi(scheda, foto.id, zone)
      if (!values.prova) salva(scheda = r.scheda)
      console.log(`${foto.id}: ${r.aggiunte} aperture nuove, ${r.confermate} già decise`)
      if (r.slittamento) console.log(`  Le aperture sono tutte spostate di ${r.slittamento} m: correggi prima l’allineamento`)
    } else console.log((await prospetto(scheda, foto, zone, +values.scala)).join('\n'))
  }
}

try { await main() } catch (error) { console.error(error.message); process.exitCode = 1 }
