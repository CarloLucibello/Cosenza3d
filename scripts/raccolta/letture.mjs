// What each received photo has already told the game, wall by wall. A photo is looked at once, next to the game from the same spot, and all it
// shows is written down: what the game has, what it still misses, what cannot be read. A photo without an entry has never been looked at.
import { readFileSync } from 'node:fs'
import { parete } from '../facciate/geometria.mjs'
import { GROUND, UPPER } from '../../src/prospetto.ts'

const FILE = new URL('letture.json', import.meta.url)
export const leggiLetture = () => JSON.parse(readFileSync(FILE, 'utf8'))

/** `letto`: the game draws the wall from this photo. `concorda`: it already drew it so. `illeggibile`, `assente`: nothing to take. `manca: …`: what is still to do.
 * For a whole photo `foto` may be `illeggibile`, `concorda` or, for a shot that stays private, `confrontata`. */
export const ESITI = ['letto', 'concorda', 'illeggibile', 'assente'], MANCA = /^manca: \S/
/** Kinds of things that are not walls. In `altro` a photo keeps only what the game still misses. */
export const COSE = ['suolo', 'arredo', 'verde', 'insegne', 'tetti', 'luci', 'volumi'], ALTRO = new RegExp(`^(${COSE.join('|')}): \\S`)
const CHIAVE = /^[\w-]+(?::\d+)?\/\d+$/

/** In an ordinary series one shot in eight is kept for verification. */
export const diVerifica = ordine => ordine % 8 === 0
/** The conditions that leave those shots to the project too, once they have been compared with the finished work. */
const CONDIVISE = ['2026-12-28-serie', '2027-01-01-serie']
/**
 * What the author allowed for a shot kept for verification: `dopo` the comparison it is worth as much as the others, `sempre` it is only for the
 * private comparison, so nothing of what it shows may be written down. Null for a working shot.
 */
export const riserva = ({ ruolo, solo_verifica, consenso }) => ruolo !== 'verifica' && !solo_verifica ? null : solo_verifica || !CONDIVISE.includes(consenso) ? 'sempre' : 'dopo'

export const esitoDi = (letture, codice, ordine, muro) => {
  const foto = letture[codice]?.[ordine]
  return foto && { esito: foto[muro] ?? null, manca: MANCA.test(foto[muro] ?? '') }
}

export function controllaLetture(letture) {
  for (const [codice, scatti] of Object.entries(letture)) {
    const errore = (ordine, cosa) => { throw Error(`Lettura non valida: ${codice} ${ordine} ${cosa}`) }
    if (!/^C3D-[0-9A-F]{8}$/.test(codice)) throw Error('Codice non valido: ' + codice)
    for (const [ordine, foto] of Object.entries(scatti)) {
      if (!/^[1-9]\d?$/.test(ordine) || !Object.keys(foto).length) errore(ordine, 'vuota')
      for (const [chiave, esito] of Object.entries(foto)) {
        if (chiave === 'altro') { if (!Array.isArray(esito) || !esito.length || !esito.every(v => ALTRO.test(v))) errore(ordine, chiave) }
        else if (chiave === 'foto' && esito === 'confrontata') { if (Object.keys(foto).length > 1) errore(ordine, 'uno scatto privato non lascia note') }
        else if (chiave === 'foto' ? esito !== 'illeggibile' && esito !== 'concorda' : !CHIAVE.test(chiave) || !ESITI.includes(esito) && !MANCA.test(esito)) errore(ordine, chiave)
      }
    }
  }
  return letture
}

/** One line for each photo, in a fixed order: the history of the file shows what changed. */
export const scriviLetture = letture => '{\n' + Object.keys(letture).sort().map(codice => `  ${JSON.stringify(codice)}: {\n` +
  Object.keys(letture[codice]).sort((a, b) => a - b).map(n => `    "${n}": ${JSON.stringify(letture[codice][n])}`).join(',\n') + '\n  }').join(',\n') + '\n}\n'

