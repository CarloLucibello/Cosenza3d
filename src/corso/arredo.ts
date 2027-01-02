import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { type Ground, type Obstacle, type Point } from '../geo.ts'
import { alberelli, BARE } from './alberelli.ts'
import { dehors } from './dehors.ts'
import { CHAINS } from './pavimento-nord.ts'

// Positions in metres, local frame. Lamps: [x, z, azimuth of the outward normal]; benches: [x, z, azimuth of the long side].
export const LAMPS:[number,number,number][]=[
  [-506.7,-1213.5,74],[-504.8,-1207,74],[-504.3,-1200.2,96],[-506.1,-1193.7,106],[-508,-1187.2,106],
  [-509.8,-1180.6,106],[-511.7,-1174.1,110],[-503.5,-1157,286],[-498.5,-1160,352],[-491.8,-1160.9,352],
  [-485.8,-1160.5,76],[-484.1,-1153.9,76],[-482.4,-1147.3,76],[-480.7,-1140.7,76],[-479,-1134.2,76],
  [-477.3,-1127.6,76],[-475.6,-1121,76],[-473.9,-1114.4,76],[-474.4,-1103.2,159],[-470.3,-1101.1,75],
  [-468.5,-1094.6,75],[-466.7,-1088,75],[-465.5,-1081.7,160],[-467,-1077.8,341],[-463.4,-1074.9,77],
  [-461.8,-1068.3,77],[-460.3,-1061.6,77],[-460.1,-1055.7,160],[-460,-1050.6,355],[-456.2,-1047.4,75],
  [-454.5,-1040.9,75],[-452.8,-1034.3,75],[-451.1,-1027.7,75],[-449.3,-1021.1,75],[-449.9,-1015.5,175],
  [-442.4,-992.4,73],[-440.4,-985.9,73],[-438.5,-979.4,73],[-436.5,-972.9,73],[-434.5,-966.4,73],
  [-437.3,-962.2,162],[-443.8,-960.1,162],[-450.3,-958,162],[-456.7,-955.8,162],[-433.3,-881.4,341],
  [-426.9,-883.6,341],[-420.5,-885.8,341],[-414,-888,341],[-411.1,-882.8,71],[-408.9,-876.4,71],
  [-406.7,-870,71],[-406.4,-864.4,162],[-403.9,-855.1,342],[-401.3,-849.9,74],[-399.5,-843.3,74],
  [-397.6,-836.8,74],[-395.8,-830.2,74],[-392.3,-818.6,73],[-390.2,-812.1,73],[-388.1,-805.6,70],
  [-385.8,-799.2,73],[-383.7,-792.7,73],[-361.77,-728.78,69],[-360.15,-724.47,69],[-356.91,-715.83,69],
  [-355.53,-712.14,69],[-349.66,-698.22,69],[-346.13,-689.16,69],[-342.37,-679.52,69],[-340.73,-675.31,69],
  [-324.05,-632.66,69],[-322.36,-628.33,69],[-320.72,-624.1,69],
  [-319.19,-620.19,69],[-317.59,-616.08,69],[-314.63,-608.48,69],[-311.38,-600.15,69],
  [-311.71,-598.2,157],[-318.49,-595.37,157],[-315.5,-584.4,250],[-310.6,-587.5,339],
  [-306.92,-588.69,69],[-303.44,-579.63,69],[-300.49,-571.98,69],[-296.89,-562.6,69],[-272.8,-570.3,227],
  [-275.32,-576.18,248],[-277.61,-581.78,248],[-281,-590.06,248],[-283.46,-596.08,248],[-285.81,-601.81,248],
  [-287.98,-607.19,248],[-289.77,-611.59,248],[-288.1,-618.8,337],[-281.9,-621.6,337],[-279.6,-625.7,244],
  [-284.6,-626.4,158],[-291,-623.9,158],[-295.62,-626.62,248],[-298.74,-634.22,248],[-300.3,-638.02,248],
  [-308.48,-655.49,248],[-311.84,-663.96,248],[-314.12,-669.72,248],[-315.25,-672.62,248],[-317.43,-678.21,248],
  [-320.5,-687.43,247],[-324.32,-696.69,247],[-326.02,-700.8,247],[-327.4,-706.8,160],[-332.5,-719.4,160],
  [-337.75,-729.6,248],[-340.52,-736.34,248],[-343.28,-743.08,248],[-345.9,-750,248],[-348.4,-756.3,248],
  [-353.11,-767.06,248],[-357.01,-776.57,248],[-360,-783.86,248],[-361.85,-788.4,248],
  [-377.3,-773.35,71],[-381.05,-784.28,71],[-369.93,-751.76,71],
  [-364.3,-794.8,227],[-366.9,-801.2,248],[-369.4,-807.5,248],[-374.5,-820.1,248],
  [-377.6,-832.5,165],[-381.4,-836.4,248],[-384,-842.7,248],[-386.6,-849,248],
  [-389.2,-855.3,248],[-391.8,-861.6,248],[-393.6,-868.1,256],[-393.7,-873.9,344],[-391.5,-882.2,165],
  [-397.4,-881.7,254],[-399.3,-888.3,254],[-401.1,-894.8,254],[-397.4,-898.3,345],[-400.4,-906,243],
  [-402.2,-912.6,255],[-403.9,-919.2,255],[-405.7,-925.7,255],[-407.5,-932.3,255],[-410.5,-938.9,255],
  [-410.1,-945,344],[-413.1,-954.3,165],[-416.6,-958.2,253],[-416.6,-963.6,344],[-420.4,-969.6,255],
  [-422.2,-976.1,255],[-424,-982.7,255],[-425.8,-989.2,255],[-424.2,-993.9,344],[-428.7,-1000.5,255],
  [-430.5,-1007,255],[-432.2,-1013.6,255],[-434,-1020.2,255],[-431,-1024,346],[-432.5,-1029.4,164],
  [-437.4,-1030.4,257],[-439,-1037.1,257],[-440.5,-1043.7,257],[-442,-1050.3,257],[-443.6,-1056.9,261],
  [-444.7,-1062.5,169],[-446.9,-1068.5,255],[-448.7,-1075.1,255],[-445,-1078.4,167],[-446.7,-1085,344],
  [-451.4,-1086.5,255],[-453.1,-1093.1,255],[-454.9,-1099.7,255],[-456.6,-1106.2,255],[-454.5,-1110.7,344],
  [-455.2,-1116.7,345],[-460.2,-1117.7,254],[-462,-1124.3,254],[-460.5,-1129,345],[-460.6,-1133.4,165],
  [-465.5,-1134.6,254],[-467.4,-1141.1,254],[-469.2,-1147.7,254],[-471,-1154.2,254],[-469.9,-1161.4,163],
  [-473,-1165.8,254],[-474.8,-1172.3,254],[-476.7,-1178.9,254],[-478.5,-1185.4,254],[-480.3,-1192,254],
  [-482.1,-1198.6,254],[-483.9,-1205.1,254],[-485,-1211.3,345],[-478.5,-1213.1,345],[-471.9,-1214.9,345],
  [-465.4,-1216.8,345],[-458.8,-1218.6,345],[-452.3,-1220.4,345],[-314.8,-658.7,159],[-315.9,-663.6,339],
  [-312.1,-660.3,69]
]
export const BENCHES:[number,number,number,3?][]=[
  [-260.1,-514,339],[-269,-520.5,339],[-266.6,-530.8,339],[-275.5,-537.5,339],[-292.8,-577.8,338,3],[-289.3,-585.5,338,3],
  [-299.0,-593.5,338,3],[-297.7,-606.3,338,3],[-305.3,-609.2,338,3],[-303.8,-621.6,338,3],[-311.5,-624.6,338,3],[-310.0,-637.0,338,3],
  [-329,-668.6,338],[-336.7,-688.6,338],[-516,-1285,342],[-520.1,-1298.5,342],[-554.2,-1354.9,325]
]
const UMBRELLAS:[number,number][]=[[-265.2,-496.4],[-267,-501.1],[-268.8,-505.8]]
/** From Via Piave to the north of Piazza Kennedy (z) the photographs show every bench: the rule for the pedestrian streets adds none. */
export const FURNISHED:[number,number]=[-1275,-640]
/** Elsewhere it stays away from these. */
export const SEATS:Point[]=[...BENCHES.map(([x,z]):Point=>[x,z]),...CHAINS.flat().flatMap(({at:[x,z]}):Point[]=>[[x,z],[x+4.6,z-1.2],[x-4.6,z+1.2],[x-1.3,z-4.9],[x+3.4,z-6.1],[x-5.9,z-3.7]])]

