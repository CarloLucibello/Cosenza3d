/** Elements without a framework: `h('p', { class: 'x', onclick }, 'text', child)`. */
export function crea(ns, tag, props, figli) {
  const e = ns ? document.createElementNS(ns, tag) : document.createElement(tag)
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue
    if (k.startsWith('on')) e[k] = v
    else if (!ns && k in e && typeof v !== 'string') e[k] = v
    else e.setAttribute(k, v === true ? '' : v)
  }
  e.append(...figli.flat().filter(f => f !== null && f !== undefined && f !== false))
  return e
}
export const h = (tag, props, ...figli) => crea(null, tag, props, figli)
export const s = (tag, props, ...figli) => crea('http://www.w3.org/2000/svg', tag, props, figli)

export async function api(path, corpo) {
  const risposta = await fetch('/api/' + path, corpo === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
    .catch(() => { throw Error('La Regia non risponde: è ancora aperta nel terminale?') })
  const dati = await risposta.json().catch(() => null)
  if (!risposta.ok || dati === null) throw Error(dati?.errore ?? 'Operazione non riuscita.')
  return dati
}

const avviso = document.getElementById('avviso')
let spegni
/** A short message, with a way back when `annulla` is given. */
export function avvisa(testo, { annulla, errore = false, link } = {}) {
  clearTimeout(spegni)
  const [span, bottone] = avviso.children
  span.replaceChildren(testo, ...link ? [' ', h('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Aprila')] : [])
  bottone.hidden = !annulla
  bottone.onclick = () => { avviso.hidden = true; void annulla() }
  avviso.toggleAttribute('data-errore', errore)
  avviso.hidden = false
  spegni = setTimeout(() => { avviso.hidden = true }, errore || annulla || link ? 9000 : 3500)
}
export const prova = async azione => { try { return await azione() } catch (e) { avvisa(e.message, { errore: true }) } }

export const conta = (n, uno, molti) => `${n.toLocaleString('it-IT')} ${n === 1 ? uno : molti}`
export const vuoto = (titolo, ...resto) => h('section', { class: 'vuoto' }, h('h1', {}, titolo), ...resto)
/** Letters act only when nobody is typing. */
export function tasti(mappa) {
  return e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input, textarea, select') || document.querySelector('dialog[open]')) return
    if (e.key === 'Enter' && e.target.matches?.('button, a, summary')) return
    const azione = mappa[e.key.length === 1 ? e.key.toLowerCase() : e.key]
    if (azione) { e.preventDefault(); azione() }
  }
}
