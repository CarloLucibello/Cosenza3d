import { api, h, prova, s } from './base.js'
import { creaMappa } from './mappa.js'

const misura = n => n.toLocaleString('it-IT', { maximumFractionDigits: 1 })
const direzioni = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ovest', 'ovest', 'nord-ovest']

function griglia({ coperte, scatti }, passo) {
  const adesso = scatti[passo], prima = passo ? scatti[0].nuove : []
  const stato = k => adesso?.nuove.includes(k) ? 'nuova' : coperte.includes(k) ? 'misurata' : prima.includes(k) ? 'prima' : 'manca'
  const celle = Array.from({ length: 60 }, (_, k) => {
    const x = 24 * Math.floor(k / 6), y = 16 * (5 - k % 6)
    return [s('rect', { x, y, width: 22, height: 14, rx: 2, class: stato(k) }),
      adesso?.comuni.includes(k) && s('circle', { cx: x + 11, cy: y + 7, r: 3, fill: 'white' })]
  })
  const voce = (tipo, testo) => h('span', {}, h('i', { class: tipo }), testo)
  return h('div', { class: 'celle-scatti' },
    s('svg', { viewBox: '0 0 238 94', 'aria-hidden': 'true' }, ...celle),
    h('div', {}, voce('misurata', coperte.length + ' con posa misurata'),
      passo > 0 && voce('prima', prima.length + ' col primo scatto'),
      adesso && voce('nuova', adesso.nuove.length + ' nuove su 60'),
      adesso?.comuni.length > 0 && voce('comune', adesso.comuni.length + ' da due angoli')))
}

function apri(nome, muri) {
  const tela = h('canvas', { 'aria-label': 'Posizione di scatto e muro sulla mappa' })
  const migliore = muri.reduce((a, b) => (b.scatti[0]?.guadagno ?? -1) > (a.scatti[0]?.guadagno ?? -1) ? b : a)
  const scelta = h('select', { 'aria-label': 'Lato da fotografare', onchange: () => mostra(0) },
    ...muri.map(m => h('option', { value: m.chiave, selected: m === migliore },
      `Lato ${m.numero} · ${misura(m.larghezza)}${m.altezza ? ' × ' + misura(m.altezza) : ''} m${m.scatti.length ? '' : ' · senza proposta'}`)))
  const dettagli = h('div', { class: 'proposta', 'aria-live': 'polite' })
  const altra = h('button', { type: 'button', class: 'primario' })
  const didascalia = h('p')
  const invito = h('a', { target: '_blank', rel: 'noreferrer' }, 'Seconda passeggiata')
  const esito = h('p', { role: 'status' })
  const copia = h('button', { type: 'button', onclick: async () => {
    const url = invito.href
    try {
      await navigator.clipboard.writeText(url)
      if (url === invito.href) esito.textContent = 'Link copiato.'
    } catch { esito.textContent = 'Copia il link «Seconda passeggiata» dal menu del browser.' }
  } }, 'Copia link')
  const pannello = h('dialog', { class: 'scatti', 'aria-label': 'Dove scattare' },
    h('form', { method: 'dialog' }, h('h2', {}, nome), h('button', {}, 'Chiudi')),
    h('div', { class: 'piano-scatti' },
      h('div', { class: 'mappa-scatti' }, tela, didascalia),
      h('div', { class: 'lato-scatti' }, scelta, dettagli, altra)),
    h('p', { class: 'tenue' }, 'Simulazione a 1×. Verifica sul posto il marciapiede e la visuale. Alberi, auto e recinzioni possono coprire il muro.'),
    h('div', { class: 'invito' }, h('p', {}, invito, ' · Tutte le foto restano riservate al confronto con il gioco.'), copia), esito)
  document.body.append(pannello)
  pannello.showModal()
  const mappa = creaMappa(tela, {})
  pannello.onclose = () => { mappa.chiudi(); pannello.remove() }
  function mostra(passo) {
    const muro = muri[scelta.selectedIndex], v = muro.scatti[passo]
    invito.href = muro.verifica
    esito.textContent = ''
    mappa.inquadraScatto(muro, v)
    didascalia.textContent = v ? 'Punto di scatto in giallo, muro in verde.' : 'Il muro è segnato in verde.'
    altra.hidden = muro.scatti.length < 2
    altra.textContent = passo ? 'Torna al primo scatto' : 'Simula il secondo scatto'
    altra.onclick = () => mostra(1 - passo)
    const indicazioni = v ? [
      h('h3', {}, v.guadagno ? `Circa ${misura(v.guadagno)} m² in più` : 'Un secondo angolo'),
      h('p', {}, `Telefono ${v.verticale ? 'verticale' : 'orizzontale'} verso ${direzioni[Math.round(v.azimut / 45) % 8]} (${Math.round(v.azimut) % 360}°), inclinazione ${Math.round(v.inclina)}°. `,
        v.completa ? 'Includi base, gronda e spigoli.' : 'Muro parziale. Fai anche scatti intermedi.'),
      h('p', { class: 'gps' }, 'Punto stimato · ', v.gps),
    ] : [
      h('h3', {}, 'Nessuno scatto suggerito'),
      h('p', {}, !muro.altezza ? 'Quota della gronda incerta.' : muro.coperte.length === 60 ? 'Tutte le celle sono già in campo.' : 'Il modello non indica una vista utile dal marciapiede. Controlla sul posto.'),
    ]
    dettagli.replaceChildren(...indicazioni, griglia(muro, passo))
    if (passo) dettagli.prepend(h('strong', {}, 'Dopo il primo scatto simulato'))
  }
  mostra(0)
}

export function preparaRiprese(nome) {
  const bottone = h('button', { type: 'button', class: 'spiega', 'aria-label': 'Dove scattare · ' + nome, 'aria-haspopup': 'dialog', onclick: async () => {
    bottone.disabled = true
    const muri = await prova(() => api('scatti?via=' + encodeURIComponent(nome)))
    bottone.disabled = false
    if (muri?.length && bottone.isConnected) apri(nome, muri)
  } }, 'Dove scattare')
  return bottone
}
