import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { motorRoad } from '../../src/sedeStradale.ts'

const LIMITE = 30, RACCORDO = 3.2, MARGINE_MURO = .15, EPS = 1e-6
export const tratti = {
  'Piazza Loreto': { da: [-771.3, -1675.5], a: [-676.4, -1709.1], partenza: 'via Misasi', arrivo: 'via Salvemini', lati: ['nord-nord-ovest', 'sud-sud-est'] },
  'Via Riccardo Misasi': { da: [-775.4, -1474.1], a: [-776.3, -1374.1], partenza: 'via Simonetta', arrivo: 'prima di via Tancredi', lati: ['est', 'ovest'] },
}

const prodotto = ([x, y], [u, v]) => x * u + y * v
const differenza = ([x, y], [u, v]) => [x - u, y - v]
const arrotonda = n => Math.round(n * 100) / 100

function distanza(p, a, b) {
  const d = differenza(b, a), v = differenza(p, a), l2 = prodotto(d, d)
  const t = l2 ? Math.min(1, Math.max(0, prodotto(d, v) / l2)) : 0
  return Math.hypot(v[0] - t * d[0], v[1] - t * d[1])
}

// Nei riferimenti traslati ogni punto è [progressiva, scarto verso destra].
function taglio(metro, a, b) {
  const ds = b[0] - a[0]
  if (Math.abs(ds) < EPS) return null
  const t = (metro - a[0]) / ds
  return t >= -EPS && t <= 1 + EPS ? { t, scarto: a[1] + t * (b[1] - a[1]) } : null
}

function interferisce(metro, da, a, { p, q, meta }, margine = 0) {
  const [inizio, fine] = da <= a ? [da, a] : [a, da], hit = taglio(metro, p, q)
  if (hit && hit.scarto >= inizio && hit.scarto <= fine) return true
  // Distanza tra due segmenti disgiunti, compresi i terminali arrotondati della carreggiata.
  const t = [metro, inizio], u = [metro, fine]
  return Math.min(distanza(t, p, q), distanza(u, p, q), distanza(p, t, u), distanza(q, t, u)) < meta + margine - EPS
}

export function campioniMarciapiede(flat) {
  const cm = [0, 0, 0, 0, 0], campioni = []
  for (let i = 0; i < flat.length; i += 5) {
    const [x, z, bx, bz, h] = cm.map((v, j) => (cm[j] = v + flat[i + j]) / 100)
    campioni.push({ k: [x, z], b: [bx, bz], h })
  }
  return campioni
}

function bordi(flat, proietta) {
  const campioni = campioniMarciapiede(flat).map(({ k, b, h }) => ({ k: proietta(k), b: proietta(b), h }))
  const primo = campioni[0], ultimo = campioni.at(-1), chiusura = c => ({ p: c.k, q: c.b, tipo: 'fine' })
  if (!primo) return []
  return [chiusura(primo), ...campioni.slice(1).flatMap((q, i) => {
    const p = campioni[i]
    return [{ p: p.k, q: q.k, tipo: 'cordolo', h: [p.h, q.h] }, { p: p.b, q: q.b, tipo: 'interno' }]
  }), chiusura(ultimo)]
}

function intersezioni(metro, bordi) {
  return bordi.flatMap(({ p, q, ...dati }) => {
    const hit = taglio(metro, p, q)
    if (hit) return [{ ...dati, ...hit }]
    if (Math.abs(p[0] - metro) < EPS && Math.abs(q[0] - metro) < EPS) {
      // Un bordo sovrapposto alla sezione non identifica un punto univoco.
      return [p, q].map(a => ({ scarto: a[1], tipo: 'fine' }))
    }
    return []
  })
}

function pareti(edifici, proietta) {
  return edifici.flatMap(({ ring, party, id }) => {
    const punti = ring.map(proietta)
    const lati = punti.map((p, lato) => ({ p, q: punti[(lato + 1) % punti.length], id, lato }))
    const verso = Math.sign(lati.reduce((somma, { p, q }) => somma + p[0] * q[1] - p[1] * q[0], 0))
    return lati.map(({ p, q, lato, id }) => ({ p, q, id, lato,
      orientamento: party?.includes(lato) ? 0 : verso * (q[0] - p[0]) / Math.hypot(...differenza(q, p)),
    }))
  })
}

function segmentiStradali(strade, proietta) {
  return strade.flatMap(([linea, larghezza], strada) => {
    const punti = linea.map(proietta)
    return punti.slice(1).flatMap((q, i) => {
      const p = punti[i], d = differenza(q, p), l = Math.hypot(...d)
      return l > EPS ? [{ p, q, strada, meta: larghezza / 2, allineata: Math.abs(d[0]) >= .85 * l }] : []
    })
  })
}

