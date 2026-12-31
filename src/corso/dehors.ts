import * as THREE from 'three'
import { block, model, piece, populate, small, tube } from '../arredo-strada.ts'
import { random, type Ground, type Obstacle, type Point } from '../geo.ts'
import type { Spot } from '../instances.ts'
import { addPlants, kinds, plant, type Plant } from '../vegetation.ts'
import { BASIN, CHAINS } from './pavimento-nord.ts'
import { Parts } from './sculture-forme.ts'

/**
 * Planters, curved benches, umbrellas and tables from Via Adige to Piazza Kennedy. Places from the 2024 AGEA orthophoto, moved back by
 * the lean of what stands 3 m high; shapes from the photographs of 2022 and 2026.
 */
type Umbrella={ at:Point, size:[number,number], azimuth:number, mast?:number, height?:number, cloth?:string, wood?:boolean, metal?:boolean }
const north=-14.8
const UMBRELLAS:Umbrella[]=[
  { at:[-389.1,-836.7], size:[3.4,6], azimuth:-19 }, { at:[-398.8,-864.9], size:[4.6,5], azimuth:-15.5 }, { at:[-397.4,-859.6], size:[4.6,5], azimuth:-15.5 },
  // Palazzo Rizzo: a row on side masts along the lane and a lower one by the wall, then the wide ones.
  ...[0,1,2,3,4].flatMap((i):Umbrella[]=>{ const x=-417.1+i*1.07, z=-938+i*3.95; return [{ at:[x,z], size:[3.9,3.7], azimuth:north, mast:-1, height:2.62 },{ at:[x+3.9,z-1.05], size:[3.9,3.7], azimuth:north, mast:1, height:2.34 }] }),
  { at:[-412.2,-914.7], size:[5.2,7.6], azimuth:north }, { at:[-410,-905.8], size:[5.2,7.6], azimuth:north }, { at:[-421.6,-954.2], size:[5.2,5.8], azimuth:north }, { at:[-420.1,-948], size:[5.2,5.8], azimuth:north },
  // The other corners of the square (estimated).
  { at:[-403.8,-887.4], size:[4.6,4.6], azimuth:-16 }, ...[[-420.6,-889.4],[-427.2,-887.1],[-433.8,-884.7]].map(([x,z]):Umbrella=>({ at:[x,z], size:[3.8,3.8], azimuth:-19.4 })),
  // From Via Arabia to Piazza Kennedy, along the east front.
  { at:[-447.4,-1035.4], size:[3,3], azimuth:north, mast:1 }, { at:[-444.4,-1034.6], size:[3,3], azimuth:north, mast:1 }, { at:[-448.2,-1038.6], size:[3,3], azimuth:north }, { at:[-445.2,-1037.8], size:[3,3], azimuth:north },
  { at:[-451,-1054.8], size:[4,4], azimuth:north }, { at:[-452,-1060], size:[4.8,4], azimuth:north }, { at:[-453.1,-1064.2], size:[4.8,4], azimuth:north },
  { at:[-457.2,-1080.7], size:[4.6,5.4], azimuth:north }, { at:[-459.4,-1087], size:[3.2,3.8], azimuth:north }, { at:[-460.6,-1091.8], size:[3.2,3.8], azimuth:north },
  { at:[-462.1,-1098.2], size:[3.9,3.9], azimuth:north }, { at:[-463.2,-1102.2], size:[3.9,3.9], azimuth:north },
  // Piazza Kennedy: ochre cloth on wooden masts.
  { at:[-500.2,-1195.2], size:[5.4,5.8], azimuth:-5, cloth:'#e9d3a2', wood:true }, { at:[-502.8,-1189.2], size:[6.6,4.1], azimuth:-5, cloth:'#e9d3a2', wood:true }, { at:[-502.4,-1185], size:[6.6,4.1], azimuth:-5, cloth:'#e9d3a2', wood:true },
  { at:[-497.4,-1233.4], size:[4,4.2], azimuth:north, wood:true }, { at:[-498.6,-1237.9], size:[4,4.2], azimuth:north, wood:true },
  { at:[-366,-787.25], size:[3.8,3.8], azimuth:-22.3, mast:-1, metal:true, height:2.35, cloth:'#e6e5df' },
  { at:[-372.22,-771.2], size:[3.6,4.5], azimuth:-18.95, mast:1, metal:true, height:2.12, cloth:'#e8e4de' },
  { at:[-373.84,-775.87], size:[3.6,4.5], azimuth:-18.95, mast:1, metal:true, height:2.12, cloth:'#e8e4de' }
]
type Style='rattan'|'white'|'wood'|'ochre'|'caffe'
/** Table and its chairs: [x, z, azimuth, chairs, style]. */
const TABLES:[number,number,number,number,Style][]=[
  ...[[-402.5,-886.6],[-403.1,-888.7],[-404.7,-887.1],[-419.6,-889.4],[-421.4,-888.8],[-426.2,-887.1],[-428,-886.5],[-432.8,-884.8],[-434.6,-884.1]].map(([x,z]):[number,number,number,number,Style]=>[x,z,-18,2,'rattan']),
  ...[[-388.4,-838.6],[-389.9,-838.2],[-388.1,-835.6],[-389.7,-834.9],[-394.4,-848.6],[-392.8,-847.1],[-394.9,-846.2],[-393.4,-844.9],[-399.5,-866.3],[-397.9,-866.8],[-398.9,-863.4],[-397.4,-862.6],[-398,-859.9],[-396.4,-859.2]].map(([x,z]):[number,number,number,number,Style]=>[x,z,-18,x%1<-.5?4:2,'rattan']),
  ...[0,1,2,3,4,5,6,7].flatMap((i):[number,number,number,number,Style][]=>{ const x=-417.9+i*.66, z=-939+i*2.42; return [[x+.7,z-.1,north,4,'ochre'],[x+2.9,z-.8,north,4,'ochre'],...(i%2?[[x+5,z-1.3,north,2,'ochre'] as [number,number,number,number,Style]]:[])] }),
  ...[[-413.4,-916.6],[-411.1,-917.2],[-412.9,-913.8],[-410.7,-914.4],[-412,-911.8],[-411.3,-908.2],[-409,-908.8],[-410.6,-905.2],[-408.5,-905.8],[-409.6,-902.9],[-422.8,-956],[-420.6,-956.6],[-422,-952.6],[-419.9,-953.2],[-421,-949],[-418.9,-949.5],[-420,-946]].map(([x,z]):[number,number,number,number,Style]=>[x,z,north,4,'rattan']),
  ...[[-447.6,-1035.8],[-444.9,-1033.6],[-448,-1039.2],[-445.6,-1038],[-450.4,-1053.6],[-451.8,-1056],[-451.4,-1058.8],[-452.9,-1061.4],[-452.6,-1064.6],[-454.1,-1065.2],[-456.4,-1079],[-458.2,-1081.8],[-456.6,-1082.6],[-459.2,-1086],[-460.4,-1090.8],[-461.5,-1096.9],[-463.2,-1099.4],[-462.6,-1103.2]].map(([x,z]):[number,number,number,number,Style]=>[x,z,north,3,'white']),
  ...[[-497.4,-1197.6],[-499.3,-1196],[-501.6,-1196.8],[-497.8,-1194.2],[-500.8,-1193],[-499.6,-1189.6],[-502.4,-1190],[-505,-1189.4],[-500.2,-1185.6],[-503,-1185.2],[-505.4,-1185.9]].map(([x,z]):[number,number,number,number,Style]=>[x,z,-5,4,'wood']),
  ...[[-496.6,-1232.6],[-498.2,-1234.2],[-497.6,-1237.2],[-499.6,-1238.8]].map(([x,z]):[number,number,number,number,Style]=>[x,z,north,3,'white']),
  ...[[-364.31,-786.47],[-363.51,-784.53],[-362.71,-782.59],[-365.88,-785.83],[-365.08,-783.89],[-364.29,-781.94],[-361.92,-780.65],[-361.13,-778.7],[-362.71,-778.06]].map(([x,z]):[number,number,number,number,Style]=>[x,z,-22.3,2,'caffe']),
  ...[[-372.18,-770.12],[-372.89,-772.2],[-373.61,-774.28],[-374.32,-776.36],[-375.03,-778.44],[-375.75,-780.53],[-370.59,-767.97],[-369.91,-765.98]].map(([x,z]):[number,number,number,number,Style]=>[x,z,-18.95,2,'caffe'])
]
/** White slatted boxes with thujas along the lane of Piazza XI Settembre, and terracotta pots with shrubs: [x, z, azimuth, width]. */
const BOXES:[number,number,number,number][]=[0,1,2,3].map(i=>[-419.9+i*1.12,-938.9+i*4.15,north,i%2?1.25:1.5])
const POTS:[number,number,number][]=[[-414.9,-918.2,1.3],[-414.2,-915.4,1.3],[-413.4,-912.4,1.3],[-412.6,-909.4,1.3],[-411.8,-906.2,1.3],[-411,-903,1.3],[-446.9,-1029,.5],[-442.2,-1029.9,.55],[-440.2,-1032.6,.5],[-441.1,-1036.4,.5],
  [-488.6,-1221.4,.9],[-489.4,-1224.6,.9],[-484.7,-1213.4,.9],[-485.2,-1215.2,.9],[-505.8,-1206,.45],[-505.6,-1202.4,.45],[-440.1,-1026.2,.5]]
