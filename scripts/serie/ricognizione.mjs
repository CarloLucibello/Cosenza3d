// Ricognizione offline del catalogo pubblico. Solo le pose misurate dicono quale parte di un muro si vede.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { leggiCoppie } from '../confronti.mjs'
import { percorsoFoto, radice } from '../facciate/archivio.mjs'
import { citta, muroDi, sagome } from '../facciate/citta.mjs'
import { fotoRiservate } from '../isolati/riservate.mjs'
import { catalogo, copertura, scarica } from '../riferimenti.mjs'
import { griglia } from '../settori.mjs'
import { destinazioniMuri } from './generici.mjs'
import { muriVisti, poseMisurate } from './pose.mjs'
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

function proietta({ id, foto, camera, misurata = false }, generico) {
  const citate = lavoro.get(foto.id).flatMap(({ l }) => l.sagome)
  const muri = muriVisti(camera, { ...citta(), muroDi }).map(m => ({
    ...m, misurata: misurata && !camera.incerti.includes(m.id + '/' + m.lato),
    associato: citate.some(s => s === m.id || m.id.startsWith(s + ':')), generico: generico(m.id, m.lato),
  }))
  return { id, foto: foto.id, size: camera.size, muri }
}

/** Quanto la camera del gioco si avvicina a quella misurata sulla stessa foto. Restano fuori i muri `incerti`. */
function confrontaPose(coppie, misurate, generico) {
  return coppie.filter(c => misurate.has(c.foto.id)).map(c => {
    const misurata = misurate.get(c.foto.id)
    const [gioco, misura] = [c.camera, misurata].map(camera => new Map(proietta({ ...c, camera }, generico).muri
      .map(m => [m.id + '/' + m.lato, m.celle.map(String)]).filter(([muro]) => !misurata.incerti.includes(muro))))
    const comuni = [...gioco.keys()].filter(muro => misura.has(muro)), somma = muri => muri.reduce((n, celle) => n + celle.length, 0)
    const [p, q] = [c.camera.pose, misurata.pose]
    return { id: c.id, foto: c.foto.id, spostamentoM: +Math.hypot(p[0] - q[0], p[2] - q[2]).toFixed(1),
      muri: { gioco: gioco.size, misura: misura.size, comuni: comuni.length },
      celle: { gioco: somma([...gioco.values()]), misura: somma([...misura.values()]),
        comuni: somma(comuni.map(muro => gioco.get(muro).filter(cella => misura.get(muro).includes(cella)))) } }
  })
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

function copiaLocale(id) {
  try {
    return relative(fileURLToPath(dir), percorsoFoto(id, zone))
  } catch {
    return null
  }
}

async function ricognizione(tratti) {
  const destinazione = await destinazioniMuri()
  const generico = (id, lato) => destinazione(id, lato).tipo === 'generico'
  const { conteggi, settori } = inventario(generico)
  const coppie = leggiCoppie(zone).filter(c => lavoro.has(c.foto.id))
  const misurate = new Map([...poseMisurate(zone)].filter(([id]) => lavoro.has(id)))
  const pose = [
    ...coppie.filter(c => !misurate.has(c.foto.id)),
    ...[...misurate].map(([id, camera]) => ({ id, foto: lavoro.get(id)[0].p, camera, misurata: true })),
  ].map(v => proietta(v, generico))
  const primi = pose.map(c => ({ ...c, muri: c.muri.filter(m => m.ordine <= 5) }))
  const risultati = { ...conteggi, pose: pose.length, fotoConPosa: distinti(pose.map(p => p.foto)), poseMisurate: misurate.size,
    primiCinque: { minimo12: riepilogo(primi, 12), minimo24: riepilogo(primi, 24) },
    minimo12: riepilogo(pose, 12), minimo24: riepilogo(pose, 24) }
  console.dir(risultati, { depth: null })
  salva('ricognizione.json', { risultati, settori, confronti: pose, confrontoPose: confrontaPose(coppie, misurate, generico) })

  const schede = tratti.map(t => schedaStrada(t, pose, destinazione, lavoro))
  const usate = new Set(schede.flatMap(s => [...s.soglie[12].flatMap(l => Object.keys(l.viste)), ...s.vicini.map(v => v.foto)]))
  const fonti = Object.fromEntries([...usate].map(id => {
    const { url, autore, data, tipoData, licenza } = lavoro.get(id)[0].p
    return [id, { url, autore, data, tipoData, licenza, file: copiaLocale(id) }]
  }))
  const dati = { schede, fonti }
  salva('strade.json', dati)
  const pagina = new URL('strade.html', dir)
  const modello = readFileSync(new URL('./strade.html', import.meta.url), 'utf8')
  writeFileSync(pagina, modello.replace('<!-- dati -->', () => JSON.stringify(dati).replaceAll('<', '\\u003c')))
  console.table(schede.map(({ nome, soglie: { 12: lati } }) => ({
    tratto: nome, lati: lati.length, posaMisurata: lati.filter(l => l.foto.length).length,
    posaIndicativa: lati.filter(l => !l.foto.length && l.indicative.length).length,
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
