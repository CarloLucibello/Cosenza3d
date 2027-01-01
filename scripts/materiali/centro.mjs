import { writeFileSync } from 'node:fs'
import { preparaMateriali } from './isolati.mjs'

const salva = ({ id, webp }) => writeFileSync(new URL('../../public/data/' + id + '.webp', import.meta.url), webp)

const portale = await preparaMateriali({
  id: 'duomo', zona: 'duomo', foto: 'cosenza-duomo-esterno-facciata-del-xiii-secolo-portale-01',
  sha256: '3447db9fcdfe1715256360106d89194f7386a89f92dd879347d1ccf73b32fbef',
  superfici: [
    {
      id: 'duomo-conci', ritaglio: [0, 0, 1280, 1280], colore: [207, 192, 169],
      maschere: [
        [95, 309, 64, 243, 64, 243], [43, 230, 698, 863, 698, 863],
        [1054, 1253, 106, 283, 104, 283], [1068, 1260, 695, 861, 694, 860],
      ],
      griglia: { colonne: 2, righe: 2, larghezza: 192, altezza: 176 },
    },
    {
      id: 'duomo-legno', ritaglio: [400, 660, 480, 430], colore: [126, 91, 82],
      maschere: [[9, 466, 5, 415, 5, 414]],
      griglia: { colonne: 1, righe: 1, larghezza: 456, altezza: 408 },
    },
  ],
})
portale.superfici.forEach(salva)

const teatro = await preparaMateriali({
  id: 'rendano', zona: 'storico-rendano', foto: 'rendano-cosenza-teatro-comunale-jpg',
  sha256: 'faf552895e40d9a5ad7475791c90465fa01dc116fca5d801ef32b20258691748',
  superfici: [{
    id: 'rendano-fregi', ritaglio: [0, 0, 960, 280], colore: [187, 151, 117],
    // Stemma, mascherone, rosone piccolo e grande, da sinistra e dall'alto.
    maschere: [[422, 540, 47, 137, 47, 137], [261, 342, 231, 271, 231, 271],
      [328, 358, 109, 137, 109, 137], [371, 412, 100, 130, 100, 130]],
    griglia: { colonne: 2, righe: 2, larghezza: 128, altezza: 96, bordo: 4 },
  }],
})
teatro.superfici.forEach(salva)
