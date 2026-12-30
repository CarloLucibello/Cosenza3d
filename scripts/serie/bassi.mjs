import { applica, inversa, parete } from '../facciate/geometria.mjs'
import { mediana } from '../facciate/scheda.mjs'
import { versoRiferimento } from './fronti.mjs'

const centro = a => (a.basso + a.alto) / 2
const soglia = (a, muro) => 'PSG'.includes(a.tipo) && Math.abs(a.basso - muro.basso) <= .55 && a.alto - a.basso >= 1.6

export function muroBasso(muro) {
  const h = muro.alto - muro.basso
  return h >= 2.4 && h <= 9.5
}

export function visteIntere(base, viste, poligono) {
  return viste.filter(f => {
    const T = versoRiferimento(base, f)
    if (!T) return false
    const I = inversa(T), bordo = .01 * Math.min(f.larghezza, f.altezza)
    return poligono.every(p => {
      const [x, y] = p.map(n => n * base.allineamento.scala)
      if (I[6] * x + I[7] * y + I[8] <= 0) return false
      const [u, v] = applica(I, [x, y]).map(n => n / f.allineamento.scala)
      return u >= bordo && u <= f.larghezza - bordo && v >= bordo && v <= f.altezza - bordo
    })
  })
}

function misuraRiga(riga, lunghezza, completa) {
  const assi = riga.map(a => a.s)
  if (assi.length < 2 || assi.at(-1) - assi[0] < 2) return
  const estremi = [0, ...assi.slice(1).map((s, i) => (s + assi[i]) / 2), lunghezza]
  const larghezze = estremi.slice(1).map((s, i) => s - estremi[i])
  const regolare = completa && larghezze.every((w, i) => w >= 1.2 && w <= 7.9 &&
    Math.abs(assi[i] - (estremi[i] + w / 2)) <= .75 &&
    assi[i] - riga[i].larghezza / 2 >= estremi[i] && assi[i] + riga[i].larghezza / 2 <= estremi[i + 1])
  return {
    aperture: riga,
    ...(regolare && { larghezze: larghezze.map(w => +w.toFixed(3)), tipi: riga.map(a => a.tipo).join('') }),
  }
}

// A detected ground row alone says nothing about the space above it.
export function misuraBasso({ muro, piani, aperture }, riferimento, viste) {
  const { lunghezza } = parete(muro)
  const affidabili = aperture.filter(a => a.foto.includes(riferimento) && a.scartoCentriM != null &&
    a.scartoCentriM <= .6 && a.punteggio >= .5 && !a.dubbi.length && typeof a.tipo === 'string')
  let migliore
  for (const vista of viste) {
    if (vista.id === riferimento) continue
    const qui = affidabili.filter(a => a.foto.includes(vista.id))
    const riga = i => qui.filter(a => a.piano === i)
    const terra = riga(0)
    if (!terra.some(a => soglia(a, muro))) continue
    const pianoTerra = misuraRiga(terra, lunghezza, aperture.filter(a => a.piano === 0).every(a => terra.includes(a)))
    if (!pianoTerra) continue
    const alte = riga(1).filter(a => 'WDA'.includes(a.tipo))
    const completa = aperture.filter(a => a.piano > 0).every(a => alte.includes(a))
    const filaAlta = completa && misuraRiga(alte, lunghezza, true)
    const solaio = piani[1]?.da
    const primo = filaAlta && muro.alto - solaio >= 2.3 && muro.alto - solaio <= 4.5 &&
      solaio - muro.basso >= 2.6 && solaio - muro.basso <= 5.5 &&
      Math.max(...terra.map(a => a.alto)) <= solaio + .15 &&
      Math.min(...alte.map(a => a.basso)) >= solaio - .15 &&
      Math.max(...alte.map(centro)) - Math.min(...alte.map(centro)) <= .8 &&
      muro.alto - mediana(alte.map(a => a.alto)) <= 2
    const proposta = {
      vista: vista.id, pianoTerra,
      ...(primo && { pianiAlti: 1, solaio, primoPiano: filaAlta }),
    }
    const centri = terra.length + (primo ? alte.length : 0)
    if (!migliore || Number(!!primo) > Number(!!migliore.proposta.pianiAlti) ||
        (!!primo === !!migliore.proposta.pianiAlti && centri > migliore.centri))
      migliore = { proposta, centri }
  }
  return migliore
}
