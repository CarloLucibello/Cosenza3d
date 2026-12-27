import { DoubleSide } from 'three'
import { dist, mix, rad, smooth, type Ground, type Network, type Obstacle } from './geo.ts'
import { frame, Kit, paint, type Frame, type P2, type P3 } from './places/kit.ts'

export type WestNetwork=Network & {avenue:number[], zebra:[number,number,number][]}
const x0=-1353.9, z0=-2248.4, angle=106, length=110
const ramp=frame(x0,z0,angle), sin=Math.sin(angle*rad), cos=Math.cos(angle*rad)
const up:P3=[0,1,0]

// Levels along the axis of the ramp, every 12 m from the roundabout, as the LiDAR shows them: the road in the
// trench, the two side roads, and the ground held by the retaining wall on the right, which ends at `wallEnd`.
const profile=[252.97,252.54,251.71,250.7,249.53,248.35,247.18,246,244.71,243.77]
const sides=[253.02,252.88,252.68,252.28,251.8,251.25,250.65,250.1,249.6,249.12,248.5]
const terrace=[256.6,257,257.7,257.6,257.55,257.35,256.4]
const wall=13, wallEnd=68
const along=(levels:number[],u:number)=>{
  const t=Math.max(0,Math.min(u/12,levels.length-1.0001)), i=Math.floor(t)
  return mix(levels[i],levels[i+1],t-i)
}
const bedAt=(u:number)=>along(profile,u)
const axes=(x:number,z:number)=>[(x-x0)*sin-(z-z0)*cos,(x-x0)*cos+(z-z0)*sin]
const within=(t:number,low:number,high:number,fade:number)=>smooth(Math.min(1,Math.max(0,Math.min(t-low,high-t)/fade)))

// The 5 m survey spreads the trench and the wall over the side roads: here they get their level sections back.
export function rampGround(ground:Ground):Ground {
  return (x,z)=>{
    const [u,v]=axes(x,z)
    if (u<-8 || u>124 || v<-17 || v>22) return ground(x,z)
    const level=ground(x,z)
    if (v<wall) return mix(level,along(sides,u),within(u,-8,124,8)*within(v,-17,wall+4,4))
    return mix(level,along(terrace,u),within(u,-8,wallEnd+6,6)*within(v,wall-5,22,5))
  }
}
// Where the terrain mesh needs smaller cells to follow the wall.
export const besideWall=(x:number,z:number)=>{
  const [u,v]=axes(x,z)
  return u>-10 && u<wallEnd+10 && v>8 && v<21
}

// Lower only the terrain mesh under the ramp. The two side roads retain their original grade.
export function underpass(ground:Ground) {
  const bed=bedAt
  const height=(x:number,z:number,cut:boolean)=>{
    const [u,v]=axes(x,z)
    if (u>=0 && u<=(cut?length+6:length) && Math.abs(v)<(cut?10:4))
      return bed(u)-(cut ? .45 : 0)
    // Behind the retaining wall the mesh starts to rise only where the paving hides it.
    if (cut && u>-6 && u<wallEnd+4 && v>=wall-1 && v<wall+4)
      return v<wall+2.4 ? Math.min(ground(x,z),along(sides,u)-.3) : ground(x,z)-.3
    return ground(x,z)
  }
  const terrain:Ground=(x,z)=>height(x,z,true)
  const floor:Ground=(x,z)=>height(x,z,false)
  return {terrain,floor,bed}
}

