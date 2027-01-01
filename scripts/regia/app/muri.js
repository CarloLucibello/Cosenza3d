import { campate, componi, impedimento, pianiMassimi, proiezione, TIPI, trovaApertura } from '/regia/muro.mjs'
import { applica, parete } from '/facciate/geometria.mjs'
import { api, avvisa, conta, h, prova, s, tasti, vuoto } from './base.js'

const TASTI = Object.keys(TIPI), QUADRO = [[0, 0], [1, 0], [1, 1], [0, 1]], STRETTO = 860
const FIDUCIA = { alta: 'Due foto concordano', media: 'Una sola foto', bassa: 'Lettura incerta' }
const TERRA = { P: 'Porta', S: 'Vetrina', W: 'Finestra', G: 'Serranda' }
const STATO_MISURA = { incerto: 'Incerta', incompatibile: 'Incompatibile', compatibile: 'Compatibile' }
const numero = (n, decimali = 2) => n.toLocaleString('it-IT', { minimumFractionDigits: decimali, maximumFractionDigits: decimali })
const riferimento = ({ sagoma, lato }) => sagoma + '/' + lato
const punti = list => list.map(p => p.map(v => Math.round(v * 10) / 10).join()).join(' ')

export function paginaMuri(ctx) {
  let scheda, card, scelte, storia = [], attiva = null, vista, riguarda, tasto, occupato = false
  let misure, esiti, misuratoPer, modificata, pannelloAperto, marcatura, mappaGronda
  const saltati = new Set()
  let inizio, tempoMs
  function cronometra() {
    const ora = performance.now()
    if (inizio != null) tempoMs += ora - inizio
    inizio = document.hidden ? null : ora
  }
  document.addEventListener('visibilitychange', cronometra)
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
    tempoMs = 0
    inizio = document.hidden ? null : performance.now()
    scelte = { ritocchi: [] }
    misure = scheda.misure ?? { guide: [null, null], tolleranzaPx: Math.max(3, Math.round(Math.max(...scheda.size) / 200)), gronda: null }
    esiti = scheda.riscontri
    misuratoPer = riferimento(scheda)
    modificata = pannelloAperto = mappaGronda = false
    marcatura = null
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
    if (occupato || !scheda || azione === 'approva' && problemaMisure()) return
    occupato = true
    const { id } = scheda
    cronometra()
    const fatto = await prova(() => api('muri/' + id, { azione, tempoMs, ...azione === 'approva' ? { sagoma: card.sagoma, lato: card.lato, angoli: card.angoli, piani: card.piani, aperture: card.aperture } : {} }))
    occupato = false
    if (!fatto) return
    await ctx.aggiorna()
    avvisa(azione === 'approva' ? 'Muro approvato.' : 'Muro scartato.', { annulla: () => prova(async () => { await api('muri/' + id, { azione: 'riapri' }); await ctx.aggiorna(); await apri(id) }) })
    await apri()
  }
  const salta = () => { saltati.delete(scheda.id); saltati.add(scheda.id); void apri(nuovi().find(m => m.id !== scheda.id && !saltati.has(m.id))?.id ?? [...saltati].find(id => id !== scheda.id && nuovi().some(m => m.id === id))) }
  async function sicuri() {
    if (occupato || modificata || marcatura) return
    const fatti = await prova(() => api('muri', { azione: 'conferma-sicuri' }))
    await ctx.aggiorna()
    if (fatti) avvisa(conta(fatti.length, 'muro approvato.', 'muri approvati.'), { annulla: () => prova(async () => { for (const { id } of fatti) await api('muri/' + id, { azione: 'riapri' }); await ctx.aggiorna(); await apri() }) })
    await apri()
  }

  const misurePresenti = () => misure.guide.some(Boolean) || !!misure.gronda
  const gronde = () => scheda.gronde.filter(g => g.sagoma.split(':')[0] !== card.sagoma.split(':')[0])
  function scegliGronda(scelta) {
    misure.gronda = scelta ? { sagoma: scelta.sagoma, lato: scelta.lato, pixel: [], fonte: '', tolleranzaM: .5 } : null
    modificata = true
    mappaGronda = false
    disegna()
    document.querySelector('.muro-riscontri').scrollIntoView({ block: 'nearest' })
  }
  function problemaMisure() {
    if (marcatura) return 'Completa o annulla la marcatura sulla foto.'
    if (modificata || misurePresenti() && misuratoPer !== riferimento(card)) return 'Valuta e salva i riscontri del lato scelto.'
    return Object.values(esiti).find(m => m.stato === 'incompatibile')?.motivo ?? null
  }

  function avviaMarcatura(tipo) {
    attiva = null
    marcatura = { tipo, pixel: [] }
    disegna()
    if (innerWidth <= STRETTO) document.querySelector('.muro').scrollIntoView({ block: 'center' })
  }

  function segna(p) {
    if (!p.every((v, i) => v >= 0 && v < scheda.size[i])) return
    marcatura.pixel.push(p.map(v => Math.floor(v * 10) / 10))
    if (marcatura.pixel.length === 2) {
      const { tipo, pixel } = marcatura
      if (tipo === 'gronda') misure.gronda.pixel = pixel
      else misure.guide[tipo] = pixel
      modificata = true
      marcatura = null
    }
    disegna()
  }

  async function salvaMisure(evento) {
    evento.preventDefault()
    if (occupato || marcatura) return
    occupato = true
    disegna()
    const { id } = scheda, { sagoma, lato } = card
    const esito = await prova(() => api('muri/' + id, { azione: 'salva-riscontri', sagoma, lato, misure }))
    if (esito) {
      esiti = esito.riscontri
      misure = esito.misure
      misuratoPer = riferimento({ sagoma, lato })
      modificata = false
      await ctx.aggiorna()
    }
    occupato = false
    disegna()
  }

  function pannelloMisure(approva, gruppo, messaggio) {
    if (!scheda.camera) return h('p', { class: 'tenue' }, 'Riscontri geometrici incerti. La scheda non conserva la posa della lettura.')
    const { larghezza, scala } = esiti
    const validoPerLato = !modificata && (misuratoPer === riferimento(card) || !misurePresenti())
    const cambiaMisura = () => {
      modificata = true
      approva.disabled = true
      if (gruppo) gruppo.disabled = true
      messaggio.textContent = problemaMisure()
      messaggio.className = 'tenue'
      for (const e of document.querySelectorAll('.muro-esito')) e.hidden = true
    }
    const esito = (r, ...dati) => h('div', { class: 'muro-esito', hidden: !validoPerLato }, h('p', { class: r.stato === 'incompatibile' ? 'errore' : 'tenue' }, h('strong', {}, STATO_MISURA[r.stato]), r.motivo && ' · ' + r.motivo), ...dati)
    const puntiMisura = (tipo, titolo, pixel) => h('div', { class: 'muro-coppia' },
      h('button', { type: 'button', disabled: occupato, onclick: () => avviaMarcatura(tipo) }, (pixel?.length ? 'Risegna ' : 'Segna ') + titolo),
      pixel?.length > 0 && h('button', { type: 'button', class: 'testo', 'aria-label': 'Togli ' + titolo, disabled: occupato, onclick: () => {
        if (tipo === 'gronda') misure.gronda.pixel = []
        else misure.guide[tipo] = null
        modificata = true
        disegna()
      } }, 'Togli'))
    const gronda = misure.gronda
    const campo = (etichetta, attrs) => h('label', {}, etichetta, h('input', attrs))
    const tolleranza = (label, valore, max, cambia) => campo(label, { type: 'number', min: .1, max, step: 'any', required: true,
      value: String(valore), oninput: e => { cambia(e.target.valueAsNumber); cambiaMisura() } })
    const opzioni = gronde()
    const scegli = h('select', { disabled: occupato, onchange: e => scegliGronda(opzioni.find(g => riferimento(g) === e.target.value)) },
      h('option', { value: '' }, 'Scegli un altro edificio'), ...opzioni.map(g => h('option', { value: riferimento(g), selected: gronda && riferimento(g) === riferimento(gronda) }, [g.via, g.sagoma, 'lato ' + g.lato].filter(Boolean).join(' · '))))
    const quote = r => r.quoteOsservateM.map((y, i) => numero(y) + ' / ' + numero(r.quoteLiDARM[i]) + ' m').join(' · ')
    return h('details', { class: 'muro-riscontri', open: pannelloAperto, ontoggle: e => { if (e.currentTarget.isConnected) pannelloAperto = e.currentTarget.open } },
      h('summary', {}, h('span', {}, 'Larghezza e scala'), h('small', { class: 'tenue' }, 'Facoltativo')),
      h('form', { class: 'muro-misure', onsubmit: salvaMisure },
        h('div', { class: 'con-aiuto' }, h('h3', {}, 'Larghezza del fronte'), ctx.aiuto('Come si misura?', 'misure')),
        h('p', { class: 'tenue' }, 'Segna gli estremi dell’intero lato alla stessa altezza, da sinistra a destra. Ripeti più in alto o più in basso. Se vedi solo una parte, lascia la coppia vuota.'),
        tolleranza('Tolleranza degli estremi (px)', misure.tolleranzaPx, Math.min(...scheda.size) / 10, v => { misure.tolleranzaPx = v }),
        puntiMisura(0, 'la prima coppia', misure.guide[0]), puntiMisura(1, 'la seconda coppia', misure.guide[1]),
        h('p', { class: 'tenue' }, 'Larghezza della sagoma ' + numero(parete(card.muro).lunghezza) + ' m'),
        esito(larghezza, ...larghezza.misure.map((m, i) => m && h('p', {}, 'Coppia ' + (i + 1) + ' · ' + numero(m.larghezzaM) + ' m',
          m.intervalloM && ' (' + m.intervalloM.map(v => numero(v)).join('–') + ' m)', Number.isFinite(m.scartoPx) && ' · scarto ' + numero(m.scartoPx, 1) + ' px'))),
        h('h3', {}, 'Scala e gronda'),
        h('p', { class: 'tenue' }, 'Cerca sulla mappa un altro edificio e scegli il lato. Segna due punti all’attacco della gronda al muro.'),
        h('label', {}, 'Lato di riscontro LiDAR', scegli),
        opzioni.length > 0 && h('button', { type: 'button', disabled: occupato || !!marcatura, onclick: () => {
          mappaGronda = !mappaGronda
          disegna()
          document.querySelector('.pianta').scrollIntoView({ block: 'nearest' })
        } }, mappaGronda ? 'Annulla scelta sulla mappa' : 'Scegli la gronda sulla mappa'),
        gronda && campo('Come hai riconosciuto il lato', { type: 'text', value: gronda.fonte, maxLength: 240,
          oninput: e => { gronda.fonte = e.target.value; cambiaMisura() } }),
        gronda && tolleranza('Tolleranza delle quote (m)', gronda.tolleranzaM, 5, v => { gronda.tolleranzaM = v }),
        gronda && puntiMisura('gronda', 'la gronda', gronda.pixel),
        esito(scala, scala.quoteOsservateM && h('p', {}, 'Quote dalla foto / LiDAR in ciascun punto · ' + quote(scala)),
          scala.indipendente && h('p', {}, 'Posa documentata / LiDAR · ' + quote(scala.indipendente)),
          scala.fontePosa && h('p', { class: 'tenue' }, scala.fontePosa)),
        h('button', { type: 'submit', disabled: occupato || !!marcatura }, 'Valuta e salva riscontri')))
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
    const terra = (card.letturaBassa ?? card.propostaBassa)?.pianoTerra.aperture ?? []
    const vertici = a => punti(QUADRO.map(([i, j]) => P([a.s + (i - .5) * a.larghezza, j ? a.alto : a.basso])))
    const indizi = terra.map(a => s('polygon', { class: 'soglia', points: vertici(a) }, s('title', {}, TERRA[a.tipo] ?? 'Piano terra da verificare')))
    const aperture = card.aperture.map(a => s('polygon', { class: 'apertura', 'data-tipo': a.tipo, 'data-scelta': attiva && trovaApertura(card, applica(inversa, attiva)) === a, points: vertici(a) }, s('title', {}, TIPI[a.tipo])))
    const angoli = card.angoli.map(([u, v], i) => s('g', { 'data-angolo': i }, s('circle', { class: 'presa', cx: u, cy: v, r: px * 24 }), s('circle', { class: 'angolo', cx: u, cy: v, r: px * 8.5 })))
    const segni = pannelloAperto || marcatura ? [...misure.guide, misure.gronda?.pixel].flatMap((g, i) => {
      const corrente = marcatura?.tipo === (i === 2 ? 'gronda' : i) ? marcatura.pixel : g
      return corrente?.map(([u, v]) => s('circle', { class: 'riscontro', 'data-gronda': i === 2 ? '' : undefined, cx: u, cy: v, r: px * 6 })) ?? []
    }) : []
    const sovrapposizioni = marcatura ? [] : [contorno, ...card.piani.slice(1).map(p => {
      const [a, b] = [P([0, p.da]), P([lunghezza, p.da])]
      return s('line', { class: 'piano', x1: a[0], y1: a[1], x2: b[0], y2: b[1] })
    }), ...indizi, ...aperture, ...angoli]
    const svg = s('svg', { class: 'muro', viewBox: [vista[0], vista[1], vista[2] - vista[0], vista[3] - vista[1]].join(' '), role: 'img', 'aria-label': 'Foto con il contorno del muro e le aperture lette' },
      s('image', { href: `/api/muri/${scheda.id}/foto`, width: w, height: hh, preserveAspectRatio: 'none' }), ...sovrapposizioni, ...segni)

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
      const dove = pixel(e)
      if (marcatura) return segna(dove)
      const m = applica(inversa, dove), trovata = trovaApertura(card, m)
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
    const { lunghezza } = parete(card.muro), alto = card.muro.alto - card.muro.basso, Y = y => card.muro.alto - y
    const letta = card.letturaBassa?.prospetto, solaio = card.piani[0].a
    const bays = letta ? letta.bayWidths.map((larghezza, i) => ({ larghezza, terra: letta.ground[i], sopra: letta.rows[0]?.[i] })) : campate(card.aperture, lunghezza)
    const forma = [s('rect', { x: 0, y: 0, width: lunghezza, height: alto, fill: '#eadfc8' }), s('rect', { x: 0, y: Y(solaio), width: lunghezza, height: solaio - card.muro.basso, fill: '#cfc4ad' })]
    let x = 0
    for (const { larghezza, colonna, terra, sopra } of bays) {
      const m = x + larghezza / 2
      x += larghezza
      if (terra) {
        const w = Math.min(larghezza * .75, terra === 'P' || terra === 'W' ? 1.4 : 3.2)
        const h = Math.min(2.6, solaio - card.muro.basso - .25)
        forma.push(s('rect', { x: m - w / 2, y: alto - h, width: w, height: h - (terra === 'W' ? .9 : 0), fill: terra === 'G' ? '#887e6b' : terra === 'S' ? '#729399' : '#4d6a70' }, s('title', {}, TERRA[terra])))
      }
      card.piani.slice(1).forEach((p, i) => {
        const tipo = sopra ?? colonna?.list.find(a => a.piano === i + 1)?.tipo, h = p.a - p.da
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
    const gronda = misure.gronda && scheda.gronde.find(g => riferimento(g) === riferimento(misure.gronda))
    const offerte = mappaGronda ? gronde().map(g => linea(g.muro, { class: 'fronte offre-gronda', onclick: () => scegliGronda(g) })) :
      scheda.lati.map(l => linea(l.muro, { class: 'fronte', onclick: () => { attiva = null; cambia({ lato: l }) } }))
    const raggi = mappaGronda ? Math.max(r, 65) : r
    return s('svg', { class: 'pianta', viewBox: `${x - raggi * 1.7} ${z - raggi} ${raggi * 3.4} ${raggi * 2}`, preserveAspectRatio: 'xMidYMid slice', role: 'img', 'aria-label': mappaGronda ? 'Mappa dei lati di riscontro LiDAR' : 'Mappa dei lati fotografati' },
      ...scheda.sagome.map(b => s('polygon', { class: 'casa' + (b.id === card.sagoma ? ' mia' : ''), points: punti(b.ring) })), linea(card.muro, { class: 'scelto' }),
      scheda.scatto && s('circle', { class: 'occhio', cx: scheda.scatto[0], cy: scheda.scatto[1], r: r * .035 }),
      ...offerte, !mappaGronda && gronda && linea(gronda.muro, { class: 'muro-gronda-mappa' }))
  }

  const fuoriFoto = () => card.angoli.some(([x, y]) => x < 0 || y < 0 || x > scheda.size[0] || y > scheda.size[1])

  function disegna() {
    const scrollScheda = document.querySelector('.lato > .scheda')?.scrollTop ?? 0
    const n = card.piani.length - 1, massimo = pianiMassimi(card.muro), attesa = nuovi(), certi = attesa.filter(m => m.inGruppo).length
    const riscontro = problemaMisure(), problema = riscontro ?? impedimento(card), parziale = fuoriFoto()
    const scelta = attiva && trovaApertura(card, applica(proiezione(card).inversa, attiva))
    const piani = n => { attiva = null; cambia({ piani: n }) }
    const strumenti = h('div', { class: 'strumenti' },
      h('div', { class: 'contatore' }, h('button', { type: 'button', 'aria-label': 'Un piano in meno', disabled: n <= 1, onclick: () => piani(n - 1) }, '−'), h('output', {}, n ? `${n} + terra` : card.letturaBassa ? 'Solo piano terra' : 'Piani da verificare'), h('button', { type: 'button', 'aria-label': 'Un piano in più', disabled: n >= massimo, onclick: () => piani(n + 1) }, '+')),
      scelta && h('div', {}, ...TASTI.map((t, i) => h('button', { type: 'button', title: `Tasto ${i + 1}`, 'aria-pressed': String(scelta.tipo === t), onclick: () => ritocca(attiva, t) }, TIPI[t])), h('button', { type: 'button', class: 'toglie', title: 'Tasto Canc', onclick: () => ritocca(attiva, null) }, 'Togli')),
      storia.length > 0 && h('div', {}, h('button', { type: 'button', onclick: annulla }, 'Annulla ritocco')))
    const approva = h('button', { type: 'button', class: 'primario', title: 'Salva il muro con i tuoi ritocchi per la pubblicazione (A)', disabled: !!problema || occupato, onclick: () => decidi('approva') }, 'Va bene')
    const gruppo = certi > 1 && h('button', { type: 'button', disabled: modificata || !!marcatura || occupato, onclick: sicuri }, `Approva i ${certi} confermati da due foto`)
    const messaggio = h('p', { class: problema && !modificata && !marcatura ? 'errore' : 'tenue', role: 'status' },
      problema ?? (card.letturaBassa ? 'Controlla base, gronda e aperture. Se il piano terra è sbagliato, salta o scarta il muro.' :
        parziale ? 'Controlla lo schema dell’intero muro prima di approvarlo. Se hai dubbi, lascialo in coda.' : 'Correggi gli angoli gialli se necessario. Tocca un’apertura per cambiarla, un punto vuoto per aggiungerla.'))
    const istruzioni = marcatura && h('div', { class: 'muro-segna' },
      h('span', { role: 'status' }, marcatura.tipo === 'gronda' ? 'Tocca il punto ' + (marcatura.pixel.length + 1) + ' sulla gronda' :
        'Tocca lo spigolo ' + (marcatura.pixel.length ? 'destro' : 'sinistro')),
      h('button', { type: 'button', onclick: () => { marcatura = null; disegna() } }, 'Annulla marcatura'))
    const { origine } = scheda
    const giudizio = card.letturaBassa ? 'Due pose concordano' : scheda.propostaBassa ? 'Fronte basso da verificare' : scheda.serie && scheda.fiducia === 'media' ? 'Serie da verificare' : FIDUCIA[scheda.fiducia]
    const aTerra = card.letturaBassa?.prospetto.ground
    ctx.mostra(h('div', { class: 'banco' }, h('div', { class: 'scena' }, foto(), marcatura ? h('div', { class: 'strumenti' }, istruzioni) : strumenti), h('div', { class: 'lato' },
      h('section', { class: 'scheda' },
        h('h1', {}, scheda.via ?? origine.titolo),
        h('div', { class: 'con-aiuto' },
          h('div', { class: 'dati' }, h('span', { class: scheda.fiducia === 'alta' ? 'bene' : 'occhio' }, giudizio), (n > 0 || aTerra) && h('span', {}, conta(card.aperture.length + (aTerra?.length ?? 0), 'apertura', 'aperture'))),
          scelta ? ctx.aiuto('Quale apertura?', 'aperture') : !parziale && ctx.aiuto('Come controllo il muro?')),
        parziale && h('div', { class: 'fuori-foto' },
          h('p', {}, 'Il contorno giallo indica il muro intero. Lascia fuori foto gli angoli che non vedi.'),
          ctx.aiuto('Come verifico un muro tagliato?', 'parziale')),
        card.propostaBassa && h('p', {}, 'Controlla base e gronda. In tratteggio, ' + conta(card.propostaBassa.pianoTerra.aperture.length, 'apertura', 'aperture') + ' a terra. Nel gioco passano solo i piani alti.'),
        aTerra && h('p', {}, h('strong', {}, 'Piano terra in tratteggio'), ' · ' + [...aTerra].map(t => TERRA[t]).join(' · ')),
        scheda.letturaBassa && !aTerra && h('p', {}, n ? 'Dopo un ritocco il gioco torna a generare il piano terra.' :
          'Il ritocco ha cambiato il muro. Annullalo per rivedere il piano terra oppure scarta la lettura.'),
        (n > 0 || aTerra) && h('div', { class: 'riquadro' }, h('h3', {}, 'Così nel gioco'), facciata()),
        h('div', { class: 'riquadro' }, h('h3', {}, mappaGronda ? 'Tocca il lato della gronda' : 'Se il lato è sbagliato, tocca quello giusto'), pianta()),
        pannelloMisure(approva, gruppo, messaggio),
        messaggio, problema && ctx.aiuto('Come procedo?', riscontro ? 'misure' : 'decisione'), gruppo,
        h('p', { class: 'tenue' }, [origine.crediti, attesa.length > 1 && conta(attesa.length - 1, 'altro muro in attesa', 'altri muri in attesa')].filter(Boolean).join(' · '))),
      h('div', { class: 'azioni' }, h('button', { type: 'button', title: 'Togli la proposta dalla coda (X)', onclick: () => decidi('scarta') }, 'Scarta'), approva),
      attesa.length > 1 && h('button', { type: 'button', class: 'testo', title: 'Lascia il muro in coda senza salvare i ritocchi (S)', onclick: salta }, 'Salta'))))
    document.querySelector('.lato > .scheda').scrollTop = scrollScheda
    if (marcatura) {
      tasto = tasti({ Escape: () => { marcatura = null; disegna() }, 0: () => { vista = null; disegna() } })
      return
    }
    tasto = tasti({
      a: () => approva.click(), Enter: () => approva.click(), x: () => decidi('scarta'), ...attesa.length > 1 ? { s: salta } : {}, z: annulla, Escape: () => { attiva = null; disegna() }, 0: () => { vista = null; disegna() },
      ...scelta ? { Delete: () => ritocca(attiva, null), Backspace: () => ritocca(attiva, null), ...Object.fromEntries(TASTI.map((t, i) => [i + 1, () => ritocca(attiva, t)])) } : {},
    })
  }
  void apri()
  return {
    chiudi: () => document.removeEventListener('visibilitychange', cronometra),
    tasto: e => tasto?.(e),
    argomento() {
      if (!scheda) return
      if (marcatura || pannelloAperto) return 'misure'
      if (attiva) return 'aperture'
      if (fuoriFoto()) return 'parziale'
    },
    // The wall on screen stays until it is decided, also while new ones arrive.
    aggiorna() { if (!scheda || !ctx.stato.muri.some(m => m.id === scheda.id && m.stato === 'nuovo') && !occupato) { const n = JSON.stringify([ctx.stato.lettura.attiva, nuovi().length]); if (n !== riguarda) { riguarda = n; void apri() } } },
  }
}
