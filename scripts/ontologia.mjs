import { collegaModelli, gruppoFacciata, sagoma } from '../src/edifici.ts'
import { catalogo, copertura } from './riferimenti.mjs'
import { elenco, leggi } from './facciate/archivio.mjs'

/** Relazioni della scena prima che le mesh siano unite per materiale e distanza. */
export function ontologia(indice, geometrie, costruiti) {
  const parti = Object.fromEntries(geometrie.map(b => [b.id, {
    edificio: indice.perParte.get(b.id), sagoma: sagoma(b.id), gruppoFacciata: gruppoFacciata(b),
    fonteQuota: b.source, faldeRilevate: b.roof?.length ?? 0, lati: b.ring.length,
  }]))
  const edifici = Object.fromEntries([...indice.edifici.values()].map(({id, tipo, nome, componenti, parti}) =>
    [id, { tipo, nome, componenti, complessi: indice.complessi.get(id), parti: parti.flatMap(indice.espandi) }]))
  const modelli = {}
  for (const [id, m] of collegaModelli(indice, costruiti)) {
    const { nome, sostituisce, rimodella, ostacoli } = m
    modelli[id] = { nome, sostituisce, rimodella, edifici: m.edifici, collisioni: ostacoli.length }
    for (const e of m.edifici) (edifici[e].modelli ??= []).push(id)
    for (const p of sostituisce) parti[p].sostituitaDa = id
    for (const p of rimodella) parti[p].rimodellataDa = id
  }
  const zone = catalogo(indice)
  const soggetti = {}
  for (const p of zone.flatMap(copertura)) {
    soggetti[p.id] = {
      nome: p.nome, edificio: p.edificio, complesso: p.complesso, parti: p.sagome.flatMap(indice.espandi),
      foto: p.shots.map(({ id, kind, storica }) => ({ id, vista: kind, storica: !!storica })),
    }
    const e = p.edificio ?? p.complesso
    if (e) (edifici[e].soggetti ??= []).push(p.id)
  }
  const facciate = {}
  for (const id of elenco()) {
    const { nome, sagome, muro, foto } = leggi(id, zone)
    const riferimenti = sagome.flatMap(key => {
      const ids = indice.espandi(key)
      if (!ids.length) throw new Error(id + ' indica una parte assente: ' + key)
      return ids
    })
    facciate[id] = { nome, muro, parti: riferimenti, foto: foto.map(f => f.id) }
    for (const ref of riferimenti) (parti[ref].facciate ??= []).push(id)
  }
  return { edifici, parti, modelli, soggetti, facciate, ritirati: Object.fromEntries(indice.ritirati) }
}
