import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../geo.ts'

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
  [-385.8,-799.2,73],[-383.5,-792.8,73],[-362.7,-730.6,69],[-360.3,-724.3,69],[-357.9,-717.9,69],
  [-355.8,-711.6,110],[-345.3,-688.3,69],[-343,-682,69],[-340.6,-675.6,69],[-335.9,-662.8,70],
  [-333.6,-656.4,70],[-331.2,-650.1,70],[-316.4,-596.6,156],[-315.5,-584.4,250],[-310.6,-587.5,339],
  [-306,-585.8,68],[-303.5,-579.5,68],[-300.9,-573.2,69],[-298.4,-566.9,69],[-272.8,-570.3,227],
  [-275.4,-576.7,248],[-277.9,-583,248],[-280.5,-589.3,248],[-283.1,-595.5,248],[-285.6,-601.8,248],
  [-288.2,-608.1,248],[-290.8,-614.4,248],[-288.1,-618.8,337],[-281.9,-621.6,337],[-279.6,-625.7,244],
  [-284.6,-626.4,158],[-291,-623.9,158],[-295.4,-626.5,248],[-297.9,-632.9,248],[-300.4,-639.2,248],
  [-308.9,-657.2,248],[-311.4,-663.5,248],[-313.9,-669.8,248],[-316.4,-676.1,248],[-320.6,-688.4,247],
  [-323.2,-694.7,247],[-325.8,-700.9,247],[-327.4,-706.8,160],[-332.5,-719.4,160],[-335.6,-724.9,248],
  [-338.1,-731.2,248],[-340.7,-737.5,248],[-343.3,-743.7,248],[-345.9,-750,248],[-348.4,-756.3,248],
  [-351,-762.6,248],[-353.6,-768.9,248],[-356.2,-775.2,248],[-358.8,-781.5,248],[-361.3,-787.8,248],
  [-364.3,-794.8,227],[-366.9,-801.2,248],[-369.4,-807.5,248],[-372,-813.8,248],[-374.5,-820.1,248],
  [-377.1,-826.4,248],[-377.6,-832.5,165],[-381.4,-836.4,248],[-384,-842.7,248],[-386.6,-849,248],
  [-389.2,-855.3,248],[-391.8,-861.6,248],[-393.6,-868.1,256],[-393.7,-873.9,344],[-391.5,-882.2,165],
  [-397.4,-881.7,254],[-399.3,-888.3,254],[-401.1,-894.8,254],[-397.4,-898.3,345],[-400.4,-906,243],
  [-402.2,-912.6,255],[-403.9,-919.2,255],[-405.7,-925.7,255],[-407.5,-932.3,255],[-409.3,-938.9,255],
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
export const BENCHES:[number,number,number][]=[
  [-260.1,-514,339],[-269,-520.5,339],[-266.6,-530.8,339],[-275.5,-537.5,339],[-291.4,-578.4,338],[-286.9,-586.5,338],
  [-297.7,-594,338],[-296.5,-606.8,338],[-304,-609.7,338],[-302.7,-622,338],[-310.1,-625.2,338],[-308.9,-637.5,338],
  [-328.2,-669.8,338],[-334.7,-687,338],[-332.5,-696.7,338],[-351.3,-728.8,340],[-349,-739.3,340],[-357.4,-745.6,340],
  [-354.8,-755.5,340],[-361.3,-771.4,340],[-388.1,-829.3,340],[-389.9,-850,340],[-401.1,-867.6,345],[-414.3,-907.4,345],
  [-416.3,-913.1,345],[-418.1,-919,345],[-423.4,-917.7,345],[-429.2,-916.4,345],[-421.8,-933,343],[-427.8,-931.4,343],
  [-434.1,-930,343],[-423.7,-938.3,343],[-425.4,-943.5,343],[-427.1,-979.9,345],[-443.6,-1043.5,345],[-447.6,-1052.2,345],
  [-465.2,-1121.8,344],[-474.6,-1140,344],[-473,-1150,344],[-479.8,-1158.9,344],[-491.5,-1175.3,342],[-483,-1186.4,342],
  [-493,-1193,342],[-493.3,-1198.2,342],[-497.3,-1245.8,344],[-508.1,-1269.6,342],[-513.7,-1285.2,342],[-517.8,-1298.7,342],
  [-554.2,-1354.9,325]
]
export const ARCS:[number,number,number][]=[[-375.9,-811.8,340],[-383.1,-820.2,340],[-434.3,-990.2,345],[-443.3,-1023,345]]
export const PLANES:[number,number][]=[[-434.6,-946.1],[-419.8,-899.6],[-423.6,-932.4],[-437.5,-934.3],[-431.4,-915.5],[-420,-918.5],[-428.4,-947.4],[-418.2,-912.4],[-429.2,-909.2],[-425.4,-897.8],[-440.9,-943.9],[-426.8,-942.8],[-439.1,-939.1],[-425.3,-937.8],[-416.3,-906.7],[-427.3,-903.8],[-425.5,-917.3],[-435.8,-929.2],[-429.4,-930.8]]
export const YOUNG:[number,number][]=[[-311.1,-650.3],[-328.8,-659.4],[-322.3,-678.1],[-340,-687.2],[-333.5,-706],[-351.1,-715.3],[-343.9,-733.8],[-361.2,-743.6],[-354,-762.1],[-371.3,-771.8],[-364.1,-790.3],[-381.4,-800.1],[-391.5,-828.3],[-409.8,-885.9]]
export const UMBRELLAS:[number,number][]=[[-265.2,-496.4],[-267,-501.1],[-268.8,-505.8],[-448.6,-1031.9],[-450.4,-1036.6],[-451.2,-1041.6],[-453,-1046.3],[-403.6,-913.6],[-405.1,-919.4],[-408.3,-930.9],[-410,-936.9],[-411.8,-942.7],[-413.6,-948.4],[-499.5,-1170],[-494.5,-1168.5],[-487,-1174]]
export const BOXES:[number,number,number][]=[[-405.4,-917.2,345],[-407.5,-924.9,345],[-409.6,-932.8,344],[-412,-940.5,343],[-414.4,-948.2,343]]
export const DRUMS:[number,number,number][]=[[-379.6,-816.7,3.3],[-392.6,-856.6,3.3],[-439.7,-1021.8,3.6],[-489.5,-1193,9],[-491.5,-1214.5,7],[-491,-1206,6]]

