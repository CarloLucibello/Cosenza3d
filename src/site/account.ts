import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { hasDraft } from './bozza.ts'
import { drafts, modes, type Mode } from './serie.ts'
import { gameHref, reportLabels, webLink, type ReportKind, type View } from './links.ts'
import { captchaEnabled, CaptchaError, createCaptcha } from './captcha.ts'
import { collectionClient, collectionEnabled, enabledProviders, placeName, readProfile, statuses, watchSession, type Profile } from './raccolta.ts'

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const heading = byId('account-heading')
const status = byId('account-status')
const signOut = byId<HTMLButtonElement>('sign-out')
const retry = byId<HTMLButtonElement>('retry-account')
const resume = byId('resume-draft')
const resumePhotos = byId('resume-photos')
const login = byId('account-login')
const emailForm = byId<HTMLFormElement>('email-form')
const email = byId<HTMLInputElement>('login-email')
const otpForm = byId<HTMLFormElement>('otp-form')
const otp = byId<HTMLInputElement>('login-otp')
const requestOtp = byId<HTMLButtonElement>('request-otp')
const content = byId('account-content')
const profileForm = byId<HTMLFormElement>('profile-form')
const name = byId<HTMLInputElement>('profile-name')
const social = byId<HTMLInputElement>('profile-link')
const notices = byId<HTMLInputElement>('profile-notices')
const profileStatus = byId('profile-status')
const historyPanel = byId('account-history')
const historyStatus = byId('history-status')
const list = byId('contribution-list')
const more = byId<HTMLButtonElement>('more-contributions')
const reviewPage = new URLSearchParams(location.search).has('revisione')
const photoLogin = !reviewPage && new URLSearchParams(location.search).has('foto')
const accountPath = reviewPage ? './account.html?revisione' : photoLogin ? './account.html?foto' : './account.html'
const captcha = captchaEnabled ? createCaptcha(byId('login-captcha')) : null
let review: ((session: Session | null) => void) | null = null
if (reviewPage) heading.textContent = 'Revisione contributi'
if (photoLogin) {
  emailForm.querySelector('h2')!.textContent = 'Usa l’email'
}

type Contribution = {
  codice: string; tipo: ReportKind; stato: keyof typeof statuses; luogo: string | null;
  descrizione: string | null; vista: View | null; a_piedi: boolean; creato_il: string
  modo: Mode | null; edificio: string | null; foto: unknown[]
}
const dateFormat = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium' })
const batch = 20
let user: string | null | undefined
let profile: Profile | null = null
let offset = 0

function message(element: HTMLElement, text: string, error = false) {
  element.textContent = text
  element.dataset.error = String(error)
}

function showContribution(item: Contribution) {
  const row = document.createElement('li')
  const title = document.createElement('strong')
  title.textContent = placeName(item.luogo, item.edificio) || reportLabels[item.tipo]
  const meta = document.createElement('p')
  meta.className = 'muted'
  meta.textContent = [statuses[item.stato], item.modo && modes[item.modo], item.modo && item.foto.length && `${item.foto.length} foto`,
    item.codice, dateFormat.format(new Date(item.creato_il))].filter(Boolean).join(' · ')
  row.append(title, meta)
  if (item.descrizione) {
    const text = document.createElement('p')
    text.textContent = item.descrizione
    row.append(text)
  }
  if (item.vista) {
    const link = document.createElement('a')
    link.className = 'text-link'
    link.href = gameHref(item.vista, item.a_piedi)
    link.textContent = 'Vedi nel gioco'
    row.append(link)
  }
  list.append(row)
}

