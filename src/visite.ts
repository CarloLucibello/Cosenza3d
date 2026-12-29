// Departures of the map outside the old town. The city reads them too, to keep the landings free.

// `label` is the map caption: text, offset and alignment around the dot.
export type Caption=[string,number,number,CanvasTextAlign?]

// Views along the Corso, from south to north.
export const corsoVisits = [
  {name:'Piazza dei Bruzi',x:-222,z:-425,pose:{x:-205,y:262,z:-478,heading:190,pitch:-24},
    walk:{x:-225,z:-458,heading:170,pitch:6},label:['Piazza dei Bruzi',22,14,'left'] as Caption},
  {name:'Corso Mazzini',x:-333,z:-690,pose:{x:-262,y:266,z:-512,heading:338,pitch:-17},
    walk:{x:-310,z:-642,heading:338,pitch:6},label:['Corso Mazzini',24,12,'left'] as Caption},
  {name:'Piazza XI Settembre',x:-440,z:-922,pose:{x:-398,y:262,z:-850,heading:330,pitch:-22},
    walk:{x:-412,z:-891,heading:320,pitch:10},label:['XI Settembre',24,12,'left'] as Caption},
  {name:'Piazza Kennedy',x:-506,z:-1205,pose:{x:-489,y:255,z:-1172,heading:343,pitch:-19},
    walk:{x:-490,z:-1176,heading:331,pitch:6},label:['Piazza Kennedy',24,12,'left'] as Caption},
  {name:'Piazza Bilotti',x:-592,z:-1420,pose:{x:-545,y:270,z:-1350,heading:322,pitch:-22},
    walk:{x:-578,z:-1405,heading:330,pitch:6},label:['Piazza Bilotti',26,12,'left'] as Caption},
]
export const westVisits = [
  {id:'citta-2000',name:'Città 2000',x:-1381,z:-2259,lift:9,pose:{x:-1404,y:271,z:-2271,heading:117,pitch:-34},
    walk:{x:-1404,z:-2268,heading:104,pitch:4},label:['Città 2000',0,-65] as Caption},
  {id:'via-degli-stadi',name:'Via degli Stadi',x:-2100,z:-2225,lift:6,pose:{x:-2125,y:278,z:-2214,heading:249,pitch:-15},
    walk:{x:-2122,z:-2210,heading:249,pitch:3},label:['Via degli Stadi',40,78,'left'] as Caption},
  {id:'marulla',name:'Stadio San Vito-Gigi Marulla',x:-2429,z:-2239,lift:15,pose:{x:-2260,y:368,z:-2037,heading:313,pitch:-25},
    walk:{x:-2430.62,z:-2243.5,heading:78,pitch:3},label:['Marulla',0,-76] as Caption},
  {id:'campo-scuola',name:'Campo Scuola',x:-2600,z:-2114,lift:3,pose:{x:-2718,y:319,z:-2022,heading:55,pitch:-28},
    walk:{x:-2644,z:-2128,heading:49,pitch:1},label:['Campo Scuola',0,108] as Caption},
]

export const northVisits = [
  {id:'vaglio-lise',name:'Stazione di Vaglio Lise',x:26,z:-3162,lift:16,pose:{x:-118,y:248,z:-3150,heading:52,pitch:-17},
    walk:{x:12,z:-3215.8,heading:91,pitch:8},label:['Vaglio Lise',0,-24] as Caption},
  {id:'torre-alta',name:'Torre Alta',x:-937,z:-3355,lift:20,pose:{x:-860,y:300,z:-3220,heading:325,pitch:-20},
    walk:{x:-900,z:-3300,heading:325,pitch:4},label:['Torre Alta',0,-24] as Caption},
  {id:'parco-green',name:'Parco Nicholas Green',x:-938,z:-3793,lift:6,pose:{x:-780,y:240,z:-3745,heading:321,pitch:-34},
    walk:{x:-808,z:-3783,heading:315,pitch:0},label:['Parco Green',0,-24] as Caption},
  {id:'piscina',name:'Piscina comunale',x:-1325,z:-3507,lift:8,pose:{x:-1215,y:265,z:-3425,heading:320,pitch:-34},
    walk:{x:-1252.6,z:-3454,heading:348,pitch:2},label:['Piscina',0,-24] as Caption},
]

export const eastVisits = [
  {id:'cimitero',name:'Cimitero di Cosenza',x:1300,z:-520,lift:10,pose:{x:1390,y:420,z:-600,heading:225,pitch:-25},
    walk:{x:1335,z:-540,heading:260,pitch:2},label:['Cimitero',20,-24,'right'] as Caption},
  {id:'palasport',name:'Palasport di Casali',x:879,z:169,lift:14,pose:{x:823,y:297,z:225,heading:45,pitch:-27},
    walk:{x:913,z:168,heading:269,pitch:4},label:['Palasport',30,-40,'left'] as Caption},
  {id:'stazione-casali',name:'Stazione di Casali',x:649,z:153,lift:12,pose:{x:600,y:285,z:215,heading:38,pitch:-23},
    walk:{x:634,z:157.6,heading:98,pitch:3},label:['Stazione',0,60] as Caption},
]

export const rendeVisits = [
  {id:'via-mascagni',name:'Via Pietro Mascagni',x:-1405,z:-6070,lift:12,pose:{x:-1290,y:300,z:-5990,heading:305,pitch:-24},
    walk:{x:-1397,z:-6070,heading:270,pitch:4},label:['Via Mascagni',0,-24] as Caption},
  {id:'municipio-rende',name:'Municipio di Rende',x:-1400,z:-6396,lift:14,pose:{x:-1478,y:264,z:-6252,heading:27,pitch:-25},
    walk:{x:-1424,z:-6352,heading:28,pitch:12},label:['Municipio di Rende',0,-24] as Caption},
  {id:'palapirossigeno',name:'PalaPirossigeno',x:-2022,z:-6521,lift:14,pose:{x:-1935,y:228,z:-6448,heading:313,pitch:-16},
    walk:{x:-1968,z:-6522,heading:278,pitch:14},label:['PalaPirossigeno',0,-24] as Caption},
  {id:'lorenzon',name:'Stadio Marco Lorenzon',x:-1802,z:-4868,lift:10,pose:{x:-1690,y:265,z:-4790,heading:318,pitch:-24},
    walk:{x:-1768,z:-4852,heading:305,pitch:6},label:['Stadio Lorenzon',0,-24] as Caption},
]
