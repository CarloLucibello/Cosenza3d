// One automatic round on what the received photos show and the game misses: which jobs to do, everything each of them needs, the check of the result
// and the register. Nobody chooses anything by hand. Guide: docs/raccolta.md, «Un giro automatico».
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { radice } from '../facciate/archivio.mjs'

/** How much a missing thing shows: a building that is not there counts more than any sign. */
const PESO = { volumi: 6, muro: 4, suolo: 3, tetti: 3, verde: 2, arredo: 1, insegne: 1, luci: 1 }
/** A job holds what one place needs, in metres, and stays small enough to be looked at while the others go on. */
export const LAVORO = { raggio: 45, cose: 10, minimo: 6, distanti: 160 }
const dist = ([a, b], [c, d]) => Math.hypot(a - c, b - d)
const peso = cosa => PESO[cosa.genere] * Math.min(2, 1 + (cosa.voci.length - 1) / 4)
const centro = punti => [0, 1].map(i => punti.reduce((s, p) => s + p[i], 0) / punti.length)

/**
 * The jobs, the most visible first. `aperte` are the notes of `resoconto` with their `punto`. The same note on several photos is one thing.
 * A place where only small things are missing is not worth a job: it waits until something larger is missing there.
 */
export function lavori(aperte) {
  const cose = []
  for (const voce of aperte) {
    const gia = cose.find(c => c.nota === voce.nota && c.muro === voce.muro && dist(c.punto, voce.punto) < LAVORO.raggio * 2)
    if (gia) gia.voci.push(voce)
    else cose.push({ nota: voce.nota, muro: voce.muro, genere: voce.muro ? 'muro' : voce.nota.split(':')[0], punto: voce.punto, voci: [voce] })
  }
  const gruppi = []
  for (const cosa of cose.sort((a, b) => peso(b) - peso(a) || a.nota.localeCompare(b.nota))) {
    const vicino = gruppi.filter(g => g.cose.length < LAVORO.cose && dist(g.centro, cosa.punto) < LAVORO.raggio).sort((a, b) => dist(a.centro, cosa.punto) - dist(b.centro, cosa.punto))[0]
    if (!vicino) { gruppi.push({ centro: cosa.punto, cose: [cosa] }); continue }
    vicino.cose.push(cosa)
    vicino.centro = centro(vicino.cose.map(c => c.punto))
  }
  return gruppi.map(g => ({ ...g, valore: +g.cose.reduce((s, c) => s + peso(c), 0).toFixed(1) })).filter(g => g.valore >= LAVORO.minimo).sort((a, b) => b.valore - a.valore)
}

/** The first `quanti` jobs that can go on side by side: two in the same street would change the same files. */
export function insieme(lista, quanti) {
  const scelti = []
  for (const l of lista) if (scelti.length < quanti && scelti.every(s => dist(s.centro, l.centro) > LAVORO.distanti)) scelti.push(l)
  return scelti
}

/** Trees of `prima` without one of `dopo` within `entro` metres: a wall, a kerb or a slab has probably taken them away. */
export const alberiPersi = (prima, dopo, entro = 1.2) => prima.filter(a => !dopo.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < entro))

const aperture = lato => [lato?.ground ?? '', ...lato?.rows ?? []].join('').replace(/[^A-Za-z]/g, '').length
/** Walls read from photos that now have fewer openings: nearly always a mistake. */
export function muriSvuotati(prima, dopo) {
  return Object.entries(prima).flatMap(([id, lati]) => Object.entries(lati).flatMap(([lato, p]) => {
    const [a, b] = [p, dopo[id]?.[lato]].map(aperture)
    return dopo[id]?.[lato] && b < a ? [`${id}/${lato}: da ${a} a ${b} aperture`] : []
  }))
}

