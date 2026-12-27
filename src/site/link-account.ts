import { collectionEnabled, watchSession } from './raccolta.ts'

const link = document.querySelector<HTMLAnchorElement>('[data-account-link]')
if (collectionEnabled && link) {
  link.hidden = false
  void watchSession(session => {
    link.textContent = session ? 'I miei contributi' : 'Accedi'
  }).catch(() => {})
}