/** Rosettes with a curved bench on their edge: azimuth of its middle seen from the centre. */
const ARCS:[Point,number,number][]=[[[-378.8,-808.3],110,2.95],[[-386.75,-828.4],250,2.95],[[-442,-1020.5],262,2.95],[[-473.42,-1136.4],258,2.95],[BASIN,178,4.6]]
/** Long benches of pale stone beyond Via Isonzo: 4.2 m, with sides that lean in. */
const LONG:Point[]=[[-352.3,-726.3],[-358.7,-743],[-364.7,-759.3],[-370.7,-776],[-350.2,-736.7],[-356.7,-753.3],[-362.7,-769.7]]
export const planters=CHAINS.flat().filter(n=>n.planter).map(n=>n.at)

const STONE='#cfc2a6', RIM='#d9cdb4'
const turn=(azimuth:number)=>-azimuth*Math.PI/180

/** Wall of a ring around the origin, with its top: `sides` steps between two angles. */
function wall(inner:number,outer:number,low:number,high:number,from=0,to=Math.PI*2,sides=24,lean=0) {
  const at=(r:number,a:number,y:number)=>[Math.sin(a)*r,y,-Math.cos(a)*r], pos:number[]=[]
  const face=(p:number[],q:number[],r:number[],s:number[])=>pos.push(...p,...q,...r,...p,...r,...s)
  for (let i=0;i<sides;i++) {
    const a=from+(to-from)*i/sides, b=from+(to-from)*(i+1)/sides
    face(at(outer-lean,b,low),at(outer-lean,a,low),at(outer,a,high),at(outer,b,high))
    face(at(outer,a,high),at(inner,a,high),at(inner,b,high),at(outer,b,high))
    if (inner>.1) face(at(inner+lean,a,low),at(inner+lean,b,low),at(inner,b,high),at(inner,a,high))
  }
  if (to-from<6.2) for (const [a,s] of [[from,1],[to,-1]]) { const c=[at(inner+lean,a,low),at(outer-lean,a,low),at(outer,a,high),at(inner,a,high)]; if (s<0) c.reverse(); face(c[0],c[1],c[2],c[3]) }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.computeVertexNormals(); return g
}

