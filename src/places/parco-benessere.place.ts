import { Group } from 'three'
import { palazzi } from '../corso/palazzo.ts'
import type { Obstacle } from '../geo.ts'
import type { Place } from '../places.ts'
import { backlit } from '../superfici.ts'
import { FacadeKit } from './facciata.ts'
import { paint } from './kit.ts'
import { capanno, capannoGraffiti } from './mancini/capanno.ts'
import { carrozzeria, condominio, latoOvest, nuovo, palazzina } from './mancini/carrozzeria.ts'
import { deposito, latoEst, portici, testata, uffici, vetrine } from './mancini/portici.ts'
import { tenda, torrino } from './mancini/dettagli.ts'
import { cantiere, torre } from './mancini/torre.ts'
import { curva, vetrata } from './mancini/vetrata.ts'
import { verde } from './mancini/verde.ts'
import { passeggiata } from './mancini/viale.ts'

export default {
  name: 'parco-benessere',
  replace: [...cantiere, ...nuovo, ...latoOvest, ...latoEst, ...curva, uffici, capanno],
  build(ground, buildings, mobile) {
    const k = new FacadeKit(mobile), obstacles: Obstacle[] = [], object = new Group()
    const t = { ground, k, obstacles, part: (id: string) => buildings.find(b => b.id === id)! }
    torre(t)
    carrozzeria(t, object)
    // One group for the two, so that they share their draw calls.
    const houses = palazzi([{ replace: [], palazzi: [condominio(t), palazzina(t)] }], ground, mobile, false, mobile ? 145 : 450)
    object.add(houses.object)
    obstacles.push(...houses.obstacles)
    deposito(t)
    portici(t)
    testata(t)
    vetrata(t)
    vetrine(t)
    capannoGraffiti(t, object)
    verde(t)
    tenda(t)
    torrino(t)
    const vialetto = passeggiata(t, ground)
    vialetto.userData.range = mobile ? 150 : 400
    object.add(vialetto)
    object.add(k.build({
      white: paint(0xdddcd5, 'smooth'), lime: paint(0xccc6b8), stone: paint(0xc0bbb0), sand: paint(0xb4a997),
      plinth: paint(0x937969), ochre: paint(0xc08c6b), rust: paint(0x874c40), roof: paint(0x978f86),
      tiles: paint(0x9f7158, 'tiles'), charcoal: paint(0x57524d), steel: paint(0x8c9497, 'smooth'),
      metal: paint(0x585856, 'smooth'), dark: paint(0x30353b, 'smooth'), glass: paint(0x475862, 'smooth'),
      aluminium: paint(0xb8c4c6, 'smooth'), blue: paint(0x334a60, 'smooth'), sky: paint(0x526d7d, 'smooth'),
      burgundy: paint(0x733e42, 'smooth'), silver: paint(0xa6a6aa, 'smooth'), teal: paint(0x397d76, 'smooth'),
      lit: backlit(paint(0xd7e9f4, 'smooth')), lightbox: backlit(paint(0x497ba4, 'smooth')),
      warm: backlit(paint(0xd39c7b, 'smooth')), pietra: paint(0x9c9484, 'stone'), travertino: paint(0xc2b69a), arbusto: paint(0x566b3f, 'smooth'), verdepalo: paint(0x2f6b4a, 'smooth'), azzurro: paint(0x5c8fc0, 'smooth'), legno: paint(0x5e4a36, 'smooth'), tela: paint(0xe4e2da, 'smooth'), intonaco: paint(0xdccdb0), vetro: paint(0x2f3a40, 'smooth'), faro: backlit(paint(0xf1f1ea, 'smooth')),
    }))
    return { object, obstacles }
  },
} satisfies Place
