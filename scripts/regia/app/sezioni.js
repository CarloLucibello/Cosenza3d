import { h, s } from './base.js'

// A e B nelle piante della ricognizione, in coordinate SVG con il nord in alto.
const piante = { loreto: [[153.6, 442.2], [875.5, 186.6]], misasi: [[503.1, 87], [496.8, 793]] }
const misura = n => Number.isFinite(n) ? `${n.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m` : '—'
const linea = (tratto, x1, y1, x2, y2) => s('line', { class: tratto, x1, y1, x2, y2 })

export function piantaSezioni(pianta, immagine) {
  const traccia = linea('taglio', 0, 0, 0, 0), centro = s('circle', { class: 'posizione', r: 12 })
  const quadro = h('div', { class: 'pianta-sezioni' }, immagine,
    s('svg', { viewBox: '0 0 1100 880', 'aria-hidden': 'true' }, traccia, centro))
  const segna = (metro, lunghezza) => {
    const [[x, y], [a, b]] = piante[pianta]
    const t = metro / lunghezza, cx = x + t * (a - x), cy = y + t * (b - y)
    const lungo = Math.hypot(a - x, b - y), dx = (y - b) * 55 / lungo, dy = (a - x) * 55 / lungo
    for (const [k, v] of Object.entries({ x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy })) traccia.setAttribute(k, v)
    centro.setAttribute('cx', cx)
    centro.setAttribute('cy', cy)
  }
  return { quadro, segna }
}

function disegno(sezione, limite) {
  const x = t => 150 + 134 * t / limite, y = 44
  const da = sezione.sinistra, a = sezione.destra
  const carreggiata = sezione.carreggiata !== undefined ? linea('asfalto', x(da.cordolo), y, x(a.cordolo), y) : null
  const elementi = [da, a].flatMap(lato => {
    if (!lato) return []
    const { cordolo, interno, muro, rialzoCm, arretramento, conflitto } = lato
    const rialzo = y - Math.max(2, rialzoCm * .48)
    return [cordolo !== undefined && linea('cordolo', x(cordolo), rialzo, x(cordolo), y + 4),
      interno !== undefined && linea(conflitto ? 'sovrapposto' : 'marciapiede', x(cordolo), rialzo, x(interno), rialzo),
      arretramento > 0 && linea('vuoto', x(interno), y - 3, x(muro.scarto), y - 3),
      muro && linea('sagoma', x(muro.scarto), y + 4, x(muro.scarto), y - 25)]
  })
  const tacche = [-20, -10, 0, 10, 20].flatMap(t => [linea('tacca', x(t), 61, x(t), 65), s('text', { x: x(t), y: 80, 'text-anchor': 'middle' }, t > 0 ? `+${t}` : t)])
  return s('svg', { class: 'sezione-strada', viewBox: '0 0 300 88', 'aria-hidden': 'true' },
    s('title', {}, 'Distanze orizzontali dall’asse, in metri'), linea('asse', 150, 12, 150, 61),
    carreggiata, ...elementi, linea('tacca', x(-limite), 61, x(limite), 61), ...tacche, s('text', { x: 279, y: 80 }, 'm'))
}

function quote({ sinistra, destra }, lati) {
  const riga = (label, valore) => h('tr', {}, h('th', { scope: 'row' }, label), ...[sinistra, destra].map(l => h('td', {}, valore(l))))
  return h('table', {},
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Quote del modello'),
      ...lati.map((lato, i) => h('th', { scope: 'col' }, i ? 'Destra' : 'Sinistra', h('span', {}, lato))))),
    h('tbody', {},
      riga('Marciapiede', l => l?.conflitto ? 'Si sovrappone al muro' : h('span', {}, misura(l?.marciapiede), l?.filoMuro && h('small', {}, 'A filo muro'))),
      riga('Dal marciapiede al muro', l => misura(l?.arretramento)),
      riga('Cordolo dall’asse', l => misura(Math.abs(l?.cordolo))),
      riga('Muro dall’asse', l => misura(Math.abs(l?.muro?.scarto))),
      riga('Rialzo previsto del cordolo', l => Number.isFinite(l?.rialzoCm) ? `${l.rialzoCm.toLocaleString('it-IT', { maximumFractionDigits: 0 })} cm` : '—')))
}

export function pannelloSezioni(pianta, { lunghezza, limite, sezioni, partenza, arrivo, lati }, segna) {
  let indice = pianta === 'misasi' ? 50 : 10
  const progressiva = h('output', { class: 'progressiva', for: 'progressiva-' + pianta })
  const cursore = h('input', { id: 'progressiva-' + pianta, type: 'range', min: 0, max: sezioni.length - 1, value: indice,
    'aria-label': 'Metro da A verso B', oninput: e => aggiorna(+e.target.value) })
  const precedente = h('button', { type: 'button', 'aria-label': 'Sezione precedente', onclick: () => aggiorna(indice - 1) }, '−')
  const successivo = h('button', { type: 'button', 'aria-label': 'Sezione successiva', onclick: () => aggiorna(indice + 1) }, '+')
  const dettaglio = h('div', { class: 'quote' })
  function aggiorna(i) {
    indice = i
    const sezione = sezioni[i], { metro, carreggiata, motivo } = sezione
    const posizione = i === 0 ? 'A · ' : i === sezioni.length - 1 ? 'B · ' : ''
    progressiva.textContent = posizione + misura(metro) + ' da A'
    cursore.value = i
    cursore.setAttribute('aria-valuetext', progressiva.textContent)
    precedente.disabled = i === 0
    successivo.disabled = i === sezioni.length - 1
    segna(metro, lunghezza)
    dettaglio.replaceChildren(disegno(sezione, limite),
      motivo ? h('p', { class: 'tenue' }, motivo) : h('div', {},
        h('div', { class: 'tra-cordoli' }, 'Fra i cordoli', h('strong', {}, misura(carreggiata))), quote(sezione, lati),
        (sezione.sinistra?.filoMuro || sezione.destra?.filoMuro) && h('p', { class: 'tenue' }, 'Il margine del modello sul muro è escluso dalla larghezza mostrata.')))
  }
  aggiorna(indice)
  return h('section', { class: 'sezioni' }, h('h3', {}, 'Sezioni ogni metro'),
    h('p', {}, `A · ${partenza} → B · ${arrivo}. Sinistra e destra guardando verso B.`),
    h('div', { class: 'sezioni-comandi' }, progressiva, precedente, cursore, successivo), dettaglio,
    h('p', { class: 'tenue' }, 'Distanze in pianta. Tratteggio fra marciapiede e muro, rialzi amplificati. Il trattino indica una quota mancante o incerta.'),
    h('p', { class: 'tenue' }, h('strong', {}, 'Da rilevare sul posto'), ' Quote al suolo, rialzo dei cordoli, passaggio libero, gradini e soglie.'))
}