const LETTURE = { floors: n => Number.isInteger(n) && n >= 0 && n <= 15, ground: t => righe([t], GROUND), rows: r => Array.isArray(r) && righe(r, UPPER),
  bayWidths: w => Array.isArray(w) && w.every(x => x >= 1.2 && x <= 7.9), wall: c => /^#[\da-f]{6}$/.test(c), brick: logico, bands: logico, pilasters: logico, pale: logico,
  shutter: uno('nessuna', 'persiane', 'tapparelle'), shutterColor: intero(7), frame: intero(3), balcony: uno('pietra', 'ferro', 'barre', 'pieno', 'mattoni', 'vetro'),
  depth: n => n > 0 && n <= 2, plinth: uno('nessuno', 'pietra', 'fascia', 'bugnato'), plinthHeight: n => n > 0 && n <= 2,
  cornice: uno('nessuna', 'fascia', 'cornicione', 'parapetto'), sill: intero(2), hood: intero(2), dirt: intero(7), aperture: Array.isArray }
/** All that the generator draws on a shed. */
const CAPANNONE = { floors: n => n === 0, ground: t => righe([t], 'RW.'), wall: LETTURE.wall, brick: logico, dirt: intero(7) }
function righe(lista, lettere) { return lista.every(r => typeof r === 'string' && r && [...r].every(l => lettere.includes(l))) }
function logico(v) { return typeof v === 'boolean' }
function uno(...valori) { return v => valori.includes(v) }
function intero(massimo) { return v => Number.isInteger(v) && v >= 0 && v <= massimo }

/** What is wrong with the reading of a wall, null when it can be drawn. The storeys must fit under the eaves of the survey. */
export function difettoLettura(muro, prospetto, capannone = false) {
  const sbagliato = Object.entries(prospetto).find(([k, v]) => !(capannone ? CAPANNONE : LETTURE)[k]?.(v))
  if (sbagliato) return 'campo ' + sbagliato[0] + (capannone ? ': di un capannone si disegnano solo tinta, sporco, autorimesse e finestre a terra' : '')
  const { floors, rows, ground, bayWidths } = prospetto, { lunghezza } = parete(muro), alto = muro.alto - muro.basso
  const campate = [...rows ?? [], ...ground ? [ground] : [], ...bayWidths ? [bayWidths] : []].map(r => r.length)
  if (new Set(campate).size > 1) return 'file di lunghezza diversa'
  if (rows && floors !== undefined && rows.length !== floors) return `${floors} piani ma ${rows.length} file`
  if (campate.length && !bayWidths && (lunghezza / campate[0] > 7.9 || lunghezza / campate[0] < 1.2)) return `${campate[0]} campate in ${lunghezza.toFixed(1)} m`
  if (bayWidths && Math.abs(bayWidths.reduce((a, x) => a + x, 0) - lunghezza) > .5) return 'le campate non sommano alla lunghezza del muro'
  const piani = floors ?? rows?.length
  if (piani > 0 && alto / (piani + 1) < 2.3) return `${piani + 1} piani in ${alto.toFixed(1)} m`
  // The record of a bay holds storeys up to 3.95 m: what is left over would become a tall blank band over the shops.
  if (!capannone && piani != null && alto > 3.95 * piani + 6.5) return `${piani + 1} piani in ${alto.toFixed(1)} m: il generatore non fa piani così alti, serve un fronte in src/places/fronti/prospetti.ts`
  return null
}

/**
 * Puts the answers of whoever looked at the sheets in the register and the readings of the generated walls in their file. `domande` has, for each
 * photo, the wall of each letter. Every letter needs an answer: a photo half read would never come back. Where the GPS was wrong the photo shows
 * walls without a letter: they are answered by their own key. `esiste(sagoma, lato)` tells the ones of the city. `nota(chiave)` is what an earlier
 * photo read of a wall: a new one corrects its fields and keeps the others. `famiglia(sagoma, lato)` is `generico`, `capannone` or another word for a
 * wall with a model of its own. Of a shot that stays private only the comparison is registered.
 */
