import { collectionEnabled } from './raccolta.ts'
import { informativa } from './impostazioni-raccolta.ts'

const dati = informativa(import.meta.env)
if (collectionEnabled) {
  document.getElementById('privacy-offline')!.hidden = true
  document.getElementById('privacy-online')!.hidden = false
  if (dati) {
    document.getElementById('privacy-configurata')!.hidden = false
    for (const field of ['basi', 'conservazione', 'fornitori', 'trasferimenti'] as const) {
      document.getElementById('privacy-' + field)!.textContent = dati[field]
    }
  } else {
    document.getElementById('privacy-collaudo')!.hidden = false
  }
  if (import.meta.env.VITE_TURNSTILE_SITE_KEY) document.getElementById('privacy-antibot')!.hidden = false
  document.getElementById(location.hash.slice(1))?.scrollIntoView()
}