function rampModel(kit:Kit,ground:Ground,obstacles:Obstacle[],bed:(u:number)=>number) {
  const level=(u:number,v:number)=>ground(...ramp.p2(u,v))+.22
  for (let u=0;u<length;u+=2) {
    const end=u+2
    const stripe=(m:string,a:number,b:number,h:number)=>{
      kit.face(m,up,ramp.p3(u,bed(u)+h,a),ramp.p3(u,bed(u)+h,b),
        ramp.p3(end,bed(end)+h,b),ramp.p3(end,bed(end)+h,a))
    }
    stripe('asphalt',-4,4,0)
    stripe('line',-.064,.064,.035)
    for (const s of [-1,1]) {
      stripe('line',s*3.43,s*3.56,.035)
      const side=(d:number,v:number,h=0)=>ramp.p3(d,level(d,s*v)+h,s*v)
      const normal:P3=[-cos*s,0,-sin*s]
      kit.face('wall',normal,ramp.p3(u,bed(u)-.1,4*s),ramp.p3(end,bed(end)-.1,4*s),
        side(end,4,.34),side(u,4,.34))
      for (const [m,a,b,h] of [['stone',4,4.6,.34],['asphalt',4.6,10.1,0],
        ['line',5,5.15,.04],['line',9.65,9.78,.04],['stone',10.1,s>0?wall-.01:16,0]] as const) {
        kit.face(m,up,side(u,a,h),side(u,b,h),side(end,b,h),side(end,a,h))
      }
      kit.face('wall',[-normal[0],0,-normal[2]],side(u,4.6),side(end,4.6),side(end,4.6,.34),side(u,4.6,.34))
      if (s<0) kit.face('stone',[-normal[0],0,-normal[2]],side(u,16,-.45),side(end,16,-.45),side(end,16),side(u,16))
      const top=level(u,4.3*s)
      kit.prism('steel',ramp.rect(u,u+.09,s*4.25,s*4.35),top+.31,top+1.12)
      kit.face('steel',normal,side(u,4.3,.91),side(end,4.3,.91),side(end,4.3,1.12),side(u,4.3,1.12))
      if (u%10===0) obstacles.push({ring:ramp.rect(u,u+10,4*s,4.6*s),top:top+1.12})
    }
  }
  // The retaining wall on the right, with its coping, and the ground just behind it.
  for (let u=-6;u<wallEnd+6;u+=2) {
    const end=u+2, crest=(d:number,v:number,h=0)=>ramp.p3(d,ground(...ramp.p2(d,v))+h,v)
    const foot=(d:number)=>ramp.p3(d,ground(...ramp.p2(d,wall-.05))-.4,wall)
    const rise=(d:number,h:number)=>ramp.p3(d,crest(d,wall+.4)[1]+h,wall)
    if (crest(u,wall+.4)[1]-foot(u)[1]<1 && crest(end,wall+.4)[1]-foot(end)[1]<1) continue
    kit.face('wall',[-cos,0,-sin],foot(u),foot(end),rise(end,.35),rise(u,.35))
    kit.face('stone',up,rise(u,.35),rise(end,.35),crest(end,wall+.4,.35),crest(u,wall+.4,.35))
    kit.face('stone',[cos,0,sin],crest(u,wall+.4),crest(end,wall+.4),crest(end,wall+.4,.35),crest(u,wall+.4,.35))
    for (let v=wall+.4;v<wall+5;v+=1.2)
      kit.face('stone',up,crest(u,v,.05),crest(end,v,.05),crest(end,v+1.2,.05),crest(u,v+1.2,.05))
    obstacles.push({ring:ramp.rect(u,end,wall,wall+.4),top:Math.max(rise(u,.35)[1],rise(end,.35)[1])})
  }
  const gantry=level(12,0)
  for (const v of [-10.2,10.2]) {
    const post=ramp.rect(11.9,12.12,v-.11,v+.11)
    kit.prism('steel',post,gantry-1,gantry+5.73)
    obstacles.push({ring:post,top:gantry+5.73})
  }
  const beam=ramp.rect(11.8,12.1,-10.3,10.3)
  kit.prism('steel',beam,gantry+5.54,gantry+5.73)
  obstacles.push({ring:beam,top:gantry+6.27,overhead:true})
  const signFront:P2=[-sin,cos]
  for (const v of [-2.7,2.7]) {
    kit.prism('line',ramp.rect(11.64,11.8,v-2.03,v+2.03),gantry+4.98,gantry+6.27)
    if (v>0) {
      kit.panel('route',ramp.p2(11.64,v-1.84),ramp.p2(11.64,v+1.84),gantry+5.86,gantry+6.12,signFront,.012)
      kit.panel('blue',ramp.p2(11.64,v-1.84),ramp.p2(11.64,v+1.84),gantry+5.45,gantry+5.75,signFront,.012)
    }
    const q=(d:number,h:number)=>ramp.p3(11.62,gantry+h,v+d)
    kit.face('steel',[-sin,0,cos],q(-.23,5.33),q(.23,5.33),q(0,5.06))
  }
  const roof=level(length,0)+.64
  kit.prism('wall',ramp.rect(length,length+1,-4.6,4.6),bed(length)-.4,roof)
  kit.panel('tunnel',ramp.p2(length,-3.96),ramp.p2(length,3.96),bed(length),roof-.85,[-sin,cos])
  obstacles.push({ring:ramp.rect(length,length+1,-4.6,4.6),top:roof})
  for (let u=length;u<length+14;u+=2) {
    const end=u+2
    const p=(u:number,v:number)=>ramp.p3(u,level(u,v),v)
    kit.face('asphalt',up,p(u,-10),p(u,10),p(end,10),p(end,-10))
  }
}

