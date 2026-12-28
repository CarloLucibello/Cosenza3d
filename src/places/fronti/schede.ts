import type { Side } from '../../corso/types.ts'
import type { DetailList } from './dettagli.ts'

export type DividedFront = {
  id: string, index: number, width: number, ground: number, floor?: number, floors: number,
  side: Finish, surface: 'stone' | 'seta',
  neighbour: { side: Finish, floors: number, atFoot?: boolean },
  beforeNeighbour?: DetailList, neighbourDetails?: DetailList, details: DetailList
}

type Finish = Side & {wall:string, rows:string[]}

export const sud = {
  id:'af5804e473d043e9-0:18', index:0, width:11.1, ground:3.38, floors:2, surface:'stone',
  neighbour:{
    floors:2,
    side:{wall:'#deb872',base:'#bca47d',shops:'GG',rows:['WWW','SSS'],
      storeys:[{},{wall:'#a4543d'}],trim:'#d6c6a9',shutters:'#694632',frames:'#745b4b',glass:'#646a65',rollers:['013','010']}
  },
  side:{
    wall:'#ab9575', base:'#9b8e79', trim:'#857662', frames:'#575548', glass:'#40453d',
    gate:'#77766a', shutters:null, blind:'#465343', rail:'iron', railColor:'#3b3b34',
    shops:'..PG', shopWidths:[3.36,2.18,1.92,3.64], shopOpenings:[0,0,.94,2.35],
    rows:['CCWB','CCWB'], bayWidths:[3.36,2.18,1.92,3.64], openingWidths:[.89,.9,.70,1.32],
    rollers:['1106','1001'], balconyOut:.6, balconyWidth:2.8, reveal:.23,
    front:2.45, head:2.54, sill:.88, storeys:[{balconyOut:.51},{wall:'#a99a81'}]
  },
  beforeNeighbour:[
    {kind:'slab',span:[0,{right:0}],low:['roof',-.24],high:['roof',-.13],out:.39,color:'#6b5041'},
  ],
  neighbourDetails:[
    {kind:'slab',span:[0,{right:0}],low:[1,-.17],high:[1,0],out:.18,color:'#a75d40'},
  ],
  details:[
    {kind:'pipe',span:{centers:[.1,{ratio:.51},{right:.13}],half:.055},low:['street',-.65],high:['roof',-.12],out:.13,color:'#6c5a47'},
    {kind:'cooler',s:{ratio:.72},y:[1,.33]},
    {kind:'cooler',s:{right:.66},y:[0,-.92]},
    {kind:'planter',s:{bay:0,offset:-.63},floor:1,offset:.28,inset:.10,width:1.16,leaves:.52},
    {kind:'planter',s:{right:1.42},floor:0,offset:.32,inset:-.02,width:1.36,leaves:.41},
  ]
} satisfies DividedFront

export const seta = {
  id:'e889794ae8544514-0:3', index:22, width:12.8, ground:0, floor:3.23, floors:4, surface:'seta',
  neighbour:{
    floors:3, atFoot:true,
    side:{wall:'#c8b188',rows:['WWWWWWW','WWWWWWB','WWWWWWB'],
      shutters:'#755f47',rail:'bars',railColor:'#392f25',balconyOut:.51,balconyWidth:1.75}
  },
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
  },
  details:[
    {kind:'slab',span:{centers:[.14,{right:.15}],half:.06},low:['foot',0],high:['roof',-.14],out:.13,color:'#625547'},
    {kind:'eachStorey',from:1,details:[
      {kind:'slab',span:{centers:[.62,1.66,4.24,5.25,7.63,8.5,11.46],half:.07},
        low:['storey',-.34],high:['storey',-.18],out:.06,color:'#625547'},
    ]},
    {kind:'panel',span:[6.79,7.92],low:[3,.82],high:['roof',-.49],out:.39,color:'#887261'},
    {kind:'slab',span:[4.08,8.05],low:['roof',-.55],high:['roof',-.42],out:.74,color:'#625547'},
    {kind:'posts',centers:[4.15,5.48,6.76,7.94],low:[3,.03],high:['roof',-.5],out:.62},
    {kind:'valance',from:5.46,step:.21,count:12,low:['roof',-.81],high:['roof',-.52],out:.72,colors:['#cec2ac','#76624e']},
    {kind:'panel',span:[9.42,11.06],low:[3,1.36],high:['roof',-.58],out:.54,color:'#887261'},
    {kind:'cooler',s:{bay:5,offset:-.09},y:[2,.13]},
    {kind:'panel',span:[9.86,10.84],low:[2,.52],high:[2,.58],out:-.12,color:'#dad7cd',computer:true},
    {kind:'panel',span:[9.86,10.84],low:[2,1.04],high:[2,1.10],out:-.12,color:'#dad7cd',computer:true},
    {kind:'panel',span:[9.86,10.84],low:[2,1.56],high:[2,1.62],out:-.12,color:'#dad7cd',computer:true},
    {kind:'dish',s:11.63,y:[2,1.21],bracket:'#625547'},
    {kind:'planter',s:{bay:1,offset:-.45},floor:1,offset:.33,inset:.15,width:.53,leaves:.42},
    {kind:'planter',s:{bay:3,offset:-.31},floor:1,offset:.4,inset:.15,width:1.12,leaves:.36},
    {kind:'planter',s:{bay:5,offset:.33},floor:1,offset:.2,inset:.15,width:.4,leaves:.27},
  ]
} satisfies DividedFront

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
  } satisfies Finish,
  details:[
    {kind:'slab',span:[{right:5.19},{right:0}],low:[0,0],high:['roof',0],out:.12,color:'#966e5a'},
    {kind:'slab',span:{centers:[{right:5.34},{right:.12}],half:.07},low:[0,0],high:['roof',0],out:.16,color:'#c3b397'},
    {kind:'pipe',span:[.08,.19],low:['street',1.12],high:['roof',0],out:.16,color:'#695a49'},
    {kind:'eachStorey',details:[
      {kind:'panel',span:[0,{right:5.19}],low:['storey',-.16],high:['storey',.02],out:.11,color:'#897363'},
      {kind:'panel',span:[{right:5.19},{right:0}],low:['storey',-.035],high:['storey',.01],out:.13,color:'#785944'},
      {kind:'panel',span:{centers:[{bay:1},{bay:3}],half:1.71},low:['storey',-.11],high:['storey',.02],out:.97,color:'#985f45'},
    ]},
    {kind:'planter',s:{bay:3},floor:0,offset:.29,inset:.19,width:2.88,leaves:.8},
    {kind:'planter',s:{bay:3,offset:.46},floor:1,offset:.27,inset:.18,width:1.26,leaves:.68},
    {kind:'planter',s:{bay:1,offset:-.03},floor:2,offset:.28,inset:.15,width:.82,leaves:.39},
    {kind:'slab',span:[11.45,{right:0}],low:[0,-1.03],high:[0,-.19],out:.18,color:'#e5e3d8'},
    {kind:'panel',span:[11.45,{right:0}],low:[0,-1.08],high:[0,-1.02],out:.18,color:'#897363'},
    {kind:'slab',span:{centers:[14.95,18.1],half:.055},low:['street',.13],high:[0,-1.05],out:.08,color:'#897363'},
    {kind:'display',from:15.04,y:['street',1.08],sill:'#c3b397',
      panels:[['#664838','#a36745'],['#897059','#d4b674'],['#675951','#a18e78']]},
  ] satisfies DetailList
}
