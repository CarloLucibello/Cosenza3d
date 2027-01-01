// The maintainer's app: contributions, walls and photo requests on one page. It listens on 127.0.0.1 only and every request is checked.
import { fork } from 'node:child_process'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync, openSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { setPriority } from 'node:os'
import { extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ricognizioni from '../../docs/foto-citta/loreto-misasi.json' with { type: 'json' }
import { mappaFoto } from '../mappa-foto.mjs'
import { radice as radiceProgetto } from '../facciate/archivio.mjs'
import { citta, muroDi, quotaTetto } from '../facciate/citta.mjs'
import { ottica, parete } from '../facciate/geometria.mjs'
import { fotoRiservate } from '../facciate/riservate.mjs'
import { catalogo, scatto } from '../riferimenti.mjs'
import { fetchPhotoCounts, photoCatalogue } from '../../src/site/catalogo-foto.ts'
import { publicSite } from '../../src/site/indirizzo.ts'
import { verificationHref } from '../../src/site/links.ts'
import { photoCoverage } from '../../src/site/luogo.ts'
import { destinazioniMuri } from '../serie/generici.mjs'
import { apriDeposito } from './deposito.mjs'
import { conservaLettura, impedimento, prospettoDi } from './muro.mjs'
import { posaDocumentata } from './pose-documentate.mjs'
import { rapporto, registraDecisione, registraEsito } from './rapporto.mjs'
import { cameraValida, haGronda, impedimentoRiscontri, osservazioniValide, riscontriDi } from './riscontri.mjs'
import { FILE, pubblica as pubblicaRamo } from './pubblica.mjs'
import { apriRaccolta, configurazione, ErroreRaccolta, preparaContributo } from './raccolta.mjs'
import { preparaScatti } from './scatti.mjs'
import { sezioniStradali } from './sezioni.mjs'
import { classifica, indiceVie, lati, vistaDi } from './vie.mjs'

const qui = fileURLToPath(new URL('./', import.meta.url)), LIMITE = 1 << 20, ELENCO_VALIDO = 60_000, VICINI = 60
const JS = 'text/javascript; charset=utf-8'
const STATICI = {
  '/': ['app/index.html', 'text/html; charset=utf-8'], '/stile.css': ['app/stile.css', 'text/css; charset=utf-8'], '/icona.svg': ['../../public/drone.svg', 'image/svg+xml'],
  '/app/app.js': ['app/app.js', JS], '/app/base.js': ['app/base.js', JS], '/app/foto.js': ['app/foto.js', JS], '/app/muri.js': ['app/muri.js', JS], '/app/raccolta.js': ['app/raccolta.js', JS], '/app/sezioni.js': ['app/sezioni.js', JS], '/app/mappa.js': ['app/mappa.js', JS],
  '/app/scatti.js': ['app/scatti.js', JS],
  '/app/rapporto.js': ['app/rapporto.js', JS],
  '/regia/muro.mjs': ['muro.mjs', JS], '/facciate/geometria.mjs': ['../facciate/geometria.mjs', JS], '/facciate/scheda.mjs': ['../facciate/scheda.mjs', JS],
  '/loreto.svg': ['../../docs/foto-citta/loreto.svg', 'image/svg+xml'], '/misasi.svg': ['../../docs/foto-citta/misasi.svg', 'image/svg+xml'],
  '/manrope.woff2': ['../../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2', 'font/woff2'],
}
const IMMAGINI = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif' }
const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'

export class Errore extends Error { constructor(stato, message) { super(message); this.stato = stato } }
const json = file => JSON.parse(readFileSync(file, 'utf8'))

async function corpo(req) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new Errore(415, 'Servono dati JSON')
  const parti = []
  let size = 0
  for await (const c of req) { size += c.length; if (size > LIMITE) throw new Errore(413, 'Richiesta troppo grande'); parti.push(c) }
  try { return JSON.parse(Buffer.concat(parti).toString('utf8')) ?? {} } catch { throw new Errore(400, 'JSON non valido') }
}

/**
 * Starts the app. `servizio` is the collection service, null without it; `leggiSubito` starts with the catalogue photos;
 * `lettore` and `pubblica` are replaced in the tests.
 */
