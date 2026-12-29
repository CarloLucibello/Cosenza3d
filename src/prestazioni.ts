type Hints = {
  model?: string
  platformVersion?: string
  fullVersionList?: { brand: string, version: string }[]
}

type Device = Pick<Navigator, 'userAgent' | 'maxTouchPoints'> & {
  userAgentData?: { platform: string, getHighEntropyValues(keys: string[]): Promise<Hints> }
}

const unknown = 'Non disponibile'

function browserName(ua: string, versions: Hints['fullVersionList']) {
  for (const brand of ['Microsoft Edge', 'Google Chrome', 'Opera', 'Samsung Internet', 'Chromium']) {
    const entry = versions?.find(item => item.brand === brand)
    if (entry?.version) return brand.replace('Google ', '').replace('Microsoft ', '') + ' ' + entry.version
  }
  const browsers: [string, RegExp][] = [
    ['Edge', /Edg(?:A|iOS)?\/([\d.]+)/], ['Opera', /OPR\/([\d.]+)/],
    ['Samsung Internet', /SamsungBrowser\/([\d.]+)/], ['Firefox', /(?:FxiOS|Firefox)\/([\d.]+)/],
    ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/], ['Safari', /Version\/([\d.]+).*Safari\//],
  ]
  for (const [name, pattern] of browsers) {
    const version = ua.match(pattern)?.[1]
    if (version) return name + ' ' + version.replace(/\.0\.0\.0$/, '')
  }
  return unknown
}

export async function deviceInfo(nav: Device = navigator) {
  const { userAgent: ua, userAgentData: data } = nav
  let hints: Hints = {}
  try {
    if (data) hints = await data.getHighEntropyValues(['model', 'platformVersion', 'fullVersionList'])
  } catch {
    // The browser can withhold the model and precise versions.
  }
  const browser = browserName(ua, hints.fullVersionList)
  const apple = ua.match(/\b(iPhone|iPad|iPod)\b/)?.[1] || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1 ? 'iPad' : '')
  if (apple) {
    const version = ua.match(/OS ([\d_]+)/)?.[1].replaceAll('_', '.')
    return { model: apple, system: [apple === 'iPad' ? 'iPadOS' : 'iOS', version].join(' ').trim(), browser }
  }
  if (data?.platform === 'Android' || /Android/.test(ua)) {
    // A reduced Android user agent always reports “Android 10; K”.
    const legacy = ua.match(/Android ([\d.]+); ([^;)]+?) Build\//)
    const model = hints.model?.trim() || legacy?.[2] || unknown
    const version = hints.platformVersion?.replace(/\.0\.0$/, '') || legacy?.[1]
    return { model, system: ['Android', version].join(' ').trim(), browser }
  }
  const system = data?.platform || (/Macintosh/.test(ua) ? 'macOS' : ua.match(/Windows|Linux/)?.[0]) || unknown
  const model = hints.model?.trim() || (system === 'macOS' ? 'Mac' : system === unknown ? unknown : 'Computer')
  return { model, system, browser }
}

export function showResults(body: HTMLElement, samples: number[], sizes: Map<string, number>, duration: number) {
  samples.sort((a, b) => a - b)
  const percentile = (p: number) => samples[Math.ceil(p * samples.length) - 1]
  const number = (x: number) => x.toFixed(1).replace('.', ',')
  const p95 = number(percentile(.95)) + ' ms'
  const [usual, ...others] = [...sizes].sort((a, b) => b[1] - a[1]).map(([size]) => size)

  const stats = document.createElement('dl')
  function stat(label: string, value: string) {
    const row = document.createElement('div')
    row.className = 'line'
    const name = document.createElement('dt'), result = document.createElement('dd')
    name.textContent = label
    result.textContent = value
    row.append(name, result)
    stats.append(row)
    return result
  }
  stat('FPS mediani', number(1000 / percentile(.5)))
  stat('Tempo per fotogramma · p95', p95)
  stat('Fotogrammi oltre 100 ms', String(samples.filter(t => t > 100).length))
  stat(others.length ? 'Risoluzione più frequente' : 'Risoluzione', usual)
  const model = stat('Dispositivo', '…'), system = stat('Sistema', '…'), browser = stat('Browser', '…')
  stat('Versione', import.meta.env.VITE_VERSION)
  stat('Commit', import.meta.env.VITE_COMMIT || unknown)
  const summary = document.createElement('p')
  summary.textContent = samples.length + ' fotogrammi in ' + duration + ' secondi di volo. Il 95% ha richiesto al massimo ' + p95 + '.'
  if (others.length) summary.append(document.createElement('br'), 'Altre risoluzioni · ' + others.join(', '))

  const copy = document.createElement('button')
  copy.textContent = 'Copia risultati'
  copy.setAttribute('aria-live', 'polite')
  copy.disabled = true
  body.append(stats, summary, copy)
  void deviceInfo().then(info => {
    model.textContent = info.model
    system.textContent = info.system
    browser.textContent = info.browser
    copy.disabled = false
  })
  copy.onclick = async () => {
    const rows = [...stats.children].map(row => [...row.children].map(cell => cell.textContent).join(' · '))
    try {
      await navigator.clipboard.writeText(['Cosenza3d · Prestazioni in volo', ...rows, summary.innerText].join('\n'))
      copy.textContent = 'Risultati copiati'
    } catch {
      copy.textContent = 'Copia non disponibile'
    }
  }
}
