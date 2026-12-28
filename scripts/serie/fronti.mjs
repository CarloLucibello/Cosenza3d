import { applica } from '../facciate/geometria.mjs'
import { mediana, ordina, vicina } from '../facciate/scheda.mjs'
import { pianifica } from '../isolati.mjs'
import { prepara, riscontro } from '../isolati/tratto.mjs'

export function riferisci(oggetto, allineamento, scalaBase) {
  const { scala, trasformazione } = allineamento
  const contorno = oggetto.contorno.map(([x, y]) =>
    applica(trasformazione, [x * scala, y * scala]).map(n => n / scalaBase))
  if (!contorno.length || contorno.some(p => !p.every(Number.isFinite))) return []
  const xs = contorno.map(p => p[0]), ys = contorno.map(p => p[1])
  return [{ ...oggetto, contorno, riquadro: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }]
}

export function concordanze(letture) {
  const gruppi = []
  for (const { id, aperture } of letture) {
    for (const apertura of aperture) {
      const gruppo = gruppi.filter(g => !g.some(a => a.id === id) && vicina(g[0], apertura))
        .sort((a, b) => Math.abs(a[0].s - apertura.s) - Math.abs(b[0].s - apertura.s))[0]
      const voce = { ...apertura, id }
      if (gruppo) gruppo.push(voce)
      else gruppi.push([voce])
    }
  }
  return ordina(gruppi.map(gruppo => {
    const { piano, tipo } = gruppo[0]
    const dubbi = new Set(gruppo.flatMap(a => a.dubbi ?? []))
    if (gruppo.length === 1) dubbi.add('una sola vista')
    if (gruppo.some(a => a.tipo !== tipo)) dubbi.add('tipi discordanti')
    const centro = k => +mediana(gruppo.map(a => a[k])).toFixed(2)
    return {
      piano, s: centro('s'), larghezza: centro('larghezza'), basso: centro('basso'), alto: centro('alto'),
      tipo, stato: 'proposta', foto: gruppo.map(a => a.id), punteggio: centro('punteggio'), dubbi: [...dubbi],
    }
  }))
}

export function leggiFronti(isolato, viste) {
  const base = viste[0]
  if (!base?.allineamento?.trasformazione || !base.proposte) throw Error('Manca una prima vista con posa e segmentazione')
  const piano = pianifica(isolato, undefined, true)
    .filter(p => isolato.foto.some(f => f.id === p.fronte.foto && f.sha256 === base.sha256))
  if (!piano.length) throw Error('La prima immagine di lavoro non corrisponde a una foto dell’isolato')
  const proposte = viste.filter(f => f.allineamento?.trasformazione && f.proposte).map(f => ({
    id: f.id, modello: f.proposte.modello,
    oggetti: f === base ? f.proposte.oggetti
      : f.proposte.oggetti.flatMap(o => riferisci(o, f.allineamento, base.allineamento.scala)),
  }))
  return piano.map(({ fronte, muro, esito }) => {
    const { id, lato, sagoma } = fronte
    const dati = { id, lato, sagoma, muro, metodo: esito.metodo }
    if (!esito.foto) return { ...dati, motivo: esito.motivo }
    const prima = prepara(fronte, muro, esito, proposte[0])
    // Use the same floors for every view. Each set of detections stays independent until matching.
    const comune = { ...prima.scheda, aperture: [] }
    const letture = proposte.map((p, i) => ({
      id: p.id, aperture: (i ? prepara(fronte, muro, esito, p, comune) : prima).scheda.aperture,
    }))
    const aperture = concordanze(letture)
    const misura = elenco => riscontro({ ...comune, aperture: elenco }, esito.foto, fronte).verifica
    return {
      ...dati, piani: comune.piani, aperture, verificaPrima: prima.verifica,
      verificaUnione: misura(aperture), verificaConcordi: misura(aperture.filter(a => a.foto.length > 1)),
    }
  })
}
