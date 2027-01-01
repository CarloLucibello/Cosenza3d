import * as THREE from 'three'
import { joinModels } from '../join.ts'
import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import { dettagli } from '../corso/sud-dettagli.ts'
import { negozi } from '../corso/negozi.ts'
import { adige } from '../corso/adige.ts'
import { conforti } from '../corso/conforti.ts'
import { piave } from '../corso/piave.ts'
import sud from '../corso/sud.ts'

export default {
  name: 'corso-sud',
  replace: sud.replace,
  build: (ground, _, mobile) => {
    // The two houses now use four fewer generic shops. Keep the displays of the blocks to the north.
    const model = palazzi([sud], ground, mobile, false, undefined, { signs: false, firstShop: 4 })
    const shops = negozi(ground, mobile)
    const sideStreet = piave(ground, mobile)
    model.object.add(dettagli(ground, mobile), shops.object)
    for (const storefronts of [adige(ground, mobile), conforti(ground, mobile).add(sideStreet.object)]) {
      const block = new THREE.Group().add(storefronts)
      joinModels(block)
      block.traverse(o => { if (o instanceof THREE.Mesh) o.userData.range = mobile ? 100 : 400 })
      model.object.add(block)
    }
    model.obstacles.push(...shops.obstacles, ...sideStreet.obstacles)
    return model
  },
} satisfies Place
