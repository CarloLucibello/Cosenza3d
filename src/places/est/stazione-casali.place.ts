import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, paint, type P2 } from '../kit.ts'
import { poster } from '../ovest/insegne.ts'
import { rails } from './stazione-casali-binari.ts'
import { hall, type Site } from './stazione-casali-comune.ts'
import { building, gantry, levels, platforms } from './stazione-casali-fabbricato.ts'
import { magazzino, shed } from './stazione-casali-magazzino.ts'
import { passaggio } from './stazione-casali-passaggio.ts'

const toward = (a: P2, b: P2): P2 => [b[0] - a[0], b[1] - a[1]]

function signs(group: THREE.Group, floorUpper: number, g: number) {
  // Station name painted between the floors on the platform side, and the board of the foundation on the goods shed.
  const track = toward(hall.p2(0, 0), hall.p2(0, -1)), [x, z] = hall.p2(-1.6, -6.46)
  poster(group, [x, z], track, floorUpper + .78, 2.6, .34, 'casali-nome', null, (c, w, h) => {
    c.fillStyle = '#4a3f38'; c.font = 'bold ' + Math.floor(h * .8) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText('COSENZA CASALI', w / 2, h / 2, w * .96)
  }, 512)
  const out = toward(shed.p2(0, 0), shed.p2(-1, 0)), [sx, sz] = shed.p2(-7.2 - .08, 0)
  poster(group, [sx, sz], out, g + 4.7, 1.6, .5, 'casali-fondazione', '#f3f0ea', (c, w, h) => {
    c.fillStyle = '#2b4f8c'; c.font = 'bold ' + Math.floor(h * .3) + 'px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText('FONDAZIONE', w / 2, h * .3, w * .9); c.fillText('«ROBERTA LANZINO»', w / 2, h * .66, w * .94)
  }, 192)
}

const place: Place = {
  name: 'Stazione di Cosenza Casali',
  replace: [
    '20988f02954843f8-0', // passenger building
    'f4da896824934f15-0', // goods shed, now used by the Roberta Lanzino foundation
  ],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), track = new Kit(), obstacles: Obstacle[] = []
    const site: Site = { kit, track, obstacles, ground, mobile }
    building(site)
    platforms(site)
    gantry(site)
    magazzino(site)
    passaggio(site)
    rails(site)

    const materials = {
      plaster: paint(0xddcf98), roof: paint(0xb9633f, 'roof'), grey: paint(0x867f70, 'smooth'),
      white: paint(0xe8dac8, 'smooth'), dark: paint(0x4a3c33, 'smooth'), red: paint(0xb23a2c, 'smooth'),
    }
    const object = new THREE.Group()
    object.add(kit.build(materials))
    // Ballast, rails and sleepers cast no shadow.
    const bed = track.build(materials)
    for (const mesh of [...bed.children]) { mesh.castShadow = false; object.add(mesh) }
    signs(object, levels(ground).upper, ground(...shed.p2(0, 0)))
    return { object, obstacles }
  },
}

export default place
