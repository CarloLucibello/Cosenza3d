import type { Point } from '../geo.ts'
import { cord, oval, spline, type Slab } from './paving.ts'

// Corso from Via Piave to Piazza Kennedy, read off six street photographs of 2022 and 2026 rectified to the ground and off the
// 2024 AGEA orthophoto. The table with the photograph behind each stretch is in docs/places/corso-mazzini.md.
const SETT='#807e78', SLAB='#7e7e79', TILE='#c0b49c', STRIP='#bbbdb2', CREAM='#b5ab98', GREY='#868e8d', DARK='#4c4946'

const unit=(a:Point,b:Point):Point=>{ const l=Math.hypot(b[0]-a[0],b[1]-a[1]); return [(b[0]-a[0])/l,(b[1]-a[1])/l] }
/** Frame with `t` along `u` and `s` to its right. */
const frame=(o:Point,u:Point)=>(t:number,s:number):Point=>[o[0]+u[0]*t-u[1]*s,o[1]+u[1]*t+u[0]*s]
type At=ReturnType<typeof frame>
const area=(at:At,t0:number,t1:number,s0:number,s1:number)=>[at(t0,s0),at(t1,s0),at(t1,s1),at(t0,s1)]
// The setts here have pale mortar in every joint.
const flat=(slabs:Slab[])=>slabs.map(s=>({ worn:s.kind!=='setts' && s.kind!=='inlay' && s.kind!=='double', ...s }))

/** Tactile strip along a path: slabs `length` long, a finger apart where a manhole or a doorway interrupts them. */
function strip(path:Point[],width=.56,length=6.2,gap=.22):Slab[] {
  const out:Slab[]=[]
  for (let i=0;i<path.length-1;i++) {
    const u=unit(path[i],path[i+1]), l=Math.hypot(path[i+1][0]-path[i][0],path[i+1][1]-path[i][1]), n=Math.max(1,Math.round(l/length)), step=l/n, at=frame(path[i],u)
    for (let k=0;k<n;k++) out.push({ ring:area(at,k*step+gap/2,(k+1)*step-gap/2,-width/2,width/2), color:STRIP, kind:'grooves', lift:.055 })
  }
  return out
}
const tile=(c:Point,u:Point,w=1.35,l=w,color=TILE):Slab=>({ ring:area(frame(c,u),-l/2,l/2,-w/2,w/2), color, kind:'tile', lift:.06 })
const grate=(c:Point,u:Point,w=.45,l=.8):Slab=>({ ring:area(frame(c,u),-l/2,l/2,-w/2,w/2), color:DARK, kind:'grooves', lift:.055 })

// ---- Via Piave to Via Isonzo, and on to San Giorgio: blocks of slabs around a square of setts with a pale tile in its middle.
function blocks(first:Point,step:Point,count:number,lane:[number,number],skip:number[]=[]):Slab[] {
  const l=Math.hypot(...step), u:Point=[step[0]/l,step[1]/l], at=frame(first,u), out:Slab[]=[]
  out.push({ ring:area(at,-3,(count-1)*l+3,...lane), color:SLAB, kind:'slabs', lift:.045 })
  for (let k=0;k<count;k++) {
    if (skip.includes(k)) continue
    const t=k*l
    out.push({ ring:area(at,t-3.1,t+3.1,-2.55,2.55), color:SLAB, kind:'slabs', lift:.045 },
      { ring:area(at,t-1.75,t+1.75,-1.75,1.75), color:SETT, kind:'inlay', lift:.05 }, tile(at(t,0),u))
  }
  return out
}
function south():Slab[] {
  const u:Point=[-.3713,-.9285]
  return [
    ...blocks([-327,-650.5],[-3.3,-8.1],7,[5.2,9.6]),
    ...strip([[-322.2,-648],[-333.6,-675],[-344.2,-701.9]]),
    ...strip([[-344.3,-702.2],[-349.6,-700.6]]), ...strip([[-343.1,-704.2],[-341.5,-700]],.45),
    // Tactile spur at the foot of Modigliani's Cariatide.
    { ring:area(frame([-319.8,-657],u),-6,6,-2,2), color:SLAB, kind:'slabs', lift:.045 },
    ...strip([[-320.4,-656.3],[-319.5,-654.1]],.45), ...strip([[-322.3,-652.7],[-319.35,-653.9]],.45),
    ...[[-349.6,-707],[-343,-709.6],[-336.4,-712.1]].map(c=>tile(c as Point,u,1.5)),
    ...blocks([-353,-717.3],[-3.05,-8.22],10,[3.6,8.4],[7]),
    ...strip([[-352,-709.3],[-366.6,-751.5],[-381.4,-793.4]]),
    ...strip([[-355.2,-719.2],[-352.2,-720.2]]),
    // From the strip to Dalí's Saint George, seen in the 2024 orthophoto too.
    ...strip([[-381.2,-795.2],[-380.5,-795.5]]), ...strip([[-378.9,-796],[-376.7,-796.9]]), ...strip([[-377,-797.55],[-376.4,-796.15]],.6),
    ...[[-323.2,-653.9],[-338,-689.5],[-356.4,-728],[-366.7,-765.5],[-382.1,-797.8]].map(c=>grate(c as Point,u))
  ]
}