/** Clipped or bushy foliage: a ball with a rough skin, darker below. */
function bush(rx:number,ry:number,detail:number,seed:number,taper=0) {
  const g=new THREE.IcosahedronGeometry(1,detail), p=g.getAttribute('position')
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), h=Math.sin(x*12.9+y*78.2+z*37.7+seed)*43758.5, k=.9+.17*(h-Math.floor(h)), w=1-taper*(y+1)/2
    p.setXYZ(i,x*rx*k*w,y*ry*k,z*rx*k*w)
  }
  g.computeVertexNormals(); return g
}

function furniture(mobile:boolean) {
  const chairs=(seat:number,frame:number,wide=.44)=>{
    const parts=[block(wide,.05,.44,seat,[0,.45,0]),block(wide-.04,.4,.04,seat,[0,.72,-.22])]
    if (mobile) parts.push(block(.05,.44,.4,frame,[-.19,.22,0]),block(.05,.44,.4,frame,[.19,.22,0]))
    else {
      for (const x of [-.2,.2]) parts.push(tube(.018,.018,0,.64,4,frame,[x,0,.2]),tube(.018,.018,0,.9,4,frame,[x,0,-.22]),block(.045,.03,.44,frame,[x,.65,-.01]))
    }
    return model(parts)
  }
  const tables=(top:number,leg:number,cloth=false)=>model(cloth
    ?[block(.86,.03,.86,top,[0,.75,0]),piece(new THREE.CylinderGeometry(.6,.56,.34,4,1,true).rotateY(Math.PI/4),top,[0,.58,0]),piece(new THREE.CylinderGeometry(.53,.47,.44,4,1,true).rotateY(Math.PI/4),0x3a2a22,[0,.22,0])]
    :[block(.78,.035,.78,top,[0,.74,0]),tube(.04,.04,.02,.73,5,leg),block(.46,.03,.46,leg,[0,.015,0])])
  return {
    caffe:{ chair:chairs(0x47413c,0x2d2927), table:tables(0x887563,0x302a29) },
    rattan:{ chair:chairs(0x8a7f70,0xb9b2a4), table:tables(0xcfc9ba,0x8d8677) }, white:{ chair:chairs(0xe2e2dd,0xd4d4cf), table:tables(0xe4e2da,0xa9a8a2) },
    wood:{ chair:chairs(0xb98a42,0xa97a38), table:tables(0xc9a567,0x8a6a38) }, ochre:{ chair:chairs(0x6b6254,0x5b5348), table:tables(0xc58a22,0x3a2a22,true) }
  }
}

