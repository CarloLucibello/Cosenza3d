import type { Object3D } from 'three'
import type { Building } from './buildings.ts'
import type { Ground, Obstacle, Point } from './geo.ts'

export interface Place {
  name: string
  // EUBUCCO ids. An id also covers its parts, which are named id:1, id:2 and so on.
  replace: string[]
  // Footprints that give up a strip to the model and keep their roof.
  reshape?: Record<string, Point[]>
  build: (ground: Ground, buildings: Building[], mobile: boolean) => { object: Object3D, obstacles: Obstacle[] }
}

export function addPlaces(scene: Object3D, buildings: Building[], ground: Ground,
  modules=import.meta.glob<Place>('./places/*.place.ts', { eager: true, import: 'default' }), mobile=false, only?: (b: Building) => boolean) {
  const base = (id: string) => id.split(':')[0]
  const ids = new Set(buildings.flatMap(b => [b.id, base(b.id)]))
  const replaced = new Set<string>()
  const obstacles: Obstacle[] = []
  const reshaped = new Map<string, Point[]>()
  for (const [file,place] of Object.entries(modules)) {
    const invalid = place.replace.find(id => !ids.has(id) || replaced.has(id))
    if (invalid) {
      console.warn('Sostituzione non applicata', file, invalid)
      continue
    }
    if (only && place.replace.length && !buildings.some(b => only(b) && (place.replace.includes(b.id) || place.replace.includes(base(b.id))))) {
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
    scene.add(model.object)
    obstacles.push(...model.obstacles)
    place.replace.forEach(id => replaced.add(id))
    for (const [id, ring] of Object.entries(place.reshape ?? {})) reshaped.set(id, ring)
  }
  return {
    buildings: buildings.filter(b => !replaced.has(b.id) && !replaced.has(base(b.id)))
      .map(b => reshaped.has(b.id) ? { ...b, ring: reshaped.get(b.id)!, party: undefined } : b),
    obstacles,
  }
}
