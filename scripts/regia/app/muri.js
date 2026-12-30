import { campate, componi, impedimento, pianiMassimi, proiezione, TIPI, trovaApertura } from '/regia/muro.mjs'
import { applica, parete } from '/facciate/geometria.mjs'
import { api, avvisa, conta, h, prova, s, tasti, vuoto } from './base.js'

const TASTI = Object.keys(TIPI), QUADRO = [[0, 0], [1, 0], [1, 1], [0, 1]], STRETTO = 860
const FIDUCIA = { alta: 'Due foto concordano', media: 'Una sola foto', bassa: 'Lettura incerta' }
const punti = list => list.map(p => p.map(v => Math.round(v * 10) / 10).join()).join(' ')

export function paginaMuri(ctx) {
  let scheda, card, scelte, storia = [], attiva = null, vista, riguarda, tasto, occupato = false
  const saltati = new Set()
  const nuovi = () => ctx.stato.muri.filter(m => m.stato === 'nuovo').sort((a, b) => saltati.has(a.id) - saltati.has(b.id) || (b.fiducia === 'alta') - (a.fiducia === 'alta') || (a.via ?? '~').localeCompare(b.via ?? '~'))

  async function apri(id) {
    const lista = nuovi()
    id ??= lista[0]?.id
    storia = []
    attiva = null
    if (!id) {
      scheda = tasto = null
      const { lettura, muri } = ctx.stato
      return ctx.mostra(vuoto(lettura.attiva ? 'Leggo le foto' : 'Nessun muro da rivedere', h('p', {}, lettura.attiva ? 'I muri compaiono qui da soli, uno alla volta.' : muri.some(m => m.stato === 'approvato') ? 'Hai finito: puoi pubblicare.' : 'Approva nuove foto: i loro muri compaiono qui da soli.')))
    }
    const nuova = await prova(() => api('muri/' + id))
    if (!nuova) return
    scheda = nuova
    scelte = { ritocchi: [] }
    card = componi(scheda, scelte, scheda.oggetti)
    vista = null
    disegna()
  }
  function cambia(nuove) {
    const prossime = { ...scelte, ...nuove }
    try { card = componi(scheda, prossime, scheda.oggetti) } catch { return avvisa('Gli angoli del muro si incrociano.', { errore: true }) }
    storia.push(scelte)
    scelte = prossime
    disegna()
  }
  function annulla() {
    if (!storia.length) return
    scelte = storia.pop()
    card = componi(scheda, scelte, scheda.oggetti)
    attiva = null
    disegna()
  }
  const ritocca = (pixel, tipo) => { attiva = tipo ? pixel : null; cambia({ ritocchi: [...scelte.ritocchi, { pixel, tipo }] }) }

  async function decidi(azione) {
    if (occupato || !scheda) return
    occupato = true
    const { id } = scheda
    const fatto = await prova(() => api('muri/' + id, { azione, ...azione === 'approva' ? { sagoma: card.sagoma, lato: card.lato, angoli: card.angoli, piani: card.piani, aperture: card.aperture } : {} }))
    occupato = false
    if (!fatto) return
    await ctx.aggiorna()
    avvisa(azione === 'approva' ? 'Muro approvato.' : 'Muro scartato.', { annulla: () => prova(async () => { await api('muri/' + id, { azione: 'riapri' }); await ctx.aggiorna(); await apri(id) }) })
    await apri()
  }
  const salta = () => { saltati.delete(scheda.id); saltati.add(scheda.id); void apri(nuovi().find(m => m.id !== scheda.id && !saltati.has(m.id))?.id ?? [...saltati].find(id => id !== scheda.id && nuovi().some(m => m.id === id))) }
  async function sicuri() {
    const fatti = await prova(() => api('muri', { azione: 'conferma-sicuri' }))
    await ctx.aggiorna()
    if (fatti) avvisa(conta(fatti.length, 'muro approvato.', 'muri approvati.'), { annulla: () => prova(async () => { for (const { id } of fatti) await api('muri/' + id, { azione: 'riapri' }); await ctx.aggiorna(); await apri() }) })
    await apri()
  }

  // The frame holds the photo and the corners of the wall outside it, up to half a photo away.
  function inquadra() {
    const [w, h] = scheda.size, dentro = card.angoli.map(([u, v]) => [Math.max(-w * .5, Math.min(w * 1.5, u)), Math.max(-h * .5, Math.min(h * 1.5, v))])
    const us = [0, w, ...dentro.map(p => p[0])], vs = [0, h, ...dentro.map(p => p[1])], bordo = Math.max(w, h) * .02
    return [Math.min(...us) - bordo, Math.min(...vs) - bordo, Math.max(...us) + bordo, Math.max(...vs) + bordo]
  }

  function foto() {
    vista ??= inquadra()
    const [w, hh] = scheda.size, { H, inversa } = proiezione(card), { lunghezza } = parete(card.muro), P = p => applica(H, p)
    // One pixel of the screen in pixels of the photo: the corners are as large as a finger at any zoom.
    const largo = innerWidth > STRETTO, px = Math.max((vista[2] - vista[0]) / (largo ? innerWidth - 410 : innerWidth - 20), (vista[3] - vista[1]) / (largo ? innerHeight - 100 : innerWidth * .9))
    const contorno = s('polygon', { class: 'contorno', points: punti(card.angoli) })
    const terra = card.propostaBassa?.pianoTerra.aperture ?? []
    const vertici = a => punti(QUADRO.map(([i, j]) => P([a.s + (i - .5) * a.larghezza, j ? a.alto : a.basso])))
    const indizi = terra.map(a => s('polygon', { class: 'soglia', points: vertici(a) }, s('title', {}, 'Piano terra da verificare')))
    const aperture = card.aperture.map(a => s('polygon', { class: 'apertura', 'data-tipo': a.tipo, 'data-scelta': attiva && trovaApertura(card, applica(inversa, attiva)) === a, points: vertici(a) }, s('title', {}, TIPI[a.tipo])))
    const angoli = card.angoli.map(([u, v], i) => s('g', { 'data-angolo': i }, s('circle', { class: 'presa', cx: u, cy: v, r: px * 24 }), s('circle', { class: 'angolo', cx: u, cy: v, r: px * 8.5 })))
    const svg = s('svg', { class: 'muro', viewBox: [vista[0], vista[1], vista[2] - vista[0], vista[3] - vista[1]].join(' '), role: 'img', 'aria-label': 'Foto con il contorno del muro e le aperture lette' },
      s('image', { href: `/api/muri/${scheda.id}/foto`, width: w, height: hh, preserveAspectRatio: 'none' }), contorno,
      ...card.piani.slice(1).map(p => { const [a, b] = [P([0, p.da]), P([lunghezza, p.da])]; return s('line', { class: 'piano', x1: a[0], y1: a[1], x2: b[0], y2: b[1] }) }), ...indizi, ...aperture, ...angoli)

    let presa = null
    const pixel = e => { const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y] }
    svg.onpointerdown = e => {
      const g = e.target.closest('[data-angolo]')
      svg.setPointerCapture(e.pointerId)
      presa = { x: e.clientX, y: e.clientY, angolo: g ? +g.dataset.angolo : null, vista: [...vista], da: pixel(e), mosso: false, angoli: card.angoli.map(p => [...p]) }
    }
    svg.onpointermove = e => {
      if (!presa) return
      if (Math.hypot(e.clientX - presa.x, e.clientY - presa.y) > 4) presa.mosso = true
      if (!presa.mosso) return
      if (presa.angolo !== null) {
        const p = pixel(e)
        presa.angoli[presa.angolo] = [presa.angoli[presa.angolo][0] + p[0] - presa.da[0], presa.angoli[presa.angolo][1] + p[1] - presa.da[1]]
        presa.da = p
        contorno.setAttribute('points', punti(presa.angoli))
        for (const c of angoli[presa.angolo].children) { c.setAttribute('cx', presa.angoli[presa.angolo][0]); c.setAttribute('cy', presa.angoli[presa.angolo][1]) }
      } else {
        const scala = svg.getScreenCTM().a, d = [(presa.x - e.clientX) / scala, (presa.y - e.clientY) / scala]
        vista = presa.vista.map((v, i) => v + d[i % 2])
        svg.setAttribute('viewBox', [vista[0], vista[1], vista[2] - vista[0], vista[3] - vista[1]].join(' '))
      }
    }
    svg.onpointerup = e => {
      const p = presa
      presa = null
      if (!p) return
      if (p.angolo !== null) { if (p.mosso) cambia({ angoli: p.angoli.map(q => q.map(v => Math.round(v * 10) / 10)) }); return }
      if (p.mosso) return
      const dove = pixel(e), m = applica(inversa, dove), trovata = trovaApertura(card, m)
      if (trovata) { attiva = attiva && trovaApertura(card, applica(inversa, attiva)) === trovata ? null : dove; disegna() }
      else if (attiva) { attiva = null; disegna() }
      else if (m[0] > 0 && m[0] < lunghezza && m[1] >= card.piani[1]?.da && m[1] < card.muro.alto) ritocca(dove, undefined)
    }
    svg.onpointercancel = () => { presa = null; disegna() }
    svg.onwheel = e => {
      e.preventDefault()
      const [u, v] = pixel(e), k = Math.exp(e.deltaY * .0015), largo = (vista[2] - vista[0]) * k
      if (largo < w / 12 || largo > w * 4) return
      vista = [u + (vista[0] - u) * k, v + (vista[1] - v) * k, u + (vista[2] - u) * k, v + (vista[3] - v) * k]
      disegna()
    }
    return svg
  }

  function facciata() {
    const { lunghezza } = parete(card.muro), alto = card.muro.alto - card.muro.basso, bays = campate(card.aperture, lunghezza), Y = y => card.muro.alto - y
    const forma = [s('rect', { x: 0, y: 0, width: lunghezza, height: alto, fill: '#eadfc8' }), s('rect', { x: 0, y: Y(card.piani[1]?.da ?? card.muro.basso), width: lunghezza, height: (card.piani[1]?.da ?? card.muro.basso) - card.muro.basso, fill: '#cfc4ad' })]
    let x = 0
    for (const { larghezza, colonna } of bays) {
      const m = x + larghezza / 2
      x += larghezza
      card.piani.slice(1).forEach((p, i) => {
        const tipo = colonna?.list.find(a => a.piano === i + 1)?.tipo, h = p.a - p.da
        if (!tipo) return
        const porta = tipo !== 'W', w = tipo === 'L' || tipo === 'V' ? Math.min(larghezza * .8, 3) : Math.min(1.2, larghezza * .6), su = Y(p.da + h * .8)
        forma.push(s('rect', { x: m - w / 2, y: su, width: w, height: h * (porta ? .74 : .5), fill: tipo === 'L' ? '#6b6558' : tipo === 'V' ? '#9fc3cf' : '#4d6a70' }))
        if (tipo === 'B' || tipo === 'L') forma.push(s('rect', { x: m - w / 2 - .4, y: Y(p.da + h * .36), width: w + .8, height: h * .34, fill: '#ffffffb8', stroke: '#6d7672', 'stroke-width': .08 }))
      })
    }
    return s('svg', { class: 'facciata', viewBox: `${-lunghezza * .05} ${-alto * .06} ${lunghezza * 1.1} ${alto * 1.08}`, role: 'img', 'aria-label': 'Schema della facciata nel gioco' }, ...forma)
  }

  function pianta() {
    const { da, a } = card.muro, [x, z] = [(da[0] + a[0]) / 2, (da[1] + a[1]) / 2], r = Math.max(26, Math.hypot(a[0] - da[0], a[1] - da[1]) * .9), linea = (m, props) => s('line', { x1: m.da[0], y1: m.da[1], x2: m.a[0], y2: m.a[1], ...props })
    return s('svg', { class: 'pianta', viewBox: `${x - r * 1.7} ${z - r} ${r * 3.4} ${r * 2}`, preserveAspectRatio: 'xMidYMid slice', role: 'img', 'aria-label': 'Mappa: tocca il lato fotografato' },
      ...scheda.sagome.map(b => s('polygon', { class: 'casa' + (b.id === card.sagoma ? ' mia' : ''), points: punti(b.ring) })), linea(card.muro, { class: 'scelto' }),
      scheda.scatto && s('circle', { class: 'occhio', cx: scheda.scatto[0], cy: scheda.scatto[1], r: r * .035 }),
      ...scheda.lati.map(l => linea(l.muro, { class: 'fronte', onclick: () => { attiva = null; cambia({ lato: l }) } })))
  }

  function disegna() {
    const n = card.piani.length - 1, massimo = pianiMassimi(card.muro), attesa = nuovi(), certi = attesa.filter(m => m.fiducia === 'alta').length, problema = impedimento(card)
    const scelta = attiva && trovaApertura(card, applica(proiezione(card).inversa, attiva))
    const piani = n => { attiva = null; cambia({ piani: n }) }
    const strumenti = h('div', { class: 'strumenti' },
      h('div', { class: 'contatore' }, h('button', { type: 'button', 'aria-label': 'Un piano in meno', disabled: n <= 1, onclick: () => piani(n - 1) }, '−'), h('output', {}, n ? `${n} + terra` : 'Piani da verificare'), h('button', { type: 'button', 'aria-label': 'Un piano in più', disabled: n >= massimo || card.muro.alto - card.muro.basso < 4.9, onclick: () => piani(n + 1) }, '+')),
      scelta && h('div', {}, ...TASTI.map((t, i) => h('button', { type: 'button', title: `Tasto ${i + 1}`, 'aria-pressed': String(scelta.tipo === t), onclick: () => ritocca(attiva, t) }, TIPI[t])), h('button', { type: 'button', class: 'toglie', title: 'Tasto Canc', onclick: () => ritocca(attiva, null) }, 'Togli')),
      storia.length > 0 && h('div', {}, h('button', { type: 'button', onclick: annulla }, 'Annulla ritocco')))
    const approva = h('button', { type: 'button', class: 'primario', disabled: !!problema, onclick: () => decidi('approva') }, 'Va bene')
    const { origine } = scheda
    const giudizio = scheda.propostaBassa ? 'Fronte basso da verificare' : scheda.serie && scheda.fiducia === 'media' ? 'Serie da verificare' : FIDUCIA[scheda.fiducia]
    ctx.mostra(h('div', { class: 'banco' }, h('div', { class: 'scena' }, foto(), strumenti), h('div', { class: 'lato' },
      h('section', { class: 'scheda' },
        h('h1', {}, scheda.via ?? origine.titolo),
        h('div', { class: 'dati' }, h('span', { class: scheda.fiducia === 'alta' ? 'bene' : 'occhio' }, giudizio), n > 0 && h('span', {}, conta(card.aperture.length, 'apertura', 'aperture'))),
        card.propostaBassa && h('p', {}, 'Controlla base e gronda. In tratteggio, ' + conta(card.propostaBassa.pianoTerra.aperture.length, 'apertura', 'aperture') + ' a terra. Nel gioco passano solo i piani alti.'),
        n > 0 && h('div', { class: 'riquadro' }, h('h3', {}, 'Così nel gioco'), facciata()),
        h('div', { class: 'riquadro' }, h('h3', {}, 'Se il lato è sbagliato, tocca quello giusto'), pianta()),
        problema ? h('p', { class: 'errore' }, problema) : h('p', { class: 'tenue' }, 'Trascina gli angoli gialli sul muro. Tocca un’apertura per cambiarla, un punto vuoto per aggiungerla.'),
        certi > 1 && h('button', { type: 'button', onclick: sicuri }, `Approva i ${certi} confermati da due foto`),
        h('p', { class: 'tenue' }, [origine.crediti, attesa.length > 1 && conta(attesa.length - 1, 'altro muro in attesa', 'altri muri in attesa')].filter(Boolean).join(' · '))),
      h('div', { class: 'azioni' }, h('button', { type: 'button', onclick: () => decidi('scarta') }, 'Scarta'), approva),
      attesa.length > 1 && h('button', { type: 'button', class: 'testo', onclick: salta }, 'Salta'))))
    tasto = tasti({
      a: () => approva.click(), Enter: () => approva.click(), x: () => decidi('scarta'), ...attesa.length > 1 ? { s: salta } : {}, z: annulla, Escape: () => { attiva = null; disegna() }, 0: () => { vista = null; disegna() },
      ...scelta ? { Delete: () => ritocca(attiva, null), Backspace: () => ritocca(attiva, null), ...Object.fromEntries(TASTI.map((t, i) => [i + 1, () => ritocca(attiva, t)])) } : {},
    })
  }
  void apri()
  return {
    tasto: e => tasto?.(e),
    // The wall on screen stays until it is decided, also while new ones arrive.
    aggiorna() { if (!scheda || !ctx.stato.muri.some(m => m.id === scheda.id && m.stato === 'nuovo') && !occupato) { const n = JSON.stringify([ctx.stato.lettura.attiva, nuovi().length]); if (n !== riguarda) { riguarda = n; void apri() } } },
  }
}
