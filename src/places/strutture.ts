import { buildingBase } from '../buildings.ts'
import { dist, mix, type Ground, type Obstacle } from '../geo.ts'
import type { Place } from '../places.ts'
import { frame, Kit, offset, paint, type P2 } from './kit.ts'

type Structure = (kit: Kit, ring: P2[], base: number, top: number, obstacles: Obstacle[], ground: Ground) => void

export function structures(name: string, models: Record<string, Structure>): Place {
  const replace = Object.keys(models)
  return {
    name, replace,
    build(ground, buildings) {
      const kit = new Kit(), obstacles: Obstacle[] = []
      for (const id of replace) {
        const b = buildings.find(b => b.id === id)!
        const base = buildingBase(b, ground)
        models[id](kit, b.ring, base, base + b.h, obstacles, ground)
      }
      return { object: kit.build({
        wall: paint(0xdbcdb4), concrete: paint(0xabaaa4), roof: paint(0xc5c5b9, 'smooth'),
        steel: paint(0x838682, 'smooth'), panel: paint(0x394751, 'smooth'), glass: paint(0x506060, 'smooth'),
        green: paint(0x95a589, 'smooth'),
      }), obstacles }
    },
  }
}

const along = (a: P2, b: P2, t: number): P2 => [mix(a[0], b[0], t), mix(a[1], b[1], t)]

function posts(kit: Kit, ring: P2[], spacing: number, top: number, ground: Ground, obstacles: Obstacle[]) {
  const inner = offset(ring, -.55)
  inner.forEach((a, i) => {
    const b = inner[(i + 1) % inner.length], count = Math.ceil(dist(a, b) / spacing)
    for (let j = 0; j < count; j++) {
      const [x, z] = along(a, b, j / count), post = frame(x, z, 0).rect(-.18, .18, -.18, .18)
      kit.prism('concrete', post, ground(x, z) - .4, top)
      obstacles.push({ ring: post, top })
    }
  })
}

export const canopy: Structure = (kit, ring, _, top, obstacles, ground) => {
  posts(kit, ring, 11, top - .35, ground, obstacles)
  kit.prism('steel', ring, top - .35, top, 'roof')
  kit.cap('concrete', ring, top - .35, [], true)
  obstacles.push({ ring, top, overhead: true })
}

export const construction: Structure = (kit, ring, base, top, obstacles, ground) => {
  posts(kit, ring, 6, top - .3, ground, obstacles)
  for (let y = top; y > base + 1; y -= 3.2) {
    kit.prism('concrete', ring, y - .3, y)
    kit.cap('concrete', ring, y - .3, [], true)
  }
  obstacles.push({ ring, top, overhead: true })
}

export function stand(reverse = false): Structure {
  return (kit, ring, base, top, obstacles, ground) => {
    const [a, b, c, d] = reverse ? [ring[1], ring[0], ring[3], ring[2]] : ring
    const n = Math.round((top - base) / .4)
    for (let i = 0; i < n; i++) {
      const low = i / n, high = (i + 1) / n
      const step = [along(b, a, low), along(b, a, high), along(c, d, high), along(c, d, low)]
      const y = mix(base, top, high)
      kit.prism('concrete', step, (x, z) => ground(x, z) - .4, y, 'roof')
      obstacles.push({ ring: step, top: y })
    }
  }
}

export function market(cover: string, panels: (kit: Kit, top: number) => void): Structure {
  return (kit, ring, base, top, obstacles, ground) => {
    kit.prism('wall', ring, (x, z) => ground(x, z) - .5, top - .65)
    kit.prism('steel', ring, top - .65, top, cover)
    kit.band('steel', ring, top - .15, top + .32, .14)
    panels(kit, top)
    const [a, b] = ring
    const out: P2 = [a[1] - b[1], b[0] - a[0]]
    for (let i = 0; i < 14; i++)
      kit.panel('glass', along(a, b, .1 + i * .05), along(a, b, .147 + i * .05), base + .35, base + 4.5, out)
    obstacles.push({ ring, top: top + .32 })
  }
}
