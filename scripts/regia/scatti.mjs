import { dist, rad } from '../../src/geo.ts'
import { gpsLabel } from '../../src/coordinate.ts'
import { frontiMisurati, riscontri } from '../ciclo/misure.mjs'
import { muroDi } from '../facciate/citta.mjs'
import { ottica, parete } from '../facciate/geometria.mjs'
import { occupato } from '../facciate/spigoli.mjs'
import { attraversa, grigliaMuro, muriVisti } from '../serie/viste.mjs'
import { campioniMarciapiede } from './sezioni.mjs'

const celleDi = celle => celle.map(([i, j]) => 6 * i + j)
const pianta = ([x, , z]) => [x, z]
const telefoni = [
  { size: [1600, 1200], fov: 55 },
  { size: [1200, 1600], fov: 2 * Math.atan(4 / 3 * Math.tan(27.5 * rad)) / rad },
]

/** Anche una posa buona indica solo che cosa entra nel fotogramma, non che cosa c'è sul muro. */
export function coperturaMisurata(citta, fonti, fronti = frontiMisurati()) {
  const misurate = new Map()
  const lavoro = fronti.filter(({ foto }) => foto.sha256 && fonti.get(foto.id) === foto.sha256)
  for (const gruppo of Map.groupBy(lavoro, f => f.foto.sha256).values()) {
    const controlli = gruppo.map(riscontri)
    if (controlli.some(r => r.ferma)) continue
    const i = controlli.findIndex(r => r.gronda.stato === 'compatibile')
    if (i < 0) continue
    const { size, camera } = gruppo[i].foto
    for (const m of muriVisti({ ...camera, size }, { ...citta, muroDi })) {
      const chiave = m.id + '/' + m.lato
      if (!misurate.has(chiave)) misurate.set(chiave, [])
      misurate.get(chiave).push({ da: pianta(camera.pose), celle: celleDi(m.celle) })
    }
  }
  return misurate
}

function sulMarciapiede(strips) {
  return strips.flatMap(flat => campioniMarciapiede(flat).slice(1, -1).flatMap(({ k, b, h }) => {
    if (dist(k, b) < 1) return []
    return [{ da: [(k[0] + b[0]) / 2, (k[1] + b[1]) / 2], h }]
  }))
}

function inquadrature(muro, posti, edifici, ground) {
  const { lunghezza, punto, coordinate } = parete(muro), { basso, alto } = muro
  const viste = []
  for (const { da, h } of posti) {
    const [x, z] = da, y = ground(x, z) + h + 1.6
    const { s, out } = coordinate([x, y, z])
    if (out < 4 || out > 35 || Math.abs(s - lunghezza / 2) > .5 * lunghezza + out || occupato(edifici, da)) continue
    // Le sagome possono nascondere anche un'ala dello stesso palazzo.
    const libera = t => {
      const a = pianta(punto([t, 0], .001))
      return !edifici.some(b => attraversa(da, a, b.ring))
    }
    const visibili = Array.from({ length: 10 }, (_, i) => libera((i + .5) * lunghezza / 10))
    if (visibili.filter(Boolean).length < 2) continue
    const intero = visibili.every(Boolean) && libera(0) && libera(lunghezza)
    // La bisettrice fra gli spigoli centra anche un fronte visto di scorcio.
    const centro = s + out * Math.tan((Math.atan2(lunghezza - s, out) - Math.atan2(s, out)) / 2)
    for (const t of lunghezza > out ? [centro, .2 * lunghezza, .8 * lunghezza] : [centro]) {
      const mira = pianta(punto([t, 0])), d = dist(da, mira)
      if (d > 40 || out < .6 * d) continue
      const azimut = (Math.atan2(mira[0] - x, z - mira[1]) / rad + 360) % 360
      const inclina = (Math.atan2(basso - y, d) + Math.atan2(alto - y, d)) / (2 * rad)
      for (const { size, fov } of telefoni) {
        const camera = { pose: [x, y, z, azimut, inclina], size, fov }
        const { celle } = grigliaMuro(camera, muro, i => visibili[i], 12)
        if (celle.length < 12) continue
        const completa = intero && celle.length === 60 && angoliInCampo(camera, punto, lunghezza, basso, alto)
        viste.push({ da, mira, verticale: size[1] > size[0], completa, celle: celleDi(celle), d, azimut, inclina, frontalita: out / d })
      }
    }
  }
  return viste
}

