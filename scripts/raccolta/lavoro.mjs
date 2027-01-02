// The received photos for whoever works on the game, usually an agent: what has been decided, what to look at, which front to do next.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { radice } from '../facciate/archivio.mjs'
import { otticaScatto } from '../facciate/ottica.mjs'
import { fotoRiservate } from '../facciate/riservate.mjs'
import { catalogo, fotoEsclusa } from '../riferimenti.mjs'
import { misure, testo, titolo } from '../regia/app/fronte.js'
import { ASSENTE, edificioDi, scattoDi, VISTE, vedute } from './decisioni.mjs'
import { atlante, calcola } from './decidi.mjs'
import { esitoDi, leggiLetture, registra, resoconto, riserva, scriviLetture } from './letture.mjs'
import { completaPosizioni } from './posizioni.mjs'

const esegui = promisify(execFile), PROGETTO = 'epttyqtylxahxhyhyhxu', BUCKET = 'cosenza3d-foto', WRANGLER = 'wrangler@4.177.0'
const cartella = join(radice, '.cache/raccolta'), APPUNTI = new URL('revisioni.json', import.meta.url), LETTURE = new URL('letture.json', import.meta.url)
const leggiAppunti = () => JSON.parse(readFileSync(APPUNTI, 'utf8'))
const IRRISOLTO = '?'
/** Score interval for the contact sheets. */
const DUBBIO = { da: .3, a: .9 }

// The shots kept for verification are not in the list of the service: they are only for whoever compares the finished work with them.
const INTERROGAZIONE = `select public.scatti_da_decidere() as scatti,
  coalesce((select jsonb_agg(jsonb_build_object('foto', f.id, 'ordine', f.ordine, 'contributo', c.id, 'codice', c.codice, 'stato', c.stato, 'chiave', f.chiave_revisione,
    'ruolo', f.ruolo, 'solo_verifica', c.solo_verifica, 'consenso', f.consenso, 'istante', f.istante,
    'larghezza', f.larghezza, 'altezza', f.altezza, 'latitudine', f.latitudine, 'longitudine', f.longitudine, 'gps_precisione', f.gps_precisione,
    'direzione', f.direzione, 'nord', f.nord, 'inclinazione', f.inclinazione, 'viste', '[]'::jsonb) order by c.creato_il, f.ordine)
    from public.foto f join public.contributi c on c.id = f.contributo
    where c.stato = 'approvato' and (c.solo_verifica or f.ruolo = 'verifica') and f.caricata_il is not null), '[]') as riservati`

/** The working shots and the ones kept for verification, with the positions that their series can tell. */
async function leggiScatti() {
  let dati
  // For trials without the service: a file with the same lists.
  if (process.env.RACCOLTA_SCATTI) dati = JSON.parse(readFileSync(process.env.RACCOLTA_SCATTI, 'utf8'))
  else {
    const { stdout } = await esegui('supabase', ['db', 'query', '--remote=' + PROGETTO, '--read-only', '--output-format', 'json', INTERROGAZIONE], { maxBuffer: 1 << 28 })
    ;[dati] = JSON.parse(stdout).rows
  }
  const diVerifica = new Set(dati.riservati.map(s => s.foto))
  return {
    lavoro: completaPosizioni(dati.scatti),
    riservati: completaPosizioni([...dati.scatti, ...dati.riservati]).filter(s => diVerifica.has(s.foto)).map(s => ({ ...s, riserva: riserva(s) })),
  }
}

/** The review copies, a few at a time. They are private: whoever asks for them deletes them when done. */
async function scarica(scatti, dove, nome = s => s.foto) {
  mkdirSync(dove, { recursive: true, mode: 0o700 })
  const coda = scatti.filter(s => !existsSync(join(dove, nome(s) + '.jpg')))
  const prendi = async s => {
    // An interrupted download leaves an empty file behind.
    const file = join(dove, nome(s) + '.jpg'), parziale = file + '.parziale'
    await esegui('npx', [WRANGLER, 'r2', 'object', 'get', `${BUCKET}/${s.chiave}`, '--file', parziale, '--jurisdiction', 'eu', '--remote'], { env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } })
    renameSync(parziale, file)
  }
  // The first one goes alone: when the login is to be renewed, several at once would take it from each other.
  if (coda.length) await prendi(coda.pop())
  await Promise.all(Array.from({ length: 8 }, async () => { for (let s; (s = coda.pop());) await prendi(s) }))
}

