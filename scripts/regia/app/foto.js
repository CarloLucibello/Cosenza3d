import { api, avvisa, conta, h, prova, tasti, vuoto } from './base.js'
import { creaMappa } from './mappa.js'

const TIPI = { foto: 'Foto', suggerimento: 'Suggerimento', errore: 'Errore', ricostruzione: 'Ricostruzione', tecnico: 'Problema di gioco' }, MODI = { libera: 'Libera', palazzo: 'Palazzo', strada: 'Strada', galleria: 'Dalla galleria', rilievo: 'Rilievo' }
const giorno = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeStyle: 'short' }), GIOCO = 'https://www.cosenza3d.it/'
const link = (testo, href) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, testo)
const sicuro = v => URL.canParse(v ?? '') && ['http:', 'https:'].includes(new URL(v).protocol)
const VISTE = { incerta: 'Da classificare', frontale: 'Frontale', scorcio: 'Scorcio', dettaglio: 'Dettaglio', alto: 'Dall’alto' }

function divisore(banco) {
  const chiave = 'regia-larghezza-foto', minimo = 320, pannello = banco.lastElementChild
  const barra = h('div', { class: 'divisore', role: 'separator', tabindex: 0, 'aria-orientation': 'vertical',
    'aria-label': 'Larghezza del pannello', 'aria-valuemin': minimo, title: 'Trascina per ridimensionare. Doppio clic per ripristinare' })
  banco.classList.add('foto')
  pannello.before(barra)
  let preferita, inizio
  try { preferita = Number(localStorage.getItem(chiave)) } catch {}

  function dimensiona() {
    if (!barra.offsetWidth) return
    const massima = banco.clientWidth - barra.offsetWidth - minimo
    const larghezza = Math.round(Math.max(minimo, Math.min(massima, preferita || banco.clientWidth * .36)))
    banco.style.setProperty('--pannello', larghezza + 'px')
    barra.setAttribute('aria-valuemax', massima)
    barra.setAttribute('aria-valuenow', larghezza)
    barra.setAttribute('aria-valuetext', larghezza + ' pixel')
  }
  function salva() {
    preferita = pannello.offsetWidth
    try { localStorage.setItem(chiave, preferita) } catch {}
  }
  barra.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary) return
    barra.setPointerCapture(e.pointerId)
    inizio = e.clientX + pannello.offsetWidth
  }
  barra.onpointermove = e => {
    if (!barra.hasPointerCapture(e.pointerId)) return
    preferita = Math.max(minimo, inizio - e.clientX)
    dimensiona()
  }
  barra.onlostpointercapture = salva
  barra.ondblclick = () => {
    preferita = null
    try { localStorage.removeItem(chiave) } catch {}
    dimensiona()
  }
  barra.onkeydown = e => {
    const larghezza = pannello.offsetWidth
    const tasti = { ArrowLeft: larghezza + 32, ArrowRight: larghezza - 32, Home: minimo, End: banco.clientWidth }
    if (!Object.hasOwn(tasti, e.key)) return
    e.preventDefault()
    e.stopPropagation()
    preferita = tasti[e.key]
    dimensiona()
    salva()
  }
  const osserva = new ResizeObserver(dimensiona)
  osserva.observe(banco)
  dimensiona()
  return osserva
}