export const ESITI = { fatto: 'letto', gia: 'concorda', temporanea: 'concorda', sbagliata: 'assente', aperta: null }
/** Closes in the register the things of a job by its answers, `{ "1": "fatto", "2": "aperta: why" }`. Changes `letture`. */
export function chiudi(letture, cose, esiti) {
  const conto = {}
  for (const [i, { voci }] of cose.entries()) {
    const [esito, ...motivo] = (esiti[i + 1] ?? '').split(':')
    if (!(esito in ESITI)) throw Error(`Cosa ${i + 1}: scrivi ${Object.keys(ESITI).join(', ')}`)
    if (esito !== 'fatto' && !motivo.join(':').trim()) throw Error(`Cosa ${i + 1}: scrivi il motivo dopo «${esito}:»`)
    conto[esito] = (conto[esito] ?? 0) + 1
    if (esito === 'aperta') continue
    for (const { codice, ordine, muro, nota } of voci) {
      const foto = letture[codice]?.[ordine]
      if (muro ? foto?.[muro] !== 'manca: ' + nota : !foto?.altro?.includes(nota)) throw Error(`Cosa ${i + 1}: la nota di ${codice}/${ordine} non è più nel registro`)
      if (muro) foto[muro] = ESITI[esito]
      else if (!(foto.altro = foto.altro.filter(n => n !== nota)).length) delete foto.altro
      if (!Object.keys(foto).length) foto.foto = 'concorda'
    }
  }
  return conto
}

const nomeFile = s => `${s.codice}-${String(s.ordine).padStart(2, '0')}`
const scriviJson = (file, dati) => writeFileSync(file, JSON.stringify(dati, null, 1), { mode: 0o600 })
const vistaDi = camera => camera?.pose.map(n => +n.toFixed(1)).join(',')

function foglioDiLavoro({ titolo, rettangolo, cose, foto }, cartella) {
  return `# ${titolo}

Porta nel gioco ciò che mostrano le foto, solo in questo posto. Leggi prima «Un giro automatico» in \`docs/raccolta.md\`: regole, errori già fatti, consegna.

- Rettangolo: \`${rettangolo.join(',')}\`. Foto private in \`${join(cartella, 'foto')}\`, gioco di partenza dalla stessa camera in \`prima/\`.
- Prova: \`npm run raccolta -- giro prova ${cartella}\`. Poi guarda \`strisce-*.jpg\`.
- Esiti in \`${join(cartella, 'esiti.json')}\`, uno per numero: \`fatto\`, oppure \`gia: …\`, \`sbagliata: …\`, \`temporanea: …\`, \`aperta: …\` con il motivo.

## Che cosa manca, dal più visibile

${cose.map((c, i) => `${i + 1}. ${c.muro ? `muro \`${c.muro}\` · ` : ''}${c.nota} (${c.voci.map(v => `${v.codice}/${v.ordine}`).join(', ')})`).join('\n')}

## Da dove sono prese le foto

Posizione del GPS: può sbagliare di oltre 10 m, e a volte sbaglia anche la direzione. Se foto e gioco non tornano, ricava la camera da due o tre spigoli prima di toccare un muro.

${foto.map(f => `- ${f.nome}: ${f.vista ? `\`${f.vista}\`` : 'senza direzione'}, ±${Math.round(f.precisione)} m`).join('\n')}
`
}

