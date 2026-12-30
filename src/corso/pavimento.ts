import * as THREE from 'three'
import type { Ground, Point } from '../geo.ts'
import { pavement, ribbon, type Slab } from './paving.ts'
import { nord } from './pavimento-nord.ts'

type Area={ ring:Point[], holes?:Point[][] }

// Pedestrian surface of the Corso, from Piazza Carratelli to the foot of Piazza Bilotti: OSM outlines and the stretch between the
// building fronts, minus the footprints (cut 0.25 m under the walls) and Viale Trieste.
const BASE:Area[]=[
  { ring:[[-289.4,-549.2],[-256.8,-465.3],[-254,-466.4],[-258.2,-477.8],[-255.8,-478.6],[-252.8,-470.7],[-243.8,-474],[-242.7,-470.8],[-236.3,-473.3],[-268.7,-556.6]] },
  { ring:[[-569.8,-1360],[-568.8,-1359.7],[-563.7,-1355.6],[-547.5,-1329.3],[-549.1,-1328.2],[-536.7,-1307.7],[-534.2,-1300],[-533,-1300.5],[-522,-1269.3],[-523.6,-1266.6],[-518.8,-1251.1],[-516.7,-1249.3],[-504.1,-1204.3],[-504.3,-1200],[-511.8,-1173.7],[-512.9,-1172.8],[-512,-1160],[-504.6,-1159.5],[-504.6,-1156],[-503.7,-1156.2],[-502.7,-1159.4],[-486.1,-1161.6],[-473.8,-1113.6],[-476.8,-1112.4],[-474.2,-1102.6],[-471.1,-1103.8],[-465,-1081.9],[-468.4,-1080.7],[-467.5,-1077.6],[-464.3,-1078.7],[-459,-1056.1],[-461.6,-1055.2],[-460.3,-1050.5],[-457.3,-1051.3],[-448.3,-1016.8],[-449,-1015.6],[-450.9,-1015.4],[-450.2,-1012.6],[-520,-1010.4],[-520,-993.4],[-445.7,-995.8],[-445.5,-994.9],[-442.6,-992.9],[-433.7,-963.5],[-458.3,-955.4],[-456.3,-948.8],[-435,-880.7],[-413.1,-888.3],[-405,-864.9],[-408.3,-863.8],[-406.3,-856.5],[-405.6,-854.4],[-402.9,-855.4],[-395.4,-828.5],[-396.2,-828.1],[-393.8,-821.6],[-393.3,-821.7],[-389.1,-808.2],[-363.6,-737],[-365.4,-736.3],[-364.1,-732.6],[-363.6,-732.7],[-355.6,-711.7],[-356.1,-711.5],[-351,-698.8],[-349.7,-699.3],[-346.9,-692.3],[-330.4,-647.6],[-323.5,-632.9],[-310.6,-599.3],[-319.8,-595.1],[-320,-595.7],[-321.2,-595.2],[-316.4,-583.3],[-315.2,-583.7],[-315.9,-585.5],[-307.2,-588.8],[-295.9,-560.6],[-294.1,-561.2],[-293.4,-559.5],[-272.7,-566.9],[-273.5,-569],[-270.6,-570.1],[-270.9,-570.7],[-272.7,-570.2],[-291.7,-616.8],[-291.5,-617.3],[-278.3,-623.1],[-280.7,-628],[-293.1,-623.1],[-294,-623.1],[-301.3,-641.8],[-307.8,-655.8],[-308.3,-655.6],[-317.2,-678.2],[-316.6,-678.5],[-318.5,-683.5],[-327.9,-705.9],[-327.2,-706.2],[-330.4,-714.2],[-332.8,-720.1],[-333.4,-719.8],[-361.7,-788.9],[-359.1,-789.8],[-361.3,-795.8],[-364.2,-794.7],[-377.4,-827.4],[-373,-828.7],[-374.7,-833.4],[-379.6,-832],[-392.3,-863],[-394.9,-873.5],[-388.6,-875.3],[-390.6,-882.5],[-397,-880.7],[-401.7,-897.1],[-395.2,-898.8],[-397.3,-906.6],[-400.3,-905.7],[-410.8,-944.8],[-408.3,-945.5],[-411.2,-954.8],[-415.2,-953.8],[-418.1,-963.1],[-414.2,-964.2],[-415.9,-969.9],[-420.1,-968.7],[-426.8,-993.1],[-422.5,-994.4],[-424.1,-1000.3],[-428.3,-999.1],[-434.7,-1023.1],[-430.5,-1024.1],[-432,-1029.6],[-436.9,-1028.2],[-443.6,-1057.4],[-439.7,-1058.5],[-441,-1063.5],[-445.1,-1062.4],[-449.2,-1077],[-444.9,-1078],[-446.9,-1085.5],[-450.8,-1084.4],[-457.5,-1109.8],[-453.6,-1110.9],[-454.9,-1115.4],[-455.3,-1117.1],[-459.6,-1115.9],[-463.1,-1128.2],[-458.8,-1129.4],[-460,-1133.6],[-464.9,-1132.3],[-471.2,-1155.2],[-466.5,-1156.7],[-467.9,-1162],[-471.6,-1160.9],[-485.6,-1211.1],[-450,-1220.9],[-452.7,-1231.7],[-486.8,-1222.4],[-489.2,-1234.4],[-492.7,-1247.1],[-496.3,-1260.1],[-498.6,-1260.4],[-509.1,-1293.5],[-509.4,-1293.4],[-523.9,-1326.6],[-544,-1360.1],[-548.2,-1366],[-561.3,-1366]] }
]
// Stone of the stretch that has no photograph of 2026, south of Viale Trieste.
const PALE='#d8cfbf'
const LIFT=.035, TOP=.05