// The kiosk stands on the EUBUCCO outline 749928c791e44890-0, replaced by the place. [x, z, azimuth, width, depth, height]
const KIOSKS:[number,number,number,number,number,number,string][]=[
  [-542.6,-1347.4,244.5,6.19,5.13,3.4,'#d9c98f']
]

/** Bracket of a wall lamp: +z points to the street, the origin is on the wall at the height of the globe. */
function bracket(mobile:boolean) {
  const curve=new THREE.CatmullRomCurve3([[.02,-.52],[.2,-.58],[.4,-.5],[.52,-.36],[.62,-.24]].map(([z,y])=>new THREE.Vector3(0,y,z)))
  const parts:THREE.BufferGeometry[]=[new THREE.TubeGeometry(curve,mobile?4:9,.02,mobile?3:5),new THREE.BoxGeometry(.09,.42,.03).translate(0,-.45,.015),new THREE.CylinderGeometry(.11,.05,.06,mobile?5:8).translate(0,-.235,.62)]
  if (!mobile) parts.push(new THREE.TorusGeometry(.075,.013,4,9,5).rotateY(Math.PI/2).translate(0,-.47,.2),new THREE.TorusGeometry(.055,.012,4,8,5).rotateY(Math.PI/2).translate(0,-.36,.09))
  return mergeGeometries(parts)!
}

