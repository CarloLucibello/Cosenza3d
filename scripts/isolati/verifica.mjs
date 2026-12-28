function controllaZone(zone, nome) {
  if (!Array.isArray(zone) || !Array.from(zone).every(r => r &&
      [r.xMin, r.yMin, r.xMax, r.yMax].every(Number.isFinite) && r.xMin <= r.xMax && r.yMin <= r.yMax)) {
    throw new TypeError(`${nome} deve essere un array di rettangoli con limiti finiti e ordinati`)
  }
}

const contiene = ({ xMin, yMin, xMax, yMax }, { x, y }) => x >= xMin && x <= xMax && y >= yMin && y <= yMax

function valutabili(punti, nome, visibile) {
  if (punti === null) return null
  if (!Array.isArray(punti)) throw new TypeError(`${nome} deve essere un array o null`)
  const scelti = []
  for (const [indice, punto] of punti.entries()) {
    if (!punto || !Number.isFinite(punto.x) || !Number.isFinite(punto.y)) {
      throw new TypeError(`${nome}[${indice}] deve avere coordinate finite`)
    }
    const { tipo, esclusa } = punto
    if (tipo != null && (typeof tipo !== 'string' || !tipo.trim())) {
      throw new TypeError(`${nome}[${indice}].tipo deve essere una stringa non vuota`)
    }
    if (esclusa != null && esclusa !== 'calibrazione' && esclusa !== 'coperta') {
      throw new TypeError(`${nome}[${indice}].esclusa deve essere calibrazione o coperta`)
    }
    if (esclusa == null && visibile(punto)) scelti.push({ x: punto.x, y: punto.y, tipo, indice })
  }
  return scelti.sort((a, b) => a.x - b.x || a.y - b.y || a.indice - b.indice)
}

// Nel metodo ungherese, una colonna fittizia costa più di tutti gli spostamenti reali sommati.
function assegna(costi) {
  const righe = costi.length, vere = costi[0].length, colonne = vere + righe
  const costoSenzaCoppia = righe + 1
  const potenzialeRiga = new Float64Array(righe + 1)
  const potenzialeColonna = new Float64Array(colonne + 1)
  const righeAssegnate = new Int32Array(colonne + 1)
  for (let riga = 1; riga <= righe; riga++) {
    const distanza = new Float64Array(colonne + 1).fill(Infinity)
    const precedenti = new Int32Array(colonne + 1)
    const visitate = new Uint8Array(colonne + 1)
    righeAssegnate[0] = riga
    let colonna = 0
    do {
      visitate[colonna] = 1
      const assegnata = righeAssegnate[colonna]
      let riduzione = Infinity, prossima = 0
      for (let j = 1; j <= colonne; j++) {
        if (visitate[j]) continue
        const costo = j <= vere ? costi[assegnata - 1][j - 1] : costoSenzaCoppia
        const residuo = costo - potenzialeRiga[assegnata] - potenzialeColonna[j]
        if (residuo < distanza[j]) {
          distanza[j] = residuo
          precedenti[j] = colonna
        }
        if (distanza[j] < riduzione) {
          riduzione = distanza[j]
          prossima = j
        }
      }
      for (let j = 0; j <= colonne; j++) {
        if (visitate[j]) {
          potenzialeRiga[righeAssegnate[j]] += riduzione
          potenzialeColonna[j] -= riduzione
        } else {
          distanza[j] -= riduzione
        }
      }
      colonna = prossima
    } while (righeAssegnate[colonna])
    while (colonna) {
      const precedente = precedenti[colonna]
      righeAssegnate[colonna] = righeAssegnate[precedente]
      colonna = precedente
    }
  }
  return righeAssegnate.subarray(1, vere + 1)
}

