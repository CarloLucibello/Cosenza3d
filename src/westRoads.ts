import { DoubleSide } from 'three'
import { dist, mix, rad, smooth, type Ground, type Network, type Obstacle } from './geo.ts'
import { frame, Kit, paint, type Frame, type P2, type P3 } from './places/kit.ts'
import { angle, besideWall, rampGround, underpass, length, wall, wallEnd, x0, z0, cos, sin } from './westRamp.ts'

export { besideWall, rampGround, underpass }

export type WestNetwork=Network & {avenue:number[], zebra:[number,number,number][]}
const ramp=frame(x0,z0,angle)
const up:P3=[0,1,0]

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
    for (let i=1;i<path.length;i++) {
      const [x,z]=path[i-1], [ex,ez]=path[i], len=dist(path[i-1],path[i])
      const f=frame(x,z,Math.atan2(ex-x,z-ez)/rad)
      for (let a=0;a<len;a++) {
        const b=Math.min(len,a+1)
        for (const s of [-1,1]) {
          if (sidewalk(...f.p2((a+b)/2,s*5.2))===-Infinity) strip('stone',f,a,b,s*5.2,.37,.12)
        }
      }
    }
  }
  for (const [x,z,az] of network.zebra) {
    const f=frame(x,z,az)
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