/** Prepares `quanti` jobs in `.cache/raccolta/giro`, each with its photos, the game before the work and the sheet to follow. */
export async function preparaGiro({ aperte, scatti, scarica, dove, quanti }) {
  const [{ citta, muroDi }, { indiceVie }, { catture, daChiedere }, { calcola }, { scattoDi }, { tratto }] = await Promise.all([import('../facciate/citta.mjs'), import('../regia/vie.mjs'), import('./fogli.mjs'), import('./decidi.mjs'), import('./decisioni.mjs'), import('../tratto.mjs')])
  const perId = new Map(citta().edifici.map(b => [b.id, b])), trovaVia = indiceVie(JSON.parse(readFileSync(join(radice, 'public/data/vie.json')))), scatto = new Map(scatti.map(s => [`${s.codice}/${s.ordine}`, s]))
  const conPunto = aperte.flatMap(a => {
    const [id, lato] = a.muro?.split('/') ?? [], b = perId.get(id), p = scattoDi(scatto.get(`${a.codice}/${a.ordine}`)).posizione
    const punto = b ? (({ da, a: fine }) => centro([da, fine]))(muroDi(b, +lato)) : p && [p.x, p.z]
    return punto ? [{ ...a, punto }] : []
  })
  const lista = lavori(conPunto), scelti = insieme(lista, quanti)
  rmSync(dove, { recursive: true, force: true })
  for (const [i, { centro: c, cose, valore }] of scelti.entries()) {
    const cartella = join(dove, String(i + 1)), suoi = [...new Set(cose.flatMap(x => x.voci.map(v => `${v.codice}/${v.ordine}`)))].map(n => scatto.get(n))
    mkdirSync(join(cartella, 'prima'), { recursive: true, mode: 0o700 })
    await scarica(suoi, join(cartella, 'foto'), nomeFile)
    const esiti = await calcola(suoi), voci = suoi.map(s => ({ nome: `${s.codice}/${s.ordine}`, file: nomeFile(s), camera: daChiedere(scattoDi(s), esiti.get(s.foto)).camera, precisione: scattoDi(s).precisione ?? 15 }))
    const punti = [...cose.map(x => x.punto), ...voci.flatMap(v => v.camera ? [[v.camera.pose[0], v.camera.pose[2]]] : [])], rettangolo = [Math.min, Math.max].flatMap(f => [0, 1].map(k => Math.round(f(...punti.map(p => p[k])) + (f === Math.min ? -40 : 40))))
    const gioco = join(radice, '.cache/tratto/giro-prima')
    await tratto(rettangolo, { dist: gioco })
    await catture(voci, gioco, join(cartella, 'prima'))
    const via = trovaVia(c)?.nome ?? 'Strada senza nome', lavoro = {
      titolo: via, valore, rettangolo, cose, foto: voci.map(v => ({ ...v, vista: vistaDi(v.camera) })), alberi: JSON.parse(readFileSync(join(gioco, 'tratto.json'))).alberi,
      prospetti: JSON.parse(readFileSync(join(radice, 'public/data/prospetti.json'))),
    }
    rmSync(gioco, { recursive: true, force: true })
    scriviJson(join(cartella, 'lavoro.json'), lavoro)
    scriviJson(join(cartella, 'esiti.json'), Object.fromEntries(cose.map((_, k) => [k + 1, ''])))
    writeFileSync(join(cartella, 'LAVORO.md'), foglioDiLavoro(lavoro, cartella), { mode: 0o600 })
    console.log(`${i + 1}. ${via} · ${cose.length} cose, valore ${valore} · ${join(cartella, 'LAVORO.md')}`)
  }
  const fuori = conPunto.length - lista.reduce((s, l) => s + l.cose.reduce((n, x) => n + x.voci.length, 0), 0)
  console.log(`${scelti.length} lavori pronti su ${lista.length}.` + (fuori ? ` ${fuori} note restano in attesa: lì mancano solo piccoli dettagli.` : ''))
}

/** Builds the stretch with the changes of this checkout and compares it with the start. Returns what must be explained or put right. */
export async function provaLavoro(cartella) {
  const [{ catture, strisce }, { tratto }] = await Promise.all([import('./fogli.mjs'), import('../tratto.mjs')])
  const lavoro = JSON.parse(readFileSync(join(cartella, 'lavoro.json'))), gioco = join(radice, '.cache/tratto/giro'), dopo = join(cartella, 'dopo')
  await tratto(lavoro.rettangolo, { dist: gioco })
  rmSync(dopo, { recursive: true, force: true })
  mkdirSync(dopo, { recursive: true, mode: 0o700 })
  await catture(lavoro.foto, gioco, dopo)
  const { fogli, uguali } = await strisce(lavoro.foto.filter(f => f.camera).map(f => ({ ...f, immagini: ['foto', 'prima', 'dopo'].map(d => join(cartella, d, f.file + '.jpg')) })))
  for (const [i, f] of fogli.entries()) writeFileSync(join(cartella, `strisce-${i + 1}.jpg`), f, { mode: 0o600 })
  const persi = alberiPersi(lavoro.alberi, JSON.parse(readFileSync(join(gioco, 'tratto.json'))).alberi), svuotati = muriSvuotati(lavoro.prospetti, JSON.parse(readFileSync(join(radice, 'public/data/prospetti.json'))))
  console.log(`${fogli.length} fogli «foto | prima | dopo» in ${cartella}. Vista libera: DIST=${gioco} node scripts/views.mjs <cartella> "nome=x,y,z,azimut,inclinazione"`)
  for (const t of persi) console.log(`Albero sparito: ${t[0]}, ${t[1]}`)
  for (const m of svuotati) console.log('Muro con meno aperture · ' + m)
  for (const n of uguali) console.log('Nessuna differenza visibile in ' + n)
  return { persi, svuotati, uguali }
}

/** Writes the answers of a job in the register and deletes its private photos. */
export function chiudiLavoro(cartella, letture) {
  const { cose, titolo } = JSON.parse(readFileSync(join(cartella, 'lavoro.json')))
  const conto = chiudi(letture, cose, JSON.parse(readFileSync(join(cartella, 'esiti.json'))))
  return { titolo, conto }
}
