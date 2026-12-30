import { writeFileSync } from 'node:fs'
import { preparaMateriali } from './isolati.mjs'

const zona = 'rende-municipio'
const municipio = await preparaMateriali({
  id: 'municipio', zona, foto: 'rende-municipio-fronte-2011',
  sha256: '97ec6b60154905a6c0cc6293f2601df7a6abebbefef5f8ca95ef5129ed5a476a',
  superfici: [{
    id: 'rende-municipio', ritaglio: [600, 220, 680, 340], colore: [143, 144, 139],
    // Four courses per patch, cut halfway through the slabs.
    maschere: [
      [51, 191, 53, 190, 52, 189], [86, 224, 87, 225, 86, 224],
      [442, 579, 120, 257, 121, 258], [86, 224, 19, 156, 18, 155],
    ],
    griglia: { colonne: 2, righe: 2, larghezza: 128, altezza: 128 },
  }],
})

const chiesa = await preparaMateriali({
  id: 'san-carlo', zona, foto: 'san-carlo-fronte-2016',
  sha256: 'fdb2108730ec3a54b8351f3a2b81de465f6bc1941aa1cceb8c54d1a7d2b87540',
  superfici: [
    {
      id: 'rende-travertino', ritaglio: [2770, 1800, 420, 400], colore: [205, 198, 190],
      maschere: [[33, 358, 35, 360, 48, 366]],
      griglia: { colonne: 1, righe: 1, larghezza: 256, altezza: 256 },
    },
    {
      id: 'rende-fascia', ritaglio: [2780, 1620, 450, 180], colore: [100, 110, 109],
      maschere: [
        [9, 89, 69, 144, 74, 148], [89, 169, 74, 148, 79, 152], [169, 249, 79, 152, 83, 156],
        [249, 329, 83, 156, 88, 159], [329, 409, 88, 159, 92, 162],
      ],
      griglia: { colonne: 4, righe: 4, larghezza: 64, altezza: 64 },
    },
  ],
})

for (const { id, webp } of [...municipio.superfici, ...chiesa.superfici])
  writeFileSync(new URL('../../public/data/' + id + '.webp', import.meta.url), webp)
