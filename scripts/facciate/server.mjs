// Local server of the review page: one record, one browser, nothing else. It listens on 127.0.0.1 only and every request is checked.
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { catalogo } from '../riferimenti.mjs'
import { esportaFile, leggi, percorsoFoto, proponi, radice, salva, verifica } from './archivio.mjs'

const qui = fileURLToPath(new URL('./', import.meta.url))
const file = id => resolve(radice, 'docs/riferimenti/facciate', id + '.json')
const statici = {
  '/': ['revisione.html', 'text/html; charset=utf-8'], '/revisione.html': ['revisione.html', 'text/html; charset=utf-8'],
  '/file.mjs': ['file.mjs', 'text/javascript; charset=utf-8'],
  '/revisione.js': ['revisione.js', 'text/javascript; charset=utf-8'], '/geometria.mjs': ['geometria.mjs', 'text/javascript; charset=utf-8'], '/scheda.mjs': ['scheda.mjs', 'text/javascript; charset=utf-8'],
}
const IMMAGINI = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }
const LIMITE = 4 << 20
const impronta = buffer => createHash('sha256').update(buffer).digest('hex')

class Errore extends Error { constructor(stato, message) { super(message); this.stato = stato } }

function corpo(req) {
  return new Promise((ok, no) => {
    const parti = []
    let size = 0
    req.on('data', c => {
      size += c.length
      if (size > LIMITE) { parti.length = 0; no(new Errore(413, 'Richiesta troppo grande')) } else parti.push(c)
    })
    req.on('end', () => ok(Buffer.concat(parti).toString('utf8')))
    req.on('error', no)
  })
}
async function json(req, obbligatorio = true) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) {
    if (!obbligatorio && !Number(req.headers['content-length'] ?? 0)) return null
    throw new Errore(415, 'Servono dati JSON')
  }
  try { return JSON.parse(await corpo(req)) } catch (e) { throw e instanceof Errore ? e : new Errore(400, 'JSON non valido') }
}

