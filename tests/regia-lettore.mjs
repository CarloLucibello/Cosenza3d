// Stands in for scripts/regia/leggi.mjs: one wall for every contribution, with the windows a detector would find on it.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { muroDi, sagome } from '../scripts/facciate/citta.mjs'
import { ottica, parete } from '../scripts/facciate/geometria.mjs'
import { angoliMuro, rileggi } from '../scripts/regia/muro.mjs'

export const SAGOMA = '1f7415110ebd4a4e-0:1', LATO = 0, SIZE = [1200, 800]
/** The wall as seen by a known camera: 5 floors of 5 windows each. */
export function lettura() {
  const muro = muroDi(sagome([SAGOMA])[0], LATO), { punto, lunghezza, fuori } = parete(muro), [x, y, z] = punto([lunghezza * .4, muro.basso + 1.6], 26)
  const camera = { pose: [x, y, z, Math.atan2(-fuori[0], fuori[2]) * 180 / Math.PI + 4, 17], fov: 58, roll: .4 }
  const vista = ottica(camera, SIZE), pixel = (s, y) => vista.pixel(punto([s, y])), oggetti = []
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const contorno = [[-.6, -.8], [.6, -.8], [.6, .8], [-.6, .8]].map(([x, h]) => pixel((j + .5) * lunghezza / 5 + x, muro.basso + 6.6 + i * 3.3 + h)), xs = contorno.map(p => p[0]), ys = contorno.map(p => p[1])
    oggetti.push({ classe: 'finestra', punteggio: .94, contorno, riquadro: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] })
  }
  return { base: { sagoma: SAGOMA, lato: LATO, muro, camera, size: SIZE, foto: 'prova', angoli: angoliMuro(muro).map(([s, y]) => pixel(s, y).map(v => +v.toFixed(1))) }, oggetti }
}

if (process.send) process.once('message', ({ tipo, contributo, cartella }) => {
  if (tipo === 'contributo') {
    const { base, oggetti } = lettura(), foto = JSON.parse(readFileSync(resolve(cartella, 'serie.json'), 'utf8')).foto
    const [{ id }] = foto, file = resolve(cartella, id + '.jpg')
    const sha256 = createHash('sha256').update(readFileSync(file)).digest('hex'), proposte = resolve('.cache/facciate/proposte')
    process.send(contributo.solo_verifica ? { verifiche: [id] } : { utili: { [id]: sha256 } })
    mkdirSync(proposte, { recursive: true })
    writeFileSync(resolve(proposte, sha256.slice(0, 16) + '-cd353890.json'), JSON.stringify({ oggetti }))
    process.send({ muro: { ...rileggi({ ...base, id: 'muro-' + contributo.codice, file, sha256, origine: { tipo: 'contributo', contributo: contributo.id, codice: contributo.codice, titolo: contributo.luogo } }, oggetti), fiducia: 'alta', motivi: [] } })
  }
  process.send({ fine: true }, () => process.exit(0))
})