function leggiLato(metro, verso, asse, altre, cammini, edifici) {
  const ordina = (a, b) => verso * (a.scarto - b.scarto)
  const davanti = dati => dati.filter(d => d.scarto * verso > EPS && Math.abs(d.scarto) <= LIMITE).sort(ordina)
  const attraversa = (a, b) => altre.some(strada => interferisce(metro, a, b, strada))
  const risultato = {}
  const [primo, ...resto] = davanti(cammini)
  if (primo?.tipo === 'cordolo' && !resto.some(d => ordina(d, primo) < EPS && (d.tipo !== primo.tipo || d.striscia !== primo.striscia))) {
    const cordolo = primo.scarto
    const alBordo = asse.some(({ p, q, meta }) => Math.abs(distanza([metro, cordolo], p, q) - meta) < .6)
    if (alBordo && !attraversa(0, cordolo)) {
      risultato.cordolo = cordolo
      risultato.rialzoCm = arrotonda((primo.h[0] + primo.t * (primo.h[1] - primo.h[0])) * 100)
      const interno = resto.find(d => ordina(d, primo) > EPS)
      if (interno?.striscia === primo.striscia && interno.tipo === 'interno' &&
        !resto.some(d => Math.abs(ordina(d, interno)) < EPS && (d.tipo !== interno.tipo || d.striscia !== interno.striscia)) &&
        !attraversa(cordolo, interno.scarto)) {
        risultato.interno = interno.scarto
        risultato.marciapiede = arrotonda(verso * (interno.scarto - cordolo))
      }
    }
  }
  const muri = davanti(edifici), muro = muri[0], fuoriStrada = muro && !asse.some(({ p, q, meta }) => distanza([metro, muro.scarto], p, q) < meta - EPS)
  if (fuoriStrada && !attraversa(0, muro.scarto) && muri.filter(d => ordina(d, muro) < EPS).every(d => d.orientamento * verso >= .5)) {
    risultato.muro = { scarto: arrotonda(muro.scarto), id: muro.id, lato: muro.lato }
    if (risultato.interno !== undefined) {
      const vuoto = verso * (muro.scarto - risultato.interno)
      if (vuoto >= -EPS) risultato.arretramento = arrotonda(Math.max(0, vuoto))
      else if (-vuoto * muro.orientamento * verso <= MARGINE_MURO + EPS && verso * (muro.scarto - risultato.cordolo) > EPS) {
        // Il generatore fa incrociare il bordo con la sagoma per chiudere la fessura al piede del muro.
        risultato.interno = muro.scarto
        risultato.marciapiede = arrotonda(verso * (muro.scarto - risultato.cordolo))
        risultato.arretramento = 0
        risultato.filoMuro = true
      } else {
        risultato.conflitto = true
        delete risultato.marciapiede
      }
    }
  }
  return Object.keys(risultato).length ? risultato : null
}

export function calcolaSezioni({ da, a }, { strips, strade, edifici }) {
  const [dx, dz] = differenza(a, da), lunghezza = Math.hypot(dx, dz)
  const lungo = [dx / lunghezza, dz / lunghezza], destra = [-lungo[1], lungo[0]], proietta = p => {
    const v = differenza(p, da)
    return [prodotto(v, lungo), prodotto(v, destra)]
  }
  const vicino = (p, q, bordo) => [0, 1].every(i => Math.max(p[i], q[i]) >= -bordo && Math.min(p[i], q[i]) <= (i === 0 ? lunghezza + bordo : bordo))
  const cammini = strips.flatMap((flat, striscia) => bordi(flat, proietta).filter(({ p, q }) => vicino(p, q, LIMITE)).map(b => ({ ...b, striscia })))
  const muri = pareti(edifici, proietta).filter(({ p, q }) => vicino(p, q, LIMITE))
  const sedi = segmentiStradali(strade, proietta).filter(({ p, q, meta }) => vicino(p, q, LIMITE + meta))
  const progressive = Array.from({ length: Math.floor(lunghezza + EPS) + 1 }, (_, i) => i)
  // Riporta B anche quando cade fuori dalla griglia dei metri interi.
  if (arrotonda(lunghezza) > progressive.at(-1)) progressive.push(arrotonda(lunghezza))
  return { lunghezza: arrotonda(lunghezza), limite: LIMITE, sezioni: progressive.map((metro, indice) => {
    const punto = indice === progressive.length - 1 ? lunghezza : metro
    const asse = sedi.filter(({ p, q, allineata }) => allineata && distanza([punto, 0], p, q) <= 1)
    if (!asse.length) return { metro, motivo: 'Asse della carreggiata incerto.' }
    const principali = new Set(asse.map(s => s.strada))
    const altre = sedi.filter(s => !s.allineata || !principali.has(s.strada))
    if (altre.some(s => !s.allineata && interferisce(punto, 0, 0, s, RACCORDO))) return { metro, motivo: 'Incrocio o raccordo sulla sezione.' }
    const bordi = intersezioni(punto, cammini), sagome = intersezioni(punto, muri)
    const sinistra = leggiLato(punto, -1, asse, altre, bordi, sagome)
    const destra = leggiLato(punto, 1, asse, altre, bordi, sagome)
    const sezione = { metro, sinistra, destra }
    if (sinistra?.cordolo !== undefined && destra?.cordolo !== undefined) sezione.carreggiata = arrotonda(destra.cordolo - sinistra.cordolo)
    if (!sinistra && !destra) sezione.motivo = 'Bordi e muri mancanti o incerti.'
    return sezione
  }) }
}

export function datiSezioni(radice, edifici) {
  const dati = nome => JSON.parse(readFileSync(resolve(radice, 'public/data', nome + '.json'), 'utf8'))
  const { strips, styles } = dati('marciapiedi')
  // Stesso ordine di streetTerrain: gli stili seguono l'indice della strada.
  const roads = [...dati('network').roads, ...['collegamento', 'ovest', 'nord', 'est', 'rende'].flatMap(nome => dati(nome).network.roads)]
  return { strips, strade: roads.filter((_, indice) => motorRoad(styles[indice])), edifici }
}

export function sezioniStradali(radice, edifici) {
  const dati = datiSezioni(radice, edifici)
  return new Map(Object.entries(tratti).map(([nome, { da, a, ...orientamento }]) => [nome, {
    ...orientamento, ...calcolaSezioni({ da, a }, dati),
  }]))
}
