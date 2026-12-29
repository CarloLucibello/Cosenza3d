const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim()
export const captchaEnabled = Boolean(siteKey)

type Turnstile = {
  render(container: HTMLElement, options: Record<string, unknown>): string
  reset(id: string): void
  remove(id: string): void
}

export class CaptchaError extends Error {}

let script: Promise<Turnstile> | undefined
function loadScript() {
  return script ??= new Promise<Turnstile>((resolve, reject) => {
    const tag = document.createElement('script')
    const timer = setTimeout(fail, 15_000)
    function fail() {
      clearTimeout(timer)
      script = undefined
      tag.remove()
      reject(new CaptchaError('Il controllo anti-bot non si è caricato.'))
    }
    tag.async = true
    tag.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    tag.onerror = fail
    tag.onload = () => {
      const api = (window as unknown as { turnstile?: Turnstile }).turnstile
      if (!api) return fail()
      clearTimeout(timer)
      resolve(api)
    }
    document.head.append(tag)
  })
}

// A token is valid for one request only: the widget is reset after each use.
export function createCaptcha(container: HTMLElement) {
  let widget: Promise<{ api: Turnstile; id: string }> | undefined
  let token: string | null = null
  let failed = false
  let wake: (() => void) | undefined
  const notify = () => { wake?.() }

  function start() {
    return widget ??= loadScript().then(api => ({
      api,
      id: api.render(container, {
        sitekey: siteKey, language: 'it', theme: 'light', appearance: 'interaction-only',
        callback: (value: string) => { token = value; failed = false; notify() },
        'expired-callback': () => { token = null },
        'error-callback': () => { token = null; failed = true; notify() },
      }),
    }), error => {
      widget = undefined
      throw error
    })
  }

  async function withToken<T>(action: (token: string) => Promise<T>, onWait?: () => void) {
    const { api, id } = await start()
    if (!token) {
      onWait?.()
      if (failed) {
        failed = false
        api.reset(id)
      }
      await new Promise<void>(resolve => {
        const timer = setTimeout(resolve, 20_000)
        wake = () => { clearTimeout(timer); resolve() }
      })
      wake = undefined
    }
    if (!token) {
      throw new CaptchaError(failed ? 'La verifica anti-bot non è riuscita. Riprova tra poco.'
        : 'La verifica anti-bot non è ancora completa. Se compare una casella, selezionala e riprova.')
    }
    const value = token
    token = null
    try {
      return await action(value)
    } finally {
      api.reset(id)
    }
  }

  function stop() {
    void widget?.then(({ api, id }) => api.remove(id), () => {})
    widget = undefined
    token = null
    failed = false
  }

  return { start, withToken, stop }
}
