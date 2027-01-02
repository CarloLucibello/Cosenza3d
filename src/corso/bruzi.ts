import type { Block } from './types.ts'

/** Zona `bruzi`: testa sud di Corso Mazzini e Piazza dei Bruzi. Rilievo da foto 2022-2024 e ortofoto 10 ott 2025; vedi scheda.md. */
const replace = [
  '470b837a11d6473f-0',
  '7558cecffddd43a2-0',
  '2099c1cfd3744094-0',
  '2b8556c7ab704a58-0',
  'd02c0b1447f749f7-0',
  '712cc84729dc4d01-0',
  '0f17dc572696418e-0',
]

// The portico palazzo: four windows between two pilasters, 7.68 m apart, small ones beside the pilasters in the attic.
const bays = '.DWWD.', attic = '.W..W.', period = [.19, 1.69, 1.94, 1.95, 1.72, .19], openings = [0, 1.33, 1.42, 1.44, 1.36, 0]
const lived = [{ blind: '#c9994f' }, { blind: '#b98679' }, { blind: '#c79a55' }, { sill: .18, head: 1.02, blind: '#4d5a58' }]

/** Cells centred on `at` (cut halfway between neighbours), with blank pads where the wall is longer than the bays. */
function cells(total: number, at: number[]) {
  const cut = at.map((c, i) => i ? (at[i - 1] + c) / 2 : 0)
  const first = Math.max(0, 2 * at[0] - cut[1]), last = Math.min(total, 2 * at.at(-1)! - cut.at(-1)!)
  const edges = [first, ...cut.slice(1), last], lead = first > .05, trail = total - last > .05
  const widths = [...lead ? [first] : [], ...edges.slice(1).map((e, i) => e - edges[i]), ...trail ? [total - last] : []]
  const fit = <T>(items: T[], blank: T) => [...lead ? [blank] : [], ...items, ...trail ? [blank] : []]
  return { widths, fit, row: (s: string) => fit([...s], '.').join('') }
}

// Viale Trieste, C3D-1D170BAF foto 3-6: each palazzo has a main axis every 6-7 m (balcony door, arch below) and a window halfway between.
// Axes in metres from the east end of each front; only the 2nd floor has the halfway windows. Measured on the photos, +-0.7 m.
const orange = (() => {
  const top = cells(21.48, [1.8, 5.4, 9, 12.5, 16.1, 19.7]), ground = cells(21.48, [5.4, 12.5, 19.7])
  return {
    shops: ground.row('AHA'), shopWidths: ground.widths, shopOpenings: ground.fit([2.5, 2.5, 2.5], 0), shopAwnings: ground.fit([null, null, null], null),
    rows: [top.row('.B.B.B'), top.row('WWWWWW')], bayWidths: top.widths, openingWidths: top.fit([1.2, 1.3, 1.2, 1.3, 1.2, 1.3], 0),
    rollers: [top.row('000000'), top.row('000000')],
  }
})()
const old = (() => {
  const axes = [3.6, 9.3, 15.3, 22.6, 28.7, 34, 39.3, 44.6], halves = [12.3, 19, 25.65, 31.35, 36.65, 41.95]
  const top = cells(47.18, [...axes, ...halves].sort((a, b) => a - b)), ground = cells(47.18, axes)
  const main = (i: number) => axes.includes([...axes, ...halves].sort((a, b) => a - b)[i])
  const floor1 = [...Array(14).keys()].map(i => main(i) ? 'B' : '.').join(''), floor2 = 'W'.repeat(14)
  return {
    shops: ground.row('QAAHSAAS'), shopWidths: ground.widths, shopOpenings: ground.fit([3, 2.3, 2.4, 2.4, 2.2, 2.4, 2.4, 2.2], 0), shopAwnings: ground.fit(Array(8).fill(null), null),
    rows: [top.row(floor1), top.row(floor2)], bayWidths: top.widths, openingWidths: top.fit(Array(14).fill(1.15), 0),
    bayWalls: top.fit([...Array(7).fill(undefined), ...Array(7).fill('#d2c28f')], undefined),
    rollers: [top.row('09009099009090'), top.row('00070000000000')],
  }
})()