// ---- Rosettes: from San Giorgio to Piazza XI Settembre, and from there to Piazza Kennedy. A ring of marble or a planter in a circle
// of setts every ten metres, a lane of slabs between them, all edged by a row of slabs between two courses of purple porphyry.
const CIRCLE=2.8, LANE=5.4, CORD=.92, TURN=1.35, NECK=.85
export type Node={ at:Point, planter?:boolean }
const between=(a:Point,b:Point,count:number,ends:boolean[]):Node[]=>Array.from({length:count+1},(_,i)=>({ at:[a[0]+(b[0]-a[0])*i/count,a[1]+(b[1]-a[1])*i/count] as Point, planter:i===0?ends[0]:i===count?ends[1]:false }))
export const CHAINS:Node[][]=[
  [{ at:[-376.4,-800.2] },{ at:[-378.8,-808.3] },...between([-383.2,-819.1],[-397.4,-856.2],4,[true,true]),{ at:[-400.6,-865.6] },{ at:[-403.4,-875.1] }],
  [{ at:[-430.6,-971.7] },{ at:[-433.1,-981.4] },{ at:[-435.5,-991], planter:true }],
  [{ at:[-442,-1020.5] },...between([-444.7,-1030],[-455.3,-1069.4],4,[true,true]),...between([-455.3,-1069.4],[-465.4,-1107.7],4,[true,true]).slice(1),
    ...between([-465.4,-1107.7],[-476.1,-1146],4,[true,true]).slice(1),{ at:[-478.7,-1155.4] }]
]
function rosettes(nodes:Node[],sides:number):Slab[] {
  const out:Slab[]=[], bend=sides>16?3:2
  nodes.forEach(({at:c,planter},i)=>{
    const next=nodes[i+1]?.at
    if (next) {
      const l=Math.hypot(next[0]-c[0],next[1]-c[1]), at=frame(c,unit(c,next)), lane:Point[][]=[]
      for (const s of [-1,1]) {
        const corner=(t:number,dir:number)=>Array.from({length:bend+1},(_,k):Point=>{ const a=k/bend*Math.PI/2; return at(t+dir*TURN*(1-Math.cos(a)),s*(LANE-TURN+TURN*Math.sin(a))) })
        const path=[at(NECK,s*(CIRCLE-.35)),...corner(NECK,1),...corner(l-NECK,-1).reverse(),at(l-NECK,s*(CIRCLE-.35))]
        out.push(...cord(path,CORD,SLAB,'cordon',.055)); lane.push(path)
        // Setts fill the corners of the lane beside the circles.
        for (const [t,d] of [[NECK,1],[l-NECK,-1]]) out.push({ ring:[at(t+d*.42,s*2.9),at(t+d*.42,s*(LANE-1.1)),at(t+d*1.9,s*(LANE-.5)),at(t+d*2.6,s*(LANE-1.2)),at(t+d*2.1,s*2.15)], color:SETT, kind:'setts', lift:.05 })
      }
      out.push({ ring:[...lane[0],...lane[1].slice().reverse()], color:SLAB, kind:'slabs', lift:.045 })
    }
    const ring=oval(c,CIRCLE,CIRCLE,0,sides)
    out.push({ ring, color:SETT, kind:'setts', lift:.05 },...cord([ring[sides-1],...ring,ring[0],ring[1]],CORD,SLAB,'cordon',.058).slice(1,-1))
    const inner=planter?1.62:.7, outer=planter?2.05:1.02
    out.push({ ring:oval(c,outer,outer,0,sides), holes:[oval(c,inner,inner,0,sides)], color:CREAM, kind:'plain', lift:.06 })
  })
  return out
}

// ---- Piazza XI Settembre: setts framed by purple slabs between two rows of cream ones. The strip runs along the trees.
const XI:Point=[-412.9,-892.9], XI_U:Point=[-.263,-.965]
function square():Slab[] {
  const at=frame(XI,XI_U), out:Slab[]=[{ ring:area(at,1,68,-4.6,-.6), color:'#706864', kind:'slabs', lift:.045 }]
  // West edge of the paved ground, where the lines stop.
  const west=(t:number)=>-23.6-.055*t, east=(t:number)=>t<11?9:14.2
  for (const s of [1.1,4.6,-5.1,-11.3,-17.5]) out.push(...cord([at(1,s),at(68,s)],1.05,'#6f6766','triple',.054))
  for (let k=0;k<=10;k++) {
    const t=3+k*6.2
    out.push(...cord([at(t,west(t)),at(t,east(t))],1.05,'#6f6766','triple',.052))
    out.push({ ring:area(at,t+2.95,t+3.25,west(t),-.6), color:CREAM, kind:'plain', lift:.05 },{ ring:area(at,t+2.95,t+3.25,1.6,east(t)), color:CREAM, kind:'plain', lift:.05 })
  }
  return out
}

