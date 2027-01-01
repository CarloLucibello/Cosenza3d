// What the app remembers, in .cache/regia/: walls, decisions, private copies of the contributed photos. Never in Git.
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { primaLettura } from './rapporto.mjs'

const leggi = file => existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function apriDeposito(radice) {
  const cartella = resolve(radice, '.cache/regia')
  mkdirSync(cartella, { recursive: true, mode: 0o700 })
  // An older folder may have been created with open permissions.
  chmodSync(cartella, 0o700)
  const scrivi = (nome, dati) => {
    const file = resolve(cartella, nome)
    writeFileSync(file + '.parte', JSON.stringify(dati), { mode: 0o600 })
    renameSync(file + '.parte', file)
  }
  const stato = { muri: {}, letti: [], contributi: {}, riservate: [], vie: {}, ...leggi(resolve(cartella, 'stato.json')) }
  const cartellaDi = id => {
    if (!uuid.test(id)) throw Error('Contributo sconosciuto')
    return resolve(cartella, 'contributi', id)
  }
  return {
    stato, cartellaDi,
    salva: () => scrivi('stato.json', stato),
    leggiFile: nome => leggi(resolve(cartella, nome)),
    scriviFile: scrivi,
    togliFile: nome => rmSync(resolve(cartella, nome), { force: true }),
    /** A wall read again keeps what somebody already decided on it. */
    aggiungi(muro) {
      const prima = stato.muri[muro.id], stesso = Object.values(stato.muri).find(m => m.id !== muro.id && m.sagoma === muro.sagoma && m.lato === muro.lato && ['approvato', 'pubblicato'].includes(m.stato))
      if (prima?.stato && prima.stato !== 'nuovo' || stesso) return false
      // The marked pixels are evidence against this reading's camera.
      if (prima?.misure?.guide.some(Boolean) || prima?.misure?.gronda) return false
      primaLettura(stato, muro)
      stato.muri[muro.id] = { ...muro, stato: 'nuovo' }
      return true
    },
    /** Private photos stay only while a wall that uses them waits for a decision or for its pull request. */
    pulisci(id) {
      if (Object.values(stato.muri).some(m => m.origine.contributo === id && ['nuovo', 'approvato'].includes(m.stato))) return false
      rmSync(cartellaDi(id), { recursive: true, force: true })
      return true
    },
  }
}
