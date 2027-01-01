import { frame } from '../kit.ts'
import { canopy, stand, structures } from '../strutture.ts'

export default structures('tribuna-giulia-e-pensilina-popilia', {
  'osm-1266478702': stand(true),
  'osm-1465627354': (kit, ring, base, top, obstacles, ground) => {
    canopy(kit, ring, base, top, obstacles, ground)
    const f = frame(-178.77, -2183.45, 89.6)
    for (const u of [-5.8, 5.8]) kit.cap('panel', f.rect(u - 5.4, u + 5.4, -5.3, 5.3), top + .02)
  },
})
