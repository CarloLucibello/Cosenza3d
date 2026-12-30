// Ricognizione offline del catalogo pubblico. Le proiezioni sono ipotesi da controllare.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { leggiCoppie } from '../confronti.mjs'
import { percorsoFoto, radice } from '../facciate/archivio.mjs'
import { citta, muroDi, sagome } from '../facciate/citta.mjs'
import { omografiaDaPosa, ottica, parete, risoluzione } from '../facciate/geometria.mjs'
import { spigoli, visibili } from '../facciate/spigoli.mjs'
import { fotoRiservate } from '../isolati/riservate.mjs'
import { catalogo, copertura, scarica } from '../riferimenti.mjs'
import { griglia } from '../settori.mjs'
import { candidatiEdificio } from './analisi.mjs'
import { destinazioniMuri } from './generici.mjs'
import { schedaStrada, scegliTratti } from './strada.mjs'

const dir = new URL('../../.cache/foto-citta/', import.meta.url)
const zone = catalogo()
const strade = zone.filter(z => z.id !== 'atlante')
const foto = strade.flatMap(z => z.foto)
const luoghi = strade.flatMap(copertura)
const riservate = fotoRiservate(radice, foto)
const viste = l => [...l.views.frontale, ...l.views.scorcio]
const diLavoro = p => !riservate.ids.has(p.id) && !riservate.digests.has(p.sha256)
const fronti = Map.groupBy(luoghi.flatMap(l => viste(l).map(p => ({ p, l }))), r => r.p.id)
const lavoro = new Map([...fronti].filter(([, gruppo]) => diLavoro(gruppo[0].p)))
const salva = (nome, dati) => writeFileSync(new URL(nome, dir), JSON.stringify(dati, null, 2) + '\n')
const distinti = elementi => new Set(elementi).size

async function campione(scaricaFoto) {
  const elenco = new URL('../../docs/foto-citta/campione.txt', import.meta.url)
  const ids = readFileSync(elenco, 'utf8').trim().split(/\s+/)
  if (distinti(ids) !== ids.length) throw Error('ID duplicati nel campione')
  const dati = ids.map(id => {
    const gruppo = lavoro.get(id)
    if (!gruppo) throw Error('Foto assente o riservata al controllo: ' + id)
    return { id, soggetti: gruppo.map(({ l }) => ({ id: l.id, punto: l.puntoIndicativo ? null : l.punto ?? null })) }
  })
  if (scaricaFoto) await scarica(strade.map(z => ({ ...z, foto: z.foto.filter(p => ids.includes(p.id)) })))
  salva('campione.json', dati.map(p => ({ ...p, path: percorsoFoto(p.id, zone) })))
  console.log('Foto verificate', dati.length)
}

function inventario(generico) {
  const serie = luoghi.filter(l => viste(l).filter(diLavoro).length >= 2)
  const associate = serie.filter(l => l.sagome.length)
  const gruppi = [...lavoro.values()]
  const settori = griglia(luoghi).map(c => ({ id: c.key, foto: [...c.ground].filter(id => lavoro.has(id)) }))
  const conteggi = {
    catalogo: zone.reduce((n, z) => n + z.foto.length, 0), senzaAtlante: foto.length,
    storiche: foto.filter(p => p.storica).length, frontaliOScorci: fronti.size, lavoro: lavoro.size,
    soggettoLocalizzato: gruppi.filter(g => g.some(({ l }) => l.punto && !l.puntoIndicativo)).length,
    scatto: gruppi.filter(([{ p }]) => p.scatto?.punto).length,
    direzione: gruppi.filter(([{ p }]) => p.scatto?.azimut != null).length,
    sagoma: gruppi.filter(g => g.some(({ l }) => l.sagome.length)).length,
    settori: settori.length, conFoto: settori.filter(s => s.foto.length).length,
    soggetti: luoghi.length, conDueFoto: serie.length, conDueFotoESagoma: associate.length,
    conDueFotoELatoGenerico: associate.filter(l => sagome(l.sagome).some(b => b.ring.some((_, i) => generico(b.id, i)))).length,
  }
  return { conteggi, settori }
}

