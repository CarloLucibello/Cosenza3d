import type { BuildingPart } from './buildings.ts'
import type { Obstacle } from './geo.ts'

export type IdEdificio = `E${number}`
export type Edificio = {
  id: IdEdificio
  tipo: 'edificio' | 'complesso' | 'struttura' | 'provvisorio'
  nome?: string
  parti: string[]
  modello?: string
  componenti?: IdEdificio[]
}
export type Registro = { edifici: Edificio[], ritirati: { id: IdEdificio, successori: IdEdificio[], demolito?: true }[] }

export type Origine =
  | { tipo: 'parte', parte: string }
  | { tipo: 'accesso', parte: string, lato: number, campata: number }
  | { tipo: 'modello', modello: string }

export const sagoma = (id: string) => id.split(':')[0]
export const gruppoFacciata = (b: Pick<BuildingPart, 'id' | 'look'>) => sagoma(b.id) + ':' + (b.look ?? '')

/** Risolve gli ID di origine prima di tagliare un tratto o sostituire i modelli. */
export function indicizza(registro: Registro, parti: Pick<BuildingPart, 'id'>[]) {
  const edifici = new Map<IdEdificio, Edificio>()
  const perParte = new Map<string, IdEdificio>()
  const perSagoma = new Map<string, string[]>()
  const perModello = new Map<string, IdEdificio>()
  const idUsati = new Set<string>()
  const controlla = (id: string) => {
    if (!/^E[0-9]{6}$/.test(id) || idUsati.has(id)) throw new Error('ID di edificio non valido o duplicato: ' + id)
    idUsati.add(id)
  }
  const esatte = new Set<string>()
  for (const {id} of parti) {
    if (esatte.has(id)) throw new Error('Parte duplicata: ' + id)
    esatte.add(id)
    const base = sagoma(id)
    if (!perSagoma.has(base)) perSagoma.set(base, [])
    perSagoma.get(base)!.push(id)
  }
  const espandi = (id: string) => perSagoma.get(id) ?? (esatte.has(id) ? [id] : [])
  for (const e of registro.edifici) {
    controlla(e.id)
    if (!['edificio','complesso','struttura','provvisorio'].includes(e.tipo) ||
        (e.tipo !== 'provvisorio' && !e.nome?.trim()) || !Array.isArray(e.parti) ||
        (!e.parti.length && !e.modello && !e.componenti?.length))
      throw new Error('Scheda di edificio incompleta: ' + e.id)
    edifici.set(e.id, e)
    if (e.modello) {
      if (perModello.has(e.modello)) throw new Error('Modello già assegnato: ' + e.modello)
      perModello.set(e.modello, e.id)
    }
    for (const key of e.parti) {
      const ids = espandi(key)
      if (!ids.length) throw new Error(e.id + ' indica una parte inesistente: ' + key)
      for (const id of ids) {
        const altro = perParte.get(id)
        if (altro) throw new Error('Parte assegnata due volte: ' + id + ' (' + altro + ', ' + e.id + ')')
        perParte.set(id, e.id)
      }
    }
  }
  for (const {id} of parti) if (!perParte.has(id)) throw new Error('Parte senza edificio: ' + id)

  const complessi = new Map<IdEdificio, IdEdificio[]>()
  for (const e of registro.edifici) {
    if (!e.componenti) continue
    if (e.tipo !== 'complesso' || e.parti.length || new Set(e.componenti).size !== e.componenti.length)
      throw new Error('Componenti non validi: ' + e.id)
    for (const id of e.componenti) {
      const membro = edifici.get(id)
      if (!membro || membro.tipo === 'complesso') throw new Error('Componente non valido: ' + id)
      if (!complessi.has(id)) complessi.set(id, [])
      complessi.get(id)!.push(e.id)
    }
  }

  // Una divisione restituisce tutti i successori. Un riferimento ambiguo non sceglie il primo.
  const ritirati = new Map<IdEdificio, IdEdificio[]>()
  for (const {id, successori, demolito} of registro.ritirati) {
    controlla(id)
    if (!successori.length && !demolito || new Set(successori).size !== successori.length)
      throw new Error('Successori mancanti o duplicati: ' + id)
    ritirati.set(id, successori)
  }
  const attuali = new Map<IdEdificio, IdEdificio[]>()
  const inCorso = new Set<IdEdificio>()
  const risolvi = (id: IdEdificio): IdEdificio[] => {
    if (edifici.has(id)) return [id]
    const noti = attuali.get(id)
    if (noti) return noti
    const figli = ritirati.get(id)
    if (!figli) throw new Error('Edificio assente: ' + id)
    if (inCorso.has(id)) throw new Error('Ciclo fra i successori: ' + id)
    inCorso.add(id)
    const ids = [...new Set(figli.flatMap(risolvi))]
    inCorso.delete(id)
    attuali.set(id, ids)
    return ids
  }
  for (const {id} of registro.ritirati) risolvi(id)
  const diSagoma = (id: string) => [...new Set(espandi(id).map(p => perParte.get(p)!))]
  return { edifici, complessi, perParte, perModello, ritirati: attuali, diSagoma, espandi, risolvi }
}

export type IndiceEdifici = ReturnType<typeof indicizza>

export function modello(id: string, nome: string, ostacoli: Obstacle[], sostituisce: string[] = [], rimodella: string[] = []) {
  const origine: Origine = { tipo: 'modello', modello: id }
  for (const o of ostacoli) o.origine = origine
  return { id, nome, sostituisce, rimodella, ostacoli }
}

export type Modello = ReturnType<typeof modello>

export function collegaModelli(indice: IndiceEdifici, modelli: Modello[], parziale = false) {
  const perId = new Map<string, Modello & { edifici: IdEdificio[] }>()
  const modificate = new Set<string>()
  for (const m of modelli) {
    if (perId.has(m.id)) throw new Error('Modello duplicato: ' + m.id)
    const edifici = new Set<IdEdificio>()
    const diretto = indice.perModello.get(m.id)
    if (diretto) edifici.add(diretto)
    const parti = m.sostituisce.flatMap(key => {
      const ids = indice.espandi(key)
      if (!ids.length) throw new Error(m.id + ' sostituisce una sagoma assente: ' + key)
      return ids
    })
    for (const id of parti) edifici.add(indice.perParte.get(id)!)
    for (const o of m.ostacoli) {
      if (o.edificio && !edifici.has(o.edificio)) throw new Error(m.id + ' indica un edificio estraneo: ' + o.edificio)
      if (diretto) o.edificio ??= diretto
    }
    for (const id of [...parti, ...m.rimodella]) {
      if (!indice.perParte.has(id)) throw new Error(m.id + ' rimodella una parte assente: ' + id)
      if (modificate.has(id)) throw new Error('Parte modificata due volte: ' + id)
      modificate.add(id)
    }
    perId.set(m.id, { ...m, sostituisce: parti, edifici: [...edifici] })
  }
  if (!parziale) for (const id of indice.perModello.keys())
    if (!perId.has(id)) throw new Error('Modello assente: ' + id)
  return perId
}

type Estratto = {buildings: BuildingPart[]}
type Estratti = Estratto & Record<'link' | 'district' | 'uptown' | 'hillside' | 'suburb', Estratto> & {extensions?:Estratto[]}

export function identifica(registro: Registro, dati: Estratti) {
  const parti = [dati, dati.link, dati.district, dati.uptown, dati.hillside, dati.suburb, ...(dati.extensions??[])].flatMap(d => d.buildings)
  const indice = indicizza(registro, parti)
  for (const b of parti) b.edificio = indice.perParte.get(b.id)!
  return indice
}
