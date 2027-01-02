// The street fronts worth working on next: walls still drawn by the generator that the received photos show well,
// and walls already done that a photo nobody has read shows again, or that a photo shows different from the game.
import { dist, rad } from '../../src/geo.ts'

/** A wall counts when the phone likely had it in the frame, for a good part and not too small. Grazing views count too: in a lane there are no others, and they still tell storeys, openings and balconies. */
export const VISTO_BENE = { p: .5, angolo: 80, celle: 24, quadro: .02 }
/** Beyond this angle from straight on widths cannot be measured. */
export const SCORCIO = 55
// Metres between two walls of one front, side streets included, and out of line with each other; degrees between their directions, and between two views.
const VARCO = 18, RIENTRO = 6, SVOLTA = 30, SECONDA = 8, FOTO = 3
const COMPAGNE = 8
// A wall still to do is worth more than a second look at one already done.
const PESO = { fare: 1, rivedere: .5 }

const scalare = (u, v) => u[0] * v[0] + u[1] * v[1]

function geometria({ da, a }) {
  const metri = dist(da, a), asse = [(a[0] - da[0]) / metri, (a[1] - da[1]) / metri]
  return { da, a, metri, asse, normale: [-asse[1], asse[0]], centro: [(da[0] + a[0]) / 2, (da[1] + a[1]) / 2] }
}

/** Gap along the street from one wall to another, and how far the second stands out of the line of the first. */
function distacco(m, n) {
  const capi = [n.da, n.a].map(p => [p[0] - m.da[0], p[1] - m.da[1]]), s = capi.map(p => scalare(p, m.asse))
  return { varco: Math.max(Math.min(...s) - m.metri, -Math.max(...s)), rientro: Math.min(...capi.map(p => Math.abs(scalare(p, m.normale)))) }
}
const vicini = (m, n) => [distacco(m, n), distacco(n, m)].every(({ varco, rientro }) => varco <= VARCO && rientro <= RIENTRO)
const concordi = (m, n) => scalare(m.normale, n.normale) >= Math.cos(SVOLTA * rad)

/** From 0 to 1: how much of the wall a photo shows, how straight on and how large. */
const resa = ({ p, celle, angolo, quadro }) => p * celle / 60 * Math.cos(angolo * rad) * Math.min(1, quadro / .25)

function muriFotografati({ scatti, edifici, generico, fatto, lettura, muroDi }) {
  const perId = new Map(edifici.map(b => [b.id, b])), muri = new Map()
  for (const { palazzi, contributo, codice, foto, ordine } of scatti) for (const { sagoma, lati } of palazzi ?? []) for (const l of lati) {
    if (l.p < VISTO_BENE.p || l.angolo > VISTO_BENE.angolo || l.celle < VISTO_BENE.celle || l.quadro < VISTO_BENE.quadro) continue
    if (!perId.has(sagoma)) continue
    const motivo = fatto(sagoma, l.lato) ? 'rivedere' : generico(sagoma, l.lato) ? 'fare' : null
    const chiave = sagoma + '/' + l.lato, letta = lettura(codice, ordine, chiave)
    // Who read the photo found that the wall is as it should be, or that there is nothing to take from it.
    if (!motivo || letta && !letta.manca && (motivo === 'rivedere' || letta.esito)) continue
    if (!muri.has(chiave)) muri.set(chiave, { chiave, sagoma, lato: l.lato, motivo, ...geometria(muroDi(perId.get(sagoma), l.lato)), viste: [], note: new Set() })
    if (letta?.manca) muri.get(chiave).note.add(letta.esito.replace(/^manca: /, ''))
    muri.get(chiave).viste.push({ contributo, codice, foto, ordine, p: l.p, angolo: l.angolo, quadro: l.quadro, resa: resa(l), copertura: l.copertura })
  }
  for (const { viste } of muri.values()) viste.sort((a, b) => b.resa - a.resa || a.codice.localeCompare(b.codice) || a.ordine - b.ordine)
  return [...muri.values()].sort((a, b) => a.chiave.localeCompare(b.chiave))
}

const bitCelle = Array.from({ length: 60 }, (_, i) => 1n << BigInt(i))

function maschere({ pose, viste, celle }) {
  const conteggi = Buffer.from(celle, 'base64')
  let certe = 0n, probabili = 0n
  for (let i = 0; i < bitCelle.length; i++) {
    if (conteggi[i] * 2 >= pose) certe |= bitCelle[i]
    if (conteggi[i] * 2 >= viste) probabili |= bitCelle[i]
  }
  return [certe, probabili]
}

const distinte = (a, b) => b && Math.abs(a.angolo - b.angolo) >= SECONDA

// For each confidence threshold: cells seen once, twice, and from two distinct angles.
function riscontri(prima, seconda, terza) {
  const ab = distinte(prima, seconda), ac = distinte(prima, terza), bc = seconda && distinte(seconda, terza)
  return prima.celle.flatMap((a, i) => {
    const b = seconda?.celle[i] ?? 0n, c = terza?.celle[i] ?? 0n
    return [a | b | c, (a & b) | (a & c) | (b & c), (ab ? a & b : 0n) | (ac ? a & c : 0n) | (bc ? b & c : 0n)]
  })
}

function conta(celle) {
  let n = 0
  for (; celle; celle &= celle - 1n) n++
  return n
}

function qualita([una, due, angoli, unaProbabile, dueProbabili, angoliProbabili]) {
  const diverse = conta(angoli) + conta(angoliProbabili)
  return [conta(una) + conta(unaProbabile) + diverse, diverse, conta(due) + conta(dueProbabili)]
}

const confronta = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]

