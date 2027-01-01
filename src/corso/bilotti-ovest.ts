import * as THREE from 'three'
import { box, tri, type Vec } from '../buildings.ts'
import type { Front, Mason, Opening } from './palazzo.ts'

const white = new THREE.Color('#ffffff'), plaster = new THREE.Color('#dadedd'), grille = new THREE.Color('#525451')
const panel = new THREE.Color(1.92, 1.1, .9)

/** Mosaico dei vani scala e dei parapetti sul lato ovest della piazza. */
export function bilottiWall(m: Mason, f: Front, openings: Opening[], low: number, high: number, floor: number) {
  const [nx, nz] = f.normals[0], normal: Vec = [nx, 0, nz]
  const tile = (a: number, b: number, y: number, h: number, out = .012, slope = 0) => {
    const p = m.point(f, a, y, out), q = m.point(f, b, y, out)
    const r = m.point(f, b - Math.max(0, slope), h, out), s = m.point(f, a - Math.min(0, slope), h, out)
    const color = slope ? panel : white
    const u = a / 1.9, v = b / 1.9, t = (y - low) / 2.25, w = (h - low) / 2.25
    tri(m.skin.bilotti, [p, q, r], color, normal, [[u, t], [v, t], [v, w]])
    tri(m.skin.bilotti, [p, r, s], color, normal, [[u, t], [v, w], [u, w]])
  }
  if (floor === 0) {
    tile(0, f.length, low - .8, low - .2, .08)
    if (f.side.shopWidths) {
      const sign = new THREE.Color('#a13b36')
      for (const x of [4.9, 8.7, 12.5]) m.panel(m.skin.details, f, x, x + 3.55, low - 1.12, low - .79, .12, sign)
    }
  }
  if (openings[0]?.kind === 'L') return
  if (f.side.cladding === 'scala-bilotti') {
    let edge = 0
    for (const o of openings) {
      tile(edge, o.from, low, high)
      tile(o.from, o.to, low, o.low)
      tile(o.from, o.to, o.high, high)
      edge = o.to
    }
    tile(edge, f.length, low, high)
    return
  }
  if (floor === 4) tile(0, f.length, high - .45, high + .28, .024)
  for (const [i, o] of openings.entries()) {
    if (o.kind !== 'B') continue
    const center = (o.from + o.to) / 2, a = center - 1.45, b = center + 1.45
    const coat = (from: number, to: number, bottom: number, top: number) =>
      m.panel(m.skin.details, f, from, to, bottom, top, .012, plaster)
    coat(a, o.from, low, high)
    coat(o.to, b, low, high)
    coat(o.from, o.to, o.high, high)
    const reverse = i === 0 && openings.length === 3
    tile(reverse ? center : a, reverse ? b : center, low, low + 1, 1.025, reverse ? -.14 : .14)
    if (!f.side.airConditioners?.[floor]?.includes(i)) continue
    const x = b - .39, y = high - (floor === 4 ? 1.24 : .99)
    box(m.skin.details, m.point(f, x, y, .18), [.72, .54, .35], Math.atan2(-nx, nz), plaster)
    for (let j = 0; j < 5; j++) m.panel(m.skin.details, f, x - .26, x + .17, y + .06 + .087 * j, y + .13 + .087 * j, .36, grille)
  }
}