function comandiMappa(mappa) {
  const cerca = h('input', { type: 'search', placeholder: 'Cerca una via', 'aria-label': 'Cerca una via', autocomplete: 'off', disabled: true })
  const risultati = h('div', { class: 'risultati', hidden: true })
  const normalizza = s => s.toLowerCase().normalize('NFD').replace(/\p{Mark}/gu, '').replace(/[’']/g, ' ')
  let vie
  mappa.nomi.then(nomi => {
    vie = nomi.map(nome => ({ nome, testo: normalizza(nome) }))
    cerca.disabled = !vie.length
    if (!vie.length) cerca.placeholder = 'Mappa non disponibile'
  })
  function vai(nome) {
    risultati.hidden = true
    cerca.value = nome ?? ''
    cerca.blur()
    mappa.evidenzia({ via: nome })
    if (nome) mappa.inquadraVia(nome)
    else mappa.ricentra()
  }
  cerca.oninput = () => {
    const testo = normalizza(cerca.value.trim())
    mappa.evidenzia({ via: null })
    risultati.hidden = !testo
    if (!testo) return
    const parole = testo.split(/\s+/)
    const trovate = vie.filter(v => parole.every(p => v.testo.includes(p)))
    risultati.replaceChildren(...trovate.slice(0, 6).map(({ nome }) => h('button', { type: 'button', onclick: () => vai(nome) }, nome)))
    if (!trovate.length) risultati.append(h('p', { class: 'tenue', role: 'status' }, 'Nessuna via trovata.'))
  }
  cerca.onfocus = () => cerca.select()
  cerca.onkeydown = e => {
    if (risultati.hidden) return
    const primo = risultati.querySelector('button')
    if (e.key === 'Enter') { e.preventDefault(); primo?.click() }
    if (e.key === 'ArrowDown') { e.preventDefault(); primo?.focus() }
  }
  risultati.onkeydown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); e.target.nextElementSibling?.focus() }
    if (e.key === 'ArrowUp') { e.preventDefault(); (e.target.previousElementSibling ?? cerca).focus() }
    if (e.key === 'Escape') { risultati.hidden = true; cerca.focus() }
  }
  const comando = (simbolo, titolo, azione) => h('button', { type: 'button', title: titolo, 'aria-label': titolo, onclick: azione }, simbolo)
  return h('div', { class: 'comandi-mappa' },
    h('div', { class: 'cerca-via' }, cerca, risultati),
    comando('−', 'Riduci la mappa', () => mappa.zoom(1 / 1.6)),
    comando('+', 'Ingrandisci la mappa', () => mappa.zoom(1.6)),
    comando('◎', 'Ricentra la mappa', () => vai(null)))
}

function accesso(ctx) {
  const testo = h('p', { role: 'status' }), email = h('input', { type: 'email', name: 'email', autocomplete: 'email', placeholder: 'La tua email', 'aria-label': 'Email', required: true })
  const codice = h('input', { name: 'codice', inputmode: 'numeric', autocomplete: 'one-time-code', placeholder: 'Codice ricevuto', 'aria-label': 'Codice', hidden: true }), invia = h('button', { class: 'primario', type: 'submit' }, 'Invia il codice')
  const form = h('form', { onsubmit: async e => {
    e.preventDefault()
    invia.disabled = true
    testo.textContent = ''
    testo.className = ''
    try {
      const atteso = !codice.hidden, { collegata } = await api('accesso', { email: email.value.trim(), ...atteso ? { codice: codice.value } : {} })
      if (collegata) return void await ctx.aggiorna()
      codice.hidden = false
      codice.required = email.readOnly = true
      codice.focus()
      invia.textContent = 'Collega'
      testo.textContent = 'Codice inviato: controlla la posta.'
    } catch (errore) { testo.className = 'errore'; testo.textContent = errore.message } finally { invia.disabled = false }
  } }, email, codice, invia, testo)
  return vuoto('Collega la raccolta', h('p', {}, 'Accedi con l’account abilitato alla revisione. Serve una volta sola su questo computer.'), form)
}