// A third direction can test parallax even when two shots already cover the wall.
function terzaVista([a, b, c]) {
  if (!c || !distinte(a, b) || !distinte(a, c) || !distinte(b, c)) return 0
  const comuni = a.celle.reduce((n, m, i) => n + conta(m & b.celle[i] & c.celle[i]), 0)
  return comuni ? 2 * comuni + Number(new Set([a, b, c].map(s => s.v.contributo)).size > 1) : 0
}

function fotoDelMuro(viste) {
  const migliori = viste.slice(0, FOTO)
  if (!migliori.every(v => v.copertura)) return {
    foto: migliori, seconda: viste.some(v => Math.abs(v.angolo - viste[0].angolo) >= SECONDA),
  }
  const letture = viste.flatMap((v, indice) => v.copertura ? [{ v, indice, celle: maschere(v.copertura), angolo: v.copertura.angolo }] : [])
  const [prima, ...altre] = letture, riscontriMigliori = riscontri(...letture.slice(0, FOTO))
  let scelta = letture.slice(0, FOTO), migliore = qualita(riscontriMigliori), misureScelte = riscontriMigliori
  function prova(foto, misure) {
    if (!misure.every((c, i) => (c & riscontriMigliori[i]) === riscontriMigliori[i])) return
    const valore = qualita(misure), ordine = confronta(valore, migliore) || terzaVista(foto) - terzaVista(scelta)
    if (ordine > 0 || (ordine === 0 && foto.length < scelta.length)) {
      scelta = foto
      migliore = valore
      misureScelte = misure
    }
  }
  prova([prima], riscontri(prima))
  const coppie = altre.map(v => {
    const misure = riscontri(prima, v)
    prova([prima, v], misure)
    return { v, valore: qualita(misure) }
  })
  // Compare every photo with the original choices and the best companions of the first photo.
  const compagne = new Set([...altre.slice(0, FOTO - 1), ...coppie.sort((a, b) => confronta(b.valore, a.valore)).slice(0, COMPAGNE).map(c => c.v)])
  for (const seconda of compagne) for (const terza of altre) {
    if (seconda === terza || (compagne.has(terza) && seconda.indice > terza.indice)) continue
    prova([prima, seconda, terza], riscontri(prima, seconda, terza))
  }
  return { foto: scelta.sort((a, b) => a.indice - b.indice).map(c => c.v), seconda: Boolean(misureScelte[2] | misureScelte[5]) }
}

/** Walls that one look takes in: each close to the next, and all turned the same way, so that a curve or a corner starts another front. */
function unisci(muri) {
  let fronti = muri.map(m => [m])
  const coppie = muri.flatMap((m, i) => muri.slice(i + 1).filter(n => m.motivo === n.motivo && concordi(m, n) && vicini(m, n)).map(n => ({ m, n, d: dist(m.centro, n.centro) }))).sort((a, b) => a.d - b.d)
  for (const { m, n } of coppie) {
    const [a, b] = [m, n].map(x => fronti.find(f => f.includes(x)))
    if (a !== b && a.every(x => b.every(y => concordi(x, y)))) fronti = [...fronti.filter(f => f !== a && f !== b), [...a, ...b]]
  }
  return fronti
}

/**
 * Fronts to work on, the most useful first. `scatti` has one entry per photo with the buildings of `inquadrati` in `palazzi`; `generico(id, lato)` says
 * whether the generator draws a wall, `fatto(id, lato)` whether somebody already did it, `lettura(codice, ordine, muro)` what the register says of a photo;
 * `trovaVia` is the index of vie.mjs. A front is one job: neighbours done together match. `motivo` is `fare` or `rivedere`.
 */
export function pronti({ trovaVia, ...dati }) {
  return unisci(muriFotografati(dati)).map(muri => {
    const [primo] = muri, lungo = m => scalare(m.centro, primo.asse)
    // The street most of the front looks at. One that only passes nearby is a hint to find the place.
    const nome = trova => [...Map.groupBy(muri, m => trova(m)?.nome)].filter(([nome]) => nome)
      .map(([nome, suoi]) => ({ nome, metri: suoi.reduce((s, m) => s + m.metri, 0) })).sort((a, b) => b.metri - a.metri)[0]?.nome ?? null
    const via = nome(m => trovaVia(m.centro, m.normale))
    let punteggio = 0
    const fotoMuri = new Map(), note = new Map(muri.map(m => [m.chiave, [...m.note].sort()]))
    for (const m of muri) {
      const { foto, seconda } = fotoDelMuro(m.viste)
      fotoMuri.set(m.chiave, foto)
      punteggio += PESO[m.motivo] * m.metri * (.5 + .5 * foto[0].resa) * (seconda ? 1 : .75)
    }
    return {
      id: muri.map(m => m.chiave).sort()[0], motivo: primo.motivo, via, vicino: via ? null : nome(m => trovaVia(m.centro)),
      metri: Math.round(muri.reduce((s, m) => s + m.metri, 0)), palazzi: new Set(muri.map(m => m.sagoma)).size,
      serie: [...new Set(muri.flatMap(m => m.viste.map(v => v.codice)))].sort(), punteggio: +punteggio.toFixed(1),
      muri: muri.sort((a, b) => lungo(a) - lungo(b)).map(({ chiave, sagoma, lato, metri, da, a }) => ({
        sagoma, lato, metri: +metri.toFixed(1), da, a, ...fotoMuri.get(chiave).every(f => f.angolo > SCORCIO) && { scorcio: true }, ...note.get(chiave).length && { note: note.get(chiave) }, foto: fotoMuri.get(chiave).map(({ contributo, codice, foto, ordine, angolo, quadro }) => ({ contributo, codice, foto, ordine, angolo, quadro })),
      })),
    }
  }).sort((a, b) => b.punteggio - a.punteggio || a.id.localeCompare(b.id))
}
