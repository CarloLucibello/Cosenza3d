// A stand-in for the collection service, with only what the Regia asks for.
import { createServer } from 'node:http'

export const CHIAVE = 'sb_publishable_regia_collaudo', CODICE = '123456'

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
    if (req.headers.authorization !== 'Bearer gettone') return rispondi({ errore: 'Accesso richiesto' }, 401)
    if (path === '/revisione/elenco') return rispondi({ contributi: contributi.filter(c => corpo.stati.includes(c.stato)), altri: false, archivio: { byte: 46, limite: 50 } })
    if (path === '/revisione/stato') { const c = contributi.find(c => c.id === corpo.id); c.stato = corpo.stato; return rispondi({ stato: c.stato }) }
    if (path === '/revisione') return rispondi({ url: `http://${req.headers.host}/file/${corpo.id}`, nome: corpo.id + '.jpg', metadati: metadati(corpo.id) })
    rispondi({ errore: 'Percorso sconosciuto' }, 404)
  })
  await new Promise(ok => server.listen(0, '127.0.0.1', ok))
  return { url: `http://127.0.0.1:${server.address().port}`, chiave: CHIAVE, chiamate, chiudi: () => { server.closeAllConnections(); return new Promise(ok => server.close(ok)) } }
}
