import type { Group } from 'three'
import { random } from '../../geo.ts'
import { facciata } from '../facciata.ts'
import { poster } from '../ovest/insegne.ts'
import type { Tratto } from './rilievo.ts'

export const capanno = '875bb39074504646-0'

// C3D-3DE0B9FF, photos 9 and 10: a one-storey shed at the edge of the road, flat roof with a dark edge. The LiDAR planes of the survey
// made a tilted ramp of it. The long side towards the cycle lane is whitewashed and covered in blue and black lettering.
export function capannoGraffiti({ k, part, ground, obstacles }: Tratto, group: Group) {
  const b = part(capanno), [, p1, p2] = b.ring, base = ground(...p1), top = base + 3
  k.walls('lime', b.ring, base - .4, top)
  k.cap('roof', b.ring, top)
  k.band('charcoal', b.ring, top - .32, top + .06, .06)
  obstacles.push({ ring: b.ring, top: top + .06, edificio: b.edificio })
  const f = facciata(k, p2, p1, base)
  for (const x of [-2.9, 2.6]) f.panel('dark', x, 1.35, 2.5, .55, .07)
  poster(group, f.at(0, .04), f.out, base + 1.4, f.width, 2.7, 'capanno-graffiti', null, (g, w, h) => {
    const rand = random(4421)
    g.fillStyle = '#d9d5ca'
    g.fillRect(0, 0, w, h)
    g.lineCap = g.lineJoin = 'round'
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 3 ? '#4f9fc4' : '#2a2a30'
      g.beginPath()
      const x = w * rand(), y = h * (.12 + .5 * rand()), r = 10 + 34 * rand()
      for (let j = 0; j < 8; j++) g.lineTo(x + r * (1 + .7 * rand()) * Math.cos(j * .8), y + r * .5 * (1 + .7 * rand()) * Math.sin(j * .8))
      g.fill()
    }
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = i % 2 ? '#2b2b30' : '#5ab0d2'
      g.lineWidth = 1 + 2 * rand()
      g.beginPath()
      const x = w * rand(), y = h * (.1 + .6 * rand())
      g.moveTo(x, y)
      g.quadraticCurveTo(x + 40 * (rand() - .5), y + 30 * (rand() - .5), x + 60 * (rand() - .5), y + 40 * (rand() - .5))
      g.stroke()
    }
  }, 512)
}
