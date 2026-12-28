// npm run riferimenti -- --scarica seta-fronti
// node scripts/seta.mjs
import { writeFileSync } from 'node:fs'
import { preparaMateriali } from './materiali/isolati.mjs'

const {superfici:[intonaco]}=await preparaMateriali({
  id:'seta',
  zona:'rive-e-fondovalle',
  foto:'seta-fronti',
  sha256:'10df17404c4b6174130034e85aee3f43ab7178300369240a23bfec3a51b3f7a2',
  superfici:[{
    id:'intonaco',
    ritaglio:[487,461,200,190],
    seme:[7,28,97,145,97,145],
    numero:6,
    // Cantonali, aperture, veranda e parabola.
    escludi:[[0,5,0,189,0,189],[30,60,0,189,0,189],[62,102,0,189,0,189],
      [146,180,0,189,0,189],[99,135,0,47,0,47],[176,199,57,90,57,90]],
    colore:[218,218,218],
    griglia:{colonne:8,righe:4,larghezza:24,altezza:48,spostamenti:[0,1,4,1]},
    velatura:.36,
  }],
})
writeFileSync('public/data/seta.webp',intonaco.webp)
console.log(intonaco.maschere.length,'campioni di intonaco',intonaco.maschere)
