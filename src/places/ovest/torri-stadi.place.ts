import * as THREE from 'three'
import type { Place } from '../../places.ts'
import type { BuildingPart } from '../../buildings.ts'
import type { Ground, Obstacle, Point } from '../../geo.ts'
import { Kit, offset } from '../kit.ts'

const IDS = [
  '032dca908af54f0f-0',
  '2b1d5dccab654bbc-0',
  '2ebb478d5ec44272-0',
  '5d9d2484214041d6-0',
  '81b30bd5cf7a4402-1',
]
// The supermarket at the foot of the fifth tower: one storey under a grey fascia.
const SHOP = '81b30bd5cf7a4402-0'

const materials: Record<string, THREE.Material> = {
  shell: new THREE.MeshLambertMaterial({ color: 0xc7c8c4 }),
  podium: new THREE.MeshLambertMaterial({ color: 0x686f70 }),
  glass: new THREE.MeshLambertMaterial({ color: 0x36494f, emissive: 0x0b1113 }),
  trim: new THREE.MeshLambertMaterial({ color: 0xe0ded4 }),
  roof: new THREE.MeshLambertMaterial({ color: 0x575e60 }),
  recess: new THREE.MeshLambertMaterial({ color: 0x303a3d }),
}

const area = (ring: Point[]) => ring.reduce((s, p, i) => {
  const q = ring[(i + 1) % ring.length]
  return s + p[0] * q[1] - q[0] * p[1]
}, 0) / 2