const turn=(h:number)=>Math.PI-h*Math.PI/180
const hex=(c:string)=>new THREE.Color(c)

function instances(name:string,geometry:THREE.BufferGeometry,material:THREE.Material,items:{ m:THREE.Matrix4, color?:THREE.Color }[]) {
  const mesh=new THREE.InstancedMesh(geometry,material,items.length)
  items.forEach((it,i)=>{ mesh.setMatrixAt(i,it.m); if (it.color) mesh.setColorAt(i,it.color) })
  mesh.name=name
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=false
  return mesh
}

const p=new THREE.Vector3(), q=new THREE.Quaternion(), s=new THREE.Vector3(), up=new THREE.Vector3(0,1,0)
/** Matrix from a position, an angle about Y (Three.js convention) and a scale. */
const place=(x:number,y:number,z:number,angle=0,sx=1,sy=sx,sz=sx)=>new THREE.Matrix4().compose(p.set(x,y,z),q.setFromAxisAngle(up,angle),s.set(sx,sy,sz))

export function arredo(ground:Ground,mobile=false) {
  const group=new THREE.Group(), obstacles:Obstacle[]=[]
  const lambert=(extra:THREE.MeshLambertMaterialParameters={})=>new THREE.MeshLambertMaterial({ color:0xffffff, ...extra })
  const box=new THREE.BoxGeometry(1,1,1).translate(0,.5,0)
  const cylinder=new THREE.CylinderGeometry(1,1,1,8).translate(0,.5,0)
  const solids:{ m:THREE.Matrix4, color:THREE.Color }[]=[], posts:{ m:THREE.Matrix4, color:THREE.Color }[]=[]

  // Wall lamps: opal globe, 0.50 m, on a black bracket that leaves the wall below it and curls up under the glass, 3.2 m above the street.
  const globes:{ m:THREE.Matrix4 }[]=[], brackets:{ m:THREE.Matrix4 }[]=[]
  LAMPS.forEach(([x,z,h],i)=>{
    if (mobile && i%2) return
    const a=turn(h), y=ground(x,z)+3.2, dx=Math.sin(h*Math.PI/180), dz=-Math.cos(h*Math.PI/180)
    globes.push({ m:place(x+dx*.62,y,z+dz*.62,0,.25) })
    brackets.push({ m:place(x,y,z,a) })
  })

  // The long benches have a single cap over three blocks of travertine.
  for (const [x,z,h,length=2] of BENCHES) {
    const a=Math.PI/2-h*Math.PI/180, y=ground(x,z)
    if (length===2) {
      solids.push({ m:place(x,y,z,a,length,.45,.5), color:hex('#d6ccb5') })
      continue
    }
    solids.push({ m:place(x,y+.4,z,a,length,.085,.56), color:hex('#ded6c6') })
    for (const t of [-1,0,1]) {
      const u=x+t*Math.cos(a), v=z-t*Math.sin(a)
      solids.push({ m:place(u,y+.05,v,a,.99,.35,.46), color:hex('#c3b6a4') })
      solids.push({ m:place(u,y,v,a,.9,.05,.38), color:hex('#968879') })
    }
    const at=(u:number,v:number):Point=>[x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)]
    const r=length/2
    obstacles.push({ring:[at(-r,-.28),at(r,-.28),at(r,.28),at(-r,.28)],top:y+.485})
  }

  group.add(...alberelli(ground,mobile))
  for (const [x,z] of BARE) obstacles.push({ring:[[x-.05,z-.05],[x+.05,z-.05],[x+.05,z+.05],[x-.05,z+.05]],top:ground(x,z)+3.7})

  // Stainless steel bollards across the paving, C3D-8B803D54, photos 4–6 and 14, and along via Piave, photo 23.
  for (const [x,z] of [[-344.5,-707.68],[-343.55,-708.31],[-346.19,-710.44],[-345.21,-711.04],[-344.2,-711.66],[-348.9,-706.6],[-350.6,-705.9],[-352.2,-705.3],
    [-341.9,-672.9],[-340.8,-670.1],[-339.9,-667.6],...Array.from({length:10},(_,i):Point=>[-314.3-2.05*i,-648.6+.75*i])]) {
    const y=ground(x,z), r=.052
    posts.push({ m:place(x,y,z,0,r,.94,r), color:hex('#979a9a') })
    posts.push({ m:place(x,y+.91,z,0,r+.004,.03,r+.004), color:hex('#d3d5d4') })
    obstacles.push({ring:[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]],top:y+.94})
  }

  // Café umbrellas, ivory squares of 4 m on a black pole.
  const canopies:{ m:THREE.Matrix4, color:THREE.Color }[]=[]
  for (const [x,z] of UMBRELLAS) {
    const y=ground(x,z)
    posts.push({ m:place(x,y,z,0,.035,2.9,.035), color:hex('#2b2c2e') })
    canopies.push({ m:place(x,y+2.5,z,Math.PI/4+(x*7%1)*.5,2.15,.55,2.15), color:hex('#e6d9b2') })
  }

  // Kiosks.
  for (const [x,z,h,w,d,ht,color] of KIOSKS) {
    const y=ground(x,z), a=Math.PI/2-h*Math.PI/180, c=Math.cos(a), sn=Math.sin(a)
    solids.push({ m:place(x,y,z,a,w,ht,d), color:hex(color) })
    solids.push({ m:place(x,y+ht,z,a,w+.5,.15,d+.5), color:hex('#8d8579') })
    const r=(u:number,v:number):[number,number]=>[x+u*c+v*sn,z-u*sn+v*c]
    obstacles.push({ ring:[r(-w/2,-d/2),r(w/2,-d/2),r(w/2,d/2),r(-w/2,d/2)], top:y+ht+.15 })
  }

  group.add(instances('Arredo, volumi',box,lambert(),solids))
  group.add(instances('Arredo, pali e tronchi',cylinder,lambert(),posts))
  group.add(instances('Bracci dei lampioni',bracket(mobile),lambert({ color:0x26282a }),brackets))
  group.add(instances('Lampade a globo',new THREE.SphereGeometry(1,mobile?7:12,mobile?5:8),lambert({ color:0xf5f0e2, emissive:0x4a4638 }),globes))
  group.add(instances('Ombrelloni',new THREE.ConeGeometry(1,1,4,1).translate(0,.5,0),lambert({ side:THREE.DoubleSide }),canopies))

  const extra=dehors(ground,mobile)
  group.add(...extra.object.children)
  obstacles.push(...extra.obstacles)
  return { object:group, obstacles }
}
