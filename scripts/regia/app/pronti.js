import { api, avvisa, conta, h, prova } from './base.js'
import { creaMappa } from './mappa.js'

const metri = n => n.toLocaleString('it-IT') + ' m'
const titolo = f => f.via ?? (f.vicino ? 'Vicino a ' + f.vicino : 'Strada senza nome')
const misure = f => [metri(f.metri), conta(f.palazzi, 'palazzo', 'palazzi'), `${f.serie.length} serie`].join(' · ')

/** What whoever rebuilds the front needs: footprints, sides, and the shots to look at, best first. */
function testo(f) {
  const scatti = foto => [...Map.groupBy(foto, v => v.codice)].map(([codice, v]) => `${codice} ${v.length > 1 ? 'scatti' : 'scatto'} ${v.map(x => x.ordine).join(', ')}`).join('; ')
  return [`${titolo(f)} · ${misure(f)}`, ...f.muri.map(m => `- sagoma ${m.sagoma}, lato ${m.lato}, ${metri(m.metri)}: ${scatti(m.foto)}`)].join('\n') + '\n'
}

function provino({ sagoma, lato, metri: lungo, foto: [migliore] }) {
  const src = `/api/contributi/${migliore.contributo}/foto/${migliore.foto}`
  return h('a', { href: src, target: '_blank', rel: 'noopener noreferrer', title: `Sagoma ${sagoma}, lato ${lato}` },
    h('img', { src, loading: 'lazy', decoding: 'async', alt: `Scatto ${migliore.ordine} di ${migliore.codice}` }), h('small', {}, metri(Math.round(lungo))))
}

export function paginaPronti(ctx) {
  const tela = h('canvas', { 'aria-label': 'Mappa dei fronti: tocca un palazzo per scegliere il suo' }), elenco = h('ul', { class: 'fronti' }), attesa = h('p', { class: 'tenue', role: 'status' }, 'Cerco i fronti…')
  ctx.mostra(h('div', { class: 'banco' }, h('div', { class: 'scena chiara' }, tela), h('div', { class: 'lato' },
    h('section', { class: 'scheda' }, h('h1', {}, 'Pronti da rifare'), h('div', { class: 'con-aiuto' }, attesa, ctx.aiuto('Che cosa è un fronte?')), elenco))))
  const mappa = creaMappa(tela, { scegli: id => { const f = fronti.find(f => f.muri.some(m => m.sagoma === id)); if (f) scegli(f.id, true) } })
  let fronti = [], mancano, scelto, chiusa = false

  function segna() {
    mappa.evidenzia({ muri: fronti.flatMap(f => f.muri.map(({ da, a }) => ({ da, a, scelto: f.id === scelto }))) })
    for (const li of elenco.querySelectorAll('[data-fronte]')) li.firstChild.setAttribute('aria-pressed', String(li.dataset.fronte === scelto))
  }
  function scegli(id, daMappa) {
    scelto = id
    segna()
    if (daMappa) [...elenco.children].find(li => li.dataset.fronte === id).scrollIntoView({ block: 'nearest' })
    else mappa.inquadraMuri(fronti.find(f => f.id === id).muri)
  }
  async function copia(f) {
    try { await navigator.clipboard.writeText(testo(f)) } catch { return avvisa('Il browser non permette di copiare. Riprova dall’indirizzo stampato nel terminale.', { errore: true }) }
    avvisa(`Elenco copiato: ${conta(f.muri.length, 'muro', 'muri')}.`)
  }
  function disegna() {
    const inCorso = mancano ? `Sto ancora calcolando i palazzi di ${conta(mancano, 'foto', 'foto')}.` : ''
    attesa.textContent = [fronti.length && conta(fronti.length, 'fronte, dal più utile', 'fronti, dal più utile'), inCorso].filter(Boolean).join('. ')
    elenco.replaceChildren(...fronti.map(f => h('li', { 'data-fronte': f.id },
      h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => scegli(f.id) }, h('strong', {}, titolo(f)), h('small', {}, misure(f))),
      h('div', { class: 'provini' }, f.muri.map(provino)),
      h('button', { type: 'button', class: 'spiega', 'aria-label': 'Copia l’elenco di ' + titolo(f), onclick: () => copia(f) }, 'Copia l’elenco'))))
    if (!fronti.length) elenco.replaceChildren(h('li', {}, h('p', {}, mancano ? 'I fronti compaiono qui appena il calcolo finisce.'
      : ctx.stato.raccolta.collegata ? 'Nessun fronte pronto. Compaiono qui i palazzi ancora generici che le foto ricevute mostrano bene.' : 'Collega la raccolta in Foto per vedere quali palazzi mostrano le foto ricevute.')))
  }
  async function carica() {
    const dati = await prova(() => api('pronti'))
    if (chiusa) return
    if (!dati) { if (mancano === undefined) attesa.textContent = 'Elenco non disponibile.'; return }
    const prima = mancano === undefined
    if (dati.mancano === mancano && JSON.stringify(dati.fronti) === JSON.stringify(fronti)) return
    ;({ fronti, mancano } = dati)
    if (!fronti.some(f => f.id === scelto)) scelto = undefined
    disegna()
    if (prima) await mappa.nomi.then(() => mappa.inquadraMuri(fronti.flatMap(f => f.muri)))
    segna()
  }
  void carica()
  return { aggiorna: () => { if (mancano !== 0) void carica() }, chiudi: () => { chiusa = true; mappa.chiudi() } }
}
