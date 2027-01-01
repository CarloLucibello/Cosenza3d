import type { Object3D } from 'three'
import type { BuildingPart } from './buildings.ts'
import { modello, sagoma, type Modello } from './edifici.ts'
import type { Ground, Obstacle, Point } from './geo.ts'

export interface Place {
  name: string
  // EUBUCCO ids. An id also covers its parts, which are named id:1, id:2 and so on.
  replace: string[]
  // Footprints that give up a strip to the model and keep their roof.
  reshape?: Record<string, Point[]>
  // Axes of the railway tracks the model draws: the far rails of OpenStreetMap give way to them.
  tracks?: Point[][]
  build: (ground: Ground, buildings: BuildingPart[], mobile: boolean) => { object: Object3D, obstacles: Obstacle[] }
}

export function addPlaces(scene: Object3D, buildings: BuildingPart[], ground: Ground,
  modules=import.meta.glob<Place>('./places/*.place.ts', { eager: true, import: 'default' }), mobile=false, only?: (b: BuildingPart) => boolean) {
  const ids = new Set(buildings.flatMap(b => [b.id, sagoma(b.id)]))
  const modelli: Modello[] = []
  const replaced = new Set<string>()
  const obstacles: Obstacle[] = []
  const reshaped = new Map<string, Point[]>()
  const tracks: Point[][] = []
  for (const [file,place] of Object.entries(modules)) {
    const invalid = place.replace.find(id => !ids.has(id) || replaced.has(id))
    if (invalid) {
      console.warn('Sostituzione non applicata', file, invalid)
      continue
    }
    if (only && place.replace.length && !buildings.some(b => only(b) && (place.replace.includes(b.id) || place.replace.includes(sagoma(b.id))))) {
      place.replace.forEach(id => replaced.add(id))
      continue
    }
    const model = place.build(ground,buildings,mobile)
    if (!model.object || !model.obstacles.length || model.obstacles.some(b =>
      !Number.isFinite(b.top) || b.ring.length < 3 || !b.ring.flat().every(Number.isFinite))) {
      console.warn('Modello incompleto', file)
      continue
    }
    model.object.name = place.name
    const id = file.replace(/^.*places\//, '').replace(/\.place\.ts$/, '')
    modelli.push(modello(id, place.name, model.obstacles, place.replace, Object.keys(place.reshape ?? {})))
    scene.add(model.object)
    obstacles.push(...model.obstacles)
    tracks.push(...place.tracks ?? [])
    place.replace.forEach(id => replaced.add(id))
    for (const [id, ring] of Object.entries(place.reshape ?? {})) reshaped.set(id, ring)
  }
  return {
    buildings: buildings.filter(b => !replaced.has(b.id) && !replaced.has(sagoma(b.id)))
      .map(b => reshaped.has(b.id) ? { ...b, ring: reshaped.get(b.id)!, party: undefined } : b),
    obstacles, modelli, tracks,
  }
}