export async function avvia({ porta = 4390, radice = radiceProgetto, servizio = configurazione(radice), leggiSubito = true, lettore = resolve(qui, 'leggi.mjs'), pubblica = pubblicaRamo } = {}) {
  const deposito = apriDeposito(radice), { stato } = deposito, raccolta = servizio && apriRaccolta(servizio, deposito)
  const { edifici, ground } = citta(), destinazione = await destinazioniMuri(), perId = new Map(edifici.map(b => [b.id, b]))
  const vie = json(resolve(radice, 'public/data/vie.json')), trovaVia = indiceVie(vie), dati = (nome, vuoto) => { const f = resolve(radice, FILE[nome]); return existsSync(f) ? json(f) : vuoto }
  const zone = catalogo(), foto = zone.flatMap(z => z.foto), riservate = fotoRiservate(radiceProgetto, foto)
  const fonti = new Map(foto.filter(f => !f.storica && !riservate.ids.has(f.id) && !riservate.digests.has(f.sha256)).map(f => [f.id, f.url]))
  const schede = new Map(Object.entries(ricognizioni).map(([nome, { pianta, riprese, foto }]) => [nome, {
    pianta, riprese, riferimenti: Object.entries(foto).filter(([id]) => fonti.has(id)).map(([id, nota]) => ({ id, url: fonti.get(id), ...nota })),
  }]))
  const riferimenti = new Set(zone.flatMap(z => Object.keys(z.luoghi).map(k => z.id === 'atlante' ? 'settore-' + k : z.id + '_' + k)))
  const chiave = deposito.leggiFile('chiave.json') ?? randomBytes(24).toString('base64url')
  deposito.scriviFile('chiave.json', chiave)
  // Kept until now so that a discarded wall could be reopened.
  for (const [id, c] of Object.entries(stato.contributi)) if (c.letto && !c.senzaPosto) deposito.pulisci(id)
  let elenco = null, letto = 0, errore = null, inPubblicazione = false, mappa = null, graduatoria = null, chiuso = false, corrente = null

  // ---- Reading, one job at a time. Contributions go before the catalogue, which takes up from where it stopped.
  const coda = []
  let figlio = null, attivo = null, fase = '', erroreLettura = null
  const accoda = lavoro => {
    if (coda.some(l => l.tipo === lavoro.tipo && l.id === lavoro.id) || attivo?.tipo === lavoro.tipo && attivo.id === lavoro.id && !attivo.fermo) return
    if (lavoro.tipo === 'contributo') { coda.unshift(lavoro); if (attivo?.tipo === 'catalogo') { coda.push(attivo); figlio?.kill() } } else coda.push(lavoro)
    prossimo()
  }
  const prossimo = () => { if (!attivo && coda.length && !chiuso) corrente = leggi() }
  async function leggi() {
    attivo = coda.shift()
    const { tipo, id } = attivo, scheda = id && (stato.contributi[id] ??= {})
    erroreLettura = null
    try {
      let lavoro = { tipo, letti: stato.letti, riservate: stato.riservate }
      if (tipo === 'contributo') {
        const c = elenco?.find(c => c.id === id)
        if (!c?.foto?.length) throw Error('Contributo non trovato nell’elenco')
        fase = `${c.luogo ?? c.codice} · scarico ${c.foto.length} foto`
        const { loadImage } = await import('@napi-rs/canvas')
        const cartella = await preparaContributo(raccolta, deposito, c, async file => { const { width, height } = await loadImage(file); return { larghezza: width, altezza: height } })
        lavoro = { tipo, cartella, impronte: resolve(radice, '.cache/regia/impronte-foto.json'), riservate: stato.riservate, contributo: { id, codice: c.codice, luogo: c.luogo, riferimento: c.riferimento, edificio: c.edificio, solo_verifica: c.solo_verifica } }
        scheda.nota = null
      }
      if (chiuso || attivo.fermo) return
      const intera = await new Promise((fatto, rotto) => {
        const log = openSync(resolve(radice, '.cache/regia/lettura.log'), 'a', 0o600)
        figlio = fork(lettore, [], { cwd: radice, execArgv: ['--experimental-strip-types', '--no-warnings'], stdio: ['ignore', log, log, 'ipc'] })
        try { setPriority(figlio.pid, 10) } catch {}
        let finito = false
        figlio.on('message', m => {
          if (m.fase) fase = m.fase
          if (m.muro && !lavoro.contributo?.solo_verifica && !presente(m.muro.sagoma, m.muro.lato)) deposito.aggiungi({ ...m.muro, via: viaDi(m.muro) })
          if (m.letta) stato.letti.push(m.letta)
          if (m.riservate) stato.riservate = [...new Set([...stato.riservate, ...m.riservate])]
          if (m.utili && scheda) scheda.utili = m.utili
          if (m.verifiche && scheda) scheda.verifiche = m.verifiche
          if (m.nota) Object.assign(scheda, { nota: m.nota, senzaPosto: !!m.senzaPosto })
          if (m.muro || m.letta || m.riservate || m.nota) { graduatoria = null; deposito.salva() }
          if (m.fine) finito = true
          if (m.errore) rotto(Error(m.errore))
        })
        figlio.on('exit', (_, segnale) => finito || segnale ? fatto(finito) : rotto(Error('La lettura si è interrotta. Dettagli in .cache/regia/lettura.log')))
        figlio.on('error', rotto)
        figlio.send(lavoro)
      })
      // An interrupted reading starts again later.
      if (intera && scheda) scheda.letto = true
    } catch (e) {
      erroreLettura = e.message
      if (scheda) scheda.nota = 'Lettura non riuscita: ' + e.message
    } finally {
      if (attivo.fermo || scheda?.letto && !scheda.senzaPosto) deposito.pulisci(id)
      deposito.salva()
      attivo = figlio = null
      fase = ''
      prossimo()
    }
  }

  // ---- Walls
  const presente = (sagoma, lato, p = dati('prospetti', {})) => (p[sagoma] ?? p[sagoma.split(':')[0]])?.[lato]?.floors != null
  function viaDi({ sagoma, lato, muro }) {
    const b = perId.get(sagoma), l = b && lati(b).find(l => l.lato === lato), centro = [(muro.da[0] + muro.a[0]) / 2, (muro.da[1] + muro.a[1]) / 2]
    return (trovaVia(centro, l?.normale) ?? trovaVia(centro))?.nome ?? null
  }
  const muro = id => { const m = Object.hasOwn(stato.muri, id) && stato.muri[id]; if (!m) throw new Errore(404, 'Muro sconosciuto'); return m }
  const riscontri = m => riscontriDi(m, id => perId.get(id), posaDocumentata(m))
  const chiaveLato = ({ sagoma, lato }) => sagoma + '/' + lato
  const approvabileInGruppo = m => m.stato === 'nuovo' && m.fiducia === 'alta' && !m.letturaBassa && !m.propostaBassa &&
    (!m.misure || ((!m.latoMisure || m.latoMisure === chiaveLato(m)) && !impedimentoRiscontri(riscontri(m))))
  const riassunto = m => {
    const { id, stato, via, fiducia, origine } = m
    return { id, stato, via, fiducia, titolo: origine.titolo, origine: origine.tipo, inGruppo: approvabileInGruppo(m) }
  }
  function grondeVisibili(vicini, { camera, size }) {
    if (!cameraValida(camera)) return []
    const view = ottica(camera, size)
    return vicini.flatMap(b => b.ring.flatMap((_, lato) => {
      if (!haGronda(b, lato)) return []
      const muro = muroDi(b, lato), { lunghezza, punto, coordinate } = parete(muro)
      if (coordinate(view.centro).out <= 0 || lunghezza < 1) return []
      const inFoto = [0, .25, .5, .75, 1].some(t => {
        const [x, , z] = punto([t * lunghezza, 0]), p = view.pixel([x, quotaTetto(b, [x, z]), z])
        return p && p.every((v, i) => v >= 0 && v < size[i])
      })
      return inFoto ? [{ sagoma: b.id, lato, muro, via: viaDi({ sagoma: b.id, lato, muro }) }] : []
    })).sort((a, b) => (a.via ?? '').localeCompare(b.via ?? '') || a.sagoma.localeCompare(b.sagoma) || a.lato - b.lato)
  }
  function scegliMuro(sagoma, lato) {
    const b = perId.get(sagoma)
    if (!Number.isInteger(lato) || !b?.ring[lato] || destinazione(sagoma, lato).tipo !== 'generico')
      throw new Errore(422, 'Questo lato non è disponibile per un muro generico.')
    return muroDi(b, lato)
  }
  const oggetti = m => { const file = resolve(radice, '.cache/facciate/proposte', m.sha256.slice(0, 16) + '-cd353890.json'); return existsSync(file) ? json(file).oggetti : [] }
  function dettaglio(id) {
    const m = muro(id), centro = [0, 1].map(i => (m.muro.da[i] + m.muro.a[i]) / 2)
    const vicini = edifici.filter(b => b.ring.some(p => Math.hypot(p[0] - centro[0], p[1] - centro[1]) < VICINI))
    const { file, ...pubblico } = m
    return { ...pubblico, riscontri: riscontri(m), gronde: grondeVisibili(vicini, m), oggetti: oggetti(m).filter(o => ['finestra', 'porta', 'balcone', 'arco'].includes(o.classe)), sagome: vicini.map(b => ({ id: b.id, ring: b.ring })),
      lati: vicini.flatMap(b => lati(b).filter(l => destinazione(b.id, l.lato).tipo === 'generico').map(l => ({ sagoma: b.id, lato: l.lato, muro: muroDi(b, l.lato) }))).filter(l => l.muro.alto - l.muro.basso > 3) }
  }
  function decidi(id, { azione, ...modifiche }) {
    const m = muro(id)
    if (m.stato === 'pubblicato') throw new Errore(409, 'Questo muro è già in una pull request.')
    if (azione === 'salva-riscontri') {
      if (m.stato !== 'nuovo') throw new Errore(409, 'Riapri il muro per cambiare i riscontri.')
      const { sagoma = m.sagoma, lato = m.lato, misure } = modifiche
      if (!cameraValida(m.camera)) throw new Errore(422, 'Manca la posa della lettura.')
      if (!osservazioniValide(misure, m.size)) throw new Errore(422, 'Controlla punti e tolleranze dei riscontri.')
      const { guide, gronda, tolleranzaPx } = misure
      const osservate = { guide, tolleranzaPx, gronda: gronda && { sagoma: gronda.sagoma, lato: gronda.lato, pixel: gronda.pixel, tolleranzaM: gronda.tolleranzaM, fonte: gronda.fonte.trim() } }
      const risultato = riscontri({ ...m, sagoma, lato, muro: scegliMuro(sagoma, lato), misure: osservate })
      m.misure = osservate
      m.latoMisure = chiaveLato({ sagoma, lato })
      deposito.salva()
      return { misure: osservate, riscontri: risultato }
    }
    if (azione === 'approva') {
      const { sagoma = m.sagoma, lato = m.lato, angoli = m.angoli, piani = m.piani, aperture = m.aperture } = modifiche
      const next = { ...m, sagoma, lato, muro: scegliMuro(sagoma, lato), angoli, piani, aperture }
      conservaLettura(m, next)
      const problema = impedimentoRiscontri(riscontri(next)) ?? impedimento(next)
      if (problema) throw new Errore(422, problema)
      if (Object.values(stato.muri).some(o => o !== m && o.sagoma === sagoma && o.lato === lato && o.stato === 'approvato')) throw new Errore(409, 'Hai già approvato questo muro da un’altra foto.')
      registraDecisione(stato, m, next, modifiche.tempoMs)
      Object.assign(m, next, { stato: 'approvato', prospetto: prospettoDi(next), via: viaDi(next) })
    } else if (azione === 'scarta' || azione === 'riapri') {
      if (azione === 'scarta') registraDecisione(stato, m, null, modifiche.tempoMs)
      m.stato = azione === 'scarta' ? 'scartato' : 'nuovo'
    } else throw new Errore(400, 'Azione sconosciuta')
    graduatoria = null
    deposito.salva()
    return riassunto(m)
  }

  // ---- Contributions
  function soggetto(c, edificio) {
    if (perId.has(edificio)) return 'edificio-' + edificio
    return riferimenti.has(c.riferimento) ? c.riferimento : null
  }
  function visteDi(c) {
    if (c.solo_verifica) return {}
    if (c.viste) return c.viste
    const passi = c.modo === 'palazzo' && c.stato !== 'approvato' ? ['scorcio', 'frontale', 'scorcio', 'dettaglio'] : []
    return Object.fromEntries(c.foto.flatMap((id, i) => c.riservate?.includes(id) ? [] : [[id, passi[i] ?? 'incerta']]))
  }
  async function aggiorna(forza) {
    if (!raccolta?.collegata) { elenco = null; return }
    if (elenco && !forza && Date.now() - letto < ELENCO_VALIDO) return
    try {
      const { contributi, archivio } = await raccolta.elenco(['ricevuto', 'in_revisione', 'approvato'])
      for (const c of contributi) {
        if (c.soggetto?.startsWith('edificio-')) c.edificio = c.soggetto.slice('edificio-'.length)
        else c.edificio = stato.contributi[c.id]?.edificio ?? c.edificio
        if (c.stato === 'approvato' && c.viste === null) {
          const viste = visteDi(c), chiave = soggetto(c, c.edificio)
          if (!Object.keys(viste).length) continue
          const risultato = await raccolta.approvaCatalogo(c, chiave, viste, true)
          if (risultato.stato === 'approvato') Object.assign(c, { soggetto: chiave, viste })
        }
      }
      elenco = Object.assign(contributi, { archivio })
      letto = Date.now()
      errore = null
      graduatoria = null
      for (const c of contributi) if (c.stato === 'approvato' && c.foto.length && !c.usate && !stato.contributi[c.id]?.letto) accoda({ tipo: 'contributo', id: c.id })
    } catch (e) { errore = e.message; if (e.stato === 401) elenco = null }
  }
  const contributo = id => { const c = elenco?.find(c => c.id === id); if (!c) throw new Errore(404, 'Contributo non trovato: aggiorna la pagina.'); return c }
  async function valuta(id, { stato: nuovo, edificio, viste }) {
    const c = contributo(id)
    if (!['approvato', 'respinto', 'ricevuto'].includes(nuovo)) throw new Errore(400, 'Stato non valido')
    if (edificio !== undefined && c.solo_verifica) throw new Errore(422, 'Le passeggiate di verifica non si usano per leggere i muri.')
    if (edificio !== undefined && !perId.has(edificio)) throw new Errore(422, 'Edificio sconosciuto')
    const previste = visteDi(c)
    if (viste !== undefined && (!viste || typeof viste !== 'object' || Array.isArray(viste)
      || Object.keys(viste).length !== Object.keys(previste).length
      || Object.entries(viste).some(([id, tipo]) => !Object.hasOwn(previste, id) || !['incerta', 'frontale', 'scorcio', 'dettaglio', 'alto'].includes(tipo))))
      throw new Errore(422, 'Controlla le viste della serie.')
    if (nuovo === 'approvato' && Object.keys(previste).length) {
      const chiave = soggetto(c, edificio ?? c.edificio)
      const risultato = await raccolta.approvaCatalogo(c, chiave, viste ?? previste)
      if (risultato.stato !== nuovo) throw new Errore(409, 'Serie cambiata. Aggiorna la pagina.')
      Object.assign(c, { stato: nuovo, soggetto: chiave, viste: viste ?? previste, edificio: edificio ?? c.edificio })
    } else if (nuovo !== c.stato) c.stato = (await raccolta.cambiaStato(id, nuovo)).stato
    graduatoria = null
    const scheda = stato.contributi[id] ??= {}
    if (edificio) Object.assign(scheda, { edificio, letto: false, nota: null, senzaPosto: false })
    if (nuovo === 'approvato') { if (c.foto.length && !c.usate && !scheda.letto) accoda({ tipo: 'contributo', id }) }
    else {
      const i = coda.findIndex(l => l.id === id)
      if (i >= 0) coda.splice(i, 1)
      if (attivo?.id === id) { attivo.fermo = true; figlio?.kill() }
      for (const m of Object.values(stato.muri)) if (m.origine.contributo === id && m.stato !== 'pubblicato') delete stato.muri[m.id]
      scheda.letto = false
      if (nuovo === 'respinto') deposito.pulisci(id)
    }
    deposito.salva()
    return { stato: c.stato }
  }

  // ---- Photo requests and publication
  const richieste = () => {
    const attuali = new Set(dati('vie', { vie: [] }).vie)
    for (const [nome, chiesta] of Object.entries({ ...stato.vieInviate, ...stato.vie })) if (chiesta) attuali.add(nome); else attuali.delete(nome)
    return attuali
  }
  let sezioni
  async function vieDaFotografare() {
    if (!graduatoria) {
      const conteggi = servizio ? await fetchPhotoCounts(servizio.url, servizio.chiave) : null
      const { byBuilding } = photoCatalogue(mappa ??= mappaFoto(), conteggi)
      const prospetti = dati('prospetti', {})
      const approvati = new Set(Object.values(stato.muri).filter(m => ['approvato', 'pubblicato'].includes(m.stato)).map(chiaveLato))
      graduatoria = classifica({ vie, edifici,
        fatto: (id, lato) => destinazione(id, lato).tipo === 'dedicato' || approvati.has(id + '/' + lato)
          || presente(id, lato, prospetti),
        copertura: id => photoCoverage(byBuilding.get(id)),
      })
    }
    const chieste = richieste()
    sezioni ??= sezioniStradali(radice, edifici)
    return graduatoria.map(({ edifici, fronti, ...v }) => {
      const scheda = schede.get(v.nome)
      return { ...v, chiesta: chieste.has(v.nome), scheda: scheda && { ...scheda, tratto: sezioni.get(v.nome) } }
    })
  }
  let pianifica, escluse
  async function scatti(nome) {
    if (!graduatoria) await vieDaFotografare()
    const via = graduatoria.find(v => v.nome === nome)
    if (!via) throw new Errore(404, 'Via sconosciuta')
    if (!pianifica || escluse !== stato.riservate) {
      escluse = stato.riservate
      const protette = new Set(foto.filter(f => riservate.ids.has(f.id) || riservate.digests.has(f.sha256) || escluse.includes(f.sha256)).map(f => scatto(f.id)))
      const lavoro = new Map(foto.filter(f => fonti.has(f.id) && !protette.has(scatto(f.id))).map(f => [f.id, f.sha256]))
      pianifica = preparaScatti({ edifici, ground }, json(resolve(radice, 'public/data/marciapiedi.json')).strips, lavoro)
    }
    const pianta = ricognizioni[nome]?.lati
    return pianifica(pianta ? Object.values(pianta) : via.fronti).map(m => ({
      ...m, verifica: new URL(verificationHref(m.chiave.split('/')[0]), publicSite).href,
    }))
  }
  function bozza() {
    const muri = Object.values(stato.muri).filter(m => m.stato === 'approvato')
    const avvisi = [...Map.groupBy(muri.filter(m => m.origine.codice), m => m.origine.codice)].map(([codice, [m]]) => ({
      codice, elementi: ['Facciata in ' + (m.via ?? 'città')], novita: `disegnare piani e finestre di un palazzo ${m.via ? 'in ' + m.via : 'della città'} come sono davvero`, vista: vistaDi(m.muro, edifici, ground), a_piedi: true, confronto: false,
    }))
    return { muri: muri.map(({ id, sagoma, lato, via, prospetto }) => ({ id, sagoma, lato, via, prospetto })), vie: { ...stato.vie }, avvisi }
  }
  async function invia() {
    const b = bozza()
    if (!b.muri.length && !Object.keys(b.vie).length) throw new Errore(409, 'Non c’è nulla da pubblicare.')
    if (inPubblicazione) throw new Errore(409, 'La pubblicazione è già in corso.')
    inPubblicazione = true
    try {
      const { url } = await pubblica(radice, b)
      for (const { id } of b.muri) Object.assign(stato.muri[id], { stato: 'pubblicato', pr: url })
      stato.vieInviate = { ...stato.vieInviate, ...b.vie }
      for (const v of Object.keys(b.vie)) if (stato.vie[v] === b.vie[v]) delete stato.vie[v]
      stato.ultima = url
      for (const id of new Set(b.muri.map(m => stato.muri[m.id].origine.contributo).filter(Boolean))) deposito.pulisci(id)
      deposito.salva()
      return { url }
    } catch (e) { throw new Errore(502, 'Pubblicazione non riuscita: ' + (e.stderr?.trim().split('\n').at(-1) || e.message)) } finally { inPubblicazione = false }
  }

  async function situazione(forza) {
    await aggiorna(forza)
    const b = bozza(), { byte, limite } = elenco?.archivio ?? {}, spazio = Math.floor(100 * byte / limite)
    const schede = (elenco ?? []).map(c => ({ ...c, viste: visteDi(c), nota: stato.contributi[c.id]?.nota ?? null, senzaPosto: !!stato.contributi[c.id]?.senzaPosto }))
    return {
      raccolta: { disponibile: !!raccolta, collegata: !!raccolta?.collegata, errore, archivio: spazio > 80 ? spazio : null },
      contributi: schede.filter(c => c.stato !== 'approvato' || c.senzaPosto),
      catalogo: schede.filter(c => c.stato === 'approvato' && !c.senzaPosto && Object.keys(c.viste).length),
      muri: Object.values(stato.muri).map(riassunto),
      lettura: { attiva: !!attivo, fase, coda: coda.length, errore: erroreLettura },
      bozza: { muri: b.muri.length, vie: Object.keys(b.vie).length, avvisi: b.avvisi.length }, ultima: stato.ultima ?? null,
    }
  }

  async function provaStrada(dati) {
    await aggiorna(true)
    if (!elenco || errore) throw new Errore(409, errore ?? 'Collega la raccolta in Foto per leggere il rapporto.')
    if (dati !== undefined) {
      const problema = registraEsito(stato, elenco, dati)
      if (problema) throw new Errore(422, problema)
      deposito.salva()
    }
    return rapporto(stato, elenco)
  }

  // ---- HTTP
  let host = []
  const rispondi = (res, codice, tipo, corpo, extra = {}) => {
    res.writeHead(codice, { 'Content-Type': tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", ...extra })
    res.end(corpo)
  }
  const uguale = v => { const [a, b] = [Buffer.from(v ?? ''), Buffer.from(chiave)]; return a.length === b.length && timingSafeEqual(a, b) }
  const immagine = (res, file) => { if (!existsSync(file)) throw new Errore(404, 'Foto non disponibile'); rispondi(res, 200, IMMAGINI[extname(file).toLowerCase()] ?? 'application/octet-stream', readFileSync(file), { 'Cache-Control': 'private, max-age=3600' }) }
  const rotte = [
    ['GET', /^\/api\/stato$/, (_, __, url) => situazione(url.searchParams.has('aggiorna'))],
    ['GET', /^\/api\/mappa$/, () => { const { buildings, roads, rivers, labels } = mappa ??= mappaFoto(); return { buildings, roads, rivers, labels, vie } }],
    ['GET', /^\/api\/vie$/, () => vieDaFotografare()],
    ['GET', /^\/api\/rapporto$/, () => provaStrada()],
    ['POST', /^\/api\/rapporto$/, (_, dati) => provaStrada(dati)],
    ['GET', /^\/api\/scatti$/, (_, __, url) => scatti(url.searchParams.get('via'))],
    // One street, or with `nomi` all the requested ones.
    ['POST', /^\/api\/vie$/, (_, { nome, chiesta, nomi }) => {
      const cambi = Array.isArray(nomi) ? new Map([...[...richieste()].map(v => [v, false]), ...nomi.map(v => [v, true])]) : new Map([[nome, chiesta]])
      if ([...cambi].some(([v, c]) => !vie.some(({ nome }) => nome === v) || typeof c !== 'boolean')) throw new Errore(422, 'Via sconosciuta')
      for (const [v, c] of cambi) { delete stato.vie[v]; if (richieste().has(v) !== c) stato.vie[v] = c }
      deposito.salva()
      return {}
    }],
    ['GET', /^\/api\/muri\/([\w-]+)$/, ([id]) => dettaglio(id)],
    ['POST', /^\/api\/muri\/([\w-]+)$/, ([id], corpo) => decidi(id, corpo)],
    ['POST', /^\/api\/muri$/, (_, { azione }) => {
      if (azione !== 'conferma-sicuri') throw new Errore(400, 'Azione sconosciuta')
      return Object.values(stato.muri).filter(approvabileInGruppo).flatMap(m => { try { return [decidi(m.id, { azione: 'approva' })] } catch { return [] } })
    }],
    ['POST', new RegExp(`^/api/contributi/(${UUID})$`), ([id], corpo) => valuta(id, corpo)],
    ['POST', /^\/api\/accesso$/, async (_, { email, codice }) => {
      if (!raccolta) throw new Errore(409, 'La raccolta non è configurata.')
      if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+$/.test(email)) throw new Errore(422, 'Scrivi un indirizzo email valido.')
      if (codice === undefined) await raccolta.chiediCodice(email)
      else { await raccolta.confermaCodice(email, String(codice).replace(/\s/g, '')); await aggiorna(true) }
      return { collegata: raccolta.collegata }
    }],
    ['POST', /^\/api\/esci$/, () => { raccolta?.esci(); elenco = null; return {} }],
    ['POST', /^\/api\/pubblica$/, () => invia()],
  ]
  async function gestisci(req, res) {
    const url = new URL(req.url, 'http://x'), { pathname } = url
    if (!host.includes(req.headers.host)) throw new Errore(403, 'Indirizzo non consentito')
    if (!['GET', 'POST'].includes(req.method)) throw new Errore(405, 'Metodo non consentito')
    if (req.method === 'POST' && !host.some(h => req.headers.origin === 'http://' + h)) throw new Errore(403, 'Origine non consentita')
    if (pathname === '/' && url.searchParams.has('chiave')) {
      if (!uguale(url.searchParams.get('chiave'))) throw new Errore(403, 'Chiave non valida: usa l’indirizzo stampato nel terminale.')
      return rispondi(res, 303, 'text/plain', '', { Location: '/', 'Set-Cookie': `regia=${chiave}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000` })
    }
    // Other people of this computer can reach the port, not the key.
    if (!uguale(/(?:^|;\s*)regia=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1])) throw new Errore(403, 'Apri la Regia dall’indirizzo stampato nel terminale.')
    if (req.method === 'GET' && Object.hasOwn(STATICI, pathname)) { const [file, tipo] = STATICI[pathname]; return rispondi(res, 200, tipo, readFileSync(resolve(qui, file))) }
    const foto = /^\/api\/muri\/([\w-]+)\/foto$/.exec(pathname)
    if (req.method === 'GET' && foto) return immagine(res, muro(foto[1]).file)
    const cattura = new RegExp(`^/api/contributi/(${UUID})/cattura$`).exec(pathname)
    if (req.method === 'GET' && cattura) {
      const id = cattura[1]
      if (!contributo(id).cattura) throw new Errore(404, 'Cattura non trovata')
      return rispondi(res, 200, 'image/jpeg', await raccolta.cattura(id))
    }
    const scatto = new RegExp(`^/api/contributi/(${UUID})/foto/(${UUID})(/originale)?$`).exec(pathname)
    if (req.method === 'GET' && scatto) {
      const [, id, fotoId, intera] = scatto
      if (!contributo(id).foto.includes(fotoId)) throw new Errore(404, 'Foto non trovata')
      if (!intera) return immagine(res, (await raccolta.anteprima(id, fotoId)).file)
      const { nome, dati } = await raccolta.originale(fotoId)
      return rispondi(res, 200, 'application/octet-stream', dati, { 'Content-Disposition': `attachment; filename="${nome.replace(/[^\w.-]/g, '_')}"` })
    }
    for (const [metodo, forma, azione] of rotte) {
      const trovata = metodo === req.method && forma.exec(pathname)
      if (trovata) return rispondi(res, 200, 'application/json; charset=utf-8', JSON.stringify(await azione(trovata.slice(1), metodo === 'POST' ? await corpo(req) : null, url)))
    }
    throw new Errore(404, 'Non trovato')
  }
  const server = createServer((req, res) => gestisci(req, res).catch(e => {
    const noto = e instanceof Errore || e instanceof ErroreRaccolta
    if (!noto) console.error(e)
    if (res.headersSent) return res.destroy()
    rispondi(res, noto ? e.stato : 500, 'application/json; charset=utf-8', JSON.stringify({ errore: noto ? e.message : 'Errore interno: ' + e.message }), e.stato === 413 ? { Connection: 'close' } : {})
  }))
  await new Promise((ok, no) => {
    server.once('error', e => no(e.code === 'EADDRINUSE' ? new Error(`La porta ${porta} è occupata: forse la Regia è già aperta, altrimenti usa --porta`) : e))
    server.listen(porta, '127.0.0.1', ok)
  })
  const { port } = server.address()
  host = [`127.0.0.1:${port}`, `localhost:${port}`]
  if (leggiSubito) { coda.push({ tipo: 'catalogo' }); void aggiorna(true).finally(prossimo) }
  return { indirizzo: `http://localhost:${port}/?chiave=${chiave}`, chiudi: async () => { chiuso = true; figlio?.kill(); server.closeAllConnections(); await Promise.all([corrente, new Promise(ok => server.close(ok))]) } }
}
