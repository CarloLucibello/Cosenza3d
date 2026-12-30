import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { trovaCamera } from '../facciate/automatica.mjs'
import { percorsoFoto, radice } from '../facciate/archivio.mjs'
import { muroDi, sagome } from '../facciate/citta.mjs'
import { ottica, parete } from '../facciate/geometria.mjs'
import { catalogo } from '../riferimenti.mjs'
import { leggiSerie, preparaFoto } from '../serie.mjs'
import { automatizza } from '../serie/automatica.mjs'
import { ricerca } from '../serie/camera.mjs'

const json = (...path) => JSON.parse(readFileSync(join(radice, ...path), 'utf8'))
const lavoro = '.cache/prove-posa'
const moge = json(lavoro, 'moge.json')
const zone = catalogo()
const kennedy = ['kennedy-asse', 'kennedy-torre']
const manifestPath = join(radice, lavoro, 'kennedy.json')
const edificio = '39b755d80029423a-0:1'
const torre = muroDi(sagome([edificio]).find(b => b.id === edificio), 5)
const [vista, asse] = ['vista-kennedy', 'bilotti-kennedy'].map(id =>
  json('docs/verifica-fronti/isolati', id + '.json').fronti.find(f => f.id === 'kennedy-torre-nord'))
const riforma = json('docs/riferimenti/facciate/riforma-est.json')
const [scatto] = riforma.foto

const fotoKennedy = id => {
  const [larghezza, altezza] = id === 'kennedy-asse' ? [6720, 3780] : [6393, 4266]
  return { id, ruolo: 'rilievo', larghezza, altezza, file: percorsoFoto(id, zone) }
}
const manifest = { id: '72928e9d-4c06-4db4-b263-4908ebb1db7e', modo: 'galleria', edificio, foto: kennedy.map(fotoKennedy) }
const { partecipanti, coppie } = leggiSerie(manifest, preparaFoto(manifest, manifestPath, zone), zone, { pronte: true })
const guide = (muro, fronte) => fronte.guide.flatMap(([y, a, b]) =>
  [{ pixel: a, muro: [0, y] }, { pixel: b, muro: [parete(muro).lunghezza, y] }])
const prove = [
  ...partecipanti.map(f => {
    const fronte = f.id === asse.foto ? asse : vista
    return { foto: f, dati: ricerca(f, edificio), muro: torre, punti: guide(torre, fronte), tolleranzaPx: fronte.tolleranzaPx }
  }),
  {
    foto: scatto, muro: riforma.muro, punti: scatto.punti,
    dati: {
      muro: riforma.muro, sagome: riforma.sagome, size: scatto.size,
      orizzonte: json('.cache/facciate/proposte', scatto.sha256.slice(0, 16) + '-cd353890.json').cielo,
    },
  },
]

function verifica(camera, { muro, punti, dati: { size }, tolleranzaPx }) {
  if (!camera) return null
  const view = ottica(camera, size), { punto } = parete(muro)
  const erroriPx = punti.map(p => {
    const q = view.pixel(punto(p.muro))
    return q ? Math.hypot(q[0] - p.pixel[0], q[1] - p.pixel[1]) : null
  })
  const peggiorPx = erroriPx.includes(null) ? null : Math.max(...erroriPx)
  return {
    erroriPx,
    mediaPx: peggiorPx == null ? null : erroriPx.reduce((s, v) => s + v, 0) / erroriPx.length,
    peggiorPx,
    puntiOltreTolleranza: tolleranzaPx == null ? null : erroriPx.filter(px => px == null || px > tolleranzaPx).length,
    entroTolleranza: tolleranzaPx == null ? null : peggiorPx != null && peggiorPx <= tolleranzaPx,
  }
}

const risultati = { base: new Map(), moge: new Map() }
const misure = []
for (const [i, prova] of prove.entries()) {
  const { foto, dati } = prova, stima = moge.foto[foto.id]
  if (!stima || stima.sha256 !== foto.sha256) throw Error('Stima MoGe per una foto diversa da ' + foto.id)
  const { segmenti, size } = json('.cache/facciate/segmenti', foto.sha256.slice(0, 16) + '.json')
  if (size.some((v, j) => v !== dati.size[j])) throw Error('Scala errata dei segmenti di ' + foto.id)
  for (const modo of i % 2 ? ['moge', 'base'] : ['base', 'moge']) {
    const inizio = performance.now()
    const posa = await trovaCamera({ ...dati, segmenti, stimaMonoculare: modo === 'moge' ? stima : undefined },
      { processi: 8, prove: ['strada'] })
    risultati[modo].set(foto.id, posa)
    const [camera] = posa.candidate
    const esito = {
      foto: foto.id, modo, secondi: (performance.now() - inizio) / 1000,
      fiducia: posa.livello, margine: posa.margine, camera, verifica: verifica(camera, prova),
    }
    console.log(JSON.stringify(esito))
    misure.push(esito)
  }
}

const serie = {}
for (const modo of Object.keys(risultati)) {
  const { gruppi } = await automatizza(partecipanti, coppie, manifest, f => risultati[modo].get(f.id))
  serie[modo] = gruppi
}
writeFileSync(join(radice, lavoro, 'moge-confronto.json'), JSON.stringify({ moge, misure, serie }, null, 2) + '\n')
