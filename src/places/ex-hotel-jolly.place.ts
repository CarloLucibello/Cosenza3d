import type { Ground, Obstacle } from '../geo.ts'
import type { Place } from '../places.ts'
import { Kit, paint, type P2, type P3 } from './kit.ts'

const walls: P2[] = [
  [22.54, -260.99], [39.77, -257.88], [39.52, -256.58],
  [35.8, -237.06], [18.57, -240.57],
]
const wallHeight = 4.2

function build(ground: Ground) {
  const kit = new Kit(), obstacles: Obstacle[] = []
  for (let i = 1; i < walls.length; i++) {
    const a = walls[i - 1], b = walls[i]
    const dx = b[0] - a[0], dz = b[1] - a[1]
    const length = Math.hypot(dx, dz)
    const nx = -dz / length * 0.18, nz = dx / length * 0.18
    const ring: P2[] = [
      [a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz],
      [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz],
    ]
    const top = (x: number, z: number) => ground(x, z) + wallHeight
    kit.walls('stone', ring, ground, top)
    kit.face('stone', [0, 1, 0], ...ring.map(([x, z]): P3 => [x, top(x, z), z]))
    obstacles.push({ ring, top: Math.max(...ring.map(p => top(...p))) })
  }
  return { object: kit.build({ stone: paint(0x77736d, 'stone') }), obstacles }
}

const place: Place = { name: 'Cantiere ex Hotel Jolly', replace: ['c540924c0aab4932-0'], build }
export default place