/** Prioritize uncertain buildings without existing notes or an explicit decision in Regia. */
export function dubbi(scatti, esiti, { appunti = {}, tutti = false } = {}) {
  return scatti.flatMap(s => {
    const visti = new Set(s.viste.filter(v => v.origine === 'persona').map(v => v.soggetto))
    if (!tutti) for (const soggetto of Object.keys(appunti[s.codice]?.[s.ordine] ?? {})) visti.add(soggetto)
    const domande = (esiti.get(s.foto)?.palazzi ?? []).filter(b => b.p >= DUBBIO.da && (tutti || b.p < DUBBIO.a) && !visti.has('edificio-' + b.sagoma))
      .map((b, i) => ({ lettera: String.fromCharCode(65 + i), soggetto: 'edificio-' + b.sagoma, p: b.p, vista: b.vista, contorni: esiti.get(s.foto).contorni[b.sagoma] ?? [] }))
    return domande.length ? [{ s, nome: `${s.codice}/${s.ordine}`, domande }] : []
  })
}

/** Answers by letter become answers by subject: `si` takes the proposed view, `no` says that the building is not there, `?` that nobody could tell. Empty ones are still to be answered. */
export function unisciRisposte(appunti, risposte, domande) {
  const nuove = structuredClone(appunti)
  for (const [nome, lettere] of Object.entries(risposte)) for (const [lettera, risposta] of Object.entries(lettere)) {
    const domanda = domande[nome]?.find(d => d.lettera === lettera), [codice, ordine] = nome.split('/')
    if (!domanda) throw Error(`Risposta senza domanda: ${nome} ${lettera}`)
    if (!risposta) continue
    const vista = { si: domanda.vista, no: ASSENTE }[risposta] ?? risposta
    if (![...VISTE, ASSENTE, IRRISOLTO].includes(vista)) throw Error(`Risposta sconosciuta: ${nome} ${lettera} ${risposta}`)
    ;((nuove[codice] ??= {})[ordine] ??= {})[domanda.soggetto] = vista
  }
  return nuove
}
/** One line for each photo, in a fixed order: the history of the file shows what changed. */
export const scriviAppunti = appunti => '{\n' + Object.keys(appunti).sort().map(codice => `  ${JSON.stringify(codice)}: {\n` +
  Object.keys(appunti[codice]).sort((a, b) => a - b).map(n => `    "${n}": ${JSON.stringify(appunti[codice][n])}`).join(',\n') + '\n  }').join(',\n') + '\n}\n'

/** Check local observations against the atlas. */
export function controllaAppunti(appunti, noti) {
  for (const [codice, scatti] of Object.entries(appunti)) {
    if (!/^C3D-[0-9A-F]{8}$/.test(codice)) throw Error('Codice non valido: ' + codice)
    for (const [ordine, soggetti] of Object.entries(scatti)) for (const [soggetto, vista] of Object.entries(soggetti)) {
      if (!/^[1-9]\d?$/.test(ordine) || ![...VISTE, ASSENTE, IRRISOLTO].includes(vista) || !noti.has(soggetto)) throw Error(`Risposta non valida: ${codice} ${ordine} ${soggetto} ${vista}`)
    }
  }
  return appunti
}

export function fotoDelFronte(scatti, leggi = file => readFileSync(join(radice, file))) {
  return scatti.map(s => {
    const file = '.cache/raccolta/fronte/' + s.foto + '.jpg'
    const sha256 = createHash('sha256').update(leggi(file)).digest('hex')
    return { id: s.foto, file, sha256, size: [s.larghezza, s.altezza], ottica: otticaScatto(s, s.contributo) }
  })
}