function build(ground: Ground, buildings: BuildingPart[], mobile: boolean) {
  const kit = new Kit(), obstacles: Obstacle[] = []

  for (const id of IDS) {
    const b = buildings.find(x => x.id === id)
    if (!b) continue
    const ring = b.ring
    const sign = Math.sign(area(ring)) || 1
    const avg = ring.reduce((s, [x, z]) => s + ground(x, z), 0) / ring.length
    const base = (x: number, z: number) => ground(x, z) - 1.05
    const floors = 16, floorH = 3.08, podiumTop = avg + 4.1, top = podiumTop + floors * floorH + 2.4

    // Broad glazed podium; the tower rises directly from the surveyed footprint.
    kit.walls('podium', ring, base, avg + 4.1)
    kit.band('recess', ring, avg + 3.9, avg + 4.25, 0.16)
    kit.walls('shell', ring, avg + 4.05, top - 1.4)


    // Alternate shallow projecting slabs across the upper half of the towers.
    for (let floor = 8; floor < floors; floor += 2) {
      const y = avg + 4.05 + floor * floorH
      kit.band('trim', ring, y, y + 0.16, 0.72)
    }

    ring.forEach((a, i) => {
      const z = ring[(i + 1) % ring.length]
      const dx = z[0] - a[0], dz = z[1] - a[1], length = Math.hypot(dx, dz)
      if (length < 3.5) return
      const out: Point = [dz / length * sign, -dx / length * sign]
      const side = (t: number): Point => [a[0] + dx * t, a[1] + dz * t]
      // Repeated narrow bays and deep reveals keep the 16-storey rhythm legible at distance.
      const bays = Math.max(1, Math.floor(length / 3.45))
      const pitch = length / bays
      const balcony0 = 0.17, balcony1 = 0.83
      kit.panel('recess', side(balcony0), side(balcony1), avg + 4.35, top - 2.5, out, 0.035)
      for (const t of [balcony0, balcony1]) {
        const half = 0.55 / length
        kit.panel('recess', side(t - half), side(t + half), avg + 4.25, top - 2.15, out, 0.2)
      }

      // Deep inset balcony bays, edged by dark vertical fascia and pale solid end volumes.
      for (let floor = 1; floor < floors; floor++) {
        const y = avg + 4.15 + floor * floorH
        const project=(t:number):Point=>[side(t)[0]+out[0]*1.12,side(t)[1]+out[1]*1.12]
        const slab=[side(balcony0),side(balcony1),project(balcony1),project(balcony0)]
        kit.prism('trim',slab,y,y+.14)
        kit.cap('trim',slab,y,[],true)
        kit.panel('trim',project(balcony0),project(balcony1),y+.24,y+.86,out,0)
        kit.panel('recess', side(balcony0), side(balcony1), y + 0.91, y + 1.02, out, 1.12)
      }

      // Dark shopfront glazing and pale structural piers at street level.
      const groundBays = Math.max(1, Math.floor(length / 4.2))
      for (let j = 0; j < groundBays; j++) {
        const center = (j + 0.5) / groundBays, half = 1.25 / length
        kit.panel('glass', side(center - half), side(center + half), avg + 0.55, avg + 3.55, out, 0.16)
        kit.panel('trim', side(center - half - 0.08 / length), side(center - half), avg + 0.35, avg + 3.9, out, 0.24)
        kit.panel('trim', side(center + half), side(center + half + 0.08 / length), avg + 0.35, avg + 3.9, out, 0.24)
      }

      for (let floor = 0; floor < floors; floor++) {
        const y = avg + 4.45 + floor * floorH
        for (let j = 0; j < bays; j++) {
          const center = (j + 0.5) / bays
          const half = Math.min(0.7, pitch * 0.29) / length
          const p = side(center - half), q = side(center + half)
          kit.panel(floor === 0 ? 'recess' : 'glass', p, q, y + 0.47, y + 2.16, out, 0.085)
          if (mobile) continue
          kit.panel('trim', side(center - half - 0.035 / length), side(center + half + 0.035 / length), y + 0.38, y + 0.5, out, 0.12)
          if (floor < floors - 1) kit.panel('trim', side(center - half - 0.035 / length), side(center + half + 0.035 / length), y + 2.22, y + 2.34, out, 0.1)
        }
      }
    })

    kit.band('trim', ring, avg + 4.05, avg + 4.35, 0.2)
    for (let floor = 1; floor < floors; floor += 2)
      kit.band('recess', ring, avg + 4.0 + floor * floorH, avg + 4.13 + floor * floorH, 0.12)

    // Recessed mechanical penthouse and restrained rooftop parapet.
    const inner = offset(ring, -1.05)
    kit.walls('podium', inner, top - 1.4, top)
    kit.cap('trim',ring,top-1.4,[inner])
    kit.cap('roof', inner, top)
    kit.band('trim', ring, top - 1.65, top - 1.38, 0.18)
    obstacles.push({ ring, top: top + 0.2, holes: b.holes })
  }

  const shop = buildings.find(x => x.id === SHOP)
  if (shop) {
    const { ring } = shop, sign = Math.sign(area(ring)) || 1
    const street = ring.reduce((s, [x, z]) => s + ground(x, z), 0) / ring.length, top = street + 5.4
    kit.walls('trim', ring, (x, z) => ground(x, z) - 1, top)
    kit.band('podium', ring, street + 3.9, top + 0.25, 0.55)
    kit.cap('shell', ring, top)
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz)
      const out: Point = [dz / length * sign, -dx / length * sign], count = Math.floor(length / 5.2)
      const side = (t: number): Point => [a[0] + dx * t, a[1] + dz * t]
      for (let j = 0; j < count; j++) {
        const center = (j + 0.5) / count, half = 1.9 / length
        kit.panel('glass', side(center - half), side(center + half), street + 0.35, street + 3.3, out, 0.08)
        for (const t of [-half, 0, half])
          kit.panel('trim', side(center + t - 0.05 / length), side(center + t + 0.05 / length), street + 0.35, street + 3.3, out, 0.12)
        kit.panel('podium', side(j / count), side(j / count + 0.45 / length), street - 0.6, street + 3.9, out, 0.4)
      }
    })
    obstacles.push({ ring, top: top + 0.25 })
  }

  return { object: kit.build(materials), obstacles }
}

const place: Place = {
  name: 'Torri di via degli Stadi',
  replace: [...IDS, SHOP],
  build,
}

export default place