function angoliInCampo(camera, punto, lunghezza, basso, alto) {
  const { pixel } = ottica(camera, camera.size)
  return [0, lunghezza].every(u => [basso, alto].every(v =>
    pixel(punto([u, v]))?.every((n, k) => n >= 12 && n < camera.size[k] - 12)))
}

function distinta(a, b, centro) {
  if (dist(a, b) < 3) return false
  const prodotto = (a[0] - centro[0]) * (b[0] - centro[0]) + (a[1] - centro[1]) * (b[1] - centro[1])
  return prodotto < Math.cos(8 * rad) * dist(a, centro) * dist(b, centro)
}

/** A parità di superficie nuova cerca un secondo angolo sulle celle già in campo. */
export function suggerisci(muro, viste, misurate = []) {
  const { lunghezza, punto } = parete(muro), centro = pianta(punto([lunghezza / 2, 0]))
  const superficie = lunghezza * (muro.alto - muro.basso) / 60
  const visteDa = Array.from({ length: 60 }, () => [])
  const aggiungi = v => {
    for (const k of v.celle) {
      const da = visteDa[k]
      if (!da.length || distinta(da[0], v.da, centro)) da.push(v.da)
    }
  }
  misurate.forEach(aggiungi)
  const coperte = visteDa.flatMap((da, k) => da.length ? [k] : [])
  const scatti = []
  while (scatti.length < 2) {
    let scelta
    for (const v of viste) {
      if (scatti.some(s => !distinta(s.da, v.da, centro))) continue
      const nuove = v.celle.filter(k => !visteDa[k].length)
      const comuni = v.celle.filter(k => visteDa[k].length === 1 && distinta(visteDa[k][0], v.da, centro))
      if (!nuove.length && !comuni.length) continue
      const proposta = { ...v, nuove, comuni }
      if (!scelta || confronta(proposta, scelta) > 0) scelta = proposta
    }
    if (!scelta) break
    aggiungi(scelta)
    const { d, frontalita, ...scatto } = scelta
    scatti.push({ ...scatto, gps: gpsLabel(...scatto.da), guadagno: scatto.nuove.length * superficie })
  }
  return { coperte, scatti }
}

function confronta(a, b) {
  return a.nuove.length - b.nuove.length || a.comuni.length - b.comuni.length ||
    Number(a.completa) - Number(b.completa) || a.frontalita - b.frontalita || b.d - a.d
}

export function preparaScatti({ edifici, ground }, strips, fonti) {
  const perId = new Map(edifici.map(b => [b.id, b]))
  const posti = sulMarciapiede(strips), misurate = coperturaMisurata({ edifici, ground }, fonti)
  const contorni = edifici.map(b => {
    const xs = b.ring.map(p => p[0]), zs = b.ring.map(p => p[1])
    return { b, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }
  })
  return fronti => fronti.map((chiave, indice) => {
    const [id, lato] = chiave.split('/'), muro = muroDi(perId.get(id), +lato)
    const { da, a, basso, alto } = muro
    const x0 = Math.min(da[0], a[0]) - 40, x1 = Math.max(da[0], a[0]) + 40
    const z0 = Math.min(da[1], a[1]) - 40, z1 = Math.max(da[1], a[1]) + 40
    const vicini = contorni.filter(b => b.x0 <= x1 && b.x1 >= x0 && b.z0 <= z1 && b.z1 >= z0).map(e => e.b)
    const punti = posti.filter(({ da: [x, z] }) => x >= x0 && x <= x1 && z >= z0 && z <= z1)
    const altezza = alto - basso >= 2 ? alto - basso : null
    const viste = altezza ? inquadrature(muro, punti, vicini, ground) : []
    return { chiave, numero: String(indice + 1).padStart(2, '0'), da, a, larghezza: dist(da, a), altezza,
      ...suggerisci(muro, viste, misurate.get(chiave)) }
  })
}
