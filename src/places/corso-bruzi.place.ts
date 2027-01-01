import { Box3, IcosahedronGeometry, Matrix4 } from 'three'
import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import block from '../corso/bruzi.ts'
import { accendi } from '../lampade.ts'
import { facciata, FacadeKit } from './facciata.ts'
import { paint } from './kit.ts'

const build: Place['build'] = (ground, _, mobile) => {
  const model = palazzi([block], ground, mobile, false, undefined, { signs: false, stone: false })
  const corner = block.palazzi.find(p => p.name.startsWith("Palazzo d'angolo Corso Mazzini - Viale Trieste"))!
  const { ring } = corner, level = ring.reduce((s, p) => s + ground(...p), 0) / ring.length
  const k = new FacadeKit(mobile), f = facciata(k, ring[1], ring[0], level), y = corner.ground
  const near = facciata(k.details, ring[1], ring[0], level)
  f.block('pietra', 0, y - .21, 4.74, .22, 1.05)
  f.block('pietra', 0, y, 4.5, .15, 1, .77)
  f.block('pietra', 0, y + .86, 4.5, .13, 1, .77)
  for (let i = -10; i <= 10; i++) {
    const x = .217 * i
    near.block('pietra', x, y + .15, .12, .71, .94, .81)
    near.block('pietra', x, y + .25, .16, .21, .97, .78)
  }
  for (const s of [-1, 1]) {
    f.block('pietra', s * 2.16, y, .21, .98, 1)
    for (const x of [.88, 1.86]) near.block('pietra', s * x, y - .57, .25, .37, .82)
    near.block('ferro', s * 2.09, 3.13, .08, .08, .52)
    const [x, z] = f.at(s * 2.09, .49)
    k.details.add('vetro', new IcosahedronGeometry(.215, 1), new Matrix4().setPosition(x, level + 3.4, z))
    accendi('globe', [x, level + 3.4, z], { radius: 8, strength: .8 })
  }
  const balcony = k.build({ pietra: paint(0xdac6a0), ferro: paint(0x443e37, 'smooth'), vetro: paint(0xe4ddca, 'smooth') })
  balcony.userData = { zone: new Box3().setFromObject(balcony), range: mobile ? 145 : 390 }
  model.object.add(balcony)
  return model
}

export default { name: 'corso-bruzi', replace: block.replace, build } satisfies Place
