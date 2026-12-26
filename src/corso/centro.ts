import type { Block } from './types.ts'

// Corso Mazzini, tratto centrale (Via Paul Harris - Via Macallè), con Piazza XI Settembre.
// Rings in metri locali [x, z], antiorari sulla mappa; il Palazzo degli Uffici (4cf603496c134f95-0) è escluso: sarà modellato a parte.

const block: Block = {
  replace: [
    '398077861a54458e-0',
    '254eed0ee4624544-0',
    '5a4113ad9fb44483-0',
    '93ab29baf9da4254-0',
    '181df4ce7988456d-0',
    '7271d4e853ea428d-0',
    'eb5ff36ed9524ef4-0',
    '4d5271d1fc8c4a06-0',
    'e4011849c6b64e00-0',
    'cb2f143a23c14b60-0',
    'ed57b33faed64e58-0',
    '3a7ff67e691e4284-0',
    '1f5373ebe2514dfd-0',
    '326c486a455c4690-0',
    'b691882376d64899-0', // small outline in the middle of the Corso at Via Cesare Marini, absent from the photos of 2026
  ],
  palazzi: [
    // ---- 398077861a54458e-0
    {
      name: 'Palazzo rosso e bianco (H&M)',
      ring: [[-371.27, -811.5], [-364.36, -794.34], [-343.95, -802.56], [-350.87, -819.72]],
      ground: 5.6, floor: 4.2, floors: 2, bay: 4.8,
      look: { wall: '#b8503c', trim: '#e7e1d3', base: '#e3ded1', rustic: true, quoins: '#e7e1d3', shutters: null, hood: true, rail: 'stone', railColor: '#e7e1d3', awning: null, bands: true, pilasters: '#e7e1d3' },
      sides: { 0: { rows: ['BCCB', 'BBBB'], shops: 'SPSS' }, 2: { blank: true }, 3: { blank: true } },
      roof: { kind: 'hip', color: '#a35f48', pitch: 0.53, over: 0.6 },
    },
    {
      name: 'Palazzo arancio (AXA)',
      ring: [[-377.74, -827.55], [-371.27, -811.5], [-350.87, -819.72], [-356.55, -833.81]],
      ground: 4.6, floor: 3.6, floors: 3, bay: 3.5,
      look: { wall: '#e0a35f', trim: '#ecd6ae', base: '#cdbf9f', rustic: false, shutters: '#4a3a2e', hood: false, rail: 'iron', railColor: '#26231f', awning: null, bands: true, pilasters: '#ecd6ae' },
      sides: { 0: { rows: ['BBBB', 'BBBB', 'BBBB'], shops: 'SSPS' }, 1: { blank: true }, 2: { blank: true } },
      roof: { kind: 'hip', color: '#5c6468', pitch: 0.32, over: 0.8 },
    },
    {
      name: 'Corpo retrostante (3980)',
      ring: [[-311.45, -844.15], [-346.82, -833.42], [-347.73, -836.42], [-356.55, -833.81], [-350.87, -819.72], [-343.95, -802.56], [-364.36, -794.34], [-303.82, -817.34]],
      ground: 4.6, floor: 3.4, floors: 4, bay: 5.0,
      look: { wall: '#d6cdb8' },
      sides: { 3: { blank: true }, 4: { blank: true }, 7: { blank: true } },
      roof: { kind: 'flat', color: '#c8c8c2' },
    },
    // ---- 254eed0ee4624544-0
    {
      name: 'Palazzo rosa (angolo Via del Tembien)',
      ring: [[-390.5, -858.0], [-379.7, -831.72], [-361.2, -839.32], [-365.17, -848.99], [-368.6, -847.36], [-367.68, -845.34], [-370.96, -844.07], [-374.34, -852.79], [-378.3, -863.01]],
      ground: 4.8, floor: 3.5, floors: 4, bay: 3.6,
      look: { wall: '#d28b92', trim: '#ebe0cc', base: '#d9cfba', rustic: true, shutters: null, blind: '#e9e5da', hood: false, rail: 'iron', railColor: '#3f7e6a', awning: null, bands: true, pilasters: '#ebe0cc' },
      sides: { 0: { rows: ['WBWBWBWB', 'WBWBWBWB', 'WWWWWWWW', 'WBWWWWBW'], shops: 'SSPSSSSS' }, 2: { blank: true }, 3: { blank: true }, 4: { blank: true }, 5: { blank: true }, 6: { blank: true }, 7: { blank: true }, 8: { blank: true } },
      roof: { kind: 'hip', color: '#6a5a52', pitch: 0.36, over: 0.8 },
    },
    {
      name: 'Palazzo giallo (nord)',
      ring: [[-395.22, -873.66], [-392.54, -862.97], [-390.5, -858.0], [-378.3, -863.01], [-379.54, -866.2], [-373.02, -867.89], [-373.39, -868.74], [-375.82, -878.52]],
      ground: 4.6, floor: 3.4, floors: 3, bay: 3.6,
      look: { wall: '#e2c065', trim: '#efe3c4', base: '#d6caa8', rustic: false, shutters: '#5a4a3a', hood: false, rail: 'iron', railColor: '#26231f', awning: null, bands: true },
      sides: { 0: { run: 2, rows: ['WBBW', 'WWWW', 'WWWW'], shops: 'SPSS' }, 2: { blank: true }, 3: { blank: true }, 4: { blank: true }, 6: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c', pitch: 0.45, over: 0.7 },
    },
    {
      name: 'Corpo retrostante (254e)',
      ring: [[-357.2, -852.79], [-365.17, -848.99], [-361.2, -839.32], [-379.7, -831.72], [-351.91, -839.49]],
      ground: 4.6, floor: 3.4, floors: 4, bay: 5.0,
      look: { wall: '#d8cdb6' },
      sides: { 0: { blank: true }, 1: { blank: true }, 4: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c' },
    },
    {
      name: 'Corpo retrostante (254e) 2',
      ring: [[-364.06, -870.22], [-368.3, -881.29], [-395.22, -873.66], [-375.82, -878.52], [-373.39, -868.74], [-373.02, -867.89]],
      ground: 4.6, floor: 3.4, floors: 4, bay: 5.0,
      look: { wall: '#d8cdb6' },
      sides: { 0: { blank: true }, 3: { blank: true }, 5: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c' },
    },
    // ---- 5a4113ad9fb44483-0
    {
      name: 'Palazzo beige con lesene rosa (5a41)',
      ring: [[-402.02, -897.25], [-397.22, -880.41], [-367.72, -888.54], [-372.6, -905.3]],
      ground: 4.8, floor: 3.5, floors: 3, bay: 3.6,
      look: { wall: '#dfb597', trim: '#ecdcc4', base: '#d6c8ad', rustic: false, shutters: '#4a3a2e', hood: false, rail: 'stone', railColor: '#ecdcc4', awning: null, bands: false, pilasters: '#d99591' },
      sides: { 0: { rows: ['WBWBW', 'WWWWW', 'WWWWW'], shops: 'SSPSS' }, 2: { blank: true }, 3: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c', pitch: 0.45, over: 0.7 },
    },
    // ---- 93ab29baf9da4254-0
    {
      name: 'Palazzo Rizzo',
      ring: [[-411.11, -944.95], [-400.43, -905.42], [-375.32, -912.51], [-378.7, -924.9], [-392.25, -921.05], [-393.13, -924.11], [-389.69, -925.08], [-392.09, -933.83], [-395.57, -932.85], [-396.64, -936.3], [-382.83, -940.29], [-385.79, -952.06]],
      ground: 5.2, floor: 4.2, floors: 3, bay: 3.7,
      look: { wall: '#c8845f', trim: '#e3d7c0', base: '#cbbea6', rustic: true, quoins: '#e3d7c0', shutters: '#2d2a26', hood: true, rail: 'stone', railColor: '#e3d7c0', awning: null, bands: true },
      sides: { 0: { rows: ['CCWWCCCWWCC', 'AAAA...AAAA', 'WWWWWWWWWWW'], shops: 'SSSPSSSSPSS' }, 1: { blank: true }, 2: { blank: true }, 3: { blank: true }, 4: { blank: true }, 5: { blank: true }, 6: { blank: true }, 7: { blank: true }, 8: { blank: true }, 9: { blank: true }, 10: { blank: true }, 11: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c', pitch: 0.49, over: 0.8 },
    },
    // ---- 181df4ce7988456d-0
    {
      name: 'Edificio basso (181d)',
      ring: [[-418.46, -963.34], [-415.36, -953.46], [-413.62, -953.92], [-392.08, -959.68], [-394.89, -969.77]],
      ground: 4.5, floor: 3.5, floors: 3, bay: 3.4,
      look: { wall: '#d8ccb4', trim: '#e8dfca', base: '#cfc3a8', rustic: false, shutters: null, blind: '#d6d0c0', rail: 'iron', railColor: '#26231f', awning: null },
      sides: { 0: { rows: ['WWW', 'WWW', 'WWW'], shops: 'SPS' }, 1: { blank: true }, 2: { blank: true }, 3: { blank: true } },
      roof: { kind: 'gable', color: '#c9ccd0', pitch: 0.25, over: 0.5 },
    },
    // ---- 7271d4e853ea428d-0
    {
      name: 'Palazzo giallo con cortile (7271)',
      ring: [[-427.13, -993.33], [-420.3, -968.38], [-384.26, -978.37], [-391.36, -1003.23]],
      holes: [[[-401.77, -990.13], [-399.95, -984.29], [-410.92, -981.36], [-412.78, -987.34]]],
      ground: 4.8, floor: 3.7, floors: 4, bay: 4.4,
      look: { wall: '#dcc28a', trim: '#ebe0c8', base: '#cfc3a8', rustic: false, shutters: null, hood: false, rail: 'iron', railColor: '#26231f', awning: null, bands: true, blind: '#cfc6b2' },
      sides: { 0: { rows: ['BBBBBBB', 'BBBBBBB', 'WWWWWWW', 'WWWWWWW'], shops: 'SSSPSSS' }, 2: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c', pitch: 0.49, over: 0.8 },
    },
    // ---- eb5ff36ed9524ef4-0
    {
      name: 'Palazzo giallo con cantonale a bugne (eb5f)',
      ring: [[-435.02, -1023.3], [-428.45, -998.77], [-384.06, -1011.27], [-388.39, -1028.64], [-384.94, -1029.71], [-386.58, -1034.9]],
      holes: [[[-403.89, -1021.65], [-401.71, -1013.07], [-405.0, -1012.11], [-405.6, -1014.25], [-421.01, -1009.74], [-423.0, -1017.06]]],
      ground: 4.8, floor: 3.6, floors: 4, bay: 4.6,
      look: { wall: '#e0b552', trim: '#d9d2c0', base: '#cfc6b0', rustic: false, quoins: '#d9d2c0', shutters: null, blind: '#8a6a3a', hood: false, rail: 'iron', railColor: '#26231f', awning: null, bands: false },
      sides: { 0: { rows: ['BBBBBB', 'BBBBBB', 'WWWWWW', 'WWWWWW'], shops: 'SSSPSS' }, 2: { blank: true }, 3: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c', pitch: 0.49, over: 0.8 },
    },
    // ---- 4d5271d1fc8c4a06-0
    {
      name: 'Palazzo arancio con cantonali di pietra (Tosti, KIKO)',
      ring: [[-443.91, -1057.58], [-437.03, -1027.89], [-420.82, -1032.58], [-428.47, -1061.74]],
      ground: 4.5, floor: 3.4, floors: 3, bay: 3.8,
      look: { wall: '#eaa855', trim: '#e4dccb', base: '#bdb6a5', rustic: false, quoins: '#e4dccb', shutters: '#5a3a2a', hood: false, rail: 'bars', railColor: '#26231f', awning: '#8a6a4a', bands: false },
      sides: { 0: { rows: ['BBBBBBBB', 'BBBBBBBB', 'WWWWWWWW'], shops: 'SSSPSSSS' }, 2: { blank: true }, 3: { blank: true } },
      roof: { kind: 'hip', color: '#6b4a3a', pitch: 0.4, over: 1.3 },
    },
    // ---- e4011849c6b64e00-0
    {
      name: 'Blocco bianco a balconi angolari',
      ring: [[-449.47, -1077.2], [-445.32, -1062.07], [-424.39, -1067.72], [-424.08, -1066.58], [-412.0, -1066.0], [-404.0, -1076.0], [-404.0, -1082.25], [-405.36, -1081.89], [-407.03, -1087.02]],
      ground: 4.8, floor: 3.0, floors: 6, bay: 3.9,
      look: { wall: '#ecebe5', trim: '#d8d6cf', base: '#c9c4b8', rustic: false, shutters: null, blind: '#b8b8b4', rail: 'solid', railColor: '#e9e8e2', awning: null, bands: false },
      sides: { 0: { rows: ['WWWW'], shops: 'SSPS' }, 1: { blank: true }, 2: { blank: true }, 3: { blank: true }, 4: { blank: true }, 5: { blank: true }, 6: { blank: true } },
      roof: { kind: 'flat', color: '#9a9a98' },
    },
    {
      name: 'Corpi retrostanti (e401)',
      ring: [[-415.31, -1033.96], [-389.76, -1040.99], [-396.01, -1063.34], [-398.08, -1062.97], [-399.67, -1071.19], [-361.12, -1080.6], [-357.6, -1068.97], [-389.61, -1060.41], [-386.3, -1048.51], [-341.59, -1059.85], [-353.03, -1095.93], [-404.0, -1082.25], [-404.0, -1076.0], [-412.0, -1066.0], [-424.08, -1066.58]],
      ground: 4.6, floor: 3.4, floors: 4, bay: 5.0,
      look: { wall: '#d4c4aa' },
      sides: { 1: { blank: true }, 2: { blank: true }, 3: { blank: true }, 4: { blank: true }, 5: { blank: true }, 6: { blank: true }, 7: { blank: true }, 8: { blank: true }, 9: { blank: true }, 10: { blank: true }, 11: { blank: true }, 12: { blank: true }, 13: { blank: true }, 14: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c' },
    },
    // ---- cb2f143a23c14b60-0
    {
      name: 'Palazzo rosa chiaro (Kasanova, Stroili Oro)',
      ring: [[-383.77, -792.19], [-388.27, -806.5], [-402.58, -802.0], [-398.08, -787.69]],
      ground: 4.8, floor: 4.6, floors: 1, bay: 3.8,
      look: { wall: '#e8cdbc', trim: '#e9ddc2', base: '#d6b672', rustic: true, shutters: null, hood: false, rail: 'iron', railColor: '#4a2f28', awning: null, bands: true },
      sides: { 0: { rows: ['BBBB'], shops: 'APAA' }, 1: { blank: true }, 2: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c', pitch: 0.27, over: 0.6 },
    },
    {
      name: 'Palazzo ocra con balaustre di pietra',
      ring: [[-388.27, -806.5], [-393.18, -822.1], [-409.87, -815.18], [-405.44, -801.1], [-402.58, -802.0]],
      ground: 4.8, floor: 3.7, floors: 3, bay: 3.9,
      look: { wall: '#e2a76c', trim: '#ecd9b2', base: '#cfc2a6', rustic: false, shutters: '#4a3a2e', hood: false, rail: 'stone', railColor: '#e9dcc0', awning: null, bands: true, pilasters: '#ecd9b2' },
      sides: { 0: { rows: ['BBBB', 'BBBB', 'BBBB'], shops: 'SSPS' }, 2: { blank: true }, 3: { blank: true }, 4: { blank: true } },
      roof: { kind: 'hip', color: '#6b4a3a', pitch: 0.4, over: 1.0 },
    },
    {
      name: 'Corpi retrostanti (cb2f)',
      ring: [[-442.24, -801.76], [-470.1, -786.14], [-463.52, -765.44], [-383.77, -792.19], [-398.08, -787.69], [-402.58, -802.0], [-405.44, -801.1], [-409.87, -815.18]],
      ground: 4.6, floor: 3.4, floors: 4, bay: 5.0,
      look: { wall: '#d6c6ac' },
      sides: { 4: { blank: true }, 5: { blank: true }, 6: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c' },
    },
    // ---- ed57b33faed64e58-0
    {
      name: 'Palazzo in mattone rosso con cortile (ed57)',
      ring: [[-395.05, -828.28], [-402.7, -855.7], [-441.35, -842.53], [-432.91, -814.62]],
      holes: [[[-412.27, -840.66], [-411.04, -836.19], [-429.41, -831.24], [-430.56, -835.33]]],
      ground: 4.8, floor: 3.5, floors: 4, bay: 4.4,
      look: { wall: '#c9795c', trim: '#e6dac4', base: '#d9ccb2', rustic: false, shutters: null, hood: false, rail: 'iron', railColor: '#26231f', awning: null, bands: true, blind: '#cfc6b2' },
      sides: { 0: { rows: ['BBBBBBBB', 'BBBBBBBB', 'WWWWWWWW', 'WWWWWWWW'], shops: 'SSPSSSPS' }, 1: { blank: true }, 2: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c', pitch: 0.49, over: 0.8 },
    },
    // ---- 3a7ff67e691e4284-0
    {
      name: 'Palazzo sulla piazza (braccio nord, tetto bianco)',
      ring: [[-404.69, -864.75], [-408.0, -874.35], [-412.93, -888.64], [-462.98, -870.98], [-455.5, -849.0], [-455.0, -848.9], [-455.0, -848.9], [-449.59, -847.86], [-450.19, -849.6], [-433.92, -855.13], [-437.96, -867.64], [-427.47, -871.47], [-422.74, -858.9]],
      ground: 4.8, floor: 3.4, floors: 4, bay: 3.5,
      look: { wall: '#cd7e52', trim: '#e7dcc6', base: '#d7cdb8', rustic: true, shutters: null, blind: '#b9b4a6', hood: true, rail: 'iron', railColor: '#26231f', awning: null, bands: true },
      sides: { 0: { run: 2, rows: ['WWWWWWW'], shops: 'SSSSSSS' }, 3: { blank: true }, 6: { blank: true }, 7: { blank: true }, 8: { blank: true }, 9: { blank: true }, 10: { blank: true }, 11: { blank: true }, 12: { blank: true } },
      roof: { kind: 'hip', color: '#cfd2d4', pitch: 0.32, over: 0.6 },
    },
    {
      name: 'Palazzo a nord-ovest (3a7f)',
      ring: [[-487.46, -838.0], [-455.0, -838.0], [-455.0, -848.9], [-455.5, -849.0], [-462.98, -870.98], [-494.87, -859.73]],
      ground: 4.6, floor: 3.4, floors: 4, bay: 5.0,
      look: { wall: '#c9b79c' },
      sides: { 0: { blank: true }, 1: { blank: true }, 3: { blank: true } },
      roof: { kind: 'hip', color: '#8a6a52' },
    },
    {
      name: 'Corpi retrostanti (3a7f)',
      ring: [[-473.44, -796.85], [-459.3, -802.33], [-454.16, -807.58], [-437.53, -812.67], [-449.59, -847.86], [-455.0, -848.9], [-455.0, -838.0], [-487.46, -838.0]],
      ground: 4.6, floor: 3.4, floors: 4, bay: 5.0,
      look: { wall: '#d6c3a6' },
      sides: { 3: { blank: true }, 4: { blank: true }, 5: { blank: true }, 6: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c' },
    },
    // ---- 1f5373ebe2514dfd-0
    {
      name: 'Palazzo con piano terra in pietra ad archi (Vodafone, TIM)',
      ring: [[-433.41, -963.33], [-441.57, -990.34], [-442.4, -993.08], [-444.93, -995.2], [-454.5, -983.78], [-450.02, -984.34], [-446.46, -973.75], [-451.95, -972.11], [-455.29, -982.83], [-459.06, -978.34], [-460.5, -980.57], [-461.77, -982.6], [-459.71, -977.99], [-460.72, -977.66], [-458.39, -969.95], [-457.58, -970.26], [-455.61, -964.99], [-456.76, -964.53], [-454.47, -956.97]],
      ground: 5.0, floor: 3.6, floors: 4, bay: 3.6,
      look: { wall: '#d8c59c', trim: '#e8ddc0', base: '#9b988f', rustic: true, shutters: null, hood: false, rail: 'iron', railColor: '#26231f', awning: null, bands: true, blind: '#cfc6b2' },
      sides: { 0: { run: 3, rows: ['BBBBBBBBB', 'BBBBBBBBB', 'WWWWWWWWW', 'WWWWWWWWW'], shops: 'AAGAAPAAG' }, 3: { blank: true }, 4: { blank: true }, 5: { blank: true }, 6: { blank: true }, 7: { blank: true }, 8: { blank: true }, 9: { blank: true }, 10: { blank: true }, 11: { blank: true }, 12: { blank: true }, 13: { blank: true }, 15: { blank: true }, 16: { blank: true }, 17: { blank: true }, 18: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c', pitch: 0.45, over: 0.8 },
    },
    {
      name: 'Corpi retrostanti (1f53)',
      ring: [[-487.19, -969.05], [-479.91, -947.98], [-433.41, -963.33], [-454.47, -956.97], [-456.76, -964.53], [-461.78, -962.54], [-463.57, -967.98], [-458.39, -969.95], [-460.72, -977.66]],
      ground: 4.6, floor: 3.4, floors: 4, bay: 5.0,
      look: { wall: '#cdb79a' },
      sides: { 0: { blank: true }, 2: { blank: true }, 3: { blank: true }, 4: { blank: true }, 5: { blank: true }, 6: { blank: true }, 7: { blank: true }, 8: { blank: true } },
      roof: { kind: 'hip', color: '#9b5a4a' },
    },
    {
      name: 'Corpi retrostanti (1f53) 2',
      ring: [[-462.21, -983.59], [-461.77, -982.6], [-460.5, -980.57], [-459.06, -978.34], [-455.29, -982.83], [-455.55, -983.65], [-454.5, -983.78], [-444.93, -995.2], [-495.03, -992.98], [-488.67, -974.8], [-482.67, -976.88], [-484.35, -981.19], [-468.98, -981.49], [-465.35, -983.65], [-462.51, -983.6], [-462.63, -983.98], [-462.39, -983.59]],
      ground: 4.6, floor: 3.4, floors: 4, bay: 5.0,
      look: { wall: '#cdb79a' },
      sides: { 0: { blank: true }, 1: { blank: true }, 2: { blank: true }, 3: { blank: true }, 5: { blank: true }, 6: { blank: true }, 7: { blank: true }, 8: { blank: true }, 9: { blank: true }, 10: { blank: true }, 11: { blank: true }, 12: { blank: true }, 13: { blank: true } },
      roof: { kind: 'hip', color: '#9b5a4a' },
    },
    // ---- 326c486a455c4690-0
    {
      name: 'Palazzo giallo anni 50 (angolo Via Arabia)',
      ring: [[-448.0, -1016.78], [-454.37, -1041.15], [-454.38, -1041.2], [-454.72, -1041.11], [-471.82, -1036.63], [-470.74, -1032.46], [-465.87, -1033.73], [-463.72, -1023.92], [-467.35, -1023.8], [-466.37, -1013.98], [-448.83, -1015.36]],
      ground: 5.0, floor: 3.3, floors: 4, bay: 3.6,
      look: { wall: '#d8b050', trim: '#e8dcc0', base: '#d9cfba', rustic: false, shutters: '#cfc6a8', blind: '#cfc6a8', rail: 'bars', railColor: '#f0ede6', awning: '#e8e4d6', bands: false },
      sides: { 0: { run: 2, rows: ['WWWWWWW'], shops: 'SGSPSGS' }, 3: { blank: true }, 4: { blank: true }, 5: { blank: true }, 6: { blank: true }, 7: { blank: true }, 8: { blank: true }, 9: { blank: true }, 10: { blank: true } },
      roof: { kind: 'flat', color: '#9a9a98' },
    },
    {
      name: 'Palazzo rosa con balconi rossi',
      ring: [[-454.38, -1041.2], [-457.12, -1051.65], [-474.44, -1046.77], [-471.82, -1036.63], [-454.72, -1041.11]],
      ground: 4.6, floor: 3.3, floors: 3, bay: 3.6,
      look: { wall: '#d6a88e', trim: '#e7dcc6', base: '#cfc3a8', rustic: false, shutters: null, blind: '#c9b8a0', rail: 'iron', railColor: '#8a3f33', awning: null, bands: false },
      sides: { 0: { rows: ['BBB', 'BBB', 'WWW'], shops: 'SPS' }, 1: { blank: true }, 2: { blank: true }, 3: { blank: true } },
      roof: { kind: 'flat', color: '#9a9a98' },
    },
    // ---- b691882376d64899-0
    {
      name: 'Palazzo (b691), stima',
      ring: [[-458.71, -1055.94], [-464.17, -1079.09], [-494.48, -1068.21], [-487.95, -1045.66], [-477.18, -1049.44]],
      ground: 4.6, floor: 3.2, floors: 3, bay: 3.8,
      look: { wall: '#d9b9a0', trim: '#e8dcc6', base: '#cfc3a8', rustic: false, shutters: null, hood: false, rail: 'iron', railColor: '#26231f', awning: null, blind: '#cfc6b2' },
      sides: { 0: { rows: ['WWWWWW'], shops: 'SSPSSS' }, 1: { blank: true }, 2: { blank: true }, 3: { blank: true }, 4: { blank: true } },
      roof: { kind: 'hip', color: '#b4684c', pitch: 0.45, over: 0.7 },
    },
  ],
}

export default block
