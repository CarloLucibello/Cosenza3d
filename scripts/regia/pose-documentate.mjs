// These working photos have a pose fitted without the listed reference eaves.
import santoro from '../../docs/verifica-fronti/isolati/santoro-riscontro.json' with { type: 'json' }
import gaetanoValdesi from '../../docs/verifica-fronti/isolati/gaetano-valdesi.json' with { type: 'json' }

const pose = [santoro, gaetanoValdesi].flatMap(caso => caso.fronti.flatMap(({ foto, scala }) => {
  if (!scala) return []
  const { sha256, size, camera } = caso.foto.find(f => f.id === foto)
  return [{ sha256, size, camera, sagoma: scala.sagoma, lato: scala.lato, fonte: caso.id + ' · ' + foto }]
}))

export function posaDocumentata({ sha256, size, misure }) {
  const gronda = misure?.gronda
  if (!gronda) return null
  return pose.find(p => p.sha256 === sha256 && p.size.every((v, i) => size[i] === v) &&
    p.sagoma === gronda.sagoma && p.lato === gronda.lato) ?? null
}