async function loadHistory(client: SupabaseClient, author: string) {
  const start = offset
  more.disabled = true
  message(historyStatus, 'Caricamento dei contributi…')
  try {
    const reports = client.from('contributi')
      .select('codice, tipo, stato, luogo, descrizione, vista, a_piedi, creato_il, modo, edificio, foto(ordine)')
      .eq('autore', author).order('creato_il', { ascending: false }).order('id').range(start, start + batch)
    const [page, approved, used] = await Promise.all([
      reports.throwOnError(),
      start ? null : client.from('foto').select('id, contributi!inner(stato)', { count: 'exact', head: true })
        .eq('autore', author).eq('contributi.stato', 'approvato').not('caricata_il', 'is', null).throwOnError(),
      start ? null : client.from('foto').select('id, utilizzi!inner(id)', { count: 'exact', head: true })
        .eq('autore', author).not('caricata_il', 'is', null).throwOnError(),
    ])
    if (user !== author) return
    if (approved && used) {
      byId('approved-photos').textContent = String(approved.count)
      byId('used-photos').textContent = String(used.count)
      byId('photo-counts').hidden = false
    }
    const rows: Contribution[] = page.data ?? []
    rows.slice(0, batch).forEach(showContribution)
    offset += Math.min(rows.length, batch)
    more.hidden = rows.length <= batch
    more.textContent = 'Carica altri contributi'
    message(historyStatus, offset ? '' : 'Qui compariranno i tuoi contributi.')
  } catch {
    if (user !== author) return
    message(historyStatus, 'Impossibile caricare i contributi.', true)
    more.textContent = 'Riprova'
    more.hidden = false
  } finally {
    if (user === author) more.disabled = false
  }
}

function showProfile(saved: Profile | null) {
  profile = saved
  name.value = saved?.nome ?? ''
  social.value = saved?.link ?? ''
  notices.checked = saved?.avvisi ?? true
  byId('profile-heading').textContent = saved ? 'Profilo per i crediti' : 'Scegli come essere accreditato'
  historyPanel.hidden = !saved
  content.hidden = false
}

async function loadAccount(client: SupabaseClient, author: string) {
  retry.hidden = true
  message(status, 'Caricamento del profilo…')
  try {
    const saved = await readProfile(client, author)
    if (user !== author) return
    message(status, '')
    showProfile(saved)
    if (saved) await loadHistory(client, author)
  } catch {
    if (user !== author) return
    message(status, 'Impossibile caricare il profilo.', true)
    retry.hidden = false
  }
}

function changeSession(client: SupabaseClient, session: Session | null) {
  review?.(session)
  const next = session?.user.id ?? null
  if (user === next) return
  user = next
  if (!reviewPage) heading.textContent = user ? 'I miei contributi' : 'Accedi'
  signOut.hidden = !user
  login.hidden = !!user
  retry.hidden = content.hidden = historyPanel.hidden = byId('photo-counts').hidden = more.hidden = true
  resume.hidden = reviewPage || photoLogin || !hasDraft()
  resumePhotos.hidden = reviewPage || !drafts.hasDraft()
  profile = null
  offset = 0
  list.replaceChildren()
  name.value = social.value = ''
  message(status, '')
  message(profileStatus, '')
  if (!reviewPage && resumePhotos.hidden) {
    const owner = user
    void drafts.hasAny(owner ?? undefined).then(exists => {
      if (user === owner) resumePhotos.hidden = !exists
    }).catch(() => {})
  }
  if (user) {
    if (photoLogin) {
      location.replace('./fotografa.html')
      return
    }
    captcha?.stop()
    email.value = otp.value = ''
    otpForm.hidden = true
    requestOtp.textContent = 'Invia codice'
    if (!reviewPage) void loadAccount(client, user)
  }
}

