export function informativa(env: Record<string, unknown>) {
  const field = (name: string) => typeof env[name] === 'string' ? env[name].trim() : ''
  const dati = {
    basi: field('VITE_PRIVACY_BASI'),
    conservazione: field('VITE_PRIVACY_CONSERVAZIONE'),
    fornitori: field('VITE_PRIVACY_FORNITORI'),
    trasferimenti: field('VITE_PRIVACY_TRASFERIMENTI'),
  }
  return Object.values(dati).every(Boolean) ? dati : null
}

export function apiLocale(url: URL) {
  return ['http:', 'https:'].includes(url.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
}