async function escludiCopie(foto) {
  const { digests } = fotoRiservate(radice, catalogo().flatMap(z => z.foto))
  const stato = join(radice, '.cache/regia/stato.json'), archivio = join(radice, '.cache/regia/impronte-foto.json')
  if (existsSync(stato)) for (const sha of JSON.parse(readFileSync(stato, 'utf8')).riservate ?? []) digests.add(sha)
  for (const f of foto) {
    if (digests.has(f.sha256)) f.riservata = true
    if (f.riservata || fotoEsclusa(f.sha256)) f.esclusaStime = true
  }
  if (!existsSync(archivio)) return
  const { filtraInvio } = await import('../regia/doppioni.mjs')
  const copie = foto.map(f => ({ ...f, ruolo: 'rilievo', file: join(radice, f.file) }))
  await filtraInvio(copie, { id: 'fronte', foto }, archivio, { soloLettura: true })
  for (const [i, f] of copie.entries()) {
    if (f.riservata) foto[i].riservata = true
    if (f.esclusaStime) foto[i].esclusaStime = true
  }
}

/** The public data of the game. The readings of the walls are there only after the first one is published. */
const dati = (nome, vuoto) => { const file = join(radice, 'public/data', nome + '.json'); return vuoto && !existsSync(file) ? vuoto : JSON.parse(readFileSync(file, 'utf8')) }

async function fronti(scatti, esiti) {
  const [{ pronti }, { statoMuri }, { citta, muroDi }, { indiceVie }] = await Promise.all([import('../regia/pronti.mjs'), import('../serie/generici.mjs'), import('../facciate/citta.mjs'), import('../regia/vie.mjs')])
  const letture = leggiLetture(), { famiglia, generico, fatto } = await statoMuri(dati('prospetti', {}))
  const lista = pronti({
    scatti: scatti.map(s => ({ contributo: s.contributo, codice: s.codice, foto: s.foto, ordine: s.ordine, palazzi: vedute(esiti.get(s.foto)?.palazzi, s.viste) })),
    edifici: citta().edifici, muroDi, trovaVia: indiceVie(dati('vie')), lettura: (codice, ordine, muro) => esitoDi(letture, codice, ordine, muro),
    generico: (id, lato) => ['generico', 'capannone'].includes(famiglia(id, lato)), fatto,
  })
  return { lista, generico }
}

/** The photos nobody has read yet, one sheet every four, and the file for the answers. */
async function preparaLettura(scatti, dove, riservati) {
  const [{ catture, daChiedere, fogli }, { statoMuri }] = await Promise.all([import('./fogli.mjs'), import('../serie/generici.mjs')])
  const esiti = await calcola(scatti), muri = await statoMuri(dati('prospetti', {})), nome = s => `${s.codice}-${String(s.ordine).padStart(2, '0')}`
  await scarica(scatti, dove, nome)
  const voci = scatti.map(s => ({ nome: `${s.codice}/${s.ordine}`, file: nome(s), immagine: join(dove, nome(s) + '.jpg'), gioco: join(dove, 'gioco', nome(s) + '.jpg'), scatto: scattoDi(s), riserva: s.riserva ?? null, ...daChiedere(scattoDi(s), esiti.get(s.foto)) }))
  await catture(voci, process.env.DIST ?? join(radice, 'dist'), join(dove, 'gioco'))
  for (const [i, foglio] of (await fogli(voci, muri.descrivi)).entries()) writeFileSync(join(dove, `foglio-${String(i + 1).padStart(2, '0')}.jpg`), foglio, { mode: 0o600 })
  writeFileSync(join(dove, 'domande.json'), JSON.stringify(Object.fromEntries(voci.map(v => [v.nome, { lettere: Object.fromEntries(v.muri.map(m => [m.lettera, m.chiave])), riserva: v.riserva, attorno: v.attorno }])), null, 1))
  writeFileSync(join(dove, 'risposte.json'), '{\n' + voci.map(v => `  "${v.nome}": ${JSON.stringify({ ...v.muri.length ? Object.fromEntries(v.muri.map(m => [m.lettera, ''])) : { foto: '' }, altro: [] })}`).join(',\n') + '\n}\n')
  console.log(`${voci.length} foto${riservati ? ' di verifica' : ''} in ${Math.ceil(voci.length / 4)} fogli in ${dove}. Rispondi a ogni lettera in risposte.json, poi npm run raccolta -- salva. Guida: docs/raccolta.md, «Leggere tutto da ogni foto».`)
}