const unit=(a:Point,b:Point):Point=>{ const l=Math.hypot(b[0]-a[0],b[1]-a[1]); return [(b[0]-a[0])/l,(b[1]-a[1])/l] }
const line=(path:Point[],width:number,color=PALE):Slab=>({ ring:ribbon(path,width), color, kind:'plain', lift:TOP })
const rect=([x,z]:Point,u:Point,length:number,width:number,color=PALE):Slab=>{
  const v:Point=[-u[1],u[0]], a=length/2, b=width/2
  return { ring:[[x-u[0]*a-v[0]*b,z-u[1]*a-v[1]*b],[x+u[0]*a-v[0]*b,z+u[1]*a-v[1]*b],[x+u[0]*a+v[0]*b,z+u[1]*a+v[1]*b],[x-u[0]*a+v[0]*b,z-u[1]*a+v[1]*b]], color, kind:'plain', lift:TOP }
}
/** The chain of cells of the southern Corso: a pale tile in the middle of each cell, and a side band at `half` from the axis that steps inwards between cells. */
function chain(from:Point,to:Point,count:number,step=8.95,half=3.3):Slab[] {
  const u=unit(from,to), v:Point=[-u[1],u[0]], at=(t:number,s:number):Point=>[from[0]+u[0]*t+v[0]*s,from[1]+u[1]*t+v[1]*s]
  const slabs:Slab[]=[]
  for (let k=0;k<count;k++) slabs.push(rect(at(k*step,0),u,1,1))
  for (const s of [-1,1]) {
    const path:Point[]=[at(-step/2+.6,s*half)]
    for (let k=0;k<count;k++) {
      const b=(k+.5)*step
      path.push(at(b-.6,s*half),at(b-.6,s*(half-1)),at(b+.6,s*(half-1)),at(b+.6,s*half))
    }
    path.pop(); path.pop(); path.pop(); path.pop()
    path.push(at((count-.5)*step-.6,s*half))
    slabs.push(line(path,.35))
  }
  return slabs
}

