import { sagome } from '../facciate/citta.mjs'
import { applica, inversa, omografiaDaPosa, parete } from '../facciate/geometria.mjs'
import { candidati, mediana, spazioPrimoPiano } from '../facciate/scheda.mjs'
import { versoRiferimento } from './fronti.mjs'
import { attraversa, distinta } from './viste.mjs'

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

const pianta = ({ foto: { camera: { pose } } }) => [pose[0], pose[2]]
const tolleranza = .3 // Half the matching radius. Leave the wider range for proposals to edit.

function misuraIndipendente({ lettura, foto, propostaBassa }, scatto, altra) {
  const { muro, piani, aperture } = lettura, { lunghezza } = parete(muro)
  const { pianoTerra, primoPiano } = propostaBassa, n = primoPiano ? 1 : 0
  if (piani.length !== n + 1 || (!n && spazioPrimoPiano(muro))) return
  if (!pianoTerra.tipi || !/^[PSGW]+$/.test(pianoTerra.tipi) ||
      (n && (!primoPiano.tipi || !/^[WD]+$/.test(primoPiano.tipi) || primoPiano.tipi.length !== pianoTerra.tipi.length))) return
  const righe = [pianoTerra, ...(n ? [primoPiano] : [])]
  if (aperture.length !== righe.length * pianoTerra.tipi.length ||
      aperture.some(a => !a.foto.includes(altra.id) || a.scartoCentriM > tolleranza)) return

  const H = omografiaDaPosa(foto.camera, foto.size, muro)
  const angoli = [0, lunghezza].flatMap(s => [muro.basso, muro.alto].map(y => applica(H, [s, y])))
  const xs = angoli.map(p => p[0]), ys = angoli.map(p => p[1])
  // An obstacle in a blank part of the wall could hide a missing opening.
  const { oggetti } = scatto.proposte
  if (oggetti.some(({ classe, riquadro: [a, b, c, d] }) =>
    ['auto', 'albero', 'persona', 'palo', 'tenda', 'balcone'].includes(classe) &&
    a < Math.max(...xs) && c > Math.min(...xs) && b < Math.max(...ys) && d > Math.min(...ys))) return
  const dirette = candidati(lettura, foto, oggetti)
  if (dirette.length !== aperture.length || dirette.some((a, i) => a.dubbi?.length ||
    a.tipo !== aperture[i].tipo || a.piano !== aperture[i].piano ||
    !a.piano && (a.tipo === 'W' ? a.basso - muro.basso >= 2.6 : !soglia(a, muro)))) return
  // An isolated window over a door can be suppressed as a duplicate on a wall with no known floor.
  const I = inversa(H)
  for (const { classe, riquadro: [a, b, c, d] } of oggetti) {
    if (!['finestra', 'porta', 'serranda', 'vetrina', 'arco'].includes(classe)) continue
    const [s, y] = applica(I, [(a + c) / 2, (b + d) / 2])
    if (s > 0 && s < lunghezza && y > muro.basso && y < muro.alto &&
        !dirette.some(o => Math.abs(o.s - s) < o.larghezza / 2 && y >= o.basso && y <= o.alto)) return
  }
  const teste = pianoTerra.aperture.map(a => a.alto)
  if (Math.max(...teste) - Math.min(...teste) > .8) return
  return { angoli, dirette }
}

function scartoAngoli(da, a, prima, seconda) {
  const T = versoRiferimento(seconda, prima)
  if (!T) return Infinity
  return Math.max(...da.map((p, i) => {
    const [x, y] = applica(T, p.map(v => v * prima.allineamento.scala)).map(v => v / seconda.allineamento.scala)
    return Math.hypot(x - a[i][0], y - a[i][1])
  }))
}

/** Two poses fitted separately to the same wall, before any manual correction. */
export function confermaBasso(a, b, scatti) {
  if (a.sagoma !== b.sagoma || a.lato !== b.lato || !a.foto.sha256 || !b.foto.sha256 || a.foto.sha256 === b.foto.sha256) return
  const { muro } = a.lettura
  if (!distinta(pianta(a), pianta(b), muro.da.map((v, i) => (v + muro.a[i]) / 2))) return
  const { ring } = sagome([a.sagoma]).find(s => s.id === a.sagoma)
  const { punto, lunghezza } = parete(muro)
  for (let i = 0; i <= 10; i++) {
    const [x, , z] = punto([lunghezza * i / 10, 0], .001)
    if ([a, b].some(r => attraversa(pianta(r), [x, z], ring))) return
  }
  const f = scatti.find(s => s.id === a.riferimento), g = scatti.find(s => s.id === b.riferimento)
  const prima = misuraIndipendente(a, f, g), seconda = misuraIndipendente(b, g, f)
  if (!prima || !seconda || prima.dirette.length !== seconda.dirette.length) return
  const avanti = scartoAngoli(prima.angoli, seconda.angoli, f, g), indietro = scartoAngoli(seconda.angoli, prima.angoli, g, f)
  if (!(avanti <= b.fronte.tolleranzaPx && indietro <= a.fronte.tolleranzaPx)) return

  // The generator has one set of bays, shared by the ground and the upper floor.
  const { pianoTerra, primoPiano } = a.propostaBassa, bayWidths = pianoTerra.larghezze
  let x = 0
  const assi = bayWidths.map(w => { x += w; return x - w / 2 })
  for (const [i, p] of prima.dirette.entries()) {
    const q = seconda.dirette[i], k = i % assi.length
    if (p.tipo !== q.tipo || p.piano !== q.piano ||
        ['s', 'larghezza', 'basso', 'alto'].some(key => Math.abs(p[key] - q[key]) > tolleranza) ||
        [p, q].some(v => Math.abs(v.s - assi[k]) > Math.min(tolleranza, (bayWidths[k] - v.larghezza) / 2))) return
  }
  const prospetto = { floors: primoPiano ? 1 : 0, ground: pianoTerra.tipi, bayWidths, rows: primoPiano ? [primoPiano.tipi] : [] }
  const { propostaBassa, ...esito } = a
  return { ...esito, motivi: [], prospetto,
    letturaBassa: { vista: g.id, pianoTerra, scartoAngoliPx: +Math.max(avanti, indietro).toFixed(2) } }
}
