import type { Object3D, Scene } from 'three'
import type { Building } from './buildings.ts'
import type { Ground, Obstacle } from './geo.ts'

export interface Place {
  name: string
  replace: string[]
  build: (ground: Ground) => { object: Object3D, obstacles: Obstacle[] }
}

export function addPlaces(scene: Scene, buildings: Building[], ground: Ground) {
  const modules = import.meta.glob<Place>('./places/*.place.ts', { eager: true, import: 'default' })
  const ids = new Set(buildings.map(b => b.id))
  const replaced = new Set<string>()
  const obstacles: Obstacle[] = []
  for (const [file,place] of Object.entries(modules)) {
    const invalid = place.replace.find(id => !ids.has(id) || replaced.has(id))
    if (invalid) {
      console.warn('Sostituzione non applicata', file, invalid)
      continue
    }
    const model = place.build(ground)
    if (!model.object || !model.obstacles.length || model.obstacles.some(b =>
      !Number.isFinite(b.top) || b.ring.length < 3 || !b.ring.flat().every(Number.isFinite))) {
      console.warn('Modello incompleto', file)
      continue
    }
    model.object.name = place.name
    scene.add(model.object)
    obstacles.push(...model.obstacles)
    place.replace.forEach(id => replaced.add(id))
  }
  return { buildings: buildings.filter(b=>!replaced.has(b.id)), obstacles }
}
