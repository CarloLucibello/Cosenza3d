import { frame } from '../kit.ts'
import { market, structures } from '../strutture.ts'

const f = frame(-134.4, -1869.2, 84.1)
export default structures('lidl-popilia', {
  'osm-1263828625': market('roof', (kit, top) => {
    for (const u of [-27, -16, -5, 6, 17])
      for (let v = -11; v < 11; v += 2) kit.cap('panel', f.rect(u - 4.3, u + 4.3, v, v + 1.91), top + .16)
  }),
})