function proietta({ id, foto, camera }, generico) {
  const { edifici, ground } = citta()
  const { pose, size } = camera, [x, , z, azimut] = pose
  const { davanti } = visibili(spigoli(edifici, ground, [x, z]), pose)
  const vista = ottica(camera, size)
  const citate = lavoro.get(foto.id).flatMap(({ l }) => l.sagome)
  const muri = []
  const candidati = candidatiEdificio({ x, z }, { gradi: azimut }, edifici, { muroDi, limite: Infinity })
  for (const [indice, { id, lati }] of candidati.entries()) {
    for (const { lato, da, a, quotaBassaM: basso, quotaGrondaM: alto, larghezzaM } of lati) {
      if (larghezzaM < 5 || alto - basso < 2) continue
      const { punto, lunghezza } = parete({ da, a })
      const H = omografiaDaPosa(camera, size, { da, a })
      const celle = []
      for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) {
        const uv = [(i + .5) * lunghezza / 10, basso + (j + .5) * (alto - basso) / 6]
        const p = punto(uv), q = vista.pixel(p)
        if (!q || !q.every((n, k) => n >= 0 && n < size[k])) continue
        const k = Math.floor(Math.atan2(p[0] - x, z - p[2]) * davanti.length / (2 * Math.PI))
        if (davanti[(k + davanti.length) % davanti.length] !== id || Math.max(...risoluzione(H, uv)) > .06) continue
        celle.push([i, j])
      }
      const associato = citate.some(s => s === id || id.startsWith(s + ':'))
      if (celle.length >= 12) muri.push({ id, lato, ordine: indice + 1, associato, generico: generico(id, lato), celle })
    }
  }
  return { id, foto: foto.id, muri }
}

function riepilogo(pose, soglia) {
  const tutti = pose.flatMap(p => p.muri.filter(m => m.celle.length >= soglia).map(m => ({ ...m, foto: p.foto })))
  const altri = tutti.filter(m => !m.associato)
  const conta = lista => {
    const gruppi = Map.groupBy(lista, m => m.id + '/' + m.lato)
    const scatti = [...gruppi.values()].map(g => distinti(g.map(m => m.foto)))
    return { foto: distinti(lista.map(m => m.foto)), associazioni: scatti.reduce((a, b) => a + b, 0),
      lati: gruppi.size, ripetuti: scatti.filter(n => n >= 2).length }
  }
  return {
    tutti: conta(tutti), generici: conta(tutti.filter(m => m.generico)),
    fuoriScheda: conta(altri), genericiFuoriScheda: conta(altri.filter(m => m.generico)),
  }
}

async function ricognizione(tratti) {
  const destinazione = await destinazioniMuri()
  const generico = (id, lato) => destinazione(id, lato).tipo === 'generico'
  const { conteggi, settori } = inventario(generico)
  const coppie = leggiCoppie(zone).filter(c => lavoro.has(c.foto.id))
  const pose = coppie.map(c => proietta(c, generico))
  const primi = pose.map(c => ({ ...c, muri: c.muri.filter(m => m.ordine <= 5) }))
  const risultati = { ...conteggi, pose: pose.length, fotoConPosa: distinti(pose.map(p => p.foto)),
    primiCinque: { minimo12: riepilogo(primi, 12), minimo24: riepilogo(primi, 24) },
    minimo12: riepilogo(pose, 12), minimo24: riepilogo(pose, 24) }
  console.dir(risultati, { depth: null })
  salva('ricognizione.json', { risultati, settori, confronti: pose })

  const schede = tratti.map(t => schedaStrada(t, pose, destinazione, lavoro))
  const usate = new Set(schede.flatMap(s => [...s.soglie[12].flatMap(l => l.foto), ...s.vicini.map(v => v.foto)]))
  const fonti = Object.fromEntries([...usate].map(id => {
    const { url, autore, data, tipoData } = lavoro.get(id)[0].p
    return [id, { url, autore, data, tipoData }]
  }))
  const dati = { schede, fonti }
  salva('strade.json', dati)
  const pagina = new URL('strade.html', dir)
  const modello = readFileSync(new URL('./strade.html', import.meta.url), 'utf8')
  writeFileSync(pagina, modello.replace('<!-- dati -->', () => JSON.stringify(dati).replaceAll('<', '\\u003c')))
  console.table(schede.map(({ nome, soglie }) => ({
    tratto: nome, lati: soglie[12].length, conViste: soglie[12].filter(l => l.foto.length).length,
  })))
  console.log('Apri', fileURLToPath(pagina))
}

try {
  mkdirSync(dir, { recursive: true })
  const args = process.argv.slice(2)
  if (args.length === 1 && ['--campione', '--scarica-campione'].includes(args[0])) {
    await campione(args[0] === '--scarica-campione')
  } else await ricognizione(scegliTratti(args))
} catch (errore) {
  console.error(errore.message)
  process.exitCode = 1
}