async function salvaLettura(dove) {
  const [{ citta, muroDi }, { statoMuri }, { unisciProspetti }] = await Promise.all([import('../facciate/citta.mjs'), import('../serie/generici.mjs'), import('../regia/pubblica.mjs')])
  const leggi = nome => JSON.parse(readFileSync(join(dove, nome + '.json'), 'utf8')), domande = leggi('domande'), perId = new Map(citta().edifici.map(b => [b.id, b])), prospetti = dati('prospetti', {})
  const nota = chiave => { const [id, lato] = chiave.split('/'); return (prospetti[id] ?? prospetti[id.split(':')[0]])?.[lato] }
  const { letture, muri } = registra({ letture: leggiLetture(), domande, risposte: leggi('risposte'), famiglia: (await statoMuri(prospetti)).famiglia, muroDi: (sagoma, lato) => muroDi(perId.get(sagoma), lato), esiste: (sagoma, lato) => !!perId.get(sagoma)?.ring[lato], nota })
  writeFileSync(LETTURE, scriviLetture(letture))
  if (muri.length) writeFileSync(join(radice, 'public/data/prospetti.json'), JSON.stringify(unisciProspetti(prospetti, muri), null, 1) + '\n')
  rmSync(dove, { recursive: true })
  const private_ = Object.values(domande).filter(d => d.riserva === 'sempre').length
  console.log(`${muri.length} muri letti in public/data/prospetti.json, le altre risposte in scripts/raccolta/letture.json. Le foto sono cancellate.` +
    (private_ ? ` Di ${private_} scatti riservati al confronto privato resta scritto solo che sono stati confrontati.` : ''))
}

const USO = `npm run raccolta                         che cosa è arrivato, che cosa resta in dubbio, il prossimo fronte
npm run raccolta -- pronti                tutti i fronti su cui lavorare, dal più utile
npm run raccolta -- pronti <n>            scarica le foto del fronte n in .cache/raccolta/fronte
npm run raccolta -- pronti <n> --aperture misura le aperture dei muri con almeno due viste
npm run raccolta -- serie <codice>        scarica le foto di una serie in .cache/raccolta/<codice>, con il numero dello scatto
npm run raccolta -- rivedi [--tutti]      prepara i provini dei casi dubbi in .cache/raccolta/rivedi
npm run raccolta -- leggi [codici|tutte]  prepara i fogli foto e gioco delle foto che nessuno ha ancora letto, in .cache/raccolta/leggi
npm run raccolta -- verifica [codici]     lo stesso con gli scatti tenuti da parte, a lavoro finito
                                          con <codice>/<numero> i due comandi rileggono un solo scatto
npm run raccolta -- manca                 che cosa mostrano le foto lette e il gioco non ha ancora, via per via
npm run raccolta -- giro [quanti]         sceglie da solo i posti dove manca di più e prepara tutto per lavorarci, in .cache/raccolta/giro
npm run raccolta -- giro prova <cartella> costruisce il posto con le modifiche, affianca foto, prima e dopo e controlla alberi e aperture
npm run raccolta -- giro chiudi <cartella> scrive gli esiti del lavoro in letture.json e cancella le foto
npm run raccolta -- salva                 registra le risposte di leggi e gli appunti di rivedi, e cancella le foto`

