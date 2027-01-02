// The received photos for whoever works on the game, usually an agent: what has been decided, what to look at, which front to do next.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { radice } from '../facciate/archivio.mjs'
import { otticaScatto } from '../facciate/ottica.mjs'
import { fotoRiservate } from '../facciate/riservate.mjs'
import { catalogo, fotoEsclusa } from '../riferimenti.mjs'
import { misure, testo, titolo } from '../regia/app/fronte.js'
import { ASSENTE, edificioDi, scattoDi, VISTE, vedute } from './decisioni.mjs'
import { atlante, calcola } from './decidi.mjs'

const esegui = promisify(execFile), PROGETTO = 'epttyqtylxahxhyhyhxu', BUCKET = 'cosenza3d-foto', WRANGLER = 'wrangler@4.177.0'
const cartella = join(radice, '.cache/raccolta'), APPUNTI = new URL('revisioni.json', import.meta.url)
const leggiAppunti = () => JSON.parse(readFileSync(APPUNTI, 'utf8'))
const IRRISOLTO = '?'
/** Score interval for the contact sheets. */
const DUBBIO = { da: .3, a: .9 }

async function leggiScatti() {
  // For trials without the service: a file with the same list.
  if (process.env.RACCOLTA_SCATTI) return JSON.parse(readFileSync(process.env.RACCOLTA_SCATTI, 'utf8'))
  const { stdout } = await esegui('supabase', ['db', 'query', '--remote=' + PROGETTO, '--read-only', '--output-format', 'json', 'select public.scatti_da_decidere() as scatti'], { maxBuffer: 1 << 28 })
  return JSON.parse(stdout).rows[0].scatti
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

async function fronti(scatti, esiti) {
  const [{ pronti }, { destinazioniMuri }, { citta, muroDi }, { indiceVie }] = await Promise.all([import('../regia/pronti.mjs'), import('../serie/generici.mjs'), import('../facciate/citta.mjs'), import('../regia/vie.mjs')])
  // The readings of the walls are there only after the first one is published.
  const dati = (nome, vuoto) => { const file = join(radice, 'public/data', nome + '.json'); return vuoto && !existsSync(file) ? vuoto : JSON.parse(readFileSync(file, 'utf8')) }, prospetti = dati('prospetti', {}), usati = new Set(dati('contributi-usati').map(u => u.codice)), destinazione = await destinazioniMuri()
  const generico = (id, lato) => destinazione(id, lato).tipo === 'generico'
  const lista = pronti({
    scatti: scatti.map(s => ({ contributo: s.contributo, codice: s.codice, foto: s.foto, ordine: s.ordine, palazzi: vedute(esiti.get(s.foto)?.palazzi, s.viste) })),
    edifici: citta().edifici, muroDi, trovaVia: indiceVie(dati('vie')), usata: codice => usati.has(codice), generico,
    fatto: (id, lato) => destinazione(id, lato).tipo === 'dedicato' || (prospetti[id] ?? prospetti[id.split(':')[0]])?.[lato]?.floors != null,
  })
  return { lista, generico }
}

const USO = `npm run raccolta                         che cosa è arrivato, che cosa resta in dubbio, il prossimo fronte
npm run raccolta -- pronti                tutti i fronti su cui lavorare, dal più utile
npm run raccolta -- pronti <n>            scarica le foto del fronte n in .cache/raccolta/fronte
npm run raccolta -- pronti <n> --aperture misura le aperture dei muri con almeno due viste
npm run raccolta -- serie <codice>        scarica le foto di una serie in .cache/raccolta/<codice>, con il numero dello scatto
npm run raccolta -- rivedi [--tutti]      prepara i provini dei casi dubbi in .cache/raccolta/rivedi
npm run raccolta -- salva                 registra gli appunti in scripts/raccolta/revisioni.json e cancella i provini`

async function principale([comando = 'stato', opzione, misura]) {
  const rivedi = join(cartella, 'rivedi'), leggi = nome => JSON.parse(readFileSync(join(rivedi, nome + '.json'), 'utf8'))
  if (!['stato', 'pronti', 'serie', 'rivedi', 'salva'].includes(comando)) return console.log(USO)
  if (comando === 'salva') {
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
  const scatti = await leggiScatti()
  if (comando === 'serie') {
    const sue = scatti.filter(s => s.codice === opzione), dove = join(cartella, String(opzione))
    if (!sue.length) throw Error('Serie sconosciuta: ' + opzione)
    await scarica(sue, dove, s => String(s.ordine).padStart(2, '0'))
    return console.log(`${sue.length} foto in ${dove}. Sono private: cancellale a lavoro finito.`)
  }
  const esiti = await calcola(scatti)
  const incerti = comando === 'pronti' ? [] : dubbi(scatti, esiti, { appunti: leggiAppunti(), tutti: opzione === '--tutti' })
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
  const aperte = [...Map.groupBy(scatti.filter(s => s.stato !== 'approvato'), s => s.codice)], mute = aperte.filter(([, sue]) => sue.every(s => !esiti.get(s.foto))).map(([codice]) => codice)
  console.log([`${scatti.length} foto in ${new Set(scatti.map(s => s.codice)).size} serie, ${aperte.length} non ancora accolte. Già decise: ${scatti.filter(s => s.decisa_con).length}.`,
    mute.length && `Serie senza posizione, da guardare a mano: ${mute.join(', ')} (npm run raccolta -- serie <codice>).`,
    `Foto con un palazzo in dubbio: ${incerti.length}${incerti.length ? ' (npm run raccolta -- rivedi)' : ''}.`,
    lista.length ? `Prossimo fronte: ${titolo(lista[0])} · ${misure(lista[0])}. In tutto ${lista.length} (npm run raccolta -- pronti).` : 'Nessun fronte pronto.'].filter(Boolean).join('\n'))
}
if (process.argv[1] && import.meta.filename === process.argv[1]) principale(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1 })
