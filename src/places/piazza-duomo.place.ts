import { Group } from 'three'
import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import { furnish } from './piazza-duomo/arredo.ts'
import block, { reshape, tended, worn } from './piazza-duomo/case.ts'

export default {
  name: 'piazza-duomo',
  replace: block.replace,
  reshape,
  build: (ground, _, mobile) => {
    const parts = [palazzi([worn], ground, mobile, true), palazzi([tended], ground, mobile), furnish(ground, mobile)], object = new Group()
    object.add(...parts.map(p => p.object))
    return { object, obstacles: parts.flatMap(p => p.obstacles) }
  },
} satisfies Place
