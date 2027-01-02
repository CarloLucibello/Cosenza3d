import type { Block, Look } from '../corso/types.ts'

/** Lato sud di via Isonzo, da via Monte Santo a via Sabotino, escluso l'ex INPS. Campate in metri dalle foto del maggio e agosto 2026, gronde dal LiDAR; vedi docs/places/via-isonzo.md. */
const replace = [
  '4cda378322e742ba-0:1', '4cda378322e742ba-0:8',
  'd5270f40399944c0-0',
  '42a45bd4a9d547e8-0',
  '52d24b4bf94f47a7-0',
]

const salmone: Look = { wall: '#dd9e8b', trim: '#d9dad5', base: '#dd9e8b', rustic: true, shutters: '#6d5a4c', rail: 'iron', railColor: '#3b3a38', bands: true, hood: true }
const arancio: Look = { wall: '#d58a55', trim: '#cf7f4b', base: '#c57848', shutters: '#50302a', rail: 'iron', railColor: '#4b2f28', bands: true, hood: true }
const cotto = '#ad7a60'

const palazzi: Block['palazzi'] = [
  // C3D-434BA73C, foto 15. Fasce chiare, mattoni nei parapetti, balconi alternati.
  {
    name: 'Condominio d’angolo con via Monte Santo',
    ring: [[-440.8, -665.5], [-458.9, -658.8], [-453.6, -644.6], [-435.5, -651.4]],
    ground: 4.2, floor: 3.5, floors: 6,
    look: { wall: '#e0ded9', trim: '#d4d1c9', base: '#a2604a', shutters: null, blind: '#806451', rail: 'bars', railColor: '#53443e' },
    sides: {
      // Direzione dello scatto 204°: la fascia di finestre è su via Isonzo, i balconi profondi su via Monte Santo.
      0: {
        shops: 'SSPSS', rows: ['SSSSS', 'WBWBB', 'WWBWB', 'WBWBB', 'WWBWB', 'BWBWW'], base: '#8f6a50',
        head: 2.57, bands: 'continuous', balconyOut: .81, balconyWidth: 1.86,
        storeys: [undefined, { railBase: { height: .58, color: '#b5a299', ends: true } }],
      },
      1: { rows: ['WCCW'] },
      2: { rear: true },
      3: { shops: 'SSSS', rows: ['CCCC'], wall: '#cbb894', base: '#8a5a42', railColor: '#3b3532', balconyOut: 1.8, head: 2.57 },
    },
    roof: { kind: 'flat', color: '#b0aa9c', attic: .9 },
  },
  // visto al piano terra: bugnato salmone, cornici grigio chiaro, zoccolo ruvido, due vetrine e un ingresso accanto all'ex INPS; piani alti stimati
  {
    edificio: 'E000025',
    name: 'Casa salmone accanto all’ex INPS',
    ring: [[-463.1, -656.8], [-484.1, -649.4], [-481.4, -641.7], [-460.4, -649.1]],
    ground: 5, floor: 4.1, floors: 2,
    look: salmone,
    sides: {
      0: { shops: 'SSPSSW', rows: ['BWBBWB', 'WBWWBW'] },
      1: { shops: '.W', rows: ['WW'] },
      3: { rows: ['WW'] },
    },
    roof: { kind: 'hip', color: cotto, pitch: .36, over: .7 },
  },
  {
    edificio: 'E000025',
    name: 'Casa salmone, ala ovest',
    ring: [[-468.1, -646.4], [-481.4, -641.7], [-474.2, -621.8], [-467.2, -624.3], [-472.6, -640], [-465.9, -641.9]],
    ground: 5, floor: 4.05, floors: 2,
    look: salmone,
    sides: { 1: { rear: true }, 2: { rear: true }, 3: { rear: true }, 4: { rear: true } },
    roof: { kind: 'hip', color: cotto, pitch: .1, over: .4 },
  },
  {
    edificio: 'E000025',
    name: 'Casa salmone, ala est',
    ring: [[-460.4, -649.1], [-468.1, -646.4], [-460.7, -626.9], [-453.4, -629.7]],
    ground: 5, floor: 4.05, floors: 2,
    look: salmone,
    sides: { 1: { rear: true }, 2: { rear: true }, 3: { rear: true } },
    roof: { kind: 'hip', color: cotto, pitch: .2, over: .5 },
  },
  // visto: tre livelli arancio, fasce dello stesso colore, scuri bruni, balconi singoli su mensole, gronda larga; metà ovest del fronte e prima campata su via Monte San Michele; il resto ripete il ritmo
  {
    edificio: 'E000029',
    name: 'Palazzo arancio a corte',
    ring: [[-546.9, -627], [-586.5, -612.1], [-564, -556.2], [-525.5, -571]],
    holes: [[[-554.1, -611.3], [-570.1, -605], [-557.6, -572.5], [-541.5, -578.8]]],
    street: 235.3, ground: 6.6, floor: 4.2, floors: 2,
    look: arancio,
    sides: {
      0: { shops: 'WWWWWWPWWWW', rows: ['WBWBWWBWWBW', 'WWBWWBWWBWW'] },
      1: { shops: 'WWWWWWWWPWWWWWW', rows: ['WBWWBWWBWWBWWBW', 'WWWBWWWBWWWBWWW'] },
      2: { shops: 'WWWWWPWWWWW', rows: ['WBWWBWBWWBW', 'WWWBWWWBWWW'] },
      3: { shops: 'WWWWWWWPWWWWWWW', rows: ['WBWWBWWBWWBWWWB', 'WWWBWWWBWWWBWWW'] },
    },
    roof: { kind: 'court', color: cotto, pitch: .33, over: .9 },
  },
  // visto lo spigolo verso via Monte Grappa: cantonale chiaro, muro rosa; campate stimate
  {
    name: 'Casa rosa con cantonale chiaro',
    ring: [[-599.9, -608.2], [-618.4, -601.1], [-613.2, -586.4], [-608.8, -573.9], [-591.1, -580.5]],
    street: 237.8, ground: 6.0, floor: 4.6, floors: 2,
    look: { wall: '#cf9f91', trim: '#e2ddd6', base: '#c7b9a8', shutters: '#5a4338', rail: 'iron', railColor: '#3a3836', bands: true },
    sides: {
      0: { shops: 'WWPWW', rows: ['BWBWB', 'WBWBW'] },
      3: { shops: 'WWWWW', rows: ['WWWWW'] },
      4: { shops: 'WWWPWWW', rows: ['WBWWWBW', 'WWWBWWW'] },
    },
    roof: { kind: 'hip', color: '#af8871', pitch: .22, over: .7 },
  },
  // stimato: volumi più alti e recenti verso la scalinata, solo la testata rosa si vede sopra la casa vicina
  {
    name: 'Condominio rosa verso la scalinata',
    ring: [[-618.4, -601.1], [-636.7, -594.1], [-633.7, -584.9], [-615, -591.5]],
    street: 238.7, ground: 5.4, floor: 3.05, floors: 4,
    look: { wall: '#c99b8c', trim: '#d9cfc2', base: '#a8998a', shutters: null, blind: '#9b8a78', rail: 'bars', railColor: '#59504a' },
    sides: {
      0: { shops: 'GWPWG', rows: ['WWCCW'] },
      1: { shops: 'WW', rows: ['WC'] },
      3: { rear: true },
    },
    roof: { kind: 'flat', color: '#928577', attic: .7 },
  },
  {
    name: 'Condominio rosa verso la scalinata, corpo sud',
    ring: [[-615, -591.5], [-633.7, -584.9], [-627.9, -566.8], [-608.8, -573.9]],
    street: 238.5, ground: 5.3, floor: 2.95, floors: 5,
    look: { wall: '#c99b8c', trim: '#d9cfc2', base: '#a8998a', shutters: null, blind: '#9b8a78', rail: 'bars', railColor: '#59504a' },
    sides: {
      1: { shops: 'WWWWW', rows: ['WCCWW'] },
      2: { rear: true },
      3: { rear: true },
    },
    roof: { kind: 'hip', color: '#a39682', pitch: .06, over: .5 },
  },
]

export default { replace, palazzi } satisfies Block as Block