export function paginaFoto(ctx) {
  let scelto, verificaAperta, inCatalogo, mostrata = 0, tasto = null, mappa, misura, firma, argomento, occupato = false
  const scelte = new Map(), attesa = h('p', { class: 'tenue' })
  const coda = () => ctx.stato.contributi
  function chiudi() {
    misura?.disconnect()
    mappa?.chiudi()
    misura = mappa = tasto = null
  }

  async function valuta(c, stato, edificio) {
    if (occupato) return
    occupato = true
    const prima = c.stato
    await prova(async () => {
      const viste = stato === 'approvato' && !c.solo_verifica && c.foto.length ? scelte.get(c.id).viste : undefined
      await api('contributi/' + c.id, { stato, edificio, viste })
      scelte.delete(c.id)
      if (scelto === c.id) scelto = null
      verificaAperta = null
      if (inCatalogo) { inCatalogo = null; avvisa('Viste aggiornate nel catalogo.'); return }
      const approvato = c.solo_verifica ? 'Approvata per la sola verifica.' : c.foto.length ? 'Approvato. Leggo i muri dalle foto.' : 'Approvato.'
      avvisa(stato === 'respinto' ? 'Respinto.' : approvato, { annulla: () => prova(async () => { await api('contributi/' + c.id, { stato: prima === 'approvato' ? 'approvato' : 'ricevuto' }); scelto = c.id; await ctx.aggiorna(true) }) })
    })
    occupato = false
    await ctx.aggiorna(stato === 'respinto')
  }

  function archivio() {
    if (!ctx.stato.catalogo.length) return
    return h('label', { class: 'catalogo' }, 'Catalogo dei contributi',
      h('select', { onchange: e => { inCatalogo = e.target.value; disegna() } },
        h('option', { value: '' }, 'Rivedi una serie approvata…'),
        ctx.stato.catalogo.map(c => h('option', { value: c.id, selected: c.id === inCatalogo },
          [c.luogo, c.codice, Object.values(c.viste).includes('incerta') && 'Da classificare'].filter(Boolean).join(' · ')))))
  }

  function verifiche(lista) {
    const pulsanti = lista.map(v => {
      const dettagli = [v.luogo, giorno.format(new Date(v.creato_il))].filter(Boolean).join(' · ')
      return h('button', { type: 'button', onclick: () => { verificaAperta = v.id; disegna() } },
        'Mostra ' + conta(v.foto.length, 'foto', 'foto'), h('span', { class: 'tenue' }, dettagli), h('span', { class: 'tenue' }, v.codice))
    })
    return vuoto('Passeggiate di verifica',
      h('p', {}, 'Apri queste foto solo dopo aver finito le correzioni. Anche se le approvi, la Regia le esclude dalle misure dei muri.'),
      h('div', { class: 'verifiche' }, pulsanti), archivio())
  }

  function disegna() {
    const { raccolta } = ctx.stato, lista = coda()
    const revisione = ctx.stato.catalogo.find(c => c.id === inCatalogo)
    if (!revisione) inCatalogo = null
    const c = revisione ?? lista.find(c => c.solo_verifica && c.id === verificaAperta)
      ?? lista.find(c => !c.solo_verifica && c.id === scelto) ?? lista.find(c => !c.solo_verifica)
    // Keep the map and the search in place when another submission arrives.
    if (c) attesa.textContent = c.codice + (!revisione && lista.length > 1 ? ` · ${conta(lista.length - 1, 'altro in attesa', 'altri in attesa')}` : '')
    const nuova = JSON.stringify([raccolta, c ?? lista, ctx.stato.catalogo.length])
    if (nuova === firma) return
    // While somebody types the code, the page stays as it is.
    if (firma && !raccolta.collegata && JSON.stringify(raccolta) === JSON.stringify(JSON.parse(firma)[0])) return
    firma = nuova
    chiudi()
    argomento = c?.solo_verifica || (!c && lista.length) ? 'verifica' : c?.senzaPosto ? 'mappa' : undefined
    if (!raccolta.disponibile) return ctx.mostra(vuoto('Raccolta non configurata', h('p', {}, 'Accedi a GitHub con «gh auth login» oppure scrivi indirizzo e chiave del servizio in .env.local, poi riapri la Regia.')))
    if (!raccolta.collegata) return ctx.mostra(accesso(ctx))
    if (raccolta.errore && !c) return ctx.mostra(vuoto('Raccolta non raggiungibile', h('p', {}, raccolta.errore), h('button', { type: 'button', onclick: () => ctx.aggiorna(true) }, 'Riprova')))
    if (!c && lista.length) return ctx.mostra(verifiche(lista))
    if (!c) return ctx.mostra(vuoto('Nessuna foto da rivedere', h('p', {}, 'Le nuove foto compaiono qui da sole. In Muri puoi controllare le facciate già lette.'), h('button', { type: 'button', onclick: () => ctx.aggiorna(true) }, 'Controlla adesso'), archivio()))
    if (c.id !== scelto) { scelto = c.id; mostrata = 0 }

    const scena = h('div', { class: 'scena' }), immagine = h('img', { alt: '' }), pellicola = h('div', { class: 'pellicola' })
    const scelta = scelte.get(c.id) ?? { edificio: c.edificio, viste: { ...c.viste } }
    scelte.set(c.id, scelta)
    const vista = h('select', { onchange: e => { scelta.viste[c.foto[mostrata]] = e.target.value } },
      Object.entries(VISTE).map(([value, testo]) => h('option', { value }, testo)))
    const tipo = h('label', { class: 'catalogo' }, 'Vista della foto', vista)
    const riservata = h('p', { class: 'tenue' }, 'Scatto riservato alla verifica, escluso dal catalogo.')
    const numeroFoto = h('strong', {})
    const mostra = i => {
      mostrata = (i + c.foto.length) % c.foto.length
      immagine.src = `/api/contributi/${c.id}/foto/${c.foto[mostrata]}`
      immagine.alt = `Foto ${mostrata + 1} di ${c.foto.length}`
      numeroFoto.textContent = c.codice + ' · foto ' + (mostrata + 1)
      ;[...pellicola.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === mostrata)))
      pellicola.children[mostrata]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      originale.href = immagine.src + '/originale'
      const valore = scelta.viste[c.foto[mostrata]]
      tipo.hidden = !valore
      riservata.hidden = !!valore
      if (valore) vista.value = valore
    }
    const originale = h('a', { download: true }, 'Originale')
    if (c.foto.length) {
      pellicola.append(...c.foto.map((id, i) => h('button', { type: 'button', 'aria-label': 'Foto ' + (i + 1), onclick: () => mostra(i) }, h('img', { src: `/api/contributi/${c.id}/foto/${id}`, alt: '', loading: 'lazy' }))))
      immagine.onerror = () => avvisa('Foto non disponibile. Riprova tra poco.', { errore: true })
      scena.append(immagine, ...c.foto.length > 1 ? [h('div', { class: 'passi' }, pellicola)] : [])
    } else if (c.cattura) {
      immagine.alt = 'Cattura della visuale segnalata'
      immagine.onerror = () => avvisa('Cattura non disponibile. Riprova tra poco.', { errore: true })
      immagine.src = `/api/contributi/${c.id}/cattura`
      scena.append(immagine)
    } else scena.append(h('p', { class: 'testo-lungo' }, c.descrizione ?? 'Segnalazione senza testo.'))

    const collegamenti = [c.foto.length && originale, c.vista && link('Nel gioco', GIOCO + 'gioca.html?view=' + c.vista + '&hud=0' + (c.a_piedi ? '&piedi' : '')), sicuro(c.fonte) && link('Fonte', c.fonte)].filter(Boolean)
    const luogo = h('div', { class: 'mappa-foto' })
    const approva = h('button', { class: 'primario', type: 'button', onclick: () => valuta(c, 'approvato', scelta.edificio !== c.edificio ? scelta.edificio : undefined) }, revisione ? 'Salva viste' : c.senzaPosto ? 'Leggi i muri' : 'Approva')
    const indietro = h('button', { type: 'button', onclick: () => { scelte.delete(c.id); inCatalogo = null; disegna() } }, 'Indietro')
    approva.title = revisione ? 'Salva le viste di questa serie (A)' : c.senzaPosto ? 'Avvia la lettura delle foto per il palazzo scelto' : 'Approva tutto l’invio (A)'
    const banco = h('div', { class: 'banco' }, scena, h('div', { class: 'lato' },
      h('section', { class: 'scheda' },
        h('h1', {}, c.luogo?.split(' · ' + c.edificio)[0] ?? TIPI[c.tipo] ?? 'Contributo'),
        h('div', { class: 'dati' }, c.solo_verifica && h('span', { class: 'occhio' }, 'Solo verifica'),
          ...[c.modo ? MODI[c.modo] : TIPI[c.tipo], c.foto.length && conta(c.foto.length, 'foto', 'foto'), giorno.format(new Date(c.creato_il)), c.credito].filter(Boolean).map(t => h('span', {}, t))),
        (c.foto.length > 0 || c.cattura) && c.descrizione && h('p', { class: 'descrizione' }, c.descrizione),
        c.nota && h('p', { class: 'errore' }, c.nota),
        raccolta.archivio && h('p', { class: 'errore' }, `L’archivio delle foto è pieno al ${raccolta.archivio}%.`),
        collegamenti.length > 0 && h('p', { class: 'collegamenti' }, ...collegamenti),
        c.solo_verifica ? [
          numeroFoto, h('p', { class: 'tenue' }, 'Prima di approvare annota codice, numero della foto, esito e misure per ogni lato. Dopo l’approvazione le anteprime spariscono.'),
          h('button', { type: 'button', onclick: () => { verificaAperta = null; disegna() } }, 'Nascondi le foto di verifica'),
        ] : c.foto.length > 0 && [tipo, riservata, luogo],
        attesa, !c.solo_verifica && archivio()),
      h('div', { class: 'azioni' }, revisione ? indietro : h('button', { type: 'button', title: 'Respingi tutto l’invio (R)', onclick: () => valuta(c, 'respinto') }, 'Respingi'), approva)))
    ctx.mostra(banco)
    misura = divisore(banco)
    if (c.foto.length) mostra(Math.min(mostrata, c.foto.length - 1))
    if (revisione && c.soggetto) {
      luogo.append(h('p', { class: 'tenue' }, 'Soggetto in catalogo · ' + c.soggetto))
    } else if (c.foto.length && !c.solo_verifica) {
      const tela = h('canvas', { class: 'pianta', 'aria-label': 'Mappa: tocca il palazzo fotografato' })
      const titolo = h('h3', {}), consiglio = h('p', { class: 'tenue', role: 'status' })
      const ripristina = h('button', { type: 'button', class: 'spiega', onclick: () => scegli(c.edificio) }, 'Annulla scelta')
      const questa = mappa = creaMappa(tela, {
        punto: c.vista ? [c.vista[0], c.vista[2]] : undefined, edificio: scelta.edificio, scegli,
      })
      function scegli(id) {
        scelta.edificio = id
        questa.evidenzia({ edificio: id })
        ripristina.hidden = id === c.edificio
        approva.disabled = c.senzaPosto && id === c.edificio
        titolo.textContent = id ? 'Palazzo selezionato in verde' : c.senzaPosto ? 'Quale palazzo vedi nella foto?' : 'Tocca il palazzo se lo riconosci'
        consiglio.textContent = approva.disabled ? 'Scegli una sagoma per attivare «Leggi i muri».' : id ? 'Tocca un altro palazzo per cambiarlo.' : 'Puoi approvare anche senza indicare il palazzo.'
      }
      scegli(scelta.edificio)
      luogo.append(h('div', { class: 'con-aiuto' }, titolo, ctx.aiuto('Come lo trovo?', 'mappa')),
        comandiMappa(questa), h('div', { class: 'quadro' }, tela), h('div', { class: 'con-aiuto' }, consiglio, ripristina))
    }
    tasto = tasti({ a: () => approva.click(), ...revisione ? { Escape: () => indietro.click() } : { r: () => valuta(c, 'respinto') }, ...c.foto.length > 1 ? { ArrowLeft: () => mostra(mostrata - 1), ArrowRight: () => mostra(mostrata + 1) } : {} })
  }
  disegna()
  return { aggiorna: disegna, tasto: e => tasto?.(e), argomento: () => argomento, chiudi }
}
