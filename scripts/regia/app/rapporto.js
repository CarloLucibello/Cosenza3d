import { api, conta, h } from './base.js'

const esiti = {
  attesa: 'Da verificare', primo: 'Corretto al primo tentativo', intervento: 'Corretto dopo intervento',
  errato: 'Errato', insufficiente: 'Dati insufficienti',
}
const misura = n => n.toLocaleString('it-IT', { maximumFractionDigits: 2 })
const scatto = f => f.codice + ' · foto ' + f.numero

function riepilogo(t) {
  const voce = (titolo, n, nota) => h('div', {}, h('span', {}, titolo), h('strong', {}, n), h('small', {}, nota))
  return h('div', { class: 'rapporto-conti' },
    voce('Lati ripresi', t.ripresi + ' / ' + t.lati, conta(t.letti, 'prima lettura', 'prime letture')),
    voce('Al primo tentativo', t.percentuale === null ? '—' : misura(t.percentuale) + '%', t.primo + ' su ' + t.ripresi + ' · obiettivo 70%'),
    voce('Dopo intervento', t.intervento, t.attesa + ' da verificare'),
    voce('Errati', t.errato, conta(t.insufficiente, 'insufficiente', 'insufficienti')),
    voce('Revisione', t.minuti === null ? '—' : misura(t.minuti) + ' min', 'Tempi di ' + t.cronometrati + ' su ' + t.ripresi))
}

function lato(r, foto, salva) {
  const label = (nome, campo) => h('label', {}, nome, campo)
  const opzione = (value, nome, selected, disabled) => h('option', { value, selected, disabled }, nome)
  const numero = (value, step = 'any') => h('input', { type: 'number', min: 0, step, value: value ?? '', placeholder: '—' })
  const valore = campo => campo.value === '' ? null : campo.valueAsNumber
  const p = r.prima
  const prima = p ? [
    p.completa ? 'Completa' : 'Da rivedere', p.piani ? p.piani + ' + terra' : p.terra ? 'Solo piano terra' : 'Piani da verificare',
    p.piani && conta(p.aperture, 'apertura', 'aperture'), p.terra && p.terra + ' a terra',
    r.ritoccata ? 'Con intervento' : r.stato,
  ].filter(Boolean).join(' · ') : 'Nessuna proposta registrata'
  const lavoro = h('select', { 'aria-label': 'Aggiungi foto di lavoro' },
    opzione('', 'Aggiungi una foto di lavoro…'), foto.lavoro.map(f => opzione(f.id, scatto(f), false, r.lavoro.includes(f.id))))
  const scelti = new Set(r.lavoro)
  const elenco = h('div', { class: 'dati' })
  function mostraFoto() {
    elenco.replaceChildren(...[...scelti].map(id => {
      const f = foto.lavoro.find(f => f.id === id)
      return h('span', { title: id }, f ? scatto(f) : 'Foto indisponibile')
    }))
    for (const o of lavoro.options) o.disabled = scelti.has(o.value)
  }
  mostraFoto()
  lavoro.onchange = () => {
    if (lavoro.value) scelti.add(lavoro.value)
    lavoro.value = ''
    mostraFoto()
  }
  const verifica = h('select', {}, opzione('', 'Da confrontare'), foto.verifica.map(f => opzione(f.id, scatto(f), f.id === r.verifica)))
  const edificio = h('select', {}, opzione('', 'Da controllare'), opzione('si', 'Sì', r.edificio === true), opzione('no', 'No', r.edificio === false))
  const esito = h('select', {}, Object.entries(esiti).map(([v, testo]) => opzione(v, testo, r.esito === v, v === 'primo' && !r.integra)))
  const minuti = numero(r.minuti), spigoli = numero(r.spigoliPx), gronda = numero(r.grondaM)
  const corrette = numero(r.corrette, 1), leggibili = numero(r.leggibili, 1)
  const messaggio = h('p', { role: 'status' })
  const invia = h('button', { type: 'submit', class: 'primario', disabled: r.mancano }, 'Salva lato')
  async function registra(e) {
    e.preventDefault()
    invia.disabled = true
    try {
      await salva({ chiave: r.chiave, lavoro: [...scelti], verifica: verifica.value || null, esito: esito.value,
        edificio: edificio.value ? edificio.value === 'si' : null, minuti: valore(minuti),
        spigoliPx: valore(spigoli), grondaM: valore(gronda), corrette: valore(corrette), leggibili: valore(leggibili) })
    } catch (e) {
      messaggio.className = 'errore'
      messaggio.textContent = e.message
    } finally { invia.disabled = false }
  }
  return h('form', { class: 'rapporto-lato', onsubmit: registra },
    h('div', { class: 'con-aiuto' }, h('h3', {}, r.via + ' · lato ' + r.numero),
      h('a', { target: '_blank', rel: 'noreferrer', href: '/' + r.pianta + '.svg' }, 'Pianta')),
    h('p', { class: 'tenue' }, 'Sagoma e lato · ' + r.chiave),
    h('div', { class: 'riquadro' }, h('strong', {}, 'Prima lettura'), h('p', {}, prima), elenco,
      lavoro, h('small', {}, 'Aggiungi anche i lati ripresi senza proposta. Le foto salvate restano nel conteggio.')),
    r.sospeso && h('p', { class: 'errore' }, r.mancano ? 'Foto di lavoro indisponibili. Controlla la serie in Foto.' : 'Esito sospeso. Salva il lato in attesa oppure ripeti il confronto con una nuova foto.'),
    label('Seconda passeggiata', verifica),
    h('small', {}, 'Scegli lo scatto riservato su cui hai giudicato il risultato senza usarlo per correggere.'),
    h('div', { class: 'rapporto-campi' }, label('Palazzo giusto?', edificio), label('Revisione (min)', minuti)),
    h('details', { open: r.integra }, h('summary', {}, 'Scarti e aperture sullo scatto riservato'),
      r.integra && h('small', {}, 'Per confermare la prima lettura serve almeno un’apertura leggibile.'),
      h('div', { class: 'rapporto-campi' }, label('Spigoli (px)', spigoli), label('Gronda (m)', gronda),
        label('Aperture corrette', corrette), label('Aperture leggibili', leggibili))),
    label('Esito', esito), messaggio, invia)
}