// Kiosks: footprint rectangles of the EUBUCCO outlines inside the pedestrian area. [x, z, azimuth, width, depth, height]
const KIOSKS:[number,number,number,number,number,number,string][]=[
  [-444,-1036.5,345,6.5,5,3.5,'#d8d4cc'],
  [-545.2,-1347.5,325,5.5,5.5,3.2,'#d9c98f']
]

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
  const group=new THREE.Group(), rng=random(4409), obstacles:Obstacle[]=[]
  const lambert=(extra:THREE.MeshLambertMaterialParameters={})=>new THREE.MeshLambertMaterial({ color:0xffffff, ...extra })
  const box=new THREE.BoxGeometry(1,1,1).translate(0,.5,0)
  const cylinder=new THREE.CylinderGeometry(1,1,1,8).translate(0,.5,0)
  const blob=new THREE.IcosahedronGeometry(1,1)
  const solids:{ m:THREE.Matrix4, color:THREE.Color }[]=[], posts:{ m:THREE.Matrix4, color:THREE.Color }[]=[], foliage:{ m:THREE.Matrix4, color:THREE.Color }[]=[]

  // Wall lamps: opal globe, 0.40 m, on a black arm that projects 0.55 m, 3.2 m above the street.
  const globes:{ m:THREE.Matrix4 }[]=[]
  LAMPS.forEach(([x,z,h],i)=>{
    if (mobile && i%2) return
    const a=turn(h), y=ground(x,z)+3.2, dx=Math.sin(h*Math.PI/180), dz=-Math.cos(h*Math.PI/180)
    globes.push({ m:place(x+dx*.62,y,z+dz*.62,0,.2) })
    solids.push({ m:place(x+dx*.28,y-.03,z+dz*.28,a,.06,.06,.55), color:hex("#26282a") })
  })

  // Benches of pale travertine, 2.0 x 0.45 x 0.5 m.
  for (const [x,z,h] of BENCHES) solids.push({ m:place(x,ground(x,z),z,Math.PI/2-h*Math.PI/180,2,.45,.5), color:hex('#d6ccb5') })
  for (const [x,z,h] of BOXES) {
    const y=ground(x,z)
    solids.push({ m:place(x,y,z,Math.PI/2-h*Math.PI/180,1.2,.6,.6), color:hex('#e3dccb') })
    foliage.push({ m:place(x,y+1.35,z,0,.42,.8,.42), color:hex('#3d6535') })
  }

  // Round stone planters with a pruned shrub; Piazza Kennedy has wide, low basins with small bushes.
  for (const [x,z,d] of DRUMS) {
    const y=ground(x,z), r=d/2, rim=d>5?.5:.55
    posts.push({ m:place(x,y,z,0,r,rim,r), color:hex('#cbbb92') })
    if (d>5) {
      posts.push({ m:place(x,y+rim,z,0,r*.88,.04,r*.88), color:hex('#7b8a52') })
      for (let i=0;i<5;i++) { const a=i*1.26+x, k=r*.45; foliage.push({ m:place(x+Math.cos(a)*k,y+rim+.35,z+Math.sin(a)*k,0,.7,.45,.7), color:hex('#5f7d3b') }) }
    } else foliage.push({ m:place(x,y+rim+r*.62,z,0,r*.78,r*.68,r*.78), color:hex('#4f7a38') })
  }

  // Young street trees on stakes, purple-leaved.
  for (const [x,z] of YOUNG) {
    const y=ground(x,z)
    posts.push({ m:place(x,y,z,0,.07,4.4,.07), color:hex('#4a3c30') })
    foliage.push({ m:place(x,y+3.7,z,0,.95+rng()*.2,1.5,.95+rng()*.2), color:hex('#5c4650') })
    foliage.push({ m:place(x+.25,y+4.8,z-.15,0,.6,.7,.6), color:hex('#664e56') })
  }
  // Plane trees of Piazza XI Settembre.
  for (const [x,z] of PLANES) {
    const y=ground(x,z), r=2.9+rng()*.9
    posts.push({ m:place(x,y,z,0,.26,7,.26), color:hex('#6b5f50') })
    foliage.push({ m:place(x,y+9+r*.3,z,0,r,r*.8,r), color:hex(rng()<.5?'#5a7e34':'#4f7430') })
    if (!mobile) foliage.push({ m:place(x+rng()*2-1,y+11.4,z+rng()*2-1,0,r*.6,r*.5,r*.6), color:hex('#678a3a') })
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
  group.add(instances('Arredo, verde',blob,lambert(),foliage))
  group.add(instances('Lampade a globo',new THREE.SphereGeometry(1,6,4),lambert({ color:0xf5f0e2, emissive:0x4a4638 }),globes))
  group.add(instances('Ombrelloni',new THREE.ConeGeometry(1,1,4,1).translate(0,.5,0),lambert({ side:THREE.DoubleSide }),canopies))

  // Curved benches: a quarter of a ring, 0.45 m high.
  const arc=new THREE.Shape()
  arc.absarc(0,0,2.3,0,Math.PI/2,false); arc.absarc(0,0,1.8,Math.PI/2,0,true)
  const arcs:THREE.BufferGeometry[]=[]
  for (const [x,z,h] of ARCS) {
    const g=new THREE.ExtrudeGeometry(arc,{ depth:.45, bevelEnabled:false, curveSegments:6 }).rotateX(-Math.PI/2)
    g.applyMatrix4(place(x,ground(x,z),z,Math.PI/2-h*Math.PI/180)); arcs.push(g)
  }
  if (arcs.length) {
    const merged=mergeAll(arcs)
    const mesh=new THREE.Mesh(merged,new THREE.MeshLambertMaterial({ color:0xd6ccb5 }))
    mesh.name='Panche curve'; mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
  }
  return { object:group, obstacles }
}

function mergeAll(list:THREE.BufferGeometry[]) {
  const position:number[]=[]
  for (const g of list) position.push(...(g.getAttribute('position').array as Float32Array))
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3)); g.computeVertexNormals()
  return g
}