// Viale Trieste to Via Piave, measured on five street photographs of 28 December 2026 rectified to the ground and on the 2024 AGEA
// orthophoto: two chains of cells, a lane of slabs between them, square setts along the fronts and wherever the bands step inwards.
export const SOUTH={ from:[-302.55,-590.5] as Point, u:[.3722,.9281] as Point, step:8.98, first:-5, last:3, east:14.2 }
// Tones of this stretch against a daylight photograph of March 2026: less red than the common stones once lit.
const setts='#736b66', stone='#6d6a69', pale='#b2a898'
const south=():Slab[]=>{
  const {from,u,step,first,last,east}=SOUTH
  const at=(t:number,s:number):Point=>[from[0]+u[0]*t+u[1]*s,from[1]+u[1]*t-u[0]*s]
  const area=(t0:number,t1:number,s0:number,s1:number)=>[at(t0,s0),at(t1,s0),at(t1,s1),at(t0,s1)]
  /** Outline of a chain, `grow` metres outside the middle of its pale band. */
  const cells=(axis:number,grow:number)=>{
    const outer=3.15+grow, inner=1.65+grow, niche=1.1-grow
    const side=[[(first-.5)*step+1.5-grow,outer]]
    for (let k=first;k<last;k++) {
      const b=(k+.5)*step
      side.push([b-niche,outer],[b-niche,inner],[b+niche,inner],[b+niche,outer])
    }
    side.push([(last+.5)*step-1.5+grow,outer])
    return [...side.map(([t,s])=>at(t,axis+s)),...side.reverse().map(([t,s])=>at(t,axis-s))]
  }
  /** Pale band around a chain, one slab wide: every side takes the corner where it ends. */
  const course=(path:Point[],width:number)=>path.map((a,i):Slab=>{
    const b=path[(i+1)%path.length], d=unit(a,b), half=width/2
    return { ...rect([(a[0]+b[0])/2+d[0]*half,(a[1]+b[1])/2+d[1]*half],d,Math.hypot(b[0]-a[0],b[1]-a[1]),width,pale), kind:'band', lift:.055 }
  })
  const slabs:Slab[]=[
    { ring:[at(30.2,-5),at(-.2,-4.9),[-317.6,-584.2],[-320.6,-594.3],at(-11.2,-4.2),at(-47.1,-3.7),at(-50,-3.9),at(-50,20.2),at(-47.1,20.3),at(-20.4,19.9),at(30,20.1)], color:setts, kind:'inlay', lift:.04 },
    { ring:area(-50,29.9,4.7,9.35), color:stone, kind:'slabs', lift:.045 },
    { ring:area(-50,23.5,9.35,9.9), color:pale, kind:'band', lift:.055 }
  ]
  for (const axis of [0,east]) {
    slabs.push({ ring:cells(axis,.525), color:stone, kind:'slabs', lift:.045 },...course(cells(axis,0),.55))
    for (let k=first;k<=last;k++) slabs.push({...rect(at(k*step,axis),u,2.55,2.55,setts),kind:'inlay',lift:.05},{...rect(at(k*step,axis),u,1.35,1.35,pale),lift:.055})
  }
  return slabs.map(s=>({ ...s, worn:true }))
}

function bands(mobile:boolean):Slab[] {
  const s:Slab[]=[]
  // Piazza Carratelli: cells, then two nested U frames
  s.push(...chain([-280.4,-543.0],[-267.5,-509.6],5))
  s.push(line([[-249.3,-510.0],[-267.9,-503.2],[-256.1,-473.2],[-247.1,-476.8]],1.2),line([[-249.0,-504.7],[-261.1,-500.4],[-253.2,-480.0],[-250.7,-481.1]],.8))
  s.push(rect([-251,-468],unit([0,0],[.358,.934]),1,1))
  s.push(...south())
  s.push(...nord(mobile))
  // north of Via Miceli: kerb band
  s.push(line([[-560.6,-1368],[-540,-1346],[-521.7,-1322]],.4))
  return s
}

export function pavimento(ground:Ground,mobile=false):THREE.Mesh {
  const slabs:Slab[]=[...BASE.map(a=>({ ...a, color:'#807e78', kind:'setts' as const, lift:LIFT })),...bands(mobile)]
  return pavement(slabs,ground)
}
