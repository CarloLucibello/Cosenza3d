// The decisions become a pull request, prepared in a worktree of its own: the files somebody is working on are left alone.
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
export const FILE = { prospetti: 'public/data/prospetti.json', vie: 'public/data/richieste-foto.json', usati: 'public/data/contributi-usati.json' }
const leggi = (cartella, file, vuoto) => existsSync(join(cartella, file)) ? JSON.parse(readFileSync(join(cartella, file), 'utf8')) : vuoto
const ordinato = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b, 'it', { numeric: true })))

/** A new record keeps the fields it does not read, such as the colour. A record for a part hides those of the whole outline: it takes them along. */
export function unisciProspetti(attuali, muri) {
  const next = structuredClone(attuali)
  for (const { sagoma, lato, prospetto } of muri) {
    next[sagoma] ??= structuredClone(next[sagoma.split(':')[0]] ?? {})
    const { bayWidths, rows, ground, floors, aperture, ...altro } = next[sagoma][lato] ?? {}
    next[sagoma][lato] = { ...altro, ...prospetto }
  }
  return ordinato(Object.fromEntries(Object.entries(next).map(([id, lati]) => [id, ordinato(lati)])))
}

export function unisciVie(attuali, modifiche) {
  const vie = new Set(attuali.vie)
  for (const [nome, chiesta] of Object.entries(modifiche)) if (chiesta) vie.add(nome); else vie.delete(nome)
  return { vie: [...vie].sort((a, b) => a.localeCompare(b, 'it')) }
}

export function unisciUsati(attuali, avvisi) {
  const noti = new Set(attuali.map(u => u.codice))
  return [...attuali, ...avvisi.filter(a => !noti.has(a.codice))]
}

const plurale = (n, uno, molti) => n === 1 ? uno : `${n} ${molti}`
const piani = n => n === 0 ? 'solo piano terra' : plurale(n, 'un piano', 'piani') + ' sopra il piano terra'
export function descrivi({ muri, vie, avvisi }) {
  const chieste = Object.keys(vie).filter(v => vie[v]), tolte = Object.keys(vie).filter(v => !vie[v]), perVia = Map.groupBy(muri, m => m.via ?? 'Altre vie')
  const titolo = [muri.length && `Aggiorna ${plurale(muri.length, 'una facciata', 'facciate')} dalle foto`, chieste.length && `${muri.length ? 'c' : 'C'}hiedi foto in ${plurale(chieste.length, 'una via', 'vie')}`].filter(Boolean).join(' e ') || 'Aggiorna le richieste di foto'
  const righe = [
    ...muri.length ? ['**Facciate**', ...[...perVia].map(([via, list]) => `- ${via}: ${list.map(m => `\`${m.sagoma}/${m.lato}\`, ${piani(m.prospetto.floors)}`).join('; ')}`), ''] : [],
    ...chieste.length ? [`**Foto richieste** in ${chieste.join(', ')}.`, ''] : [],
    ...tolte.length ? [`**Richieste chiuse** per ${tolte.join(', ')}.`, ''] : [],
    ...avvisi.length ? [`Dopo la pubblicazione ${plurale(avvisi.length, 'chi ha inviato le foto riceve una email', 'persone ricevono una email')}: ${avvisi.map(a => a.codice).join(', ')}.`, ''] : [],
    'Letture confermate a mano nella Regia (`npm run regia`).',
  ]
  return { titolo, corpo: righe.join('\n') }
}

/** Commits the changes on a new branch from origin/main, pushes it and opens the pull request. */
export async function pubblica(radice, bozza, { git = 'git', gh = 'gh', ora = new Date() } = {}) {
  const ramo = 'cl/regia-' + ora.toISOString().slice(0, 19).replace(/\D/g, ''), base = mkdtempSync(join(tmpdir(), 'regia-')), cartella = join(base, 'ramo')
  const esegui = async (comando, args, cwd = cartella) => (await run(comando, args, { cwd, timeout: 120_000, maxBuffer: 8 << 20 })).stdout.trim()
  try {
    await esegui(git, ['fetch', 'origin', 'main'], radice)
    await esegui(git, ['worktree', 'add', '-b', ramo, cartella, 'FETCH_HEAD'], radice)
    const scrivi = (file, dati, indent) => writeFileSync(join(cartella, file), JSON.stringify(dati, null, indent) + '\n'), file = []
    if (bozza.muri.length) { scrivi(FILE.prospetti, unisciProspetti(leggi(cartella, FILE.prospetti, {}), bozza.muri), 1); file.push(FILE.prospetti) }
    if (Object.keys(bozza.vie).length) { scrivi(FILE.vie, unisciVie(leggi(cartella, FILE.vie, { vie: [] }), bozza.vie), 2); file.push(FILE.vie) }
    if (bozza.avvisi.length) { scrivi(FILE.usati, unisciUsati(leggi(cartella, FILE.usati, []), bozza.avvisi), 2); file.push(FILE.usati) }
    await esegui(git, ['add', '--', ...file])
    if (!await esegui(git, ['status', '--porcelain'])) return { url: null }
    const { titolo, corpo } = descrivi(bozza)
    await esegui(git, ['commit', '-m', titolo])
    await esegui(git, ['push', '-u', 'origin', ramo])
    const url = await esegui(gh, ['pr', 'create', '--base', 'main', '--head', ramo, '--title', titolo, '--body', corpo])
    return { url: url.split('\n').at(-1), ramo }
  } finally {
    await run(git, ['worktree', 'remove', '--force', cartella], { cwd: radice }).catch(() => {})
    await run(git, ['branch', '-D', ramo], { cwd: radice }).catch(() => {})
    rmSync(base, { recursive: true, force: true })
  }
}
