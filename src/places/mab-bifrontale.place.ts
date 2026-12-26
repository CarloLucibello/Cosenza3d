import * as THREE from 'three'
import type { Place } from '../places.ts'
import { Parts } from '../corso/sculture-forme.ts'

// Consagra's Bifrontale (1991-2003), Piazza Bilotti. The square is rebuilt above the terrain by another place: adjust these.
const X = -586, Z = -1398, HEADING = 160, BASE_LIFT = 0

export default {
  name: 'mab-bifrontale',
  replace: [],
  build: ground => {
    const y = ground(X, Z) + BASE_LIFT, p = new Parts(new THREE.Matrix4().makeRotationY(Math.PI - HEADING * Math.PI / 180).setPosition(X, y, Z))
    const s = new THREE.Shape()
    s.moveTo(-1.05, 0); s.lineTo(1.05, 0); s.lineTo(1.05, 2.5)
    s.bezierCurveTo(1.0, 3.3, .6, 3.0, .45, 3.35); s.bezierCurveTo(.3, 3.71, -.1, 3.71, -.35, 3.3)
    s.bezierCurveTo(-.6, 2.9, -1.0, 3.2, -1.05, 2.4); s.lineTo(-1.05, 0)
    p.box(2.3, .4, .9, '#cfc6b6', [0, .2, 0]).slab(s, .62, '#c9a79b', [0, .4, 0])
    for (const dy of [.6, 1.1, 1.6, 2.1, 2.6]) p.box(2.1, .05, .64, '#a98778', [0, .4 + dy, 0])
    p.add(new THREE.TorusGeometry(.3, .08, 5, 12, Math.PI * 1.5), '#c9a79b', [.45, 3.0, .33]).add(new THREE.TorusGeometry(.3, .08, 5, 12, Math.PI * 1.5), '#c9a79b', [.45, 3.0, -.33])
    const a = HEADING * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), r = (u: number, v: number): [number, number] => [X + u * c - v * sn, Z + u * sn + v * c]
    const group = new THREE.Group()
    group.add(p.mesh('Bifrontale'))
    return { object: group, obstacles: [{ ring: [r(-1.15, -.45), r(1.15, -.45), r(1.15, .45), r(-1.15, .45)], top: y + 4.15 }] }
  }
} satisfies Place