/** Serves the page for the record `id`. Resolves with the server once it listens. */
export async function servi(id, { porta = 4390 } = {}) {
  const zone = catalogo()
  leggi(id, zone)
  const percorsi = new Map(), letta = () => { const raw = readFileSync(file(id)); return { raw, scheda: verifica(JSON.parse(raw), zone) } }
  let consentiti = []

  const rispondi = (res, stato, tipo, dati, extra = {}) => {
    res.writeHead(stato, { 'Content-Type': tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', ...extra })
    res.end(dati)
  }
  const dati = (res, stato, v) => rispondi(res, stato, 'application/json; charset=utf-8', JSON.stringify(v))

  async function gestisci(req, res) {
    const url = new URL(req.url, 'http://x'), { pathname } = url, scrive = req.method !== 'GET'
    if (!consentiti.includes(req.headers.host)) throw new Errore(403, 'Indirizzo non consentito')
    if (!['GET', 'PUT', 'POST'].includes(req.method)) throw new Errore(405, 'Metodo non consentito')
    if (scrive && !consentiti.map(h => 'http://' + h).includes(req.headers.origin)) throw new Errore(403, 'Origine non consentita')

    if (!scrive && statici[pathname]) {
      const [nome, tipo] = statici[pathname]
      return rispondi(res, 200, tipo, readFileSync(resolve(qui, nome)), pathname === '/' || pathname.endsWith('.html')
        ? { 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; form-action 'none'" } : {})
    }
    if (!scrive && pathname === '/api/scheda') {
      const { raw, scheda } = letta()
      return dati(res, 200, { scheda, impronta: impronta(raw) })
    }
    if (req.method === 'PUT' && pathname === '/api/scheda') {
      const { scheda, impronta: attesa } = await json(req) ?? {}
      if (scheda?.id !== id) throw new Errore(422, `Questa pagina modifica solo la scheda ${id}`)
      try { verifica(scheda, zone) } catch (e) { throw new Errore(422, e.message) }
      const attuale = impronta(readFileSync(file(id)))
      if (attuale !== attesa) return dati(res, 409, { errore: 'Il file è cambiato sul disco dopo averlo caricato: ricarica la pagina per non perdere il lavoro altrui, oppure salva una copia delle tue modifiche.', impronta: attuale })
      salva(scheda)
      return dati(res, 200, { impronta: impronta(readFileSync(file(id))) })
    }
    const foto = pathname.match(/^\/api\/foto\/([a-z0-9-]+)$/)?.[1]
    if (!scrive && foto) {
      if (!letta().scheda.foto.some(f => f.id === foto)) throw new Errore(404, 'La scheda non usa questa foto')
      let path = percorsi.get(foto)
      if (!path) { try { percorsi.set(foto, path = percorsoFoto(foto, zone)) } catch (e) { throw new Errore(404, e.message) } }
      return rispondi(res, 200, IMMAGINI[extname(path).toLowerCase()] ?? 'application/octet-stream', readFileSync(path), { 'Cache-Control': 'private, max-age=3600' })
    }
    if (req.method === 'POST' && pathname === '/api/proponi') {
      const f = url.searchParams.get('foto'), body = await json(req, false)
      let scheda
      try { scheda = verifica(body?.scheda ?? letta().scheda, zone) } catch (e) { throw new Errore(422, e.message) }
      if (scheda.id !== id) throw new Errore(422, `Questa pagina modifica solo la scheda ${id}`)
      try { return dati(res, 200, proponi(scheda, f, zone)) } catch (e) { throw new Errore(422, e.message) }
    }
    const cerca = req.method === 'POST' && pathname.match(/^\/api\/(posa|rifinisci|citta)$/)?.[1]
    if (cerca) {
      const { scheda: bozza, camera } = await json(req) ?? {}, { posaFoto, rifinisciFoto, sovrapposizione, tonda } = await import('./automatica.mjs')
      let scheda
      try { scheda = verifica(bozza, zone) } catch (e) { throw new Errore(422, e.message) }
      const f = scheda.foto.find(f => f.id === url.searchParams.get('foto'))
      if (scheda.id !== id || !f) throw new Errore(422, 'La scheda non usa questa foto')
      if (cerca !== 'posa' && !(camera?.pose?.length === 5 && [...camera.pose, camera.fov, camera.roll ?? 0].every(Number.isFinite) && camera.fov > 5 && camera.fov < 150)) throw new Errore(422, 'Camera non valida')
      try {
        if (cerca === 'citta') return dati(res, 200, sovrapposizione(scheda, f, { roll: 0, ...camera }, zone))
        if (cerca === 'rifinisci') return dati(res, 200, { camera: rifinisciFoto(scheda, f, { roll: 0, ...camera }, zone) })
        const { candidate, livello, margine, prove } = await posaFoto(scheda, f, { zone })
        return dati(res, 200, { livello, margine, prove, posa: f.posa, candidate: candidate.map(c => ({ ...tonda(c), specchiata: !!c.specchiata, punteggio: +c.punteggio.toFixed(1) })) })
      } catch (e) { throw new Errore(422, e.message) }
    }
    if (req.method === 'POST' && pathname === '/api/esporta') {
      const scheda = letta().scheda
      try { return dati(res, 200, { uguale: esportaFile(scheda, url.searchParams.has('controlla')), uscita: scheda.uscita }) } catch (e) { throw new Errore(422, e.message) }
    }
    throw new Errore(404, 'Non trovato')
  }

  const server = createServer((req, res) => {
    gestisci(req, res).catch(e => {
      if (!(e instanceof Errore)) console.error(e)
      if (e.stato === 413) res.setHeader('Connection', 'close')
      if (!res.headersSent) dati(res, e instanceof Errore ? e.stato : 500, { errore: e instanceof Errore ? e.message : 'Errore interno: ' + e.message })
      else res.destroy()
    })
  })
  await new Promise((ok, no) => {
    server.once('error', e => no(new Error(e.code === 'EADDRINUSE' ? `La porta ${porta} è occupata: scegline un'altra` : e.message)))
    server.listen(porta, '127.0.0.1', ok)
  })
  const { port } = server.address()
  consentiti = [`127.0.0.1:${port}`, `localhost:${port}`]
  console.log(`Revisione di ${id}: http://127.0.0.1:${port}/`)
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [id, porta] = process.argv.slice(2)
  servi(id, porta ? { porta: +porta } : {}).catch(e => { console.error(e.message); process.exitCode = 1 })
}
