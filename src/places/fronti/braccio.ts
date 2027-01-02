import * as THREE from 'three'
import { accendi } from '../../lampade.ts'
import { frame, type Kit, type P2 } from '../kit.ts'

/**
 * Wrought-iron lantern on a bracket: `wall` is the foot on the plaster, `out` the direction away from the wall, `y` the absolute height of
 * the lantern. Needs the materials `ferro` and `vetro` in the kit. Lit like the lamps of the old town, so that no post is added beside it.
 */
export function lanternaABraccio(k: Kit, wall: P2, out: P2, y: number, { arm = .62, radius = 14, strength = 1 } = {}) {
  const length = Math.hypot(...out), f = frame(wall[0], wall[1], Math.atan2(out[0] / length, -out[1] / length) * 180 / Math.PI)
  const bar = (w: number, h: number, d: number, u: number, height: number, tilt = 0) =>
    k.add('ferro', new THREE.BoxGeometry(w, h, d).rotateX(tilt), f.matrix(u, height, 0))
  bar(.03, .03, arm, arm / 2, y + .24)
  const rise = .3, run = arm * .85
  bar(.022, .022, Math.hypot(rise, run), run / 2, y + .24 - rise / 2, Math.atan2(-rise, -run))
  bar(.07, .28, .03, .015, y + .08)
  k.add('vetro', new THREE.BoxGeometry(.2, .32, .2), f.matrix(arm, y, 0))
  k.add('ferro', new THREE.ConeGeometry(.17, .13, 4, 1, false, Math.PI / 4), f.matrix(arm, y + .22, 0))
  k.add('ferro', new THREE.BoxGeometry(.24, .03, .24), f.matrix(arm, y - .17, 0))
  accendi('hung', f.p3(arm, y, 0), { radius, strength })
}
