function intervalli(colonne, larghezza) {
  const gruppi = []
  for (const i of colonne) {
    const ultimo = gruppi.at(-1)
    if (ultimo && i === ultimo[1]) ultimo[1]++
    else gruppi.push([i, i + 1])
  }
  const metri = i => (i * larghezza / 10).toLocaleString('it-IT', { maximumFractionDigits: 1 })
  return gruppi.map(([da, a]) => metri(da) + '–' + metri(a) + ' m').join(' e ') + ' dal bordo sinistro'
}

function suggerimento(larghezzaM, viste, celle, comuni) {
  if (!viste) return 'Serve una frontale attuale che includa l’intero muro e l’attacco a terra.'
  const colonne = Array.from({ length: 10 }, (_, i) => celle.slice(6 * i, 6 * i + 6))
  const scoperte = colonne.flatMap((col, i) => col.every(n => n === 0) ? [i] : [])
  const pocheInComune = viste >= 2 && colonne.filter(col => col.some(n => n > 1)).length <= 2
  if (scoperte.length) {
    const inizio = pocheInComune ? 'Riprendi tutto il fronte con lo spigolo e la base.' : 'Riprendi il muro di fronte con lo spigolo.'
    return inizio + ' Mancano le fasce a circa ' + intervalli(scoperte, larghezzaM) + '.'
  }
  if (celle.filter((n, k) => k % 6 < 2 && !n).length >= 5)
    return 'Fai una frontale più bassa, mostrando bene zoccolo e attacco a terra.'
  if (pocheInComune) return 'Serve una frontale più sovrapposta alle altre, con lo spigolo e l’intero fronte.'
  if (viste < 2 || comuni < 12) return 'Aggiungi uno scorcio che riprenda anche le aperture della vista migliore.'
  if (celle.includes(0)) return 'Completa con uno scatto frontale delle parti ancora scoperte e della base.'
  return 'Controlla sul posto se finiture e aperture corrispondono ancora alle foto.'
}

// Una foto può avere più inquadrature di confronto. Per ciascun muro ne teniamo una sola.
export function coperturaLati(lati, confronti, soglia = 12) {
  const perLato = new Map()
  for (const { id, foto, muri } of confronti) {
    for (const muro of muri) {
      if (muro.celle.length < soglia) continue
      const chiave = muro.id + '/' + muro.lato
      if (!perLato.has(chiave)) perLato.set(chiave, new Map())
      const migliori = perLato.get(chiave)
      const precedente = migliori.get(foto)
      if (!precedente || muro.celle.length > precedente.celle.length ||
          (muro.celle.length === precedente.celle.length && id < precedente.id))
        migliori.set(foto, { id, celle: muro.celle })
    }
  }
  return lati.map(lato => {
    const migliori = perLato.get(lato.id + '/' + lato.lato) ?? new Map()
    const foto = [...migliori.keys()].sort()
    const celle = Array(60).fill(0)
    for (const vista of migliori.values()) for (const [i, j] of vista.celle) celle[6 * i + j]++
    const coperte = celle.filter(n => n > 0).length
    const comuni = celle.filter(n => n >= 2).length
    return { ...lato, foto, viste: Object.fromEntries(migliori), celle, coperte, comuni,
      ripresa: suggerimento(lato.larghezzaM, foto.length, celle, comuni) }
  })
}
