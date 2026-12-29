import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { weather } from '../../materials.ts'
import { Kit, paint, type P2 } from '../kit.ts'
import { poster } from '../ovest/insegne.ts'
import { quay, uv, type Site } from './vaglio-lise-comune.ts'
import { building } from './vaglio-lise-edificio.ts'
import { forecourt } from './vaglio-lise-piazzale.ts'
import { railway } from './vaglio-lise-binari.ts'

/** Facing direction of a sign, from a step in the station grid. */
const facing = (du: number, dv: number): P2 => {
  const o = uv(0, 0), a = uv(du, dv), l = Math.hypot(du, dv)
  return [(a[0] - o[0]) / l, (a[1] - o[1]) / l]
}

function signs(group: THREE.Group) {
  const name = (g: CanvasRenderingContext2D, w: number, h: number, text: string, logo: boolean) => {
    g.fillStyle = '#fff'
    g.font = 'bold ' + Math.floor(h * .64) + 'px sans-serif'
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(text, logo ? w * .42 : w / 2, h / 2, w * (logo ? .72 : .9))
    if (!logo) return
    g.font = 'italic bold ' + Math.floor(h * .8) + 'px serif'
    g.fillStyle = '#7fd0c0'
    g.fillText('f', w * .87, h / 2)
  }
  // The blue board over the portico, towards the forecourt.
  const out = facing(20, -12), [x, z] = uv(-42, 28) // across the portico edge (-48,18)-(-36,38)
  poster(group, [x + out[0] * .12, z + out[1] * .12], out, 205.45, 5.6, 1.2, 'vaglio-lise-facciata', '#1c4f9e', (g, w, h) => name(g, w, h, 'Cosenza', true))
  // Station names and track numbers under the canopies.
  const board = (u: number, v: number) => {
    for (const d of [-1, 1]) poster(group, uv(u + d * .03, v), facing(d, 0), quay + 3.35, 2.6, .7, 'vaglio-lise-nome', '#1d72b8', (g, w, h) => name(g, w, h, 'COSENZA', false), 192)
  }
  for (const [u, v] of [[-125, 102], [30, 102], [125, 100.8], [-20, 115.2], [78, 115.2], [-130, 77.8], [-128, 90.2]] as const) board(u, v)
  for (const [n, u, v] of [['1', -40, 102], ['2', -40, 115.2], ['3', -40, 117.6], ['1', 40, 102], ['2', 40, 115.2]] as const)
    for (const d of [-1, 1]) poster(group, uv(u + d * .03, v), facing(d, 0), quay + 3.3, .75, .75, 'vaglio-lise-binario-' + n, '#163f86', (g, w, h) => name(g, w, h, n, false), 64)
}

const place: Place = {
  name: 'Stazione di Vaglio Lise',
  replace: [
    'd0dc2aafc71a4bbc-0', // the station itself
    '9beb70612d0d4149-0', '374939c5208c4723-0', '4f79d1abb2f94425-0', '11dc0cb837f64628-0', // platform canopies
    '993213c646134e8c-0', '62d94682b32d436e-0', // workshop and goods sheds
    '4a2d7d2beff34f2e-0', // water tower
    'a2c463d8db154711-0', // small object on the forecourt, below the deck
  ],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), near = new Kit(), obstacles: Obstacle[] = []
    const site: Site = { kit, near, obstacles, mobile }
    building(site)
    forecourt(site, ground)
    const platforms = railway(site, ground)

    const materials = {
      concrete: paint(0xd2cbb4), stone: paint(0x9d988b), green: paint(0x8da57b), panel: paint(0x8f857a),
      precast: weather(paint(0xd0cbbf, 'smooth'), 'render'), concreteWear: paint(0xb9b2a1, 'smooth'), lamp: paint(0xb8b6af, 'smooth'),
      white: paint(0xe3e1d8, 'smooth'), glass: paint(0x566872, 'smooth'), dark: paint(0x453e37, 'smooth'), red: paint(0x97432f, 'smooth'),
      blue: paint(0x24488e, 'smooth'), yellow: paint(0xc9a84f, 'smooth'),
    }
    const object = new THREE.Group()
    object.add(kit.build(materials), platforms)
    // Rails, railings, parked cars and joints vanish at a distance.
    const details = near.build(materials)
    for (const mesh of [...details.children]) {
      mesh.userData.range = mobile ? 250 : 550
      mesh.castShadow = false
      object.add(mesh)
    }
    signs(object)
    return { object, obstacles }
  },
}

export default place