function bindLogin(client: SupabaseClient) {
  let requestedEmail = ''
  let busy = false
  const providerButtons = enabledProviders.map(provider => {
    const button = byId<HTMLButtonElement>('login-' + provider)
    button.hidden = false
    button.onclick = () => {
      const redirectTo = new URL(accountPath, location.href).href
      void run(async () => {
        const { error } = await client.auth.signInWithOAuth({ provider, options: { redirectTo } })
        if (error) message(status, 'Accesso non riuscito. Riprova o usa l’email.', true)
      })
    }
    return button
  })
  byId('account-providers').hidden = providerButtons.length === 0
  const controls = [email, otp, requestOtp, otpForm.querySelector('button')!, ...providerButtons]

  async function run(action: () => Promise<void>) {
    if (busy) return
    busy = true
    controls.forEach(control => { control.disabled = true })
    try { await action() } catch {
      message(status, 'Accesso non riuscito. Riprova tra poco.', true)
    } finally {
      busy = false
      controls.forEach(control => { control.disabled = false })
      if (!otpForm.hidden) otp.focus()
    }
  }

  email.oninput = () => {
    otpForm.hidden = true
    otp.value = ''
    requestOtp.textContent = 'Invia codice'
    message(status, '')
  }
  if (captcha) emailForm.addEventListener('focusin', () => { captcha.start().catch(() => {}) }, { once: true })
  emailForm.onsubmit = event => {
    event.preventDefault()
    void run(async () => {
      message(status, 'Invio del codice…')
      const address = email.value.trim()
      const send = (captchaToken?: string) => client.auth.signInWithOtp({ email: address, options: { captchaToken } })
      let result
      try {
        result = captcha ? await captcha.withToken(send, () => message(status, 'Verifica anti-bot in corso…')) : await send()
      } catch (error) {
        if (!(error instanceof CaptchaError)) throw error
        const social = enabledProviders.map(provider => provider === 'google' ? 'Google' : 'Facebook').join(' o ')
        message(status, error.message + (social ? ' Puoi entrare anche con ' + social + '.' : ''), true)
        return
      }
      const { error } = result
      if (error) {
        message(status, error.status === 429 ? 'Attendi un minuto prima di chiedere un altro codice.'
          : error.code === 'captcha_failed' ? 'La verifica anti-bot non è riuscita. Riprova.'
          : 'Impossibile inviare il codice. Controlla l’indirizzo o riprova tra poco.', true)
        return
      }
      requestedEmail = address
      otp.value = ''
      otpForm.hidden = false
      requestOtp.textContent = 'Invia un altro codice'
      message(status, 'Codice inviato. Controlla la tua casella email.')
    })
  }
  otpForm.onsubmit = event => {
    event.preventDefault()
    void run(async () => {
      message(status, 'Verifica del codice…')
      const { error } = await client.auth.verifyOtp({ email: requestedEmail, token: otp.value.trim(), type: 'email' })
      if (error) message(status, 'Il codice non è valido o è scaduto. Controllalo o chiedine un altro.', true)
    })
  }
}

function bindAccount(client: SupabaseClient) {
  const save = profileForm.querySelector('button')!
  name.oninput = () => name.setCustomValidity('')
  social.oninput = () => social.setCustomValidity('')
  profileForm.onsubmit = async event => {
    event.preventDefault()
    if (!user || save.disabled) return
    const author = user
    const nome = name.value.trim()
    const raw = social.value.trim()
    const link = webLink(raw, social.maxLength)
    name.setCustomValidity(nome ? '' : 'Indica un nome o uno pseudonimo.')
    social.setCustomValidity(raw && !link ? 'Usa un indirizzo web HTTP o HTTPS.' : '')
    if (!profileForm.reportValidity()) return
    const avvisi = notices.checked
    save.disabled = name.disabled = social.disabled = notices.disabled = true
    const first = profile === null
    try {
      const mutation = first ? client.from('profili').insert({ nome, link, avvisi })
        : client.from('profili').update({ nome, link, avvisi }).eq('id', author)
      const { data } = await mutation.select('nome, link, avvisi').single().throwOnError()
      if (user !== author) return
      showProfile(data)
      message(profileStatus, 'Profilo salvato.')
      if (first) void loadHistory(client, author)
    } catch (error) {
      if (user !== author) return
      if ((error as { code?: string }).code === '23505') void loadAccount(client, author)
      else message(profileStatus, 'Impossibile salvare il profilo. Riprova tra poco.', true)
    } finally {
      save.disabled = name.disabled = social.disabled = notices.disabled = false
    }
  }
  more.onclick = () => { if (user) void loadHistory(client, user) }
  retry.onclick = () => { if (user) void loadAccount(client, user); else location.reload() }
  signOut.onclick = async () => {
    signOut.disabled = true
    try {
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch {
      message(status, 'Impossibile uscire. Riprova tra poco.', true)
    } finally {
      signOut.disabled = false
    }
  }
}

if (collectionEnabled) {
  message(status, 'Caricamento dell’accesso…')
  try {
    const client = await collectionClient()
    if (reviewPage) review = (await import('./revisione.ts')).bindReview()
    bindLogin(client)
    bindAccount(client)
    await watchSession(session => { changeSession(client, session) })
    const callback = new URLSearchParams(location.search)
    const { error } = await client.auth.initialize()
    if (error && (callback.has('code') || callback.has('error') || callback.has('error_code'))) {
      history.replaceState(null, '', accountPath)
      // The initial session notification may still be queued.
      setTimeout(() => message(status, 'Accesso interrotto. Riprova o usa l’email.', true), 0)
    }
  } catch {
    message(status, 'Impossibile caricare l’accesso.', true)
    retry.hidden = false
    retry.onclick = () => location.reload()
  }
} else {
  byId('account-unavailable').hidden = false
}
