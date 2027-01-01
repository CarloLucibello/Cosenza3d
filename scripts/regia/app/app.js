import { api, avvisa, conta, h, prova, tasti } from './base.js'
import { paginaFoto } from './foto.js'
import { paginaMuri } from './muri.js'
import { paginaPronti } from './pronti.js'
import { paginaRaccolta } from './raccolta.js'

const pagine = { foto: paginaFoto, muri: paginaMuri, pronti: paginaPronti, raccolta: paginaRaccolta }
const main = document.getElementById('pagina'), pubblica = document.getElementById('pubblica'), lettura = document.getElementById('lettura'), finestra = document.getElementById('conferma')
const guida = document.getElementById('guida'), istruzioni = guida.querySelector('.istruzioni')
const argomenti = guida.querySelectorAll('[data-guida]')
let stato, attuale, nome, timer

function mostraGuida(sezione, dettaglio) {
  const contenuto = document.getElementById('guida-' + sezione).content
  for (const b of argomenti) b.setAttribute('aria-pressed', String(b.dataset.guida === sezione))
  istruzioni.replaceChildren(contenuto.cloneNode(true))
  const errore = istruzioni.querySelector('#guida-lettura .errore')
  if (errore && stato?.lettura.errore) {
    errore.textContent = stato.lettura.errore
    errore.hidden = false
  }
  const domanda = dettaglio && istruzioni.querySelector('#guida-' + dettaglio)
  if (domanda) {
    domanda.open = true
    istruzioni.prepend(domanda)
  }
  if (!guida.open) guida.showModal()
  istruzioni.scrollTop = 0
}
const apriGuida = () => mostraGuida(nome ?? 'foto', attuale?.argomento?.())
document.getElementById('aiuto').onclick = apriGuida
for (const b of argomenti) b.onclick = () => mostraGuida(b.dataset.guida)
guida.onclose = () => { if (!guida.open) istruzioni.replaceChildren() }

const contesto = {
  get stato() { return stato },
  mostra: (...figli) => main.replaceChildren(...figli),
  aggiorna: forza => aggiorna(forza),
  aiuto: (testo, dettaglio) => h('button', { type: 'button', class: 'spiega', 'aria-haspopup': 'dialog', onclick: () => mostraGuida(nome, dettaglio) }, testo),
}

function testata() {
  const { contributi, muri, lettura: l, bozza } = stato, conti = { foto: contributi.filter(c => c.stato !== 'approvato' || c.senzaPosto).length, muri: muri.filter(m => m.stato === 'nuovo').length, raccolta: 0 }
  for (const b of document.querySelectorAll('[data-conto]')) { const n = conti[b.dataset.conto]; b.hidden = !n; b.textContent = n }
  for (const a of document.querySelectorAll('nav a')) if (a.hash === '#' + nome) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current')
  const n = bozza.muri + bozza.vie
  pubblica.disabled = !n
  pubblica.textContent = n ? `Pubblica ${n}` : 'Pubblica'
  pubblica.title = n ? 'Controlla muri, vie ed email prima di aprire la pull request' : 'Conferma un muro o modifica le vie da fotografare per poter pubblicare'
  lettura.hidden = !l.attiva && !l.errore
  lettura.toggleAttribute('data-errore', !l.attiva && !!l.errore)
  const testo = 'Leggo ' + (l.fase || 'le foto')
  const contenuto = !l.attiva && l.errore
    ? h('button', { type: 'button', class: 'spiega', 'aria-haspopup': 'dialog', title: l.errore, onclick: () => mostraGuida('foto', 'lettura') }, 'Errore di lettura')
    : h('span', { title: testo }, testo)
  lettura.replaceChildren(contenuto)
}

async function aggiorna(forza = false) {
  clearTimeout(timer)
  const nuovo = await prova(() => api(forza ? 'stato?aggiorna' : 'stato'))
  if (nuovo) { stato = nuovo; testata(); attuale?.aggiorna?.() }
  timer = setTimeout(aggiorna, stato?.lettura.attiva ? 3000 : 20_000)
}

function vai() {
  const chiesta = location.hash.slice(1)
  nome = Object.hasOwn(pagine, chiesta) ? chiesta : stato.contributi.length || !stato.muri.some(m => m.stato === 'nuovo') ? 'foto' : 'muri'
  attuale?.chiudi?.()
  document.getElementById('avviso').hidden = true
  attuale = pagine[nome](contesto)
  testata()
}

pubblica.onclick = () => {
  const { muri, vie, avvisi } = stato.bozza, voci = [muri && conta(muri, 'facciata letta dalle foto', 'facciate lette dalle foto'), vie && conta(vie, 'via da fotografare cambiata', 'vie da fotografare cambiate'), avvisi && (avvisi === 1 ? 'Una email a chi ha inviato le foto, dopo la pubblicazione' : `${avvisi} email a chi ha inviato le foto, dopo la pubblicazione`)].filter(Boolean)
  finestra.querySelector('ul').replaceChildren(...voci.map(t => Object.assign(document.createElement('li'), { textContent: t })))
  finestra.returnValue = ''
  finestra.showModal()
}
finestra.onclose = () => finestra.returnValue === 'si' && prova(async () => {
  pubblica.disabled = true
  pubblica.textContent = 'Pubblico…'
  try {
    const { url } = await api('pubblica', {})
    avvisa(url ? 'Pull request aperta.' : 'Era già tutto pubblicato.', { link: url })
  } finally { await aggiorna() }
})

addEventListener('hashchange', vai)
document.addEventListener('visibilitychange', () => { if (!document.hidden) void aggiorna() })
document.addEventListener('keydown', tasti({ '?': apriGuida }))
document.addEventListener('keydown', e => attuale?.tasto?.(e))
await aggiorna()
if (stato) vai()
