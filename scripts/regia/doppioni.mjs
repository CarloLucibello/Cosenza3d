import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { confrontoVisivo, improntaVisiva, indiceVisivo, suggerisciConfronti } from './impronta-visiva.mjs'

const VERSIONE = 1

function tipo(a, b, riservata) {
  if (a.sha256 === b.sha256) return 'copia'
  const scarto = a.istante == null || b.istante == null ? null : Math.abs(a.istante - b.istante)
  return confrontoVisivo(a.indice, b.indice, { riservata, vicine: scarto != null && scarto <= 2000, tempiDiversi: scarto != null && scarto > 0 })
}

/** Only approved contributions reach this point. Raw captures and comparison results stay in the Regia cache. */
export async function filtraInvio(foto, manifest, file, { soloLettura = false } = {}) {
  const archivio = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { versione: VERSIONE, scatti: {} }
  if (archivio.versione !== VERSIONE) throw Error('Versione delle impronte fotografiche non riconosciuta.')
  const storiche = Object.entries(archivio.scatti).map(([sha256, dati]) => ({ sha256, ...dati }))
  const riservate = []
  const nuove = []
  for (const [i, f] of foto.entries()) {
    const vecchia = archivio.scatti[f.sha256], istante = Date.parse(manifest.foto[i].istante)
    const copia = vecchia?.copia && f.ruolo !== 'verifica'
    const impronta = copia ? null : vecchia?.impronta ?? await improntaVisiva(f.file)
    const n = { f, sha256: f.sha256, impronta, indice: indiceVisivo(impronta), istante: Number.isFinite(istante) ? istante : null }
    nuove.push(n)
    if (f.riservata && !copia) riservate.push(n)
  }
  const possibili = suggerisciConfronti(nuove, storiche.filter(f => f.riservata || f.contributo !== manifest.id))
  const esempi = [], conti = { copie: 0, raffiche: 0, riservate: 0, precedenti: 0 }

  // Decode the sparse fingerprints only if the comparison needs them.
  const relazione = (a, b, riservata = false) => {
    b.indice ??= indiceVisivo(b.impronta)
    return tipo(a, b, riservata)
  }
  for (const [i, n] of nuove.entries()) {
    const { f, sha256, impronta, istante } = n, prima = archivio.scatti[sha256]
    const riferimento = riservate.includes(n) || prima?.riservata && !prima.copia
    const riservata = riferimento || prima?.riservata || riservate.some(r => relazione(n, r, true))
      || possibili[i].some(r => r.riservata && relazione(n, r, true))
    if (riservata) {
      f.esclusaStime = true
      if (f.ruolo !== 'verifica') conti.riservate++
      else f.giaLetta = !!(prima?.contributo || prima?.giaLetta) ||
        possibili[i].some(r => (!r.riservata || r.giaLetta) && relazione(n, r, true))
      f.riservata = true
    } else {
      const tipo = esempi.values().map(r => relazione(n, r)).find(Boolean)
      if (tipo || f.esclusaStime) {
        f.esclusaStime = true
        conti[tipo === 'raffica' ? 'raffiche' : 'copie']++
      } else {
        esempi.push(n)
        if ((prima && prima.contributo !== manifest.id) || possibili[i].some(r => !r.riservata && relazione(n, r))) conti.precedenti++
      }
    }
    // A copy may show more than the reserved view. Its exact digest cannot widen that view.
    if (riservata) {
      const voce = riferimento ? { riservata: true, impronta } : { riservata: true, copia: true }
      if (prima?.contributo || prima?.giaLetta) voce.giaLetta = true
      archivio.scatti[sha256] = voce
    } else archivio.scatti[sha256] = { impronta, istante: prima?.istante ?? istante, contributo: prima?.contributo ?? manifest.id }
  }
  if (!soloLettura) {
    writeFileSync(file + '.parte', JSON.stringify(archivio), { mode: 0o600 })
    renameSync(file + '.parte', file)
  }
  return conti
}

export function notaDoppioni({ copie, raffiche, riservate, precedenti }) {
  const quanti = (n, singolare, plurale) => n ? n + ' ' + (n === 1 ? singolare : plurale) : ''
  const scartate = [
    quanti(copie, 'copia', 'copie'),
    quanti(raffiche, 'scatto di raffica', 'scatti di raffica'),
    quanti(riservate, 'foto simile a una vista di verifica', 'foto simili a viste di verifica'),
  ].filter(Boolean).join(', ')
  const giàViste = quanti(precedenti, 'foto simile a una già letta in un altro invio', 'foto simili a quelle già lette in altri invii')
  return [scartate && 'Fuori dalle misure · ' + scartate + '.', giàViste && 'Confronto con gli invii precedenti · ' + giàViste + '.'].filter(Boolean).join(' ')
}
