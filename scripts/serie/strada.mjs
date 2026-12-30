import { city, contains } from '../../src/areas.ts'
import { dist } from '../../src/geo.ts'
import { citta, muroDi } from '../facciate/citta.mjs'
import { coperturaLati } from './copertura.mjs'
import { latiDelTratto, riferimentiVicini } from './tratto.mjs'

const tratti = [
  { nome: 'San Gaetano', da: [164, -143], a: [198, -136] },
  { nome: 'Palazzo Valdesi', da: [-157.7, -159.9], a: [-127.2, -190.3] },
  { nome: 'Piazza Loreto', da: [-771.3, -1675.5], a: [-676.4, -1709.1] },
  { nome: 'Via Misasi', da: [-775.4, -1474.1], a: [-776.3, -1374.1] },
]

export function scegliTratti(args) {
  if (!args.length) return tratti
  if (args.length !== 3 || args[0] !== '--tratto') throw Error('Uso: npm run foto-citta -- [--tratto x,z x,z | --campione | --scarica-campione]')
  const [da, a] = args.slice(1).map(s => {
    const valori = s.split(',')
    const p = valori.map(Number)
    if (p.length !== 2 || valori.some(n => !n.trim()) || !p.every(Number.isFinite) || !contains(city, ...p))
      throw Error('Punto fuori città o non valido, usa x,z in metri locali: ' + s)
    return p
  })
  if (!dist(da, a)) throw Error('Indica due estremi distinti del tratto')
  return [{ nome: 'Tratto scelto', da, a }]
}

export function schedaStrada(tratto, confronti, destinazione, lavoro) {
  const { edifici } = citta()
  const { da, a } = tratto
  const lati = latiDelTratto(tratto, edifici, muroDi).map(l => ({ ...l, destinazione: destinazione(l.id, l.lato) }))
  const centro = [(da[0] + a[0]) / 2, (da[1] + a[1]) / 2]
  const lunghezzaM = dist(da, a)
  const ids = new Set(lati.map(l => l.id))
  const sagome = edifici.filter(b => ids.has(b.id) || b.ring.some(p => dist(p, centro) < lunghezzaM / 2 + 55))
    .map(b => b.ring)
  const soglie = Object.fromEntries([12, 24].map(n => [n, coperturaLati(lati, confronti, n)]))
  return { ...tratto, lunghezzaM, sagome, soglie, vicini: riferimentiVicini(tratto, lati, lavoro) }
}
