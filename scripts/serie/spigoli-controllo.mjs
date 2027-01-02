import { ottica } from '../facciate/geometria.mjs'
import { spigoli, visibili } from '#city3d/foto/spigoli'
import { scalaDi } from '#city3d/foto/posa-punti'

// Pick the control regions before estimating a camera. Keep enough verticals for perspective.
export function riservaSpigoli(segmenti, [w, h]) {
  const verticale = ([a, b, c, d]) => Math.abs(c - a) < .35 * Math.abs(d - b)
  const centro = s => (s[0] + s[2]) / 2, altezza = s => Math.abs(s[1] - s[3])
  const lunghe = segmenti.filter(s => verticale(s) && altezza(s) >= .12 * h).sort((a, b) => altezza(b) - altezza(a))
  const fasce = [lunghe.find(s => centro(s) < .25 * w), lunghe.find(s => centro(s) > .75 * w)]
  if (!fasce.every(Boolean)) return { calcolo: segmenti, controllo: [] }
  const laterale = s => fasce.some(f => Math.abs(centro(s) - centro(f)) < 45 * scalaDi([w, h]))
  const controllo = lunghe.filter(laterale)
  const calcolo = segmenti.filter(s => !verticale(s) || !laterale(s))
  if (calcolo.filter(s => verticale(s) && altezza(s) > .05 * h).length < 10)
    return { calcolo: segmenti, controllo: [] }
  return { calcolo, controllo }
}

// Visible vertical edges of the footprints with LiDAR heights. Coordinates are in the original image.
function proietta(camera, size, { edifici, ground }) {
  const { pose } = camera, vista = ottica(camera, size)
  const rilievo = new Set(edifici.filter(b => b.source === 'LiDAR').map(b => b.id))
  const modello = spigoli(edifici, ground, [pose[0], pose[2]], undefined, id => rilievo.has(id) ? 1 : 0)
  const { pezzi: p } = visibili(modello, pose)
  const linee = new Map()
  for (let i = 0; i < p.length; i += 8) {
    if (p[i + 6] !== 1 || p[i] !== p[i + 3] || p[i + 2] !== p[i + 5]) continue
    const pixel = j => vista.pixel([p[i] + pose[0], p[i + j] + pose[1], p[i + 2] + pose[2]])
    const a = pixel(1), b = pixel(4)
    if (!a || !b || b[1] >= a[1] || b[1] >= size[1] || a[1] < 0) continue
    const id = p[i + 7]
    if (!linee.has(id)) linee.set(id, { a, b, parti: [] })
    const linea = linee.get(id)
    linea.b = b
    linea.parti.push([b[1], a[1]])
  }
  return [...linee.values()]
}

const x = ([u, v], [s, t], y) => u + (s - u) * (y - v) / (t - v)

/** A common horizontal shift on opposite sides is evidence against the pose. */
export function verificaSpigoli(camera, size, controllo, citta) {
  if (!controllo.length || !camera) return { stato: 'insufficiente', scarti: [] }
  const scala = scalaDi(size), linee = proietta(camera, size, citta)
  const scarti = []
  for (const { a, b, parti } of linee) {
    const candidati = controllo.flatMap(([u, v, s, t]) => {
      const da = Math.min(v, t), fino = Math.max(v, t)
      const comune = parti.reduce((r, [p, q]) => r + Math.max(0, Math.min(q, fino) - Math.max(p, da)), 0)
      if (comune < .09 * size[1] || comune < .55 * (fino - da)) return []
      const delta = y => x([u, v], [s, t], y) - x(a, b, y)
      if (Math.abs(delta(v) - delta(t)) > .04 * (fino - da)) return []
      const dx = delta((v + t) / 2) / scala
      return Math.abs(dx) <= 40 ? [{ dx, lato: u + s < size[0] ? 'sinistra' : 'destra' }] : []
    }).sort((a, b) => Math.abs(a.dx) - Math.abs(b.dx))
    const [prima] = candidati
    if (prima && !candidati.some(c => Math.abs(c.dx) < Math.abs(prima.dx) + 4 && Math.abs(c.dx - prima.dx) > 4))
      scarti.push({ lato: prima.lato, dx1280: +prima.dx.toFixed(2) })
  }
  const lati = ['sinistra', 'destra'].map(l => scarti.filter(s => s.lato === l).sort((a, b) => Math.abs(a.dx1280) - Math.abs(b.dx1280))[0])
  if (!lati.every(Boolean)) return { stato: 'insufficiente', scarti }
  const [a, b] = lati.map(l => l.dx1280)
  const discordante = a * b > 0 && Math.min(Math.abs(a), Math.abs(b)) > 8 && Math.abs(a - b) <= 8
  const vicino = Math.max(Math.abs(a), Math.abs(b)) <= 8
  return { stato: discordante ? 'discordante' : vicino ? 'compatibile' : 'insufficiente', scarti }
}
