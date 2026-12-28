import { spawn } from 'node:child_process'
import { randomInt, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { copyFile, mkdir, readFile, readdir, realpath, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { city, contains } from '../src/areas.ts'
import { catalogo } from './riferimenti.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const manifesto = resolve(root, 'docs/verifica-fronti/fronti.json')
const fasi = ['ricerca', 'posa', 'correzione', 'materiali', 'elementiSpeciali', 'collaudo']
const cronometri = ['umano', 'agente', 'trascorso']
const metodi = ['manuale', 'assistito']
const versioni = [1, 2]
const lettere = ['A', 'B']
const conteggi = ['correzioni', 'apertureMancanti', 'apertureErrate']
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const sha = /^[a-f0-9]{64}$/
const json = async file => JSON.parse(await readFile(file, 'utf8'))
const salva = (file, value) => writeFile(file, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' })
const campi = (nomi, value) => Object.fromEntries(nomi.map(nome => [nome, value]))
const mappa = (items, campo = 'id') => new Map(items.map(item => [item[campo], item]))

function verifica(ok, message) {
  if (!ok) throw new Error(message)
}

export function validaFronti(fronti, foto, usate = []) {
  verifica(Array.isArray(fronti) && fronti.length >= 2, 'Servono almeno due fronti con foto di lavoro e di controllo')
  const perId = mappa(foto)
  const ids = new Set()
  const lavoroIds = new Set(usate.map(p => p.id))
  const lavoroDigest = new Set(usate.map(p => p.sha256))
  const controlli = new Map()
  for (const { id, nome, vista, lavoro, controllo } of fronti) {
    verifica(typeof id === 'string' && slug.test(id) && !ids.has(id), 'ID fronte non valido o duplicato: ' + id)
    ids.add(id)
    verifica(typeof nome === 'string' && nome.trim() && !/[\r\n]/.test(nome), id + ' / nome non valido')
    verifica(Array.isArray(vista) && vista.length === 5 && vista.every(Number.isFinite)
      && contains(city, vista[0], vista[2]) && vista[1] >= 180 && vista[1] <= 550
      && vista[3] >= 0 && vista[3] < 360 && Math.abs(vista[4]) <= 90, id + ' / vista non valida')
    for (const [uso, elenco] of Object.entries({ lavoro, controllo })) {
      verifica(Array.isArray(elenco) && elenco.length > 0 && new Set(elenco).size === elenco.length,
        id + ' / foto di ' + uso + ' mancanti o duplicate')
      for (const ref of elenco) {
        const p = perId.get(ref)
        verifica(p && sha.test(p.sha256), id + ' / foto sconosciuta o senza digest: ' + ref)
        if (uso === 'lavoro') {
          lavoroIds.add(ref)
          lavoroDigest.add(p.sha256)
        } else {
          verifica(!p.storica, id + ' / foto di controllo storica: ' + ref)
          verifica(!controlli.has(p.sha256), id + ' / foto di controllo già riservata: ' + ref)
          controlli.set(p.sha256, ref)
        }
      }
    }
  }
  for (const [digest, id] of controlli) {
    verifica(!lavoroIds.has(id) && !lavoroDigest.has(digest), 'Foto di controllo già usata per lavorare: ' + id)
  }
  return perId
}

export function mescola(fronti, estrai = randomInt) {
  const partenza = estrai(2)
  const lati = fronti.map((_, i) => (partenza + i) % 2)
  for (let i = lati.length - 1; i > 0; i--) {
    const j = estrai(i + 1)
    const lato = lati[i]
    lati[i] = lati[j]
    lati[j] = lato
  }
  return fronti.map(({ id, vista }, i) => ({ id, vista, A: 1 + lati[i], B: 2 - lati[i] }))
}

function moduli(chiave) {
  const tempi = {
    prova: chiave.prova,
    strumenti: campi(cronometri, null),
    fronti: chiave.fronti.map(({ id }) => ({
      id,
      versioni: versioni.map(versione => ({
        versione, metodo: null, trascorso: null,
        fasi: Object.fromEntries(fasi.map(fase => [fase, campi(cronometri, null)])),
      })),
    })),
  }
  const giudizio = {
    prova: chiave.prova,
    revisore: null,
    fronti: chiave.fronti.map(({ id }) => ({
      id, preferenza: null,
      ...Object.fromEntries(lettere.map(lato => [lato, {
        approvato: null, ...campi(conteggi, null), scartiPx: null, note: null,
      }])),
    })),
  }
  return { tempi, giudizio }
}

function collegamenti(fronti, foto) {
  const lines = ['# Foto di controllo', '']
  for (const { id, nome, controllo } of fronti) {
    lines.push('## ' + nome, '', 'Catture [' + id + '-A](' + id + '-A.jpg) · [' + id + '-B](' + id + '-B.jpg)', '')
    for (const ref of controllo) {
      const p = foto.get(ref)
      lines.push('- [' + ref + '](<' + p.immagine + '>) · [fonte](<' + p.url + '>)')
    }
    lines.push('')
  }
  return lines.join('\n')
}

async function cattura(out, build, viste, ambiente) {
  const child = spawn(process.execPath, ['scripts/views.mjs', out, ...viste], {
    cwd: root,
    env: { ...process.env, ...ambiente, DIST: build },
    stdio: 'inherit',
  })
  const [code, signal] = await once(child, 'close')
  verifica(code === 0, 'Cattura interrotta (' + (signal ?? code) + ')')
}

export async function prepara(out, builds, fronti, foto, acquisisci = cattura) {
  const ambiente = {
    ORA: process.env.ORA || '09:00',
    GIORNO: process.env.GIORNO || '2026-04-22',
    PHONE: process.env.PHONE || '',
  }
  verifica(/^(?:0?[89]|1[0-7]):[0-5]\d$|^18:00$/.test(ambiente.ORA), 'ORA deve essere tra 08:00 e 18:00')
  const giorno = new Date(ambiente.GIORNO)
  verifica(Number.isFinite(giorno.getTime()) && giorno.toISOString().slice(0, 10) === ambiente.GIORNO, 'GIORNO non valido')
  verifica(['', '1', 'portrait'].includes(ambiente.PHONE), 'PHONE deve essere vuoto, 1 oppure portrait')

  await mkdir(out, { mode: 0o700 })
  try {
    const chiave = { prova: randomUUID(), builds, impostazioni: ambiente, fronti: mescola(fronti) }
    const { tempi, giudizio } = moduli(chiave)
    const revisione = resolve(out, 'revisione')
    const catture = resolve(out, '.catture')
    await mkdir(catture)
    for (const versione of versioni) {
      const viste = chiave.fronti.map(({ id, vista, A }) => id + '-' + (A === versione ? 'A' : 'B') + '=' + vista.join(','))
      await acquisisci(catture, builds[versione - 1], viste, ambiente)
    }
    await mkdir(revisione)
    const ora = new Date()
    for (const { id } of chiave.fronti) {
      for (const lato of lettere) {
        const nome = id + '-' + lato + '.jpg'
        const destinazione = resolve(revisione, nome)
        await copyFile(resolve(catture, nome), destinazione)
        await utimes(destinazione, ora, ora)
      }
    }
    await rm(catture, { recursive: true })
    await Promise.all([
      salva(resolve(out, 'chiave.json'), chiave),
      salva(resolve(out, 'tempi.json'), tempi),
      salva(resolve(revisione, 'giudizio.json'), giudizio),
      writeFile(resolve(revisione, 'controlli.md'), collegamenti(fronti, foto), { flag: 'wx' }),
    ])
  } catch (error) {
    await rm(out, { recursive: true, force: true })
    throw error
  }
}

const numero = value => Number.isFinite(value) && value >= 0
const intero = value => Number.isSafeInteger(value) && value >= 0
const presente = value => value !== null && value !== undefined

function misura(valori, valido = numero) {
  const registrati = valori.filter(presente)
  verifica(registrati.every(valido), 'Valore di misura non valido')
  return {
    totale: registrati.length ? registrati.reduce((a, b) => a + b, 0) : null,
    registrati: registrati.length,
    previsti: valori.length,
  }
}

function completo({ totale, registrati, previsti }) {
  return registrati === previsti ? totale : null
}

function scarti(lati) {
  const perGiudizio = lati.map(lato => lato?.scartiPx).filter(presente)
  verifica(perGiudizio.every(punti => Array.isArray(punti) && punti.every(numero)), 'Scarti in pixel non validi')
  const punti = perGiudizio.flat()
  return {
    mediaPx: punti.length ? punti.reduce((a, b) => a + b, 0) / punti.length : null,
    punti: punti.length,
    giudiziMisurati: perGiudizio.length,
    giudiziPrevisti: lati.length,
  }
}

function righe(lista, ids, campo) {
  verifica(Array.isArray(lista) && lista.every(riga => riga && ids.includes(riga[campo])), 'Riga non valida: ' + campo)
  const rows = mappa(lista, campo)
  verifica(rows.size === lista.length, 'Riga duplicata: ' + campo)
  return rows
}

function giudizioPassato(lati) {
  return lati.length && lati.every(lato => typeof lato?.approvato === 'boolean')
    ? lati.every(lato => lato.approvato) : null
}

function riepilogoVersioni(righeMetodo) {
  const tutteFasi = riga => fasi.map(fase => riga.tempo?.fasi?.[fase])
  const perFase = Object.fromEntries(fasi.map(fase => [fase,
    Object.fromEntries(cronometri.map(campo => [campo, misura(righeMetodo.map(riga => riga.tempo?.fasi?.[fase]?.[campo]))])),
  ]))
  const lavoro = Object.fromEntries(['umano', 'agente'].map(campo => [campo,
    misura(righeMetodo.map(riga => completo(misura(tutteFasi(riga).map(fase => fase?.[campo]))))),
  ]))
  const attivi = Object.values(lavoro).map(completo)
  const minuti = attivi.every(presente) ? attivi[0] + attivi[1] : null
  const approvazioni = misura(righeMetodo.map(({ lati }) => {
    const approvato = giudizioPassato(lati)
    return presente(approvato) ? Number(approvato) : null
  }), intero)
  const approvati = completo(approvazioni)
  const ore = minuti > 0 ? minuti / 60 : null
  const minutiPerFronte = righeMetodo.length > 0 && presente(minuti) ? minuti / righeMetodo.length : null
  const lati = righeMetodo.flatMap(riga => riga.lati)

  return {
    fronti: righeMetodo.length,
    approvazioni,
    minuti: {
      lavoro,
      trascorso: misura(righeMetodo.map(riga => riga.tempo?.trascorso)),
      perFase,
    },
    frontiApprovatiPerOraAttiva: ore && presente(approvati) ? approvati / ore : null,
    minutiAttiviPerFronte: minutiPerFronte,
    preferenze: misura(righeMetodo.flatMap(riga => riga.voti), intero),
    ...Object.fromEntries(conteggi.map(campo => [campo, misura(lati.map(lato => lato?.[campo]), intero)])),
    scarti: scarti(lati),
  }
}

export function riepilogo(chiave, tempi, giudizi) {
  verifica(chiave.prova === tempi.prova && giudizi.every(j => j.prova === chiave.prova), 'I file appartengono a prove diverse')
  const ids = chiave.fronti.map(({ id }) => id)
  const log = righe(tempi.fronti, ids, 'id')
  const revisori = new Set()
  const recensioni = giudizi.map(giudizio => {
    verifica(typeof giudizio.revisore === 'string' && giudizio.revisore.trim(), 'Indica chi ha compilato il giudizio')
    const revisore = giudizio.revisore.trim()
    verifica(!revisori.has(revisore), 'Giudizio duplicato: ' + revisore)
    revisori.add(revisore)
    return righe(giudizio.fronti, ids, 'id')
  })
  const coda = []
  let abbinati = true
  const casi = chiave.fronti.map(({ id, A, B }) => {
    verifica(versioni.includes(A) && versioni.includes(B) && A !== B, 'Chiave non valida: ' + id)
    const durate = righe(log.get(id)?.versioni ?? [], versioni, 'versione')
    const coppia = versioni.map(v => durate.get(v)?.metodo)
    if (!metodi.every(m => coppia.includes(m))) abbinati = false
    const opinioni = recensioni.map(revisione => revisione.get(id))
    const preferenze = opinioni.map(o => {
      const p = o?.preferenza
      verifica(!presente(p) || ['A', 'B', 'pari'].includes(p), 'Preferenza non valida: ' + id)
      return p === 'pari' || !presente(p) ? p ?? null : { A, B }[p]
    })
    for (const [lato, versione] of Object.entries({ A, B })) {
      const tempo = durate.get(versione)
      verifica(!presente(tempo?.metodo) || metodi.includes(tempo.metodo), 'Metodo non valido: ' + id)
      const lati = opinioni.map(o => o?.[lato])
      verifica(lati.every(j => !presente(j?.approvato) || typeof j.approvato === 'boolean'), 'Approvazione non valida: ' + id)
      coda.push({ versione, tempo, lati, voti: preferenze.map(v => presente(v) ? Number(v === versione) : null) })
    }
    return { id, preferenze, giudizi: opinioni.map((o, i) => ({ revisore: giudizi[i].revisore, [A]: o?.A ?? null, [B]: o?.B ?? null })) }
  })

  const strumenti = Object.fromEntries(cronometri.map(campo => [campo, completo(misura([tempi.strumenti?.[campo]]))]))
  const risultati = Object.fromEntries(metodi.map(metodo => [metodo, riepilogoVersioni(coda.filter(r => r.tempo?.metodo === metodo))]))
  const perVersione = Object.fromEntries(versioni.map(versione => [versione, riepilogoVersioni(coda.filter(r => r.versione === versione))]))
  const { manuale, assistito } = risultati
  const risparmio = abbinati && [manuale, assistito].every(r => presente(r.minutiAttiviPerFronte))
    ? manuale.minutiAttiviPerFronte - assistito.minutiAttiviPerFronte : null
  const costo = presente(strumenti.umano) && presente(strumenti.agente) ? strumenti.umano + strumenti.agente : null
  return {
    revisori: [...revisori],
    strumenti,
    versioniSenzaMetodo: coda.filter(r => !r.tempo?.metodo).length,
    perVersione,
    perMetodo: risultati,
    rapportoApprovatiPerOraAttiva: abbinati && manuale.frontiApprovatiPerOraAttiva > 0 && presente(assistito.frontiApprovatiPerOraAttiva)
      ? assistito.frontiApprovatiPerOraAttiva / manuale.frontiApprovatiPerOraAttiva : null,
    frontiPerRipagare: costo !== null && risparmio > 0 ? Math.ceil(costo / risparmio) : null,
    casi,
  }
}

async function fotoLavorate() {
  const cartella = resolve(root, 'docs/riferimenti/facciate')
  const file = (await readdir(cartella)).filter(nome => nome.endsWith('.json'))
  return (await Promise.all(file.map(nome => json(resolve(cartella, nome))))).flatMap(fronte => fronte.foto)
}

async function main([azione, ...args]) {
  if (azione === 'riepilogo' && args.length >= 1) {
    const [out, ...files] = args
    const [chiave, tempi, ...giudizi] = await Promise.all([
      json(resolve(out, 'chiave.json')), json(resolve(out, 'tempi.json')), ...files.map(json),
    ])
    console.log(JSON.stringify(riepilogo(chiave, tempi, giudizi), null, 2))
    return
  }
  if ((azione === 'controlla' && args.length <= 1) || (azione === 'prepara' && [3, 4].includes(args.length))) {
    const [out, prima, seconda, file] = azione === 'prepara' ? args : [null, null, null, args[0]]
    const fronti = await json(file ?? manifesto)
    const foto = validaFronti(fronti, catalogo().flatMap(zona => zona.foto), await fotoLavorate())
    if (out === null) {
      console.log(fronti.length + ' fronti con foto di lavoro e di controllo distinte')
      return
    }
    const cartella = resolve(out), cache = resolve(root, '.cache')
    verifica(cartella.startsWith(cache + sep), 'Scegli una nuova cartella dentro .cache/')
    await mkdir(cache, { recursive: true })
    verifica(await realpath(cache) === cache, 'Usa una .cache/ senza collegamenti simbolici')
    verifica(await realpath(dirname(cartella)) === dirname(cartella), 'Usa un percorso senza collegamenti simbolici')
    const builds = [resolve(prima), resolve(seconda)]
    for (const build of builds) {
      verifica((await stat(resolve(build, 'gioca.html')).catch(error => {
        if (error.code !== 'ENOENT') throw error
      }))?.isFile(), 'Build mancante: ' + build)
    }
    await prepara(cartella, builds, fronti, foto)
    console.log('Coppie anonime e scheda revisore in ' + resolve(cartella, 'revisione'))
    return
  }
  throw new Error('Uso: verifica-fronti.mjs controlla [fronti.json] | prepara <.cache/prova> <build-1> <build-2> [fronti.json] | riepilogo <.cache/prova> [giudizio.json ...]')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