const WEST_STRIP:Point[]=[[-381.1,-793.7],[-383.2,-800.2],[-387.1,-811.4],[-389,-816],[-393,-827.6],[-398.4,-842.8],[-403,-857],[-408.2,-874.7],[-412.9,-892.9],[-419.3,-917],[-426,-941],[-432.8,-966.9],[-439.4,-991.2],[-444,-1006.6]]
function crossing():Slab[] {
  const u:Point=[-.262,-.965], along:Point=[-.9995,-.03]
  return [
    ...[[-447,-1011.2],[-440,-1012.1],[-446.5,-1004.5],[-452.5,-1011],[-458.7,-1010.6],[-464.5,-1010.3],[-470.3,-1010.1],[-476,-1009.9]].map(c=>tile(c as Point,u,1.3)),
    tile([-438.6,-1007],u,2.1), ...strip([[-445.4,-1008.7],[-480,-1007.6]],.42,5), ...strip([[-440.6,-1012.1],[-442.7,-1011.6]]), ...strip([[-437.2,-1001.3],[-440.7,-1000.6]],.5),
    // Slabs that lead to the plinth of the Accoccolata.
    { ring:area(frame([-440,-1014.6],along),-2.6,3.4,-1.7,1.7), color:SLAB, kind:'slabs', lift:.045 },
    ...strip([[-434.4,-1018.6],[-435.7,-1022]]), tile([-437.2,-1025.1],u,.56,1.1,STRIP), tile([-437.8,-1026.5],u,.56,.6,STRIP),
    ...[[-443.6,-1012.6],[-447.6,-1014.5],[-383.5,-805.3],[-386.7,-814.8],[-398,-849],[-431,-967.8],[-449.6,-1037.2],[-459.2,-1066.5],[-471.8,-1112],[-480,-1148]].map(c=>grate(c as Point,u))
  ]
}