async function principale([comando = 'stato', opzione, misura, ...altri]) {
  const rivedi = join(cartella, 'rivedi'), lettura = join(cartella, 'leggi'), leggi = nome => JSON.parse(readFileSync(join(rivedi, nome + '.json'), 'utf8'))
  if (!['stato', 'pronti', 'serie', 'rivedi', 'leggi', 'verifica', 'manca', 'giro', 'salva'].includes(comando)) return console.log(USO)
  if (comando === 'giro' && ['prova', 'chiudi'].includes(opzione)) {
    const { chiudiLavoro, provaLavoro } = await import('./giro.mjs')
    if (!misura || !existsSync(join(misura, 'lavoro.json'))) throw Error('Indica la cartella del lavoro preparata da npm run raccolta -- giro')
    if (opzione === 'prova') { if ((await provaLavoro(resolve(misura))).persi.length) process.exitCode = 1; return }
    const letture = leggiLetture(), { titolo, conto } = chiudiLavoro(misura, letture)
    writeFileSync(LETTURE, scriviLetture(letture))
    rmSync(misura, { recursive: true })
    return console.log(`${titolo}: ${Object.entries(conto).map(([k, n]) => `${n} ${k}`).join(', ')}. Le foto sono cancellate.`)
  }
  if (comando === 'salva') {
    // A folder without the file of the answers is left from a preparation that broke: the photos in it are used again.
    const fatte = existsSync(join(lettura, 'risposte.json'))
    if (fatte) await salvaLettura(lettura)
    if (fatte && !existsSync(rivedi)) return
    const nuove = controllaAppunti(unisciRisposte({}, leggi('risposte'), leggi('domande')), atlante().noti)
    const archivio = leggiAppunti()
    for (const [codice, scatti] of Object.entries(nuove)) for (const [ordine, soggetti] of Object.entries(scatti)) {
      const viste = (archivio[codice] ??= {})
      viste[ordine] = { ...viste[ordine], ...soggetti }
    }
    writeFileSync(APPUNTI, scriviAppunti(archivio))
    rmSync(rivedi, { recursive: true })
    return console.log('Appunti archiviati in scripts/raccolta/revisioni.json.')
  }
  const { lavoro, riservati } = await leggiScatti(), registro = leggiLetture()
  // Once compared, a shot whose author shared it is worth as much as the others.
  const scatti = comando === 'verifica' ? riservati : ['manca', 'giro', 'pronti', 'stato'].includes(comando) ? [...lavoro, ...riservati.filter(s => s.riserva === 'dopo' && registro[s.codice]?.[s.ordine])] : lavoro
  if (comando === 'leggi' || comando === 'verifica') {
    if (existsSync(join(lettura, 'risposte.json'))) throw Error(`In ${lettura} ci sono già fogli da finire: rispondi e poi npm run raccolta -- salva, oppure cancella la cartella.`)
    const usate = new Set(dati('contributi-usati').map(u => u.codice)), codici = [opzione, misura, ...altri].filter(c => c && c !== 'tutte')
    const { daLeggere } = resoconto(scatti, registro), serie = [...Map.groupBy(daLeggere, s => s.codice)].sort(([, a], [, b]) => b.length - a.length)
    const scelte = codici.length ? codici : opzione === 'tutte' ? serie.map(([c]) => c) : comando === 'verifica' ? serie.map(([c]) => c).filter(c => usate.has(c)) : serie.slice(0, 1).map(([c]) => c)
    // A single shot, `<codice>/<numero>`, can be read again.
    const sue = scatti.filter(s => scelte.includes(`${s.codice}/${s.ordine}`) || scelte.includes(s.codice) && daLeggere.includes(s))
    return sue.length ? preparaLettura(sue, lettura, comando === 'verifica') : console.log('Nessuna foto da leggere.')
  }
  if (comando === 'giro') {
    const { preparaGiro } = await import('./giro.mjs')
    return preparaGiro({ aperte: resoconto(scatti, registro).aperte, scatti, scarica, dove: join(cartella, 'giro'), quanti: Number(opzione ?? 3) })
  }
  if (comando === 'manca') {
    const [{ citta, muroDi }, { indiceVie }] = await Promise.all([import('../facciate/citta.mjs'), import('../regia/vie.mjs')]), perId = new Map(citta().edifici.map(b => [b.id, b])), trova = indiceVie(dati('vie'))
    const via = ({ muro, codice, ordine }) => {
      const [id, lato] = muro?.split('/') ?? [], m = perId.has(id) && muroDi(perId.get(id), +lato), s = scatti.find(s => s.codice === codice && s.ordine === ordine), p = m ? [(m.da[0] + m.a[0]) / 2, (m.da[1] + m.a[1]) / 2] : s && Object.values(scattoDi(s).posizione ?? {})
      return p?.length && trova(p)?.nome || 'Strada senza nome'
    }
    const aperte = Map.groupBy(resoconto(scatti, registro).aperte, via)
    return console.log([...aperte].sort(([, a], [, b]) => b.length - a.length).map(([nome, voci]) => `${nome} · ${voci.length}\n` + voci.map(v => `- ${v.muro ?? 'attorno'}: ${v.nota} (${v.codice}/${v.ordine})`).join('\n')).join('\n\n') || 'Le foto lette non mostrano altro.')
  }
  if (comando === 'serie') {
    const sue = scatti.filter(s => s.codice === opzione), dove = join(cartella, String(opzione))
    if (!sue.length) throw Error('Serie sconosciuta: ' + opzione)
    await scarica(sue, dove, s => String(s.ordine).padStart(2, '0'))
    return console.log(`${sue.length} foto in ${dove}. Sono private: cancellale a lavoro finito.`)
  }
  const esiti = await calcola(scatti)
  const incerti = comando === 'pronti' ? [] : dubbi(opzione === '--tutti' ? scatti : scatti.filter(s => !registro[s.codice]?.[s.ordine]), esiti, { appunti: leggiAppunti(), tutti: opzione === '--tutti' })
  if (comando === 'rivedi') {
    if (!incerti.length) return console.log('Nessun caso dubbio.')
    const [{ provini }, { citta }, { azimutVero, lente }] = await Promise.all([import('./provini.mjs'), import('../facciate/citta.mjs'), import('../serie/inquadrati.mjs')]), { edifici } = citta()
    const intorno = ({ s, domande }) => {
      const scatto = scattoDi(s), { x, z } = scatto.posizione, lettere = new Map(domande.map(d => [edificioDi(d.soggetto), d.lettera])), [w, h] = scatto.size
      return { posizione: [x, z], azimut: azimutVero(scatto), fov: 2 * Math.atan(Math.tan(lente(scatto.size, scatto.focale35).fov * Math.PI / 360) * w / h) * 180 / Math.PI, precisione: scatto.precisione ?? 15,
        case: edifici.filter(b => b.ring.some(p => Math.hypot(p[0] - x, p[1] - z) < 130)).map(b => ({ ring: b.ring, lettera: lettere.get(b.id) })) }
    }
    await scarica(incerti.map(v => v.s), rivedi)
    for (const [i, foglio] of (await provini(incerti.map(v => ({ ...v, intorno: intorno(v), immagine: join(rivedi, v.s.foto + '.jpg') })))).entries()) writeFileSync(join(rivedi, `foglio-${String(i + 1).padStart(2, '0')}.jpg`), foglio, { mode: 0o600 })
    writeFileSync(join(rivedi, 'domande.json'), JSON.stringify(Object.fromEntries(incerti.map(v => [v.nome, v.domande.map(({ contorni, ...d }) => d)]))))
    writeFileSync(join(rivedi, 'risposte.json'), '{\n' + incerti.map(v => `  "${v.nome}": ${JSON.stringify(Object.fromEntries(v.domande.map(d => [d.lettera, ''])))}`).join(',\n') + '\n}\n')
    return console.log(`${incerti.length} foto da guardare nei fogli di ${rivedi}. Scrivi in risposte.json accanto a ogni lettera «si», «no», la vista giusta (frontale, scorcio, dettaglio, alto) oppure «?» se non si capisce, poi npm run raccolta -- salva.`)
  }
  const { lista, generico } = await fronti(scatti, esiti)
  if (comando === 'pronti' && opzione) {
    const f = lista[opzione - 1], dove = join(cartella, 'fronte')
    if (!f) throw Error('Fronte sconosciuto: ' + opzione)
    const sue = new Set(f.muri.flatMap(m => m.foto.map(v => v.foto)))
    const selezionate = scatti.filter(s => sue.has(s.foto))
    await scarica(selezionate, dove)
    f.foto = fotoDelFronte(selezionate)
    await escludiCopie(f.foto)
    writeFileSync(join(dove, 'fronte.json'), JSON.stringify(f, null, 1), { mode: 0o600 })
    if (misura === '--aperture') {
      const { misuraFronte } = await import('./aperture.mjs')
      const rapporto = await misuraFronte(f, selezionate, { generico })
      writeFileSync(join(dove, 'aperture.json'), JSON.stringify(rapporto, null, 1), { mode: 0o600 })
      const esito = (prove = []) => ['discordante', 'compatibile'].find(s => prove.some(p => p.stato === s)) ?? 'insufficiente'
      console.table(rapporto.map(({ sagoma, lato, aperture, spigoli, serie, motivi }) => ({
        sagoma, lato, confermate: aperture.filter(a => a.correzione).length,
        profondità: aperture.filter(a => a.correzione && (a.profondita.stato === 'stimata' || a.balcone?.profondita.stato === 'stimata')).length,
        spigoli: esito(spigoli), serie: esito(serie), note: motivi.join(' · '),
      })))
    }
    return console.log(testo(f) + `\n${sue.size} foto in ${dove}, con il nome in fronte.json. Sono private: cancellale a lavoro finito.`)
  }
  if (comando === 'pronti') return console.log(lista.map((f, i) => `${i + 1}. ${testo(f)}`).join('\n') || 'Nessun fronte pronto.')
  const { daLeggere, aperte } = resoconto(scatti, registro), daConfrontare = resoconto(riservati, registro).daLeggere, attesa = [...Map.groupBy(scatti.filter(s => s.stato !== 'approvato'), s => s.codice)], mute = attesa.filter(([, sue]) => sue.every(s => !esiti.get(s.foto))).map(([codice]) => codice)
  console.log([`${lavoro.length} foto in ${new Set(lavoro.map(s => s.codice)).size} serie, ${attesa.length} non ancora accolte. Già decise: ${lavoro.filter(s => s.decisa_con).length}.`,
    mute.length && `Serie senza posizione, da guardare a mano: ${mute.join(', ')} (npm run raccolta -- serie <codice>).`,
    daLeggere.length ? `Foto che nessuno ha ancora letto: ${daLeggere.length} su ${lavoro.length} (npm run raccolta -- leggi).` : 'Tutte le foto sono state lette.',
    daConfrontare.length && `Scatti di verifica da confrontare a lavoro finito: ${daConfrontare.length} (npm run raccolta -- verifica).`,
    aperte.length && `Le foto lette mostrano ancora ${aperte.length} cose che il gioco non ha (npm run raccolta -- manca).`,
    `Foto con un palazzo in dubbio: ${incerti.length}${incerti.length ? ' (npm run raccolta -- rivedi)' : ''}.`,
    lista.length ? `Prossimo fronte: ${titolo(lista[0])} · ${misure(lista[0])}. In tutto ${lista.length} (npm run raccolta -- pronti).` : 'Nessun fronte pronto.'].filter(Boolean).join('\n'))
}
if (process.argv[1] && import.meta.filename === process.argv[1]) principale(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1 })
