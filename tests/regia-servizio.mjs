// A stand-in for the collection service, with only what the Regia asks for.
import { isDeepStrictEqual } from 'node:util'
import { createServer } from 'node:http'
import { muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { parete } from '../scripts/facciate/geometria.mjs'
import { gpsAt } from '../src/coordinate.ts'

export const CHIAVE = 'sb_publishable_regia_collaudo', CODICE = '123456'

/** What a phone records in front of a wall, as the service lists it. */
export function scattoVerso(sagoma, lato, { distanza = 26, ...altro } = {}) {
  const muro = muroDi(sagome([sagoma])[0], lato), { punto, lunghezza, fuori } = parete(muro), [x, , z] = punto([lunghezza * .4, 0], distanza)
  const { latitude, longitude } = gpsAt(x, z)
  return { larghezza: 1200, altezza: 800, latitudine: latitude, longitudine: longitude, gps_precisione: 6, direzione: (Math.atan2(-fuori[0], fuori[2]) * 180 / Math.PI + 364) % 360, nord: 'T', inclinazione: 14, ...altro }
}

const SOGGETTO = /^(edificio-[a-z0-9_-]+(:[0-9]+)?|settore-[a-z][0-9]+|[a-z0-9-]+_[a-z0-9_-]+)$/
const valide = (c, viste) => JSON.stringify(Object.keys(viste).sort()) === JSON.stringify(c.foto.filter(id => !c.riservate?.includes(id)).sort())
  && Object.values(viste).every(lista => Array.isArray(lista) && lista.length <= 24 && new Set(lista.map(v => v.soggetto)).size === lista.length
    && lista.every(v => Object.keys(v).sort().join() === 'soggetto,vista' && SOGGETTO.test(v.soggetto) && ['frontale', 'scorcio', 'dettaglio', 'alto', 'incerta', 'assente'].includes(v.vista)))

/** `contributi` as the service lists them, `foto` from the id of a photo to its bytes, `metadati` from the id of a photo to its data. */
export async function servizioFinto({ contributi, foto, metadati = () => null }) {
  const chiamate = [], sessione = { access_token: 'gettone', refresh_token: 'rinnovo', expires_in: 3600 }
  const server = createServer(async (req, res) => {
    const rispondi = (dati, codice = 200) => { res.writeHead(codice, { 'content-type': 'application/json' }); res.end(JSON.stringify(dati)) }
    const file = /^\/file\/([\w-]+)$/.exec(req.url)
    if (file) { res.writeHead(200, { 'content-type': 'image/jpeg' }); return res.end(foto.get(file[1])) }
    const parti = []
    for await (const p of req) parti.push(p)
    const corpo = JSON.parse(Buffer.concat(parti).toString() || '{}'), path = req.url.split('?')[0].replace('/functions/v1/contributi', '')
    chiamate.push({ path, corpo })
    if (req.headers.apikey !== CHIAVE) return rispondi({}, 401)
    if (path === '/auth/v1/otp') return rispondi({})
    if (path === '/auth/v1/verify') return corpo.token === CODICE ? rispondi(sessione) : rispondi({}, 403)
    if (path === '/auth/v1/token') return rispondi(sessione)
    if (path === '/rest/v1/rpc/viste_raccolta') {
      const conta = scegli => {
        const conteggi = {}
        for (const c of contributi) if (c.stato === 'approvato' && c.viste && !c.solo_verifica) for (const lista of Object.values(c.viste)) for (const { soggetto, vista } of scegli(lista.filter(v => v.vista !== 'assente'))) {
          const perTipo = conteggi[soggetto] ??= {}
          perTipo[vista] = (perTipo[vista] ?? 0) + 1
        }
        return conteggi
      }
      return rispondi({ soggetti: conta(l => l), principali: conta(l => l.slice(0, 1)) })
    }
    if (req.headers.authorization !== 'Bearer gettone') return rispondi({ errore: 'Accesso richiesto' }, 401)
    if (path === '/revisione/elenco') return rispondi({ contributi: contributi.filter(c => corpo.stati.includes(c.stato)), altri: false, archivio: { byte: 46, limite: 50 } })
    if (path === '/revisione/stato') { const c = contributi.find(c => c.id === corpo.id); c.stato = corpo.stato; return rispondi({ stato: c.stato }) }
    if (path === '/rest/v1/rpc/approva_catalogo_atteso') {
      const c = contributi.find(c => c.id === corpo.scheda)
      if (c.stato !== corpo.atteso || !isDeepStrictEqual(corpo.precedenti, { soggetto: c.soggetto ?? null, viste: c.viste ?? null })) return rispondi(null)
      if (corpo.viste === null) {
        c.stato = 'approvato'
        return rispondi({ id: c.id, stato: c.stato })
      }
      if (!valide(c, corpo.viste)) return rispondi({ message: 'Controlla le viste della serie' }, 400)
      // Like the database, a photo without subjects leaves no trace.
      const viste = Object.fromEntries(Object.entries(corpo.viste).filter(([, lista]) => lista.length).map(([id, lista]) => [id, lista.map(v => ({ ...v, origine: c.viste?.[id]?.find(w => w.soggetto === v.soggetto && w.vista === v.vista)?.origine ?? 'persona' }))]))
      Object.assign(c, { stato: 'approvato', viste: Object.keys(viste).length ? viste : null, soggetto: corpo.soggetto })
      return rispondi({ id: c.id, stato: c.stato, viste: c.viste })
    }
    if (path === '/revisione') return rispondi({ url: `http://${req.headers.host}/file/${corpo.id}`, nome: corpo.id + '.jpg', metadati: metadati(corpo.id) })
    rispondi({ errore: 'Percorso sconosciuto' }, 404)
  })
  await new Promise(ok => server.listen(0, '127.0.0.1', ok))
  return { url: `http://127.0.0.1:${server.address().port}`, chiave: CHIAVE, chiamate, chiudi: () => { server.closeAllConnections(); return new Promise(ok => server.close(ok)) } }
}
