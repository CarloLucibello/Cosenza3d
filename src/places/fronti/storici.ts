import { Group, type Material } from 'three'
import type { Facades } from '../../buildings.ts'
import type { Ground } from '../../geo.ts'
import { joinModels } from '../../join.ts'
import { facciata, FacadeKit } from '../facciata.ts'
import type { P2 } from '../kit.ts'

type Front = {
  k: FacadeKit, a: P2, b: P2, base: number,
  wall: ReturnType<typeof facciata>, near: ReturnType<typeof facciata>, cuts: number[], tops: number[]
}

// Close the wall under the existing roof, even where one façade spans several survey polygons.
export function fronte(ground: Ground, mobile: boolean, name: string, materials: Record<string, Material>,
  surface: string, draw?: (front: Front) => void): Facades[number] {
  const build: Facades[number] = ({ a, b, normal }, foot, cuts, tops) => {
    if ((b[0] - a[0]) * normal[1] < (b[1] - a[1]) * normal[0]) {
      ;[a, b] = [b, a]
      cuts = cuts.map(t => 1 - t).reverse()
      tops = [...tops].reverse()
    }
    const k = new FacadeKit(mobile), base = ground((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    const wall = facciata(k, a, b, base)
    for (let i = 1; i < cuts.length; i++) {
      const l = wall.width * (cuts[i - 1] - .5), r = wall.width * (cuts[i] - .5)
      wall.relief(surface, [[l, foot - base], [r, foot - base], [r, tops[i] - base], [l, tops[i - 1] - base]], 0)
    }
    draw?.({ k, a, b, base, wall, near: facciata(k.details, a, b, base), cuts, tops })
    const group = new Group().add(k.build(materials))
    joinModels(group)
    group.name = name
    return group
  }
  build.parapet = true
  return build
}