export function westRoads(network:WestNetwork,ground:Ground,sidewalk:Ground=()=>-Infinity) {
  const kit=new Kit(), obstacles:Obstacle[]=[]
  const ramp=underpass(ground)
  rampModel(kit,ground,obstacles,ramp.bed)
  function point(f:Frame,u:number,v:number,h:number):P3 {
    const p=f.p2(u,v)
    return f.p3(u,ground(...p)+h,v)
  }
  function strip(m:string,f:Frame,a:number,b:number,v:number,w:number,h:number) {
    kit.face(m,up,point(f,a,v-w/2,h),point(f,a,v+w/2,h),point(f,b,v+w/2,h),point(f,b,v-w/2,h))
  }
  for (const index of network.avenue) {
    const [path]=network.roads[index]
    let along=0
    for (let i=1;i<path.length;i++) {
      const [x,z]=path[i-1], [ex,ez]=path[i], len=dist(path[i-1],path[i])
      const f=frame(x,z,Math.atan2(ex-x,z-ez)/rad)
      for (let a=0;a<len;a++) {
        const b=Math.min(len,a+1)
        if ((a+along)%7<3 && !network.zebra.some(([x,z])=>dist(f.p2(a,0),[x,z])<3))
          strip('line',f,a,b,0,.15,.07)
        for (const s of [-1,1]) {
          strip('line',f,a,b,s*4.64,.13,.072)
          if (sidewalk(...f.p2((a+b)/2,s*5.2))===-Infinity) strip('stone',f,a,b,s*5.2,.37,.12)
        }
      }
      along+=len
    }
  }
  for (const [x,z,az] of network.zebra) {
    const f=frame(x,z,az)
    for (let v=-4;v<=4;v++) for (let u=-1.5;u<1.5;u++)
      strip('line',f,u,u+1,v,.47,.08)
    for (const s of [-1,1]) {
      const p=f.p2(-3*s,5.4*s), y=ground(...p)
      const post=frame(...p,az)
      const base=post.rect(-.045,.045,-.045,.045)
      kit.prism('steel',base,y,y+2.9)
      obstacles.push({ring:base,top:y+3.02})
      kit.prism('blue',post.rect(-.045,.045,-.33,.33),y+2.36,y+3.02)
      const q=post.p2(-s,0)
      const front:P3=[q[0]-p[0],0,q[1]-p[1]]
      kit.face('line',front,post.p3(-s*.055,y+2.94,0),post.p3(-s*.055,y+2.46,.25),post.p3(-s*.055,y+2.46,-.25))
    }
  }
  for (const [x,z,a,b] of [[-1810.2,-2339.7,9.8,4.6],[-2284.4,-2155.4,10.6,6.45]]) {
    const f=frame(x,z,70), y=ground(x,z)
    const ring=(r:number):P2[]=>Array.from({length:48},(_,i)=>f.p2((a-r)*Math.cos(i*Math.PI/24),(b-r)*Math.sin(i*Math.PI/24)))
    kit.prism('stone',ring(0),y-1,y+.39)
    kit.prism('grass',ring(.43),y+.38,y+.48)
    kit.prism('steel',f.rect(-.11,.11,-.11,.11),y+.44,y+8.8)
    kit.prism('stone',f.rect(-1.35,1.35,-.18,.18),y+8.65,y+8.85)
    obstacles.push({ring:f.rect(-1.35,1.35,-.18,.18),top:y+8.85})
  }
  const steel=paint(0x5e6568,'smooth')
  steel.side=DoubleSide
  return {object:kit.build({
    asphalt:paint(0x47474a),stone:paint(0xbab5a8),line:paint(0xe4e0ce,'smooth'),
    wall:paint(0xb8b3a5),steel,blue:paint(0x1457a0,'smooth'),
    grass:paint(0x6a813e),route:paint(0x267563,'smooth'),tunnel:paint(0x100f10,'smooth')
  }),obstacles,ramp}
}
