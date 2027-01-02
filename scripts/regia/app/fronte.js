// A front in words, for the page and for the command line.
export const conta = (n, uno, molti) => `${n.toLocaleString('it-IT')} ${n === 1 ? uno : molti}`
export const metri = n => n.toLocaleString('it-IT') + ' m'
export const titolo = f => f.via ?? (f.vicino ? 'Vicino a ' + f.vicino : 'Strada senza nome')
export const misure = f => [metri(f.metri), conta(f.palazzi, 'palazzo', 'palazzi'), `${f.serie.length} serie`, f.motivo === 'rivedere' && 'già fatto, da rivedere'].filter(Boolean).join(' · ')

/** What whoever works on the front needs: footprints, sides, the shots to look at, best first, and what they show that the game lacks. */
export function testo(f) {
  const scatti = foto => [...Map.groupBy(foto, v => v.codice)].map(([codice, v]) => `${codice} ${v.length > 1 ? 'scatti' : 'scatto'} ${v.map(x => x.ordine).join(', ')}`).join('; ')
  return [`${titolo(f)} · ${misure(f)}`, ...f.muri.map(m => `- sagoma ${m.sagoma}, lato ${m.lato}, ${metri(m.metri)}${m.scorcio ? ', solo di scorcio' : ''}: ${scatti(m.foto)}${(m.note ?? []).map(n => '\n  · ' + n).join('')}`)].join('\n') + '\n'
}
