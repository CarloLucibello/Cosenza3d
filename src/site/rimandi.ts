import { readLegacyReport } from './bozza.ts'
import { publicIssues } from './indirizzo.ts'
import { legacyAtlasHref, legacyPhotoHref } from './links.ts'

if (location.pathname.endsWith('/contribuisci.html')) {
  location.replace(legacyAtlasHref(location.search))
} else {
  const photo = legacyPhotoHref(location.search)
  const draft = readLegacyReport()
  if (photo) location.replace(photo)
  else if (!draft) location.replace(publicIssues)
  else {
    const link = document.querySelector<HTMLAnchorElement>('#legacy-download')!
    link.href = URL.createObjectURL(new Blob([draft], { type: 'text/plain;charset=utf-8' }))
    link.hidden = false
  }
}