// ---- Piazza Kennedy. South of the disc, setts with pairs of pale stripes; north of it, grey slabs with pale bands.
export const BASIN:Point=[-494,-1192.4], DISC:Point=[-496.7,-1213.4]
const STRIPES:Point[][]=[
  [[-501.4,-1197.5],[-501.4,-1200.9],[-500.1,-1204.2],[-497.5,-1206.7],[-493.9,-1207.7],[-490.6,-1206.9],[-487.8,-1204.4],[-486.3,-1200.6],[-485.4,-1194.8],[-483.6,-1187.2],[-481.6,-1179.8],[-480,-1172.8],[-478,-1165.4]],
  [[-497.7,-1190.4],[-497.7,-1196.4],[-496.6,-1200],[-493.9,-1201.9],[-491.3,-1200.3],[-490.1,-1196.4],[-489.4,-1192],[-487.4,-1186],[-485.6,-1179]],
  [[-494.8,-1201.2],[-494.6,-1195.8]],[[-493.1,-1201.2],[-493.3,-1195.8]],
  [[-496.4,-1206.4],[-495.4,-1202]],[[-499.6,-1204.3],[-496.6,-1200.6]],[[-491.4,-1206.8],[-492.6,-1202]],[[-488.6,-1204.6],[-491.2,-1200.9]],
  [[-493.3,-1188.6],[-489,-1181.2]],[[-487.8,-1188.1],[-492.4,-1182.6]],
  [[-501.4,-1185.8],[-499.2,-1183.6],[-496.1,-1181.9],[-492.2,-1181.8],[-488,-1183.1],[-485.4,-1185.6]],
  [[-507.8,-1182.6],[-508.6,-1172.2]],[[-505.6,-1182.6],[-506.4,-1172.2]],[[-503.3,-1182.2],[-504.3,-1172.2]],[[-501.2,-1178.7],[-502.2,-1172.4]],
  [[-508.2,-1178.4],[-501.4,-1178.2]],[[-509.2,-1172.1],[-502.2,-1172]],
  [[-501.7,-1180],[-497,-1175]],[[-496.1,-1181.4],[-496.1,-1175.4]],[[-492.2,-1181.3],[-487.6,-1176.2]],[[-486.4,-1180.4],[-490.4,-1175.1]],
  [[-502.2,-1172],[-498.3,-1173.9],[-493.3,-1175.1],[-488.9,-1173.9],[-485.6,-1170.9],[-483.2,-1167],[-480.4,-1162.6],[-476.4,-1158.6]],
  [[-499.4,-1168.7],[-496.1,-1170.6],[-492.8,-1171.2],[-489.7,-1169.8],[-487.2,-1166.4],[-483.9,-1163.1],[-480.2,-1159.4],[-480.8,-1154.6]],
  [[-506.4,-1171.6],[-506.9,-1166.4]]
]
const EAST_BAND:Point[]=[[-487.4,-1213.4],[-489.6,-1221.6],[-503.6,-1262],[-504,-1266.8],[-498,-1266.6]], WEST_BAND:Point[]=[[-503.1,-1209.9],[-504.7,-1228.9],[-506.4,-1243.9],[-509.4,-1257.8]]
function kennedy(step:number):Slab[] {
  const north:Point=[-.262,-.965], band=(path:Point[],width:number,color=CREAM):Slab[]=>path.slice(1).map((b,i)=>{ const a=path[i], u=unit(a,b), l=Math.hypot(b[0]-a[0],b[1]-a[1]); return { ring:area(frame(a,u),0,l,-width/2,width/2), color, kind:'band', lift:.055 } })
  const out:Slab[]=[{ ring:[...WEST_BAND,...EAST_BAND.slice(0,3).reverse(),[-486.6,-1210.6],[-495,-1209.6]], color:GREY, kind:'slabs', lift:.045 },
    // North of the bend the grey slabs take the whole width.
    { ring:[[-509.4,-1257.8],[-517.1,-1256.4],[-517.4,-1271.6],[-498,-1272.4],[-498,-1266.6],[-504,-1266.8],[-503.6,-1262]], color:GREY, kind:'slabs', lift:.045 }]
  for (const path of STRIPES) out.push(...cord(path.length>2?spline(path,step):path,.95,SETT,'double',.052))
  out.push(
    ...band(WEST_BAND,.42), ...band(EAST_BAND,.42),
    ...band([[-512.8,-1236.7],[-499.4,-1239.4]],.4), ...band([[-509.4,-1228.6],[-501.1,-1230]],.4), ...band([[-515.4,-1249.4],[-499.4,-1250.8]],.4), ...band([[-515.8,-1253],[-503.9,-1254.2]],.8),
    ...band([[-516.8,-1256.4],[-504.6,-1258.4]],.4), ...band([[-516.8,-1257.9],[-503.6,-1260.3]],.4), ...[-1262.9,-1264.2,-1265.4].flatMap(z=>band([[-517.1,z+.7],[-506.8,z-.1]],.33)), ...band([[-502.4,-1262.5],[-496.4,-1262]],.33), ...band([[-505.2,-1260.6],[-505.7,-1268.6]],.75), ...band([[-517,-1253.2],[-517.3,-1270.4]],.42),
    { ring:oval(DISC,3.45,3.45,0,36), color:'#aaa090', kind:'slabs', lift:.05 },
    ...strip([[-498.2,-1216.6],[-500,-1218.7],[-500.6,-1225],[-502.8,-1243.9],[-504.7,-1259.4]],.85,8,.04), ...strip([[-494.6,-1215.8],[-492.8,-1214.7],[-488.9,-1219.2]],.8,8,.04), ...strip([[-493.9,-1212.2],[-490.4,-1209.6]],.8,8,.04),
    ...strip([[-503.2,-1243.8],[-508.4,-1242.5]],.6), tile([-508.4,-1242.4],north,.6,1.7,STRIP),
    { ring:oval(BASIN,3.5,3.5,0,28), holes:[oval(BASIN,2.6,2.6,0,28)], color:CREAM, kind:'plain', lift:.055 },
    tile([-486.6,-1207.6],north,1.1,1.5,CREAM), tile([-485.6,-1204.8],north,.9,1.1,CREAM),
    ...[[-491.4,-1216.6,.5,1],[-489.6,-1213.6,.35,1.1],[-488.4,-1211.4,.4,.8],[-493.6,-1222.4,.6,.9],[-499.8,-1209.9,.4,.9],[-505.6,-1213.4,.5,.9],[-507.6,-1225.6,.5,.8],[-501.8,-1247.6,.5,.8]].map(([x,z,w,l])=>grate([x,z],north,w,l)),
    { ring:oval([-500.6,-1213.9],.42,.42,0,14), color:'#7c6f5d', kind:'plain', lift:.058 }
  )
  return out
}

/** On phones the curves have half the pieces. */
export const nord=(mobile=false):Slab[]=>flat([...south(),...CHAINS.flatMap(nodes=>rosettes(nodes,mobile?14:24)),...square(),...strip(WEST_STRIP),...crossing(),...kennedy(mobile?2.4:1.3)])
