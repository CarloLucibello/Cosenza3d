import { frame } from './kit.ts'
import { market, structures } from './strutture.ts'

const f = frame(-60, -1093, 89.9)
export default structures('eurospin-popilia', {
  'osm-1263533842': market('green', (kit, top) => {
    for (const u of [-26, 26])
      for (let v = -12; v < 12; v += 2) kit.cap('panel', f.rect(u - 1.9, u + 1.9, v, v + 1.91), top + .16)
    for (const v of [-12, 9.5])
      for (let u = -24; u < 24; u += 2) kit.cap('panel', f.rect(u, u + 1.91, v, v + 2.5), top + .16)
    for (const u of [-18, -9, 0, 9, 18])
      for (const v of [-5, 5]) kit.prism('steel', f.rect(u - 1.2, u + 1.2, v - 1, v + 1), top, top + .3, 'roof')
  }),
})
