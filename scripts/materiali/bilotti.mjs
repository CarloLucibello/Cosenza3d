import { writeFileSync } from 'node:fs'
import { preparaMateriali } from './isolati.mjs'

const { superfici } = await preparaMateriali({
  id: 'bilotti', zona: 'bilotti', foto: 'bilotti-da-sud',
  sha256: 'effca4bf3f2c8c63a955323f8b5b478f75d19713f12d3d2d3ec5b9af4c4e91a6',
  superfici: [
    {
      id: 'lastre', ritaglio: [950, 2640, 1250, 610],
      maschere: [
        [220, 425, 398, 452, 348, 397], [344, 544, 298, 346, 251, 296],
        [555, 757, 313, 375, 262, 322], [450, 662, 434, 488, 382, 436],
        [685, 870, 288, 331, 246, 281], [480, 653, 494, 548, 447, 504],
        [465, 557, 211, 256, 191, 237], [827, 948, 329, 344, 300, 315],
      ],
      griglia: { colonne: 4, righe: 4, larghezza: 96, altezza: 48, spostamenti: [0, 1, 3, 0] },
      colore: [102, 106, 101],
    },
    {
      id: 'cubetti', ritaglio: [3100, 2640, 1450, 650],
      maschere: [[102, 1438, 86, 587, 104, 636]],
      griglia: { colonne: 1, righe: 1, larghezza: 256, altezza: 256 },
      colore: [132, 130, 121],
    },
    {
      id: 'ceramica', ritaglio: [1050, 600, 1000, 1000],
      maschere: [[497, 607, 345, 460, 359, 473]],
      griglia: { colonne: 1, righe: 1, larghezza: 128, altezza: 128 },
      colore: [100, 154, 145],
    },
  ],
})
for (const { id, webp } of superfici) writeFileSync(new URL('../../public/data/bilotti-' + id + '.webp', import.meta.url), webp)
