import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { confrontoVisivo, improntaVisiva, indiceVisivo, suggerisciConfronti } from './impronta-visiva.mjs'

const VERSIONE = 1

function tipo(a, b) {
  if (a.sha256 === b.sha256) return 'copia'
  const scarto = a.istante == null || b.istante == null ? null : Math.abs(a.istante - b.istante)
  return confrontoVisivo(a.indice, b.indice, { vicine: scarto != null && scarto <= 2000, tempiDiversi: scarto != null && scarto > 0 })
}

/** Only approved contributions reach this point. Raw captures and comparison results stay in the Regia cache. */
export async function filtraInvio(foto, manifest, file) {
  const archivio = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { versione: VERSIONE, scatti: {} }
  if (archivio.versione !== VERSIONE) throw Error('Versione delle impronte fotografiche non riconosciuta.')
  const storiche = Object.entries(archivio.scatti).map(([sha256, dati]) => ({ sha256, ...dati }))
  const riservate = []
  const nuove = []
  for (const [i, f] of foto.entries()) {
    const vecchia = archivio.scatti[f.sha256], istante = Date.parse(manifest.foto[i].istante)
    const impronta = vecchia?.impronta ?? await improntaVisiva(f.file)
    nuove.push({ f, sha256: f.sha256, impronta, indice: indiceVisivo(impronta), istante: Number.isFinite(istante) ? istante : null })
  }
  for (const n of nuove) if (n.f.riservata) riservate.push(n)
  const possibili = suggerisciConfronti(nuove, storiche.filter(f => f.riservata || f.contributo !== manifest.id))
  const esempi = [], conti = { copie: 0, raffiche: 0, riservate: 0, precedenti: 0 }

  // Decode the sparse fingerprints only if the comparison needs them.
  const relazione = (a, b) => {
    b.indice ??= indiceVisivo(b.impronta)
    return tipo(a, b)
  }
  for (const [i, n] of nuove.entries()) {
    const { f, sha256, impronta, istante } = n, prima = archivio.scatti[sha256]
    const riservata = f.riservata || prima?.riservata || riservate.some(r => relazione(n, r))
      || possibili[i].some(r => r.riservata && relazione(n, r))
    if (riservata) {
      f.esclusaStime = true
      if (f.ruolo !== 'verifica') conti.riservate++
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
    archivio.scatti[sha256] = riservata ? { riservata, impronta }
      : { impronta, istante: prima?.istante ?? istante, contributo: prima?.contributo ?? manifest.id }
  }
  writeFileSync(file + '.parte', JSON.stringify(archivio), { mode: 0o600 })
  renameSync(file + '.parte', file)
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