export async function apriRapporto() {
  const dati = await api('rapporto')
  const titolo = 'Rapporto su Loreto e Misasi'
  const pannello = h('dialog', { class: 'rapporto', 'aria-label': titolo })
  document.body.append(pannello)
  pannello.onclose = () => pannello.remove()
  function mostra(dati, scelta, salvato = false) {
    const { tratti, totale, righe, foto } = dati
    const messaggio = h('p', { role: 'status' }, salvato ? 'Lato salvato.' : '')
    const latoAttivo = righe.find(r => r.chiave === scelta) ?? righe[0]
    const salva = async corpo => mostra(await api('rapporto', corpo), corpo.chiave, true)
    const voci = tratti.map(t => h('section', {},
      h('h3', {}, t.via, h('small', {}, t.ripresi + '/' + t.lati + ' ripresi', t.ripresi > 0 && ' · ' + misura(t.percentuale) + '%')),
      h('div', {}, righe.filter(r => r.via === t.via).map(r => {
        const esito = r.sospeso ? 'Da controllare' : r.lavoro.length ? esiti[r.esito] : 'Da riprendere'
        return h('button', { type: 'button', 'aria-pressed': String(r === latoAttivo), 'data-esito': r.lavoro.length ? r.esito : null,
          'aria-label': r.via + ' ' + r.numero + ' · ' + esito, onclick: () => mostra(dati, r.chiave) },
        h('b', {}, r.numero), h('span', {}, esito))
      }))))
    pannello.replaceChildren(
      h('div', { class: 'con-aiuto' }, h('h2', {}, titolo), h('button', { type: 'button', onclick: () => pannello.close() }, 'Chiudi')),
      riepilogo(totale),
      h('p', { class: 'tenue' }, 'La percentuale conta le letture confermate senza ritocchi su foto riservate. Nel totale rientrano tutti i lati ripresi.'),
      h('div', { class: 'rapporto-corpo' }, h('div', { class: 'rapporto-elenco' }, ...voci),
        h('div', {}, messaggio, lato(latoAttivo, foto, salva))))
  }
  mostra(dati)
  pannello.showModal()
}
