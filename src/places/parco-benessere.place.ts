import { Group } from 'three'
import type { Obstacle } from '../geo.ts'
import type { Place } from '../places.ts'
import { backlit } from '../superfici.ts'
import { FacadeKit } from './facciata.ts'
import { paint } from './kit.ts'
import { carrozzeria, condominio, latoOvest } from './mancini/carrozzeria.ts'
import { deposito, latoEst, portici, uffici, vetrine } from './mancini/portici.ts'
import { cantiere, torre } from './mancini/torre.ts'
import { curva, vetrata } from './mancini/vetrata.ts'

export default {
  name: 'parco-benessere',
  replace: [...cantiere, ...latoOvest, ...latoEst, ...curva, uffici],
  build(ground, buildings, mobile) {
    const k = new FacadeKit(mobile), obstacles: Obstacle[] = [], object = new Group()
    const t = { ground, k, obstacles, part: (id: string) => buildings.find(b => b.id === id)! }
    torre(t)
    carrozzeria(t, object)
    condominio(t, object, mobile)
    deposito(t)
    portici(t)
    vetrata(t)
    vetrine(t)
    object.add(k.build({
      white: paint(0xdddcd5, 'smooth'), lime: paint(0xccc6b8), stone: paint(0xc0bbb0), sand: paint(0xb4a997),
      plinth: paint(0x937969), ochre: paint(0xc08c6b), rust: paint(0x874c40), roof: paint(0x978f86),
      tiles: paint(0x9f7158, 'tiles'), charcoal: paint(0x57524d), steel: paint(0x8c9497, 'smooth'),
      metal: paint(0x585856, 'smooth'), dark: paint(0x30353b, 'smooth'), glass: paint(0x475862, 'smooth'),
      aluminium: paint(0xb8c4c6, 'smooth'), blue: paint(0x334a60, 'smooth'), sky: paint(0x526d7d, 'smooth'),
      burgundy: paint(0x733e42, 'smooth'), silver: paint(0xa6a6aa, 'smooth'), teal: paint(0x397d76, 'smooth'),
      lit: backlit(paint(0xd7e9f4, 'smooth')), lightbox: backlit(paint(0x497ba4, 'smooth')),
      warm: backlit(paint(0xd39c7b, 'smooth')),
    }))
    return { object, obstacles }
  },
} satisfies Place
