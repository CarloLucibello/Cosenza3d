import type { Side } from '../../corso/types.ts'

type Finish = Side & {wall:string, rows:string[]}

export const sud = {
  width:11.1, ground:3.38,
  side:{
    wall:'#ab9575', base:'#9b8e79', trim:'#857662', frames:'#575548', glass:'#40453d',
    gate:'#77766a', shutters:null, blind:'#465343', rail:'iron', railColor:'#3b3b34',
    shops:'..PG', shopWidths:[3.36,2.18,1.92,3.64], shopOpenings:[0,0,.94,2.35],
    rows:['CCWB','CCWB'], bayWidths:[3.36,2.18,1.92,3.64], openingWidths:[.89,.9,.70,1.32],
    rollers:['1106','1001'], balconyOut:.6, balconyWidth:2.8, reveal:.23,
    front:2.45, head:2.54, sill:.88, storeys:[{balconyOut:.51},{wall:'#a99a81'}]
  } satisfies Finish
}

export const seta = {
  width:12.8, floor:3.23,
  side:{
    wall:'#968c7e', trim:'#a39684', frames:'#514d46', glass:'#32342f', blind:'#927858',
    shutters:null, rail:'bars', railColor:'#3d3b34', balconyOut:.59, balconyWidth:1.68,
    rows:['.W.W.W','.B.B.B','.B.B.B','.BCC-B'], bayWidths:[1.65,2.4,1.4,1.64,1.01,4.7],
    openingWidths:[0,1.02,.96,1.02,0,1.12], rollers:['090909','000003','000000','003107'],
    head:2.34, reveal:.19,
    storeys:[
      {sill:.28,head:2.19,blind:'#8f8270'}, {},
      {trim:'#534b3c',balconyOut:.68,balconyWidth:1.73},
      {railColor:'#524a41',balconyOut:.73,balconyWidth:1.75,frames:'#89796a',blind:'#786553'}
    ]
  } satisfies Finish
}

export const angolo = {
  ground:4.16,
  side:{
    wall:'#c7b598', base:'#a7adb7', trim:'#bda789', frames:'#686254', glass:'#566567',
    shutters:null, blind:'#a1987f', rail:'bars', railColor:'#494238',
    shops:'SS.S.', shopWidths:[4.6,5.63,4.28,4.05,1.03], shopOpenings:[3.57,4.57,0,3.18,0],
    rows:['WBWB.'], bayWidths:[4.85,3.8,1.75,4,5.19], openingWidths:[1.05,1.3,.8,1.65,0],
    rollers:['51020','62010','31260','15010','80030','04250'],
    balconyOut:.96, balconyWidth:3.42, reveal:.21, head:2.33, sill:.88, front:2.83,
    canopy:[
      {from:.15,to:5.12,high:4.03,low:3.36,out:2.83,color:'#98978e',posts:3,valance:.2},
      {from:5.14,to:11.18,high:3.94,low:2.99,out:3.18,color:'#4d9d9f',posts:3,valance:.39}
    ]
  } satisfies Finish
}