export function registra({ letture, domande, risposte, muroDi, famiglia, esiste = () => true, nota = () => undefined }) {
  const nuove = structuredClone(letture), muri = new Map(), lette = new Map(), errori = []
  for (const [nome, { lettere, riserva = null }] of Object.entries(domande)) {
    const [codice, ordine] = nome.split('/'), suo = risposte[nome] ?? {}, foto = {}
    const altri = Object.keys(suo).filter(k => !lettere[k] && !['altro', 'foto'].includes(k)), ignoti = altri.filter(k => !CHIAVE.test(k) || !esiste(k.split('/')[0], +k.split('/')[1]))
    for (const k of ignoti) errori.push(`${nome} ${k}: muro sconosciuto`)
    for (const [lettera, chiave] of [...Object.entries(lettere), ...altri.filter(k => !ignoti.includes(k)).map(k => [k, k])]) {
      const risposta = suo[lettera], [sagoma, lato] = chiave.split('/')
      if (!risposta) errori.push(`${nome} ${lettera}: manca la risposta`)
      else if (typeof risposta === 'string') foto[chiave] = risposta
      else if (riserva === 'sempre') errori.push(`${nome} ${lettera}: chi ha inviato questo scatto lo ha riservato al confronto privato, non dà misure`)
      else if (riserva && !letture[codice]?.[ordine]) errori.push(`${nome} ${lettera}: uno scatto di verifica non dà misure prima del confronto`)
      else if (!['generico', 'capannone'].includes(famiglia(sagoma, +lato))) errori.push(`${nome} ${lettera}: il muro ha un modello suo, scrivi «concorda» o «manca: …»`)
      else {
        // The openings measured one by one belong to the bays and storeys they were measured on.
        const { aperture, ...prima } = muri.get(chiave) ?? nota(chiave) ?? {}, ritmo = ['floors', 'rows', 'bayWidths'].some(k => k in risposta && JSON.stringify(risposta[k]) !== JSON.stringify(prima[k]))
        const intera = { ...prima, ...aperture && !ritmo && { aperture }, ...risposta }, difetto = difettoLettura(muroDi(sagoma, +lato), intera, famiglia(sagoma, +lato) === 'capannone')
        const diverso = lette.get(chiave) && Object.keys(risposta).find(k => k in lette.get(chiave) && JSON.stringify(lette.get(chiave)[k]) !== JSON.stringify(risposta[k]))
        if (diverso) errori.push(`${nome} ${lettera}: ${diverso} diverso da un’altra foto dello stesso muro`)
        else if (difetto) errori.push(`${nome} ${lettera}: ${difetto}`)
        muri.set(chiave, intera)
        lette.set(chiave, { ...lette.get(chiave), ...risposta })
        foto[chiave] = 'letto'
      }
    }
    if (suo.altro?.length) foto.altro = suo.altro
    if (suo.foto) foto.foto = suo.foto
    if (!Object.keys(foto).length) errori.push(`${nome}: scrivi in «altro» che cosa mostra, oppure "foto": "concorda" o "illeggibile"`)
    ;(nuove[codice] ??= {})[ordine] = riserva === 'sempre' ? { foto: 'confrontata' } : foto
  }
  if (errori.length) throw Error(errori.join('\n'))
  return { letture: controllaLetture(nuove), muri: [...muri].map(([chiave, prospetto]) => ({ sagoma: chiave.split('/')[0], lato: chiave.split('/')[1], prospetto })) }
}

/** What the photos still have to give: the ones nobody looked at, and what the others show and the game misses. */
export function resoconto(scatti, letture) {
  const lette = scatti.filter(s => letture[s.codice]?.[s.ordine]), aperte = lette.flatMap(s => Object.entries(letture[s.codice][s.ordine]).flatMap(([chiave, v]) =>
    (chiave === 'altro' ? v : MANCA.test(v) ? [v.slice('manca: '.length)] : []).map(nota => ({ codice: s.codice, ordine: s.ordine, muro: chiave === 'altro' ? null : chiave, nota }))))
  return { daLeggere: scatti.filter(s => !letture[s.codice]?.[s.ordine]), lette: lette.length, aperte }
}
