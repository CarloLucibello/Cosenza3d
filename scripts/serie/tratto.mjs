import { parete } from '../facciate/geometria.mjs'
import { dist as distanza } from '../../src/geo.ts'

const prodotto = (a, b) => a[0] * b[0] + a[1] * b[1]
const cross = (a, b) => a[0] * b[1] - a[1] * b[0]

function interno(p, ring) {
  let dentro = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, z] = ring[i], [u, v] = ring[j]
    if ((z > p[1]) !== (v > p[1]) && p[0] < (u - x) * (p[1] - z) / (v - z) + x) dentro = !dentro
  }
  return dentro
}

function proiezione(p, { da, a }) {
  const delta = [a[0] - da[0], a[1] - da[1]], lunghezza2 = prodotto(delta, delta)
  const t = Math.max(0, Math.min(1, prodotto([p[0] - da[0], p[1] - da[1]], delta) / lunghezza2))
  const punto = [da[0] + delta[0] * t, da[1] + delta[1] * t]
  return { t, punto, dist: distanza(p, punto) }
}

export function riferimentiVicini(tratto, lati, lavoro) {
  const sagome = new Set(lati.flatMap(l => [l.id, l.id.split(':')[0]]))
  const vicini = []
  for (const [foto, gruppo] of lavoro) {
    const stesso = gruppo.find(({ l }) => l.sagome.some(id => sagome.has(id)))
    const vicino = stesso ?? gruppo.find(({ l }) => l.punto && proiezione(l.punto, tratto).dist <= 50)
    if (!vicino) continue
    const motivo = stesso ? 'stessa sagoma' : vicino.l.puntoIndicativo ? 'posizione indicativa' : 'soggetto entro 50 m'
    vicini.push({ foto, soggetto: vicino.l.nome, motivo })
  }
  return vicini
}

function attraversa(da, a, ring) {
  const d = [a[0] - da[0], a[1] - da[1]], ts = [0, 1], eps = 1e-10
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], e = [q[0] - p[0], q[1] - p[1]], denom = cross(d, e)
    if (Math.abs(denom) < eps) continue
    const r = [p[0] - da[0], p[1] - da[1]], t = cross(r, e) / denom, u = cross(r, d) / denom
    if (t > eps && t < 1 - eps && u >= -eps && u <= 1 + eps) ts.push(t)
  }
  ts.sort((x, y) => x - y)
  for (let i = 1; i < ts.length; i++) {
    if (ts[i] - ts[i - 1] < eps) continue
    const t = (ts[i] + ts[i - 1]) / 2
    if (interno([da[0] + d[0] * t, da[1] + d[1] * t], ring)) return true
  }
  return false
}

/** Inventario indipendente dalla copertura fotografica. */
export function latiDelTratto(tratto, edifici, muroDi) {
  const { da, a } = tratto
  const lunghezza = distanza(da, a)
  if (!lunghezza) return []
  const bounds = punti => [
    Math.min(...punti.map(p => p[0])), Math.max(...punti.map(p => p[0])),
    Math.min(...punti.map(p => p[1])), Math.max(...punti.map(p => p[1])),
  ]
  const [minX, maxX, minZ, maxZ] = bounds([da, a])
  const candidati = edifici.filter(b => {
    const [x0, x1, z0, z1] = bounds(b.ring)
    return x1 >= minX - 25 && x0 <= maxX + 25 && z1 >= minZ - 25 && z0 <= maxZ + 25
  })
  const risultati = []
  candidati.forEach(b => b.ring.forEach((_, lato) => {
    if (b.party?.includes(lato)) return
    const muro = muroDi(b, lato), larghezzaM = distanza(muro.da, muro.a)
    if (larghezzaM < 5 || muro.alto - muro.basso < 2) return
    const fuori = parete(muro).fuori, normale = [fuori[0], fuori[2]]
    let migliore = null
    for (let k = 0; k <= 10; k++) {
      const t = k / 10, punto = [muro.da[0] + (muro.a[0] - muro.da[0]) * t, muro.da[1] + (muro.a[1] - muro.da[1]) * t]
      const strada = proiezione(punto, tratto), { dist } = strada
      if (strada.t <= 0 || strada.t >= 1 || dist > 25) continue
      if (prodotto(normale, [strada.punto[0] - punto[0], strada.punto[1] - punto[1]]) <= 0) continue
      const esterno = [punto[0] + normale[0] * .001, punto[1] + normale[1] * .001]
      if (!candidati.some(ostacolo => attraversa(strada.punto, esterno, ostacolo.ring))) {
        const progressivaM = strada.t * lunghezza
        if (!migliore || dist < migliore.dist) migliore = { dist, progressivaM }
      }
    }
    if (migliore) risultati.push({ id: b.id, lato, da: muro.da, a: muro.a, larghezzaM, progressivaM: migliore.progressivaM })
  }))
  return risultati.sort((x, y) => x.progressivaM - y.progressivaM || x.id.localeCompare(y.id) || x.lato - y.lato)
}
