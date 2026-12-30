import { api, avvisa, conta, h, prova, tasti, vuoto } from './base.js'
import { creaMappa } from './mappa.js'

const TIPI = { foto: 'Foto', suggerimento: 'Suggerimento', errore: 'Errore', ricostruzione: 'Ricostruzione' }, MODI = { libera: 'Libera', palazzo: 'Palazzo', strada: 'Strada', galleria: 'Dalla galleria', rilievo: 'Rilievo' }
const giorno = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeStyle: 'short' }), GIOCO = 'https://carlolucibello.github.io/cosenza3d-play/'
const link = (testo, href) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, testo)
const sicuro = v => URL.canParse(v ?? '') && ['http:', 'https:'].includes(new URL(v).protocol)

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
  let scelto, verificaAperta, mostrata = 0, tasto = null, mappa, firma, occupato = false
  const scelte = new Map()
  const coda = () => ctx.stato.contributi

  async function valuta(c, stato, edificio) {
    if (occupato) return
    occupato = true
    const prima = c.stato
    await prova(async () => {
      await api('contributi/' + c.id, { stato, ...edificio ? { edificio } : {} })
      if (scelto === c.id) scelto = null
      verificaAperta = null
      const approvato = c.solo_verifica ? 'Approvata per la sola verifica.' : c.foto.length ? 'Approvato. Leggo i muri dalle foto.' : 'Approvato.'
      avvisa(stato === 'respinto' ? 'Respinto.' : approvato, { annulla: () => prova(async () => { await api('contributi/' + c.id, { stato: prima === 'approvato' ? 'approvato' : 'ricevuto' }); scelto = c.id; await ctx.aggiorna(true) }) })
    })
    occupato = false
    await ctx.aggiorna(stato === 'respinto')
  }

  function verifiche(lista) {
    const pulsanti = lista.map(v => {
      const dettagli = [v.luogo, giorno.format(new Date(v.creato_il))].filter(Boolean).join(' · ')
      return h('button', { type: 'button', onclick: () => { verificaAperta = v.id; disegna() } },
        'Mostra ' + conta(v.foto.length, 'foto', 'foto'), h('span', { class: 'tenue' }, dettagli), h('span', { class: 'tenue' }, v.codice))
    })
    return vuoto('Passeggiate di verifica',
      h('p', {}, 'Apri queste foto solo dopo aver finito le correzioni. Anche se le approvi, la Regia le esclude dalle misure dei muri.'),
      h('div', { class: 'verifiche' }, pulsanti))
  }

  function disegna() {
    const { raccolta } = ctx.stato, lista = coda()
    const c = lista.find(c => c.solo_verifica && c.id === verificaAperta)
      ?? lista.find(c => !c.solo_verifica && c.id === scelto) ?? lista.find(c => !c.solo_verifica)
    const nuova = JSON.stringify([raccolta, c ?? lista, lista.length])
    if (nuova === firma) return
    // While somebody types the code, the page stays as it is.
    if (firma && !raccolta.collegata && JSON.stringify(raccolta) === JSON.stringify(JSON.parse(firma)[0])) return
    firma = nuova
    mappa?.chiudi()
    mappa = tasto = null
    if (!raccolta.disponibile) return ctx.mostra(vuoto('Raccolta non configurata', h('p', {}, 'Accedi a GitHub con «gh auth login» oppure scrivi indirizzo e chiave del servizio in .env.local, poi riapri la Regia.')))
    if (!raccolta.collegata) return ctx.mostra(accesso(ctx))
    if (raccolta.errore && !c) return ctx.mostra(vuoto('Raccolta non raggiungibile', h('p', {}, raccolta.errore), h('button', { type: 'button', onclick: () => ctx.aggiorna(true) }, 'Riprova')))
    if (!c && lista.length) return ctx.mostra(verifiche(lista))
    if (!c) return ctx.mostra(vuoto('Nessuna foto da rivedere', h('p', {}, 'Le nuove foto compaiono qui da sole.'), h('button', { type: 'button', onclick: () => ctx.aggiorna(true) }, 'Controlla adesso')))
    if (c.id !== scelto) { scelto = c.id; mostrata = 0 }

    const scena = h('div', { class: 'scena' }), immagine = h('img', { alt: '' }), pellicola = h('div', { class: 'pellicola' })
    const mostra = i => {
      mostrata = (i + c.foto.length) % c.foto.length
      immagine.src = `/api/contributi/${c.id}/foto/${c.foto[mostrata]}`
      immagine.alt = `Foto ${mostrata + 1} di ${c.foto.length}`
      ;[...pellicola.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === mostrata)))
      pellicola.children[mostrata]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      originale.href = immagine.src + '/originale'
    }
    const originale = h('a', { download: true }, 'Originale')
    if (c.foto.length) {
      pellicola.append(...c.foto.map((id, i) => h('button', { type: 'button', 'aria-label': 'Foto ' + (i + 1), onclick: () => mostra(i) }, h('img', { src: `/api/contributi/${c.id}/foto/${id}`, alt: '', loading: 'lazy' }))))
      immagine.onerror = () => avvisa('Foto non disponibile. Riprova tra poco.', { errore: true })
      scena.append(immagine, ...c.foto.length > 1 ? [h('div', { class: 'passi' }, pellicola)] : [])
    } else scena.append(h('p', { class: 'testo-lungo' }, c.descrizione ?? 'Segnalazione senza testo.'))

    const collegamenti = [c.foto.length && originale, c.vista && link('Nel gioco', GIOCO + 'gioca.html?view=' + c.vista + '&hud=0' + (c.a_piedi ? '&piedi' : '')), sicuro(c.fonte) && link('Fonte', c.fonte)].filter(Boolean)
    const luogo = h('div', { class: 'riquadro' }), scelta = scelte.get(c.id) ?? { edificio: c.edificio }
    scelte.set(c.id, scelta)
    const approva = h('button', { class: 'primario', type: 'button', onclick: () => valuta(c, 'approvato', scelta.edificio !== c.edificio ? scelta.edificio : undefined) }, c.senzaPosto ? 'Leggi i muri' : 'Approva')
    approva.disabled = c.senzaPosto && scelta.edificio === c.edificio
    ctx.mostra(h('div', { class: 'banco' }, scena, h('div', { class: 'lato' },
      h('section', { class: 'scheda' },
        h('h1', {}, c.luogo?.split(' · ' + c.edificio)[0] ?? TIPI[c.tipo] ?? 'Contributo'),
        h('div', { class: 'dati' }, c.solo_verifica && h('span', { class: 'occhio' }, 'Solo verifica'),
          ...[c.modo ? MODI[c.modo] : TIPI[c.tipo], c.foto.length && conta(c.foto.length, 'foto', 'foto'), giorno.format(new Date(c.creato_il)), c.credito].filter(Boolean).map(t => h('span', {}, t))),
        c.foto.length > 0 && c.descrizione && h('p', { class: 'descrizione' }, c.descrizione),
        c.nota && h('p', { class: 'errore' }, c.nota),
        raccolta.archivio && h('p', { class: 'errore' }, `L’archivio delle foto è pieno al ${raccolta.archivio}%.`),
        collegamenti.length > 0 && h('p', { class: 'collegamenti' }, ...collegamenti),
        c.solo_verifica ? h('button', { type: 'button', onclick: () => { verificaAperta = null; disegna() } }, 'Nascondi le foto di verifica') : c.foto.length > 0 && luogo,
        h('p', { class: 'tenue' }, c.codice + (lista.length > 1 ? ` · ${conta(lista.length - 1, 'altro in attesa', 'altri in attesa')}` : ''))),
      h('div', { class: 'azioni' }, h('button', { type: 'button', onclick: () => valuta(c, 'respinto') }, 'Respingi'), approva))))
    if (c.foto.length) mostra(Math.min(mostrata, c.foto.length - 1))
    if (c.foto.length && !c.solo_verifica) {
      const tela = h('canvas', { class: 'pianta', 'aria-label': 'Mappa: tocca il palazzo fotografato' })
      luogo.append(h('h3', {}, c.edificio ? 'Palazzo indicato. Tocca la mappa per correggerlo' : 'Se conosci il palazzo, toccalo'), tela)
      const questa = mappa = creaMappa(tela, { punto: c.vista ? [c.vista[0], c.vista[2]] : undefined, edificio: scelta.edificio, scegli: id => { scelta.edificio = id; questa.evidenzia({ edificio: id }); approva.disabled = false } })
    }
    tasto = tasti({ a: () => approva.click(), r: () => valuta(c, 'respinto'), ...c.foto.length > 1 ? { ArrowLeft: () => mostra(mostrata - 1), ArrowRight: () => mostra(mostrata + 1) } : {} })
  }
  disegna()
  return { aggiorna: disegna, tasto: e => tasto?.(e), chiudi: () => mappa?.chiudi() }
}
