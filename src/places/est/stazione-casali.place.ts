import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, paint, type P2 } from '../kit.ts'
import { poster } from '../ovest/insegne.ts'
import { ballastRange } from '../../stradeLontane.ts'
import { pavement } from '../../corso/paving.ts'
import { ballast, lines, rails, stones } from './stazione-casali-binari.ts'
import { hall, type Site } from './stazione-casali-comune.ts'
import { building, floors, gantry, levels, pale, platforms } from './stazione-casali-fabbricato.ts'
import { magazzino, shed } from './stazione-casali-magazzino.ts'
import { passaggio } from './stazione-casali-passaggio.ts'

const toward = (a: P2, b: P2): P2 => [b[0] - a[0], b[1] - a[1]]

function signs(group: THREE.Group, floorUpper: number, _: number) {
  // Station name painted between the floors on the platform side, and the board of the foundation on the goods shed.
  const track = toward(hall.p2(0, 0), hall.p2(0, -1)), [x, z] = hall.p2(-.05, -6.46)
  poster(group, [x, z], track, floorUpper, 3.05, .27, 'casali-nome', null, (c, w, h) => {
    c.fillStyle = '#6d3d2f'; c.font = 'bold ' + Math.floor(h * .8) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText('COSENZA CASALI', w / 2, h / 2, w * .96)
  }, 512)
  const out = toward(shed.p2(0, 0), shed.p2(-1, 0)), [sx, sz] = shed.p2(-7.2 - .06, 0)
  poster(group, [sx, sz], out, 257.88, 1.98, 1.02, 'casali-fondazione', '#f3f0ea', (c, w, h) => {
    c.fillStyle = '#2b4f8c'; c.font = 'bold ' + Math.floor(h * .22) + 'px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText('FONDAZIONE', w / 2, h * .2, w * .62); c.fillText('“ROBERTA LANZINO”', w / 2, h * .46, w * .88); c.strokeStyle = '#6d86b0'; c.lineWidth = Math.max(1, h * .03); c.strokeRect(1, 1, w - 2, h - 2)
  }, 192)
}

const place: Place = {
  name: 'Stazione di Cosenza Casali',
  replace: [
    '20988f02954843f8-0', // passenger building
    'f4da896824934f15-0', // goods shed, now used by the Roberta Lanzino foundation
  ],
  tracks: Object.values(lines),
  build(ground, _buildings, mobile) {
    const kit = new Kit(), track = new Kit(), obstacles: Obstacle[] = []
    const site: Site = { kit, track, obstacles, ground, mobile }
    building(site)
    platforms(site)
    gantry(site)
    magazzino(site)
    passaggio(site)
    pale(site)
    rails(site)
    if (!mobile) stones(site)

    const smooth = (c: number) => paint(c, 'smooth')
    const materials = {
      plaster: smooth(0xdccd9c), roof: paint(0xb9633f, 'roof'), grey: smooth(0x867f70), concrete: smooth(0xa39d90),
      white: smooth(0xe4dcc6), dark: smooth(0x4a3c33), red: smooth(0xb23a2c), iron: smooth(0x54585c), steel: smooth(0x9aa0a1), cream: smooth(0xd8d0b9),
      door: smooth(0x574f44), shutter: smooth(0x5a4b42), patch: smooth(0xe2d8bd), stain: smooth(0xc0b189), plinth: smooth(0xaaa49a), sheet: smooth(0x7d7468), glass: smooth(0x35424a), glow: smooth(0xe9ece4),
      shedWall: smooth(0xe3d7c3), shedStain: smooth(0xcdbba2), beam: smooth(0x65523f), earth: smooth(0x9c9067), worn: smooth(0x9b948b), rust: smooth(0x7a5a45), sleeper: smooth(0x5c4b3d), timber: smooth(0x75624f),
      stoneA: smooth(0xc9c4b8), stoneB: smooth(0xa9a498), stoneC: smooth(0x8d867a), blue: smooth(0x2f4a63), board: smooth(0xd8d9cc),
    }
    const object = new THREE.Group()
    object.add(kit.build(materials))
    // Ballast, rails and sleepers cast no shadow.
    const bed = track.build(materials)
    for (const mesh of [...bed.children]) { mesh.castShadow = false; object.add(mesh) }
    // Platforms and ballast share the stones of the streets, drawn only near the station.
    const floor = pavement([...ballast(mobile), ...floors(mobile)], ground)
    floor.name = 'Banchine e massicciata'; floor.userData.range = ballastRange[mobile ? 1 : 0]
    object.add(floor)
    signs(object, 256.76, 0)
    return { object, obstacles }
  },
}

export default place
