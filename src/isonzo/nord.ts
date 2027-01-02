import type { Block, Side } from '../corso/types.ts'

/** Lato nord di via Isonzo, da via Monte Santo a via Sabotino. Campate in metri dalle foto del maggio e agosto 2026, gronde dal LiDAR; vedi docs/places/via-isonzo.md. */
const replace = [
  '932e837f3d2b4010-0',
  '76666e360e0a4477-0',
  '0005883556a644ab-0',
  '8cc150a584484aee-0',
  'b690a6e37c404735-0',
  '7d9e8ba0d74340e3-0',
]

const balaustre: Side['storeys'] = [{ rail: 'stone', railColor: '#e6e0d2' }]
const bugnato: Side['storeys'] = [{ wall: '#d8a882', rustic: true }]

const palazzi: Block['palazzi'] = [
  // stimato: nessuna foto; due volumi con tetti a falde nel LiDAR
  {
    edificio: 'E000031',
    name: 'Casa a est di via Monte Santo, corpo alto',
    ring: [[-413.6, -689.5], [-397.6, -695.5], [-405.9, -717.8], [-421.9, -711.8]],
    ground: 4.7, floor: 4.3, floors: 3,
    look: { wall: '#d8bd92', trim: '#e9dfc8', base: '#c9b594', shutters: '#5a4636', rail: 'iron', railColor: '#35302c', bands: true },
    sides: {
      // C3D-434BA73C, foto 12: un balcone per campata, di pietra al primo piano e in ferro sopra.
      0: { shops: 'SPSS', rows: ['BBBB'], storeys: balaustre, balconyOut: .75, brackets: true },
      1: { rear: true },
      2: { shops: 'GSPS', rows: ['WBBW'] },
    },
    roof: { kind: 'hip', color: '#a8705a', pitch: .17, over: .7 },
  },
  // C3D-434BA73C, foto 12–14. Paraste chiare, balaustre di pietra al primo piano e ferro al secondo su via Monte Santo e via Isonzo.
  {
    edificio: 'E000031',
    name: 'Casa d’angolo con via Monte Santo, lato est',
    ring: [[-413.6, -689.5], [-434, -681.9], [-442, -704.1], [-421.9, -711.8]],
    holes: [[[-419.7, -697.7], [-426.4, -695.3], [-427.6, -698.9], [-421, -701.5]]],
    ground: 4.9, floor: 4.25, floors: 2, heights: [3.8, 4.7],
    look: { wall: '#cfb5a1', trim: '#e8e3d5', base: '#cabaa2', shutters: null, blind: '#574941', frames: '#59483e', rail: 'iron', railColor: '#393b39', hood: true, bands: true, pilasters: '#e4e0d1' },
    sides: {
      0: { shops: 'SSPSS', rows: ['BBBBB'], rollers: ['00200', '00010'], head: 2.76, railColor: '#4a4640', brackets: true, balconyOut: .72, storeys: balaustre },
      1: { shops: 'SSPSS', rows: ['BBBBB'], rollers: ['00020', '00100'], head: 2.76, brackets: true, balconyOut: .69, storeys: balaustre },
      2: { shops: 'GWPWG', rows: ['WWWWW'] },
    },
    roof: { kind: 'court', color: '#b0644a', pitch: .48, over: .5 },
  },
  // probabile: logge crema, muri rosa, pilastri in laterizio e serrande della foto dei negozi chiusi, civico non leggibile; passo dei piani dalle solette accanto alla clinica; balconi d'angolo e muri grigi in alto dalla foto di agosto
  {
    edificio: 'E000026',
    name: 'Condominio con logge crema',
    ring: [[-463, -670.8], [-476.1, -666.2], [-483.1, -685.2], [-470.1, -689.9]],
    ground: 4.3, floor: 3.72, floors: 6,
    look: { wall: '#cf9b89', trim: '#ddd4c8', gate: '#6a5f55', base: '#a5604b', shutters: null, blind: '#7b5347', rail: 'bars', railColor: '#7a4038', loggiaColor: '#d79a86' },
    sides: {
      0: { shops: 'GGPG', rows: ['CSC', 'CCC'], bayWidths: [3.2, 7.2, 3.2], shopWidths: [3.2, 4.6, 2.6, 3.2] },
      1: { shops: 'WWWWW', rows: ['CCWWW'], wall: '#b9b2a9', base: '#a39a8f' },
      2: { rear: true },
      3: { rows: ['WWCCC'] },
    },
    roof: { kind: 'flat', color: '#b0a79b', attic: .9 },
  },
  {
    edificio: 'E000026',
    name: 'Condominio con logge crema, corpo posteriore',
    ring: [[-470.1, -689.9], [-483.1, -685.2], [-484.4, -689], [-471.7, -693.8]],
    ground: 4.4, floor: 3.1, floors: 4,
    look: { wall: '#cb8f7c', trim: '#ddd4c8' },
    sides: { 1: { rear: true }, 2: { rear: true }, 3: { rear: true } },
    roof: { kind: 'flat', color: '#a4705f', attic: .3, equipment: false },
  },
  // visto: travertino a terra, intonaco crema, logge sovrapposte coperte da un tetto rialzato, una finestra a sinistra e due a destra, ingresso arretrato e negozio con tenda blu; misure in docs/riferimenti/facciate/santoro.json. Fianco su via Monte Santo visto solo dall'alto: muro chiaro, cinque file di finestre, nessun balcone
  {
    edificio: 'E000030',
    name: 'Ex clinica Santoro',
    ring: [[-445.8, -678.1], [-463.3, -671.6], [-470.1, -689.9], [-471.1, -692.4], [-465.4, -695.4], [-453.4, -699.6]],
    street: 233.4, ground: 6, floor: 3.97, floors: 3,
    look: { wall: '#dccfb2', trim: '#c9bea6', base: '#a59a8b', rustic: true, shutters: null, blind: '#c3c8c7', rail: 'bars', railColor: '#b5a98e', loggiaColor: '#d9c49d', loggiaDepth: 1.7 },
    sides: {
      0: { shops: '.O.S.', rows: ['WLW.W'], rollers: ['90904', '80409', '70803'], bayWidths: [5.4, 6.68, 2.54, 1.1, 2.96], shopWidths: [5.4, 6.68, 1.3, 3.86, 1.44], openingWidths: [1.1, 6.6, 1.15, 0, 1.2], shopOpenings: [0, 6.6, 0, 3.5, 0], front: 4.95, head: 2.95, sill: 1.15, storeys: [{ railColor: '#4a3a35' }] },
      1: { blank: true },
      2: { rear: true },
      3: { rear: true },
      4: { rear: true },
      5: { shops: 'WWPWW', rows: ['WWWWW'] },
    },
    roof: { kind: 'hip', color: '#a4574a', pitch: .2, over: .04 },
  },
  // visto solo di scorcio ad agosto: muri chiari, cornici bianche; piani dal LiDAR, campate stimate
  {
    edificio: 'E000027',
    name: 'Casa chiara fra il condominio e il palazzo bugnato',
    ring: [[-482.6, -665.6], [-494.8, -661.1], [-501.7, -679.8], [-489.4, -684.5]],
    ground: 4.3, floor: 3.35, floors: 3,
    look: { wall: '#d3cfc3', trim: '#ece8de', base: '#b5aea0', shutters: null, blind: '#a59a88', rail: 'bars', railColor: '#55504a', bands: true },
    sides: {
      0: { shops: 'SPSS', rows: ['WBBW'] },
      1: { shops: 'WWGWW', rows: ['WWBWW'] },
      2: { rear: true },
      3: { rows: ['WWBWW'] },
    },
    roof: { kind: 'flat', color: '#b4ac9c', attic: .5 },
  },
  // visto: tre livelli su zoccolo, bugnato color pesca al piano rialzato, crema sopra, persiane verdi, sei campate B-W-B | B-W-B
  {
    edificio: 'E000028',
    name: 'Palazzo bugnato di fronte all’ex INPS',
    ring: [[-500.1, -658.7], [-530.2, -647.7], [-538.5, -673.3], [-509.1, -683.9]],
    holes: [[[-523.6, -671.4], [-518.7, -673.3], [-515, -662.8], [-519.8, -661]]],
    street: 234.4, ground: 3.6, floor: 3.95, floors: 3,
    look: {
      wall: '#d9cfae', trim: '#d9a980', base: '#a79f8a', shutters: '#2f5b5c', rail: 'iron', railColor: '#2f3436', bands: true, hood: true,
    },
    sides: {
      0: { shops: 'WWWWWW', rows: ['WWWWWW', 'BWBBWB'], bayWidths: [6.4, 4.3, 5.3, 5.3, 4.3, 6.4], storeys: bugnato },
      1: { shops: 'WWPWW', rows: ['WWWWW', 'WWBWW'], storeys: bugnato },
      2: { rear: true },
      3: { shops: 'WWPWW', rows: ['WWWWW', 'BWWWB'], storeys: bugnato },
    },
    roof: { kind: 'hip', color: '#b0745a', pitch: .13, over: .85 },
  },
  // visto: rosa con marcapiani e cantonali chiari, persiane brune, portale in pietra sotto il balcone lungo, sette campate; fianco su via Monte San Michele visto nella prima campata
  {
    name: 'Palazzo rosa con cantonali chiari',
    ring: [[-541.6, -643.7], [-567.6, -634.4], [-572, -647], [-546, -656.5]],
    street: 235.7, ground: 4.0, floor: 3.72, floors: 3,
    look: { wall: '#cda197', trim: '#e2dccf', base: '#dccbb3', shutters: '#47332c', rail: 'iron', railColor: '#3a3c3b', bands: true },
    sides: {
      0: { shops: 'WWW.WWW', rows: ['WWW.WWW', 'BWWCCWB', 'BWWCWWB'], bayWidths: [3.8, 2.65, 3.55, 5.4, 3.95, 3.45, 4.8] },
      2: { rear: true },
      3: { shops: 'WWG', rows: ['WWW', 'BWB'] },
    },
    roof: { kind: 'hip', color: '#a87864', pitch: .36, over: .7 },
  },
  // visto: arancione, cornici bianche con timpano, portale in pietra e balcone lungo nella sesta campata, attico arretrato; metà ovest e ultimi due piani stimati sullo stesso ritmo
  {
    name: 'Palazzo arancione con attico',
    ring: [[-567.6, -634.4], [-592.4, -625.5], [-596, -636.2], [-571.2, -645.1]],
    street: 237, ground: 6.0, floor: 3.65, floors: 3,
    look: { wall: '#d28a60', trim: '#e7e1d6', base: '#d0855a', shutters: '#4a3a36', rail: 'bars', railColor: '#8f9396', bands: true, hood: true },
    sides: {
      0: { shops: 'WWWWW.WW', rows: ['BWWBWCWB', 'WBWWBWBW', 'WBWWBWBW'], bayWidths: [3.2, 3.2, 3.2, 3.2, 3.2, 4.6, 2.9, 2.9], shopWidths: [3.2, 3.2, 3.2, 3.2, 3.2, 4.6, 2.9, 2.9] },
      1: { shops: 'WPW', rows: ['BWB', 'WBW'], pilasters: '#e5dbc4' },
    },
    roof: { kind: 'flat', color: '#b79a86', attic: .35, equipment: false },
  },
  {
    name: 'Palazzo arancione con attico, corpo posteriore',
    ring: [[-575.1, -643.7], [-596, -636.2], [-597.6, -641.2], [-576.8, -648.3]],
    street: 238.1, ground: 5.3, floor: 3.05, floors: 3,
    look: { wall: '#d28a60', trim: '#e7e1d6', base: '#d0855a' },
    sides: { 1: { shops: 'W', rows: ['W'], pilasters: '#e5dbc4' }, 2: { rear: true } },
    roof: { kind: 'flat', color: '#a5735c', attic: .2, equipment: false },
  },
  {
    name: 'Palazzo arancione, attico arretrato',
    ring: [[-569.1, -636.4], [-592.4, -628.1], [-595.2, -636.4], [-572, -644.7]],
    from: 16.1, ground: 0, floor: 2.9, floors: 1,
    look: { wall: '#d09a78', trim: '#cfc6ba', shutters: null, blind: '#8f7b6b' },
    sides: { 0: { rows: ['WWDWWDWW'] }, 1: { rows: ['WW'] }, 2: { blank: true }, 3: { blank: true } },
    roof: { kind: 'hip', color: '#a5735c', pitch: .1, over: .5 },
  },
  // visto solo da lontano a maggio: intonaco beige, gronda sottile, metà est liscia, fianco est cieco; balconi verso via Sabotino probabili; volumi e quote dal LiDAR, campate stimate
  {
    edificio: 'E000032',
    name: 'Edificio a corte all’angolo con via Monte Grappa',
    ring: [[-609.5, -619.7], [-640.6, -608.9], [-646.7, -627.7], [-638.7, -630.5], [-641.7, -639.8], [-647.3, -657.3], [-623.9, -664.8]],
    holes: [[[-625, -629.2], [-631, -648.7], [-639.6, -646], [-633.8, -626.5]]],
    street: 239.6, ground: 5.2, floor: 3.15, floors: 4,
    look: { wall: '#d3b083', trim: '#ddd3c0', base: '#b8a083', shutters: null, blind: '#a99c86', rail: 'bars', railColor: '#5b4a3e' },
    sides: {
      0: { shops: 'GWGWWPWWWW', rows: ['CCCCWWWWWW'] },
      1: { shops: 'WWWWW', rows: ['WCCCW'] },
      2: { rear: true },
      3: { rear: true },
      4: { rear: true },
      5: { rear: true },
      6: { shops: '..W..W..W', rows: ['..W..W..W'] },
    },
    roof: { kind: 'flat', color: '#8f7c68', attic: .35, equipment: false },
  },
  {
    edificio: 'E000032',
    name: 'Edificio a corte, piano arretrato',
    ring: [[-617.4, -623.8], [-634.8, -617.7], [-637.3, -625.2], [-625, -629.4], [-631.2, -649], [-632.9, -653.7], [-627, -655.6]],
    from: 17.8, ground: 0, floor: 2.9, floors: 1,
    look: { wall: '#cfc6b2', trim: '#d8d3c6', shutters: null, blind: '#a99c86' },
    sides: { 0: { rows: ['WWWWWW'] }, 1: { rear: true }, 2: { rear: true }, 3: { rear: true }, 4: { rear: true }, 5: { rear: true }, 6: { rear: true } },
    roof: { kind: 'flat', color: '#a3a8a8', attic: .25, equipment: false },
  },
  {
    edificio: 'E000032',
    name: 'Edificio a corte, ala nord-ovest',
    ring: [[-641.7, -639.8], [-648.9, -637.5], [-654.5, -655], [-647.3, -657.3]],
    street: 239.6, ground: 5.2, floor: 3.15, floors: 4,
    look: { wall: '#d6c6a4', trim: '#cbbfa9' },
    sides: { 0: { rear: true }, 1: { rear: true }, 2: { rear: true } },
    roof: { kind: 'flat', color: '#918471', attic: .3, equipment: false },
  },
  {
    edificio: 'E000032',
    name: 'Annesso basso su via Monte Grappa',
    ring: [[-613.4, -632.8], [-619.5, -652.7], [-614.6, -654.2], [-608.6, -634.4]],
    street: 238.8, ground: 4.3, floor: 3.2, floors: 1,
    look: { wall: '#cfc0a2', trim: '#d9cfb9', shutters: null },
    sides: { 1: { blank: true }, 2: { shops: 'GWGWW', rows: ['WWWWW'] }, 3: { blank: true } },
    roof: { kind: 'flat', color: '#85816e', attic: .3, equipment: false },
  },
]

export default { replace, palazzi } satisfies Block as Block
