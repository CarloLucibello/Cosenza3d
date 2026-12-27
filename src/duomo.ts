import * as THREE from 'three'
import type { Ground, Obstacle } from './geo.ts'
import { addAnnex } from './duomo/annex.ts'
import { Builder, materials } from './duomo/build.ts'
import { addChurch } from './duomo/church.ts'
import { addFacade } from './duomo/facade.ts'
import { origin, portalY, toWorld, yaw } from './duomo/plan.ts'
import { addSquare } from './duomo/square.ts'

export function addDuomo(scene: THREE.Scene, ground: Ground): Obstacle[] {
  const base = portalY // landing in front of the portals, LiDAR
  const g = (u: number, v: number) => ground(...toWorld(u, v)) - base
  const b = new Builder()
  addFacade(b)
  const solids: Obstacle[] = [...addChurch(b, g), ...addAnnex(b, g, base), ...addSquare(b, g, base)]
  const group = b.meshes(materials())
  group.name = 'Duomo di Cosenza'
  group.position.set(origin[0], base, origin[1])
  group.rotation.y = yaw
  scene.add(group)
  return solids.map(({ ring, top, holes, tread, ...rest }) => ({
    ...rest,
    tread: typeof tread === 'function' ? (x: number, z: number) => base + tread(x, z) : tread,
    ring: ring.map(([u, v]) => toWorld(u, v)), top: base + top,
    holes: holes?.map(h => h.map(([u, v]) => toWorld(u, v)))
  }))
}