const palazzi: Block['palazzi'] = [
    // foto Piazza_dei_Bruzi_..._Italia.jpg (2024): 3 piani sopra il terreno, 6 campate, cantonale bugnato a sud
    {
      name: "Palazzo giallo dell'Enel, Piazza dei Bruzi",
      ring: [[-254.41, -455.35], [-264.4, -480.97], [-280.72, -475.07], [-271.84, -449.05]],
      ground: 4.6, floor: 4, floors: 3,
      look: { wall: '#c99560', trim: '#ead8bb', base: '#ded0bb', rustic: true, quoins: '#eedec8', shutters: '#493b34', rail: 'iron', railColor: '#2d2b2c', pilasters: '#eadfc6', bands: true, hood: true },
      sides: {
        0: { shops: 'SSQSSG', rows: ['WWWWWW', 'BBBBBB', 'BBBBBB'], brackets: true, balconyOut: .66, balconyWidth: 2.45,
          shopOpenings: [3.1, 3.1, 2.66, 3, 3, 3], shopAwnings: Array(6).fill(null), rollers: ['120000', '006300', '900186'] },
      },
      roof: { kind: 'hip', color: '#b8683f', pitch: 0.3, over: 0.7 },
    },
    // Balconi ai soli estremi, sopra la vetrina Pucci.
    {
      name: 'Palazzo dei balconi, Corso Mazzini (ovest) 1',
      ring: [[-264.4, -480.97], [-272.75, -502.4], [-288.15, -496.84], [-280.72, -475.07]],
      ground: 4.2, floor: 3.98, floors: 4,
      look: { wall: '#a19480', trim: '#e7dfd1', base: '#cfc2ad', shutters: null, blind: '#dfd9cf', rail: 'horizontal', railColor: '#3e3a34' },
      sides: {
        0: { shops: 'SPSS', rows: ['WWWW', 'BWWB'], bayWidths: [6.1, 5.3, 5.3, 6.3], openingWidths: [2.4, 2.2, 2.2, 2.4],
          shopWidths: [6, 3, 7, 7], shopAwnings: Array(4).fill(null), balconyOut: 1.24, balconyWidth: 3.74,
          rollers: ['0112', '4170', '0622', '5820'], airConditioners: [[], [], [0]] },
      },
      roof: { kind: 'gable', color: '#a8452f', pitch: 0.3, over: 0.8 },
    },
    // ipotesi: edificio alto con grande pensilina bianca in sporgenza in alto (foto 2024); piani stimati
    {
      name: 'Palazzo con pensilina, Corso Mazzini (ovest) 2',
      ring: [[-272.75, -502.4], [-277.65, -514.98], [-292.51, -509.61], [-288.15, -496.84]],
      ground: 4.2, floor: 3.48, floors: 5,
      // C3D-1FFE4FA6 foto 1: sand-khaki grainy plaster, flush windows with pale roller blinds, concrete balconies with dark bar rails on some bays,
      // travertine between the shop windows and a dark band over them, deep eaves (about 1.2 m) on white rafters.
      look: { wall: '#c4b48c', trim: undefined, slabs: '#ddd8cb', base: '#cfc6b0', shutters: null, blind: '#c5c3bb', rail: 'bars', railColor: '#34312d' },
      sides: {
        0: { shops: 'SPSS', rows: ['BWBW', 'WBWW', 'BWWB'], fascia: { labels: ['', '', '', ''], color: '#d9d3c4', background: '#3a3632' } },
      },
      roof: { kind: 'hip', color: '#e6e2d8', pitch: 0.06, over: 1.2 },
    },
    // foto Dormiente_2024: zoccolo in travertino con banca, balconi a sbalzo con parapetto chiaro; piani stimati
    {
      name: 'Palazzo ocra con banca, Corso Mazzini (ovest) 3',
      ring: [[-277.65, -514.98], [-282.67, -527.84], [-296.97, -522.67], [-292.51, -509.61]],
      ground: 4.6, floor: 4.28, floors: 4,
      look: { wall: '#d9b06a', trim: '#e9e0cc', base: '#cdbfa5', shutters: null, blind: '#c9c0aa', rail: 'bars', railColor: '#e8e2d0' },
      sides: {
        0: { shops: 'SSPS', rows: ['BBBB'] },
      },
      roof: { kind: 'flat', color: '#b9b4aa', attic: 0.9 },
    },
    // ipotesi: tetto a padiglione rosso dall ortofoto; facciata non fotografata da vicino
    {
      name: "Palazzo d'angolo con Viale Trieste, Corso Mazzini (ovest) 4",
      ring: [[-282.67, -527.84], [-287.94, -541.37], [-301.7, -536.53], [-296.97, -522.67]],
      ground: 4.4, floor: 3.51, floors: 4,
      // C3D-0E06E8B8 foto 6: orange plaster, a continuous ribbon balcony on every floor, large bank windows on the ground floor.
      look: { wall: '#dba05f', trim: '#ead8b8', base: '#cdbfa5', shutters: null, blind: '#c9c0aa', rail: 'solid', railColor: '#e0cfac', bands: 'continuous' },
      sides: {
        0: { shops: 'SSSS', rows: ['CCCC'] },
      },
      roof: { kind: 'hip', color: '#b3593b', pitch: 0.45, over: 0.7 },
    },
    // Corso front from C3D-1FFE4FA6; Viale Trieste front from C3D-1D170BAF foto 3-6: one old palazzo (sagome :11 and :15) of 8 axes, 2 storeys over the ground floor.
    {
      name: "Palazzo d'angolo Corso Mazzini - Viale Trieste (ala nord del blocco Carmine)",
      ring: [[-251.23, -517.27], [-254.17, -524.23], [-260.59, -539.47], [-264.87, -549.62], [-221.15, -567.36], [-217.54, -557.37], [-197.94, -564.46], [-192.96, -547.94], [-209.06, -543.09], [-241.81, -521.23]],
      ground: 4.8, floor: 4.545, floors: 2,
      bay: 4.2,
      look: { wall: '#cbb38e', trim: '#c3ae92', base: '#dbcbb4', shutters: '#473b32', rail: 'iron', railColor: '#312b27', hood: true, bands: true, rustic: true, quoins: '#c0ad94', head: 3.03 },
      sides: {
        // Corso front, from the street left to right (north to south): sagoma :15 the two-axis front with arched shop doors and iron balconies on scrolls
        // (C3D-1FFE4FA6 foto 8), :16 and :17 the building with the portone 3.5 m wide under a stone balustrade (foto 6 and 7), :18 the last two bays.
        2: { shops: 'AA', rows: ['BB', 'WW'], bayWidths: [5.55, 5.55], shopWidths: [5.55, 5.55], wall: '#cdc2ae', shopAwnings: [null, null],
          brackets: true, balconyWidth: 2.32, balconyOut: .66, rollers: ['28', '08'] },
        1: { shops: 'AQAG', rows: ['BDBB', 'WWWW'], bayWidths: [3.55, 5.75, 3.55, 3.6], shopWidths: [3.55, 5.75, 3.55, 3.6], shopOpenings: [0, 3.5, 0, 0], bayWalls: [, '#e0cfac'],
          shopAwnings: Array(4).fill(null), brackets: true, balconyWidth: 2.32, balconyOut: .66, rollers: ['0079', '0029'], rail: 'stone', railColor: '#d5cdbb' },
        0: { shops: 'SS', rows: ['CC', 'WW'], bayWidths: [3.5, 3.5], shopWidths: [3.5, 3.5], shopAwnings: [null, null], brackets: true, balconyOut: .66, rollers: ['00', '60'] },
        // Scaled stone joints on the ground floor, brown leaves, balconies on scroll brackets.
        3: { ...old, wall: '#d8b988', trim: '#dccba6', base: '#bfab8f', front: 3.45, shutters: '#46302a', railColor: '#3a2b26', rail: 'iron', brackets: true, balconyOut: .85, balconyWidth: 2.3, sill: .55, storeys: [{ rustic: true }, { rustic: true }] },
        9: { shops: 'SS', rows: ['CC', 'WW'], rail: 'stone', railColor: '#d5cdbb', canopy: [{ from: .15, to: 10, high: 8.6, low: 8.46, out: 1.8, color: '#978779', posts: 0 }] },
      },
      roof: { kind: 'hip', color: '#a9533a', pitch: 0.12, over: 0.7 },
    },
    // C3D-1D170BAF foto 2-3: orange plaster, cream frames, 2nd floor windows without shutters. Three arches, balconies on the arch axes.
    {
      name: 'Palazzo arancio di Viale Trieste (AVIS)',
      ring: [[-197.94, -564.46], [-201.25, -575.44], [-221.15, -567.36], [-217.54, -557.37]],
      ground: 4.8, floor: 4.545, floors: 2,
      bay: 3.6,
      look: { wall: '#e6ad66', trim: '#f0e2c6', base: '#dba05b', shutters: '#46302a', rail: 'iron', railColor: '#3a2b26', hood: true, bands: true, rustic: true, head: 3.03 },
      sides: {
        1: { ...orange, front: 3.45, brackets: true, balconyOut: .85, balconyWidth: 2.2, storeys: [undefined, { shutters: null, sill: .55, head: 2.85, frames: '#f0ece4', glass: '#aebcc2' }] },
      },
      roof: { kind: 'hip', color: '#a9533a', pitch: 0.12, over: 0.7 },
    },
    // foto Piazza_dei_Bruzi (destra) e Carmine_esterno: facciata crema con finestre ad arco; i piani e le campate delle ali sono stimati
    {
      name: 'Convento del Carmine, corte e ali sud (comando Carabinieri)',
      ring: [[-209.06, -543.09], [-208.22, -539.94], [-207.47, -537.17], [-191.42, -542.61], [-177.71, -496.7], [-184.01, -494.63], [-191.49, -517.43], [-201.47, -514.16], [-193.99, -491.36], [-224.79, -481.25], [-241.81, -521.23]],
      holes: [[[-209.62, -522.25], [-227.42, -515.98], [-221.74, -502.16], [-205.61, -507.64]]],
      // C3D-1E7686B6 foto 16: the south wing, behind scaffolding, has rectangular windows with frames on at least four levels and a balcony with a white
      // balustrade over a large wooden portone; the LiDAR gives 16 m to the eaves.
      ground: 5.1, floor: 3.7, floors: 3,
      bay: 4.6,
      look: { wall: '#e3d9ae', trim: '#f0ead8', base: '#d9cfa6', shutters: '#8c6a45', rail: 'stone', railColor: '#ece6d8', hood: true, pilasters: '#efe8d3' },
      sides: {
        8: { shops: 'WWWPWWWW', rows: ['WWWBWWWW', 'WWWWWWWW', 'WWWWWWWW'] },
        9: { shops: 'WWWWWPWWWWW', rows: ['WWWWWBWWWWW', 'WWWWWWWWWWW', 'WWWWWWWWWWW'] },
      },
      roof: { kind: 'hip', color: '#b5603f', pitch: 0.12, over: 0.7 },
    },
    // foto Carmine_esterno (2022): facciata di 9-10 m, timpano con campanile a vela; posizione e lunghezza della navata stimate (+-4 m)
    {
      name: 'Chiesa del Carmine',
      ring: [[-184.01, -494.63], [-193.99, -491.36], [-201.47, -514.16], [-191.49, -517.43]],
      ground: 4.8, floor: 7.62, floors: 1,
      look: { wall: '#d8cca8', trim: '#e9e2cb', base: '#cfc4a0', pilasters: '#e9e2cb' },
      sides: {
        0: { shops: '.P.', rows: ['A.A'] },
      },
      roof: { kind: 'gable', color: '#b3664a', pitch: 0.2, over: 0.4 },
    },
    // Misurato sulle foto del 2009 e del 2024: campate, piani, fasce e pilastri del fronte ovest. Il fronte nord è estrapolato dallo stesso ritmo.
    {
      name: 'Palazzo a portico, lato est di Piazza dei Bruzi',
      ring: [[-183.39, -406.57], [-196.04, -442.89], [-176.48, -449.64], [-164.16, -413.4], [-166.85, -412.5]],
      core: [[-179.61, -407.93], [-190.95, -440.41], [-175.2, -445.86], [-164.16, -413.4], [-166.85, -412.5]],
      ground: 5.55, floor: 3.41, floors: 4, heights: [3.41, 3.41, 3.41, 1.4],
      look: { wall: '#d6cab2', base: '#3b3c44', shutters: null, blind: '#c79a55', rail: 'glass', railColor: '#8fb3a8', sill: .82, head: 2.62, frames: '#5b4a3f', reveal: .22 },
      sides: {
        0: { cladding: 'porfido', shops: 'OOOOOOOOOO', bayWidths: Array(5).fill(period).flat(), openingWidths: Array(5).fill(openings).flat(),
          rows: [bays.repeat(5), bays.repeat(5), bays.repeat(5), attic.repeat(5)], storeys: lived,
          rollers: ['095720' + '049970' + '009990' + '098700' + '094790', '072990' + '004600' + '093990' + '090990' + '099390', '099990' + '090990' + '099990' + '079990' + '099960'] },
        1: { cladding: 'porfido', shops: 'OOOOO', bayWidths: Array(3).fill(period).flat(), openingWidths: Array(3).fill(openings).flat(),
          rows: [bays.repeat(3), bays.repeat(3), bays.repeat(3), attic.repeat(3)], storeys: lived },
      },
      roof: { kind: 'hip', color: '#6a6d72', pitch: 0.12, over: 0.65 },
    },
    // ipotesi: stretto edificio crema visto a sinistra della torre beige nella foto 2024
    {
      name: 'Palazzo basso a tetto rosso, lato est di Piazza dei Bruzi',
      ring: [[-166.85, -412.5], [-160.43, -392.41], [-173.72, -387.84], [-180.99, -407.42], [-183.39, -406.57]],
      ground: 4.5, floor: 3.6, floors: 4,
      bay: 4.0,
      // Finestre strette e senza cornice a gruppi di tre, contate nelle foto del 2009 e del 2024 sui primi 11 m. Nel 2027 (C3D-102EAAFD foto 1): tapparelle e
      // ringhiere a barre a filo ai piani bassi, portefinestre con balconcino all'ultimo, fasce marcapiano; cinque piani come nel rilievo LiDAR (18,9 m).
      look: { wall: '#dccfae', trim: undefined, slabs: '#e6e0d0', base: '#8b8377', shutters: null, blind: '#c9c3b2', frames: '#d8d2c2', sill: .75, head: 2.55, rail: 'bars', railColor: '#3b3936', bands: true },
      sides: {
        2: { shops: 'GSSG', rows: ['DDDDDDDDDDD', 'DDDDDDDDDDD', 'DDDDDDDDDDD', 'BBBBBBBBBBB'], openingWidths: Array(11).fill(.98), balconyWidth: 1.6, balconyOut: .7,
          rollers: ['12121212121', '21212121212', '12121212121', '00000000000'] },
      },
      roof: { kind: 'hip', color: '#b0603f', pitch: 0.12, over: 0.35 },
    },
    // foto 2024: facciata ovest lunga con finestre a nastro e un vano scala in rilievo, bar al piano terra
    {
      name: 'Torre beige con pannelli solari, lato est di Piazza dei Bruzi',
      ring: [[-160.43, -392.41], [-157.6, -393.51], [-141.71, -347.05], [-155.62, -341.5], [-156.35, -343.69], [-161.44, -341.62], [-177.3, -386.82], [-173.72, -387.84]],
      ground: 4.5, floor: 3.675, floors: 4,
      bay: 4.0,
      look: { wall: '#d9ceb0', trim: undefined, slabs: '#cfc8b8', base: '#cbbfa6', shutters: null, blind: '#cfc4a8', frames: '#6a5a49', sill: .85, head: 2.4 },
      sides: {
        // West front, C3D-102EAAFD foto 9: pale stone slabs with a grid of joints, narrow flush windows with light grey roller blinds and bar rails,
        // travertine piers between the shop windows, a bar with a mesh shutter.
        5: { shops: 'SSSGGPSSGSSS', shopAwnings: [null, null, null, '#35503f', '#35503f', null, null, null, '#35503f', '#35503f', '#35503f', null], rows: ['DDDDDDDDDDDDDDDDDDDDDD', 'DDDDDDDDDDDDDDDDDDDDDD', 'DDDDDDDDDDDDDDDDDDDDDD', 'BDBDBDBDBDBDBDBDBDBDBD'], gate: '#8e9c99', wall: '#d3cab8', rail: 'bars', railColor: '#3d3a36', blind: '#b4b2aa', storeys: Array(4).fill({ rustic: true }), openingWidths: Array(22).fill(.95), airConditioners: [[1, 4, 6, 9, 11, 13, 16, 19], [0, 3, 5, 6, 8, 10, 12, 15, 18, 20], [1, 2, 4, 7, 9, 10, 12, 14, 17, 21], [0, 2, 3, 6, 8, 11, 13, 16, 18]] },
        // South end, C3D-51F2A76B foto 1: four columns of small square windows with roller blinds, no balconies, ochre plaster stained by damp, a mural and a dark timber door at street level.
        2: { shops: 'P...', rows: ['WWWW'], wall: '#c9a45c', blind: '#a6a49c', openingWidths: Array(4).fill(1.05), base: '#a9977c', rollers: ['0000', '0500', '0000', '0000'] },
        // East front, C3D-1E7686B6 foto 2: flat brown plaster, small windows in regular rows, shops with signs all along.
        1: { shops: 'SSSSSSSSSSSS', rows: ['WWWWWWWWWWWW'], wall: '#8f806a', blind: '#a39c8e', openingWidths: Array(12).fill(1), base: '#7a6d5b' },
        // Testata cieca di intonaco bruno, visibile fra i due palazzi nella foto del 2024.
        6: { blank: true, wall: '#8f806a' },
      },
      roof: { kind: 'flat', color: '#a8a399', attic: 0.6 },
    },
    // nessuna foto: colori e piani dall ortofoto (tetti piani con pannelli solari)
    {
      name: 'Palazzo lungo con pannelli solari, a sud-ovest di Piazza dei Bruzi',
      ring: [[-308.08, -398.66], [-332.59, -390.96], [-337.91, -407.66], [-277.36, -427.03], [-271.7, -410.09]],
      ground: 4.2, floor: 3.13, floors: 4,
      bay: 4.8,
      look: { wall: '#d9cdb2', trim: '#e9e2d4', shutters: null, blind: '#cfc6b2' },
      roof: { kind: 'flat', color: '#b9b4aa', attic: 0.9 },
    },
    // nessuna foto
    {
      name: 'Palazzo a tetto rosso, ovest del municipio (nord)',
      ring: [[-278.65, -404.34], [-278.06, -402.41], [-273.96, -403.81], [-273.39, -402.07], [-269.44, -403.32], [-260.8, -377.99], [-280.61, -378.1], [-286.58, -395.04], [-284.87, -395.7], [-286.89, -401.52]],
      ground: 4.5, floor: 3.69, floors: 3,
      bay: 4.4,
      look: { wall: '#d9c7a4', trim: '#e9e2d4', shutters: '#6b4c36' },
      roof: { kind: 'hip', color: '#b0603f', pitch: 0.45, over: 0.6 },
    },
    // nessuna foto
    {
      name: 'Palazzo ovest del municipio (sud)',
      ring: [[-260.8, -377.99], [-265.9, -376.23], [-263.24, -368.75], [-264.78, -368.35], [-259.54, -353.15], [-258.06, -353.73], [-255.57, -346.44], [-272.98, -340.81], [-285.44, -376.44], [-280.61, -378.1]],
      ground: 4.5, floor: 3.49, floors: 1,
      bay: 4.4,
      look: { wall: '#d6c3a0', trim: '#e9e2d4', shutters: '#6b4c36' },
      roof: { kind: 'hip', color: '#a8573b', pitch: 0.12, over: 0.6 },
    },
    // nessuna foto: grande edificio a corte con tetti a padiglione rosa (ortofoto)
    {
      name: 'Palazzo a corte, nord-ovest di Piazza dei Bruzi',
      ring: [[-300.26, -493.67], [-343.55, -480.48], [-345.67, -487.75], [-342.66, -488.77], [-352.14, -520.19], [-313.61, -532.24]],
      holes: [[[-334.5, -508.5], [-321.0, -512.5], [-318.2, -505.0], [-333.0, -500.5]]],
      ground: 4.5, floor: 3.04, floors: 3,
      bay: 4.8,
      look: { wall: '#d9a95c', trim: '#ece3cc', shutters: '#6b4c36' },
      roof: { kind: 'hip', color: '#c27a5a', pitch: 0.2, over: 0.7 },
    },
    // nessuna foto
    {
      name: 'Palazzina nord-ovest di Piazza dei Bruzi',
      ring: [[-346.35, -479.03], [-361.71, -474.23], [-375.69, -513.3], [-356.77, -519.0], [-348.21, -488.99]],
      ground: 4.2, floor: 4.27, floors: 3,
      bay: 4.4,
      look: { wall: '#d8c3a0', trim: '#e9e2d4', shutters: '#6b4c36' },
      roof: { kind: 'hip', color: '#b5603f', pitch: 0.45, over: 0.6 },
    },
]

export default { replace, palazzi } satisfies Block
