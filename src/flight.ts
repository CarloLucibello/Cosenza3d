import { clamp, type Ground, mix, type Obstacle, type Point, rad } from './geo.ts'
import { center, type Area } from './areas.ts'

export type Pose = { x: number, y:number, z:number, heading:number, pitch:number }
export type Input = { forward:number, right:number, climb:number, turn:number, tilt:number, boost:boolean }
export const neutral = ():Input => ({forward:0,right:0,climb:0,turn:0,tilt:0,boost:false})
export const duration = 90

// Seconds, east, altitude, south, compass heading and camera pitch.
const frames = [
  [0, 9, 311, -484, 179, -14],
  [9, 21, 297, -371, 173, -16],
  [18, 30, 291, -241, 161, -17],
  [26, 56, 287, -131, 158, -13],
  [34, 79, 284, -25, 148, -14],
  [41, 79, 278, 28, 128, -18],
  [46, 72, 299, 64, 149, -22],
  [52, 66, 346, 129, 210, -3],
  [60, -29, 384, 218, 202, -8],
  [63, -49, 391, 256, 200, -16],
  [68, -14, 404, 321, 249, -28],
  [75, -12, 424, 408, 313, -29],
  [82, -96, 431, 447, 369, -26],
  [90, -161, 435, 375, 352, -14]
]

export function tourPose(seconds:number):Pose {
  const t=clamp(seconds,0,duration)
  let i=0
  while (i<frames.length-2 && t>frames[i+1][0]) i++
  const a=frames[Math.max(i-1,0)], b=frames[i], c=frames[i+1], d=frames[Math.min(i+2,frames.length-1)]
  const interval=c[0]-b[0], u=(t-b[0])/interval
  const get=(k:number) => {
    const m=i===0?0:interval*(c[k]-a[k])/(c[0]-a[0])
    const n=i===frames.length-2?0:interval*(d[k]-b[k])/(d[0]-b[0])
    return mix(b[k],c[k],u*u*(3-2*u))+m*u*(1-u)**2-n*u*u*(1-u)
  }
  return {x:get(1),y:get(2),z:get(3),heading:get(4),pitch:get(5)}
}

function inside(x:number,z:number,ring:Point[],margin:number) {
  let hit=false
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,b]=ring[j], [c,d]=ring[i]
    if ((b>z)!==(d>z) && x < (c-a)*(z-b)/(d-b)+a) hit=!hit
    const u=c-a, v=d-b
    const t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v || 1))
    if ((x-a-t*u)**2+(z-b-t*v)**2<margin**2) return margin>0
  }
  return hit
}

export function spatialIndex(solids:Obstacle[]):Ground {
  const buckets=new Map<number,Obstacle[]>()
  const cell=(n:number)=>Math.floor(n/32)
  for(const item of solids) {
    const xs=item.ring.map(p=>p[0]), zs=item.ring.map(p=>p[1])
    for(let i=cell(Math.min(...xs)-2);i<=cell(Math.max(...xs)+2);i++)
      for(let j=cell(Math.min(...zs)-2);j<=cell(Math.max(...zs)+2);j++) {
        const key=i+128*j
        if (!buckets.has(key)) buckets.set(key,[])
        buckets.get(key)!.push(item)
      }
  }
  return (x,z)=>{
    let top=-Infinity
    const list=buckets.get(cell(x)+128*cell(z))
    if (list) for (const {ring,top:y,holes} of list) {
      if (y>top && inside(x,z,ring,1.3) && !holes?.some(h=>inside(x,z,h,-1.3))) top=y
    }
    return top
  }
}

export type Airspace = { area:Area, floor:Ground, obstacle:Ground }

export class Flight {
  pose = tourPose(0)
  speed = 0
  elapsed: number | null = null
  completed=false
  warning = ''
  private vx=0
  private vy=0
  private vz=0
  airspace:Airspace

  constructor(floor: Ground, solids: Obstacle[], area=center) {
    this.airspace={area,floor,obstacle:spatialIndex(solids)}
  }
  get area() { return this.airspace.area }
  get floor() { return this.airspace.floor }
  get obstacle() { return this.airspace.obstacle }

  reset(start:number|Pose=0) {
    this.pose=typeof start==='number'?tourPose(start):{...start}
    const p=this.pose
    p.y=Math.max(p.y, this.floor(p.x,p.z)+3, this.obstacle(p.x,p.z)+2)
    this.speed=this.vx=this.vy=this.vz=0
    this.elapsed=null
    this.completed=false
    this.warning=''
  }

  look(yaw:number,pitch:number) {
    this.elapsed=null
    this.pose.heading+=yaw
    this.pose.pitch=clamp(this.pose.pitch+pitch,-88,75)
  }

  step(dt:number,k:Input) {
    this.warning=''
    this.completed=false
    if (k.forward || k.right || k.climb || k.turn || k.tilt) this.elapsed=null
    if (this.elapsed!==null) {
      this.elapsed=Math.min(duration,this.elapsed+dt)
      const p=tourPose(this.elapsed)
      p.y=Math.max(p.y,this.floor(p.x,p.z)+3,this.obstacle(p.x,p.z)+2)
      this.speed=Math.hypot(p.x-this.pose.x,p.z-this.pose.z,p.y-this.pose.y)/dt
      this.pose=p
      if (this.elapsed>=duration) {
        this.completed=true
        this.elapsed=null
      }
      return
    }
    this.look(k.turn*dt*78,k.tilt*dt*57)
    const p=this.pose, a=p.heading*rad
    const factor=(k.boost?35:18)/Math.max(1,Math.hypot(k.forward,k.right))
    const dx=factor*(k.forward*Math.sin(a)+k.right*Math.cos(a))
    const dz=factor*(-k.forward*Math.cos(a)+k.right*Math.sin(a))
    const drag=1-Math.exp(-dt*5.6)
    this.vx=mix(this.vx,dx,drag)
    this.vz=mix(this.vz,dz,drag)
    this.vy=mix(this.vy,k.climb*(k.boost?21:11),drag)
    const steps=Math.max(1,Math.ceil(Math.hypot(this.vx,this.vz)*dt/.8))
    const h=dt/steps
    const {x:cx,z:cz,width,depth}=this.area
    for (let i=0;i<steps;i++) {
      let x=p.x+this.vx*h, z=p.z+this.vz*h
      if (Math.abs(x-cx)>width/2) {
        this.warning='Limite dell’area di volo'
        this.vx=0
      }
      if (Math.abs(z-cz)>depth/2) {
        this.warning='Limite dell’area di volo'
        this.vz=0
      }
      x=clamp(x,cx-width/2,cx+width/2)
      z=clamp(z,cz-depth/2,cz+depth/2)
      const pass=(ex:number,ez:number)=>this.obstacle(ex,ez)+1.5<=p.y+.001
      if (pass(x,p.z)) p.x=x
      else { this.vx=0; this.warning='Ostacolo · Prendi quota' }
      if (pass(p.x,z)) p.z=z
      else { this.vz=0; this.warning='Ostacolo · Prendi quota' }
      const min=Math.max(this.floor(p.x,p.z)+2.5,this.obstacle(p.x,p.z)+1.5)
      const y=p.y+this.vy*h
      p.y=clamp(y,min,550)
      if (y<min || y>550) {
        this.vy=0
        if (k.climb) this.warning=y>550?'Quota massima':'Quota minima'
      }
    }
    this.speed=Math.hypot(this.vx,this.vy,this.vz)
  }
}
