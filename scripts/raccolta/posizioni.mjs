// Where each shot of a series was taken. Phones start without a fix or with a coarse one, and the shots seconds away know better.

/** Metres that whoever photographs a street moves in a second, the precision of a fix that does not tell its own, and the best one to believe. */
const PASSO = .8, IGNOTA = 15, MINIMA = 1
/** A position this uncertain says nothing about the buildings in the frame. */
const MASSIMA = 40

const vicino = (s, altri) => altri.reduce((scelto, o) => {
  const precisione = Math.hypot(Math.max(MINIMA, o.gps_precisione ?? IGNOTA), PASSO * Math.abs(o.t - s.t))
  return !scelto || precisione < scelto.precisione ? { ...o, precisione } : scelto
}, null)

/**
 * The shots as the service lists them, with the position taken from the neighbours of the same series where that is more precise than their own.
 * Those get `posizione_stimata`. Without the time of the shot nothing changes: the order alone misses by more than ten metres one time in ten.
 */
export function completaPosizioni(scatti) {
  const fuori = new Map()
  for (const serie of Map.groupBy(scatti, s => s.contributo).values()) {
    const noti = serie.map(s => ({ ...s, t: Date.parse(s.istante) / 1000 })).filter(s => Number.isFinite(s.t))
    for (const s of noti) {
      const fissi = noti.filter(o => o.foto !== s.foto && o.latitudine != null)
      const coppia = [vicino(s, fissi.filter(o => o.t <= s.t)), vicino(s, fissi.filter(o => o.t > s.t))].filter(Boolean)
      if (!coppia.length) continue
      const precisione = Math.min(...coppia.map(o => o.precisione)), sua = s.latitudine == null ? MASSIMA : s.gps_precisione ?? IGNOTA
      if (precisione >= sua) continue
      const pesi = coppia.map(o => o.precisione ** -2), somma = pesi.reduce((a, b) => a + b, 0), media = k => coppia.reduce((t, o, i) => t + o[k] * pesi[i], 0) / somma
      fuori.set(s.foto, { latitudine: media('latitudine'), longitudine: media('longitudine'), gps_precisione: precisione, posizione_stimata: true })
    }
  }
  return scatti.map(s => fuori.has(s.foto) ? { ...s, ...fuori.get(s.foto) } : s)
}

/** The same for the contributions as the Regia receives them, with their shots by id. */
export function completaElenco(contributi) {
  const scatti = contributi.flatMap(c => Object.entries(c.scatti ?? {}).map(([foto, s]) => ({ ...s, foto, contributo: c.id }))), perId = new Map(contributi.map(c => [c.id, c]))
  for (const { foto, contributo, ...s } of completaPosizioni(scatti)) if (s.posizione_stimata) perId.get(contributo).scatti[foto] = s
}
