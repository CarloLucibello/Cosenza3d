import { pathToFileURL } from 'node:url'
import { citta } from '../facciate/citta.mjs'
import { pathFoto } from './analisi.mjs'
import { nomeFoto } from './fronti.mjs'

export function revisioneSerie(report, manifest, path, isolato) {
  const percorsi = new Map()
  const lavoro = report.foto.filter(f => !f.esclusaStime)
  const file = f => pathToFileURL(pathFoto(path, manifest.foto.find(p => p.id === f.id).file)).href
  const opzioni = { misure: report.misureDichiarate }
  if (isolato) {
    const fronti = report.fronti.map(r => isolato.fronti.find(f => f.id === r.id))
    const foto = isolato.foto.filter(f => fronti.some(t => t.foto === f.id))
    for (const f of foto) percorsi.set(f.id, file(lavoro.find(p => p.sha256 === f.sha256)))
    const rapporto = report.fronti.map(r => ({ ...r, verifica: r.verificaUnione }))
    return { ...opzioni, automatica: !!report.gruppi, dati: { ...isolato, fronti, foto }, percorsi: Object.fromEntries(percorsi), rapporto }
  }

  const sagome = new Map(report.candidatiSagome.map(b => [b.id, b]))
  const vicine = report.candidatiSagome.filter(b => b.distanzaCentroM != null)
  const foto = [], fronti = [], rapporto = [], prese = {}
  const indice = id => report.foto.findIndex(p => p.id === id) + 1
  for (const f of lavoro) {
    const scatto = nomeFoto(f), n = indice(f.id)
    const gruppo = indice(f.allineamento.gruppo)
    const gia = new Set()
    function aggiungi(sagoma, muro, fonte) {
      const { lato, da, a, larghezzaM, quotaBassaM: basso, quotaGrondaM: alto } = muro
      const id = 'foto-' + n + '-' + sagoma.replaceAll(':', '-') + '-' + lato
      if (gia.has(id)) return
      gia.add(id)
      const nome = 'Foto ' + n + ' · ' + sagoma + ' · lato ' + lato + ' · ' + larghezzaM + ' m · ' + fonte
      fronti.push({ id, nome, foto: scatto, sagoma, lato, tolleranzaPx: Math.max(3, Math.round(Math.max(...f.dimensioni) / 200)) })
      rapporto.push({
        muro: { da, a, basso, alto }, metodo: 'Gruppo dalla foto ' + gruppo,
        controlli: { edificio: { stato: 'incerto' }, scala: { stato: 'incerto' } },
      })
    }
    for (const c of f.candidati) {
      const b = sagome.get(c.id)
      for (const lato of c.lati) aggiungi(b.id, b.lati.find(l => l.lato === lato), f.direzione ? 'GPS e bussola' : 'solo GPS')
    }
    for (const b of vicine) {
      for (const muro of b.lati) aggiungi(b.id, muro, b.distanzaCentroM === 0 ? 'palazzo indicato' : 'vicino')
    }
    if (!gia.size) continue
    foto.push({ id: scatto, sha256: f.sha256, size: f.dimensioni })
    if (f.gps) prese[scatto] = { ...f.gps, azimut: f.direzione?.gradi }
    percorsi.set(scatto, file(f))
  }
  if (!fronti.length) return null
  const dati = { id: 'serie-' + report.id.toLowerCase(), foto, fronti }
  const contorni = Object.fromEntries(citta().edifici.filter(b => sagome.has(b.id)).map(b => [b.id, b.ring]))
  return { ...opzioni, scelta: true, contorni, prese, dati, percorsi: Object.fromEntries(percorsi), rapporto }
}