export function dehors(ground:Ground,mobile=false) {
  const group=new THREE.Group(), obstacles:Obstacle[]=[], rand=random(7121), plants:Plant[]=[], stone=new Parts(), cloths=new Parts()
  const place=(x:number,z:number,azimuth=0)=>new THREE.Matrix4().makeRotationY(turn(azimuth)).setPosition(x,ground(x,z),z)
  const local=(x:number,z:number,azimuth:number)=>{ const a=azimuth*Math.PI/180, c=Math.cos(a), s=Math.sin(a); return (u:number,v:number):Point=>[x+u*c-v*s,z+u*s+v*c] }
  const rect=(at:(u:number,v:number)=>Point,w:number,d:number)=>[at(-w/2,-d/2),at(w/2,-d/2),at(w/2,d/2),at(-w/2,d/2)]
  const circle=([x,z]:Point,r:number)=>Array.from({length:16},(_,i):Point=>[x+Math.sin(i/8*Math.PI)*r,z-Math.cos(i/8*Math.PI)*r])
  const sides=mobile?16:28
  const green=(x:number,z:number,y:number,kind:number,dm:number,crown:number,tint:string)=>{ const p=plant(x,y,z,kind,dm,rand,1,crown), t=new THREE.Color(tint).multiplyScalar(.88+rand()*.24); p[7]=t.r; p[8]=t.g; p[9]=t.b; plants.push(p) }

  // Round planters: courses of golden stone under a wide pale rim, and a clipped bush.
  for (const c of planters) {
    stone.at(place(...c)).add(wall(1.3,1.6,-.1,.44,0,Math.PI*2,sides),STONE).add(wall(1.26,1.68,.44,.56,0,Math.PI*2,sides),RIM).cyl(1.3,1.3,.05,'#4d4a33',[0,.38,0],12)
    stone.add(bush(mobile?1.2:1.05,mobile?.95:.8,1,c[0]),mobile?'#46532d':'#313d22',[0,1.36,0]).cyl(.09,.07,.5,'#4a3d2f',[0,.4,0],5)
    const y=ground(...c)
    const crown=mobile?3:8
    for (let i=0;i<=crown;i++) {
      const a=i/crown*6.283+rand()*.3, r=i<crown?.6:0, leaf=plant(c[0]+Math.cos(a)*r,y+(i<crown?.42:.62),c[1]+Math.sin(a)*r,kinds.shrub,i<crown?17+Math.floor(rand()*3):19,rand,1,i<crown?7.6:9), t=new THREE.Color(i%3?'#746d59':'#96896a').multiplyScalar(.85+rand()*.3)
      leaf[7]=t.r; leaf[8]=t.g; leaf[9]=t.b; plants.push(leaf)
    }
    obstacles.push({ ring:circle(c,1.68), top:y+.56 },{ ring:circle(c,1.1), top:y+2.3 })
  }
  // Basin of Piazza Kennedy: a wide low ring with grass and a young tree.
  {
    const y=ground(...BASIN)
    stone.at(place(...BASIN)).add(wall(2.55,2.98,-.1,.5,0,Math.PI*2,sides+8),STONE).add(wall(2.5,3.08,.5,.64,0,Math.PI*2,sides+8),RIM).cyl(2.55,2.55,.05,'#5f6a3c',[0,.4,0],16)
    green(BASIN[0]-.4,BASIN[1]+.3,y+.42,kinds.broadleaf,22,8,'#7a7358')
    obstacles.push({ ring:circle(BASIN,3.08), top:y+.64 })
  }
  for (const [c,middle,r] of ARCS) {
    const m=middle*Math.PI/180, half=r>4?.72:.86, [x,z]=c, ring:Point[]=[]
    stone.at(place(x,z)).add(wall(r-.3,r+.3,-.1,.48,m-half,m+half,mobile?7:12,.05),RIM)
    for (const k of [r+.3,r-.3]) for (let i=0;i<=6;i++) { const a=m+half*(k>r?i/3-1:1-i/3); ring.push([x+Math.sin(a)*k,z-Math.cos(a)*k]) }
    obstacles.push({ ring, top:ground(x,z)+.48 })
  }
  for (const [x,z] of LONG) {
    const g=new THREE.BoxGeometry(.6,.6,4.2).translate(0,.2,0), p=g.getAttribute('position')
    for (let i=0;i<p.count;i++) if (p.getY(i)<0) p.setXYZ(i,p.getX(i)*.62,p.getY(i),p.getZ(i)*.94)
    g.computeVertexNormals()
    stone.at(place(x,z,-20.4)).add(g,'#d3cab8')
    obstacles.push({ ring:rect(local(x,z,-20.4),.6,4.2), top:ground(x,z)+.5 })
  }
  for (const [x,z,azimuth,w] of BOXES) {
    stone.at(place(x,z,azimuth)).box(.62,.72,w,'#dcd6c6',[0,.36,0])
    if (!mobile) for (const y of [.24,.48]) stone.box(.63,.012,w+.01,'#a9a294',[0,y,0])
    for (const [d,k] of [[-.3,1],[.32,.72]]) green(...local(x,z,azimuth)(0,d*w),ground(x,z)+.66,kinds.cypress,Math.round(15*k),2.6+k,'#7f7236')
    obstacles.push({ ring:rect(local(x,z,azimuth),.62,w), top:ground(x,z)+.72 })
  }
  for (const [x,z,w] of POTS) {
    const long=w>1, y=ground(x,z)
    stone.at(place(x,z,north))
    if (long) stone.box(.42,.42,w,'#8d4c33',[0,.21,0]); else if (w>.8) stone.box(.86,.55,.86,'#b06a4a',[0,.275,0]); else stone.cyl(w*.36,w*.48,.5,w>.52?'#3a3a3a':'#e3e1da',[0,0,0],mobile?6:10)
    for (const d of long?[-.38,0,.38]:[0]) green(...local(x,z,north)(0,d*w),y+(long?.34:.42),kinds.shrub,long?7:w>.8?14:10,long?3.6:w*6.5,long?'#8a8158':'#6f6a4c')
    obstacles.push({ ring:rect(local(x,z,north),long?.42:w*.8,long?w:w*.8), top:y+.5 })
  }

  for (const { at:[x,z],size:[w,d],azimuth,mast,height=2.5,cloth='#eed9b8',wood,metal } of UMBRELLAS) {
    const pole=metal?'#8d877f':wood?'#8a5a2c':mast?'#26282a':'#d9d5ca', top=height+(mast?.55:.62)
    cloths.at(place(x,z,azimuth))
    const corner=(u:number,v:number,y=height)=>[u*w/2,y,v*d/2], c=[corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1)], ridge=Math.max(0,(d-w)/2), apex=[[0,top,-ridge],[0,top,ridge]]
    const pos:number[]=[], flat=[[c[0],c[1],apex[0]],[c[2],c[3],apex[1]]]
    for (const [p,q,r] of flat) pos.push(...p,...r,...q)
    for (const [p,q,r,s] of [[c[1],c[2],apex[1],apex[0]],[c[3],c[0],apex[0],apex[1]]]) { pos.push(...p,...r,...q); if (ridge) pos.push(...p,...s,...r) }
    for (let i=0;i<4;i++) { const p=c[i], q=c[(i+1)%4], drop=(v:number[])=>[v[0],v[1]-(metal?.06:.17),v[2]]; pos.push(...p,...q,...drop(q),...p,...drop(q),...drop(p)) }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.computeVertexNormals()
    cloths.add(g,cloth)
    if (mast) {
      const s=mast*(w/2+.12), wide=metal?.062:.11, crown=height+(metal?.9:.75)
      cloths.box(wide,crown,wide,pole,[s,crown/2,0]).box(.62,.08,.62,'#4b4a47',[s,.04,0])
      const run=Math.abs(s), tilt=Math.atan2(top-height-(metal?.85:.6),run)
      cloths.box(run,.07,.07,pole,[s/2,(top+height+(metal?.85:.68))/2,0],[0,0,-Math.sign(s)*tilt])
      if (metal) {
        const base=local(x,z,azimuth)(s,0)
        obstacles.push({ring:rect(local(...base,azimuth),wide,wide),top:ground(x,z)+crown})
      }
    } else {
      cloths.cyl(wood?.09:.05,wood?.08:.045,top-.05,pole,[0,0,0],mobile?5:8)
      if (!mobile) for (const [u,v] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
        const l=Math.hypot(w*.27,d*.27), rise=.5
        cloths.box(.03,.03,Math.hypot(l,rise),pole,[u*w*.135,height-.12,v*d*.135],[-Math.atan2(rise,l),Math.atan2(u*w,v*d),0])
      }
    }
  }

  const folded:Point=[-363.51,-780.32]
  cloths.at(place(...folded)).cyl(.045,.045,4.21,'#86827f',[0,0,0])
    .cyl(.32,.18,1.21,'#e0e0df',[0,.93,0]).cyl(.23,.08,2.07,'#eeece9',[0,2.14,0])
    .cyl(.19,.19,.09,'#adaaac',[0,2.08,0])
  obstacles.push({ ring:circle(folded,.17), top:ground(...folded)+4.21 })

  const models=furniture(mobile), spots:Record<string,{ chair:Spot[], table:Spot[] }>={}
  for (const [x,z,azimuth,n,style] of TABLES) {
    const own=spots[style]??={chair:[],table:[]}, twist=azimuth+(rand()-.5)*10, at=local(x,z,twist)
    own.table.push({ matrix:place(x,z,twist) })
    for (let i=0;i<n;i++) {
      const a=twist+i*(n===3?120:n===2?180:90)+(rand()-.5)*16, r=.66+rand()*.12, b=a*Math.PI/180, cx=x+Math.sin(b)*r, cz=z-Math.cos(b)*r
      // The seat looks at the table.
      own.chair.push({ matrix:place(cx,cz,a) })
    }
    obstacles.push({ ring:rect(at,.78,.78), top:ground(x,z)+.76 })
  }
  const material=small(), reach=mobile?70:200
  for (const [style,{chair,table}] of Object.entries(spots)) {
    populate(group,'Sedie dei dehors, '+style,models[style as Style].chair,material,chair,mobile?55:160,mobile?250/3:undefined)
    populate(group,'Tavoli dei dehors, '+style,models[style as Style].table,material,table,reach)
  }
  addPlants(plants)
  const pietra=stone.mesh('Fioriere e panche del Corso'), teli=cloths.mesh('Ombrelloni del Corso')
  ;(teli.material as THREE.Material).side=THREE.DoubleSide
  group.add(pietra,teli)
  return { object:group, obstacles }
}