function abbina(osservate, previste, tolleranzaPx) {
  if (!osservate.length || !previste.length) return []
  const invertita = osservate.length > previste.length
  const [righe, colonne] = invertita ? [previste, osservate] : [osservate, previste]
  const attive = righe.map(punto => ({ punto, costi: colonne.map(altro => {
    const scarto = Math.hypot(punto.x - altro.x, punto.y - altro.y)
    return scarto <= tolleranzaPx ? scarto / (tolleranzaPx || 1) : Infinity
  }) })).filter(riga => riga.costi.some(Number.isFinite))
  if (!attive.length) return []

  const abbinamenti = []
  for (const [colonna, riga] of assegna(attive.map(r => r.costi)).entries()) {
    if (!riga) continue
    const punto = attive[riga - 1].punto, altro = colonne[colonna]
    const [osservata, prevista] = invertita ? [altro, punto] : [punto, altro]
    const dxPx = prevista.x - osservata.x, dyPx = prevista.y - osservata.y
    abbinamenti.push({
      osservata: osservata.indice,
      prevista: prevista.indice,
      dxPx,
      dyPx,
      scartoPx: Math.hypot(dxPx, dyPx),
      tipoErrato: osservata.tipo == null || prevista.tipo == null ? null : osservata.tipo !== prevista.tipo,
    })
  }
  return abbinamenti.sort((a, b) => a.osservata - b.osservata)
}

function statistiche(scarti) {
  if (!scarti.length) return null
  const massimo = scarti.reduce((a, b) => Math.max(a, b), 0)
  if (!massimo) return { media: 0, rmse: 0, massimo: 0 }
  let somma = 0, quadrati = 0
  for (const scarto of scarti) {
    const relativo = scarto / massimo
    somma += relativo
    quadrati += relativo * relativo
  }
  return { media: massimo * (somma / scarti.length), rmse: massimo * Math.sqrt(quadrati / scarti.length), massimo }
}

/** Confronta centri in pixel nel riferimento comune di due immagini già allineate. */
export function confronta(osservate, previste, { tolleranzaPx = 8, zoneVisibili, zoneInvisibili = [] } = {}) {
  if (!Number.isFinite(tolleranzaPx) || tolleranzaPx < 0) {
    throw new TypeError('tolleranzaPx deve essere finita e non negativa')
  }
  if (zoneVisibili !== undefined) controllaZone(zoneVisibili, 'zoneVisibili')
  controllaZone(zoneInvisibili, 'zoneInvisibili')
  const visibile = punto => (zoneVisibili === undefined || zoneVisibili.some(zona => contiene(zona, punto))) &&
    !zoneInvisibili.some(zona => contiene(zona, punto))
  const viste = valutabili(osservate, 'osservate', visibile)
  const stimate = valutabili(previste, 'previste', visibile)
  const misurato = viste !== null && stimate !== null
  const abbinamenti = misurato ? abbina(viste, stimate, tolleranzaPx) : []
  const osservateAbbinate = new Set(abbinamenti.map(a => a.osservata))
  const previsteAbbinate = new Set(abbinamenti.map(a => a.prevista))
  const rimaste = (punti, abbinate) => punti.filter(p => !abbinate.has(p.indice)).map(p => p.indice).sort((a, b) => a - b)
  const indiciMancanti = misurato ? rimaste(viste, osservateAbbinate) : null
  const indiciSpurie = misurato ? rimaste(stimate, previsteAbbinate) : null
  const tipi = abbinamenti.filter(a => a.tipoErrato !== null)
  const scarti = abbinamenti.map(a => a.scartoPx)
  return {
    abbinamenti,
    indiciMancanti,
    indiciSpurie,
    apertureMancanti: indiciMancanti?.length ?? null,
    apertureSpurie: indiciSpurie?.length ?? null,
    apertureErrate: tipi.length ? tipi.filter(a => a.tipoErrato).length : null,
    scartiPx: scarti.length ? scarti : null,
    statistichePx: statistiche(scarti),
    denominatori: {
      osservate: viste?.length ?? null,
      previste: stimate?.length ?? null,
      abbinate: misurato ? abbinamenti.length : null,
      tipiConfrontabili: misurato ? tipi.length : null,
    },
  }
}
