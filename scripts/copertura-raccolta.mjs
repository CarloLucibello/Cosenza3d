export const coperturaRaccoltaFile = new URL('../docs/riferimenti/atlante/raccolta.json', import.meta.url)

export function coperturaPubblica(input, catalog) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Servono i conteggi della raccolta per riferimento.')
  const known = new Set(catalog.flatMap(zone => Object.keys(zone.luoghi).map(key =>
    zone.id === 'atlante' ? 'settore-' + key : zone.id + '_' + key)))
  const entries = Object.entries(input)
  for (const [, count] of entries) {
    if (!Number.isSafeInteger(count) || count < 1) throw new Error('L’esportazione deve contenere soltanto conteggi positivi.')
  }
  return Object.fromEntries(entries.filter(([key]) => known.has(key)).sort(([a], [b]) => a.localeCompare(b)))
}
