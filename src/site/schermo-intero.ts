// Browsers leave fullscreen whenever the page changes, so links to the game open it inside this document.
// Not for segnala.html: going back reloads the page, and a report being written would be lost.

let shown = location.pathname
let left = { height: 0, top: 0 }
// The page and the game share one document in the history: back and forward change the address, not what is on screen.
window.addEventListener('popstate', () => {
  if (location.pathname === shown) return
  // The browser returns to the scroll position it finds here when it reloads.
  document.body.style.cssText = `height:${left.height}px;overflow:visible`
  window.scrollTo(0, left.top)
  location.reload()
})

async function download(url: string) {
  // Without asking the server, the browser may answer with the page of the version before.
  const response = await fetch(url, { cache: 'no-cache' })
  if (!response.ok) throw new Error('Pagina del gioco non disponibile')
  const page = new DOMParser().parseFromString(await response.text(), 'text/html')
  const sheets = [...page.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')]
  await Promise.all(sheets.map(sheet => new Promise((resolve, reject) => {
    // Loaded but not applied: the site keeps its look until the game takes its place.
    sheet.media = 'not all'
    sheet.onload = resolve
    sheet.onerror = reject
    document.head.append(sheet)
  })))
  return { page, sheets }
}

function replacePage({ page, sheets }: Awaited<ReturnType<typeof download>>, url: string) {
  document.removeEventListener('click', follow)
  left = { height: document.documentElement.scrollHeight, top: window.scrollY }
  history.pushState(null, '', url)
  shown = location.pathname
  const scripts = [...page.scripts]
  scripts.forEach(script => script.remove())
  for (const node of [...document.head.children]) if (!sheets.includes(node as HTMLLinkElement)) node.remove()
  document.head.append(...page.head.children)
  document.body.replaceWith(page.body)
  sheets.forEach(sheet => { sheet.media = 'all' })
  // Scripts of a parsed document never run: only new elements do.
  for (const { attributes, textContent } of scripts) {
    const script = document.createElement('script')
    for (const { name, value } of attributes) script.setAttribute(name, value)
    script.textContent = textContent
    document.body.append(script)
  }
}

let opening = false
async function play(url: string) {
  opening = true
  try {
    const [game] = await Promise.all([download(url), document.documentElement.requestFullscreen({ navigationUI: 'hide' })])
    replacePage(game, url)
  } catch {
    opening = false
    location.assign(url)
  }
}

function follow(event: MouseEvent) {
  const link = (event.target as Element).closest('a')
  if (!link || !link.pathname.endsWith('/gioca.html') || link.origin !== location.origin || link.target) return
  if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (!opening) void play(link.href)
}

// An installed app, or a window already enlarged with F11, stays fullscreen from one page to the next.
if (document.fullscreenEnabled && !matchMedia('(display-mode: fullscreen)').matches) document.addEventListener('click', follow)
