import { api, avvisa, conta, h, prova } from './base.js'
import { creaMappa } from './mappa.js'
import { apriRapporto } from './rapporto.js'
import { preparaRiprese } from './scatti.js'
import { pannelloSezioni, piantaSezioni } from './sezioni.js'

const MIGLIORI = 10, IN_ELENCO = 40

function osservazioni({ nome, scheda }, mappa) {
  if (!scheda) return preparaRiprese(nome)
  const link = (href, testo) => h('a', { href, target: '_blank', rel: 'noreferrer' }, testo)
  const pianta = link('/' + scheda.pianta + '.svg', h('img', { src: '/' + scheda.pianta + '.svg', alt: 'Lati del tratto di ' + nome + ' da fotografare' }))
  const { quadro, segna } = scheda.tratto ? piantaSezioni(scheda.pianta, pianta) : { quadro: pianta }
  return h('details', { ontoggle: e => { if (e.target.open) mappa.inquadraVia(nome) } }, h('summary', {}, 'Prima delle riprese'),
    h('p', {}, scheda.riprese),
    quadro,
    h('small', {}, 'Strade © ', link('https://www.openstreetmap.org/copyright', 'OpenStreetMap contributors'), ' · Sagome EUBUCCO'),
    preparaRiprese(nome),
    scheda.tratto && pannelloSezioni(scheda.pianta, scheda.tratto, segna),
    h('h3', {}, 'Riferimenti da verificare'),
    ...scheda.riferimenti.map(({ id, url, nota, lati }) => h('p', {}, link(url, id), ' · ', nota,
      lati && h('strong', {}, ' Possibili lati ' + Object.keys(lati).join(' e ') + '.'))))
}

export function paginaRaccolta(ctx) {
  const tela = h('canvas', { 'aria-label': 'Mappa delle vie: tocca una via per chiedere foto' }), elenco = h('ul', { class: 'vie' }), scegli = h('button', { type: 'button', onclick: () => migliori() }), conto = h('p', { class: 'tenue' })
  const cerca = h('input', { type: 'search', placeholder: 'Cerca una via', 'aria-label': 'Cerca una via', oninput: disegna })
  let vie = []
  ctx.mostra(h('div', { class: 'banco' }, h('div', { class: 'scena chiara' }, tela), h('div', { class: 'lato' },
    h('section', { class: 'scheda' }, h('h1', {}, 'Dove servono foto'),
      h('div', { class: 'con-aiuto' }, conto, ctx.aiuto('Come scelgo le vie?')),
      h('button', { type: 'button', 'aria-haspopup': 'dialog', onclick: () => prova(apriRapporto) }, 'Rapporto su Loreto e Misasi'),
      h('div', { class: 'riquadro' }, scegli, h('small', { class: 'tenue' }, 'Sostituisce la selezione in tutta la città, anche durante una ricerca.')),
      cerca, elenco))))
  const mappa = creaMappa(tela, { scegliVia: nome => { const via = vie.find(v => v.nome === nome); if (via) void cambia(via, !via.chiesta).then(() => avvisa(via.chiesta ? `Chiedo foto in ${nome}` : `${nome}: richiesta tolta`)) } })

  const utili = () => vie.filter(v => v.mancano).slice(0, MIGLIORI)
  function disegna() {
    const chieste = vie.filter(v => v.chiesta), altre = vie.filter(v => !v.chiesta && v.mancano)
    mappa.evidenzia({ vie: new Set(chieste.map(v => v.nome)) })
    conto.textContent = chieste.length ? conta(chieste.length, 'via selezionata', 'vie selezionate') : 'Nessuna via selezionata'
    const pronte = utili()
    scegli.textContent = `Scegli le ${MIGLIORI} più utili`
    scegli.disabled = pronte.length === chieste.length && pronte.every(v => v.chiesta)
    const testo = cerca.value.trim().toLowerCase()
    const visibili = testo ? vie.filter(v => v.nome.toLowerCase().includes(testo)) : [...chieste, ...altre].slice(0, Math.max(IN_ELENCO, chieste.length))
    if (testo && !visibili.length) return elenco.replaceChildren(h('li', {}, 'Nessuna via trovata.'))
    elenco.replaceChildren(...visibili.map(v => h('li', { onpointerenter: () => mappa.evidenzia({ via: v.nome }), onpointerleave: () => mappa.evidenzia({ via: null }) },
      h('label', {}, h('strong', {}, v.nome), h('input', { type: 'checkbox', role: 'switch', checked: v.chiesta, onchange: e => { void cambia(v, e.target.checked); mappa.inquadraVia(v.nome) } }),
        h('small', {}, v.mancano ? `${conta(v.mancano, 'palazzo', 'palazzi')} da completare · ${v.metri.toLocaleString('it-IT')} m di facciate` : 'Viste di base complete o facciate già ricostruite')), osservazioni(v, mappa))))
  }
  async function cambia(via, chiesta) {
    const fatto = await prova(() => api('vie', { nome: via.nome, chiesta }))
    if (fatto) via.chiesta = chiesta
    disegna()
    await ctx.aggiorna()
  }
  async function migliori() {
    const nomi = utili().map(v => v.nome)
    if (await prova(() => api('vie', { nomi }))) for (const v of vie) v.chiesta = nomi.includes(v.nome)
    disegna()
    await ctx.aggiorna()
  }
  void prova(async () => { vie = await api('vie'); disegna() })
  return { chiudi: () => mappa.chiudi(), argomento: () => elenco.querySelector('details[open]') ? 'sezioni' : undefined }
}
