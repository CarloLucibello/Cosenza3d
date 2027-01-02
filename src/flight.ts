import { center, contains, type Area } from './areas.ts'
import { clamp, type Ground, mix, type Obstacle, type Point, rad, smooth } from './geo.ts'
import { Detour } from './giro.ts'
import { spatialIndex } from './ostacoli.ts'
import { landing, Walker } from './walk/motion.ts'
import { walkAt } from './walk/route.ts'

export type Pose = { x: number, y:number, z:number, heading:number, pitch:number }
/** With `lean` the camera looks further down as it climbs. With `hold` a finger keeps the view where it is. */
export type Input = { forward:number, right:number, climb:number, turn:number, tilt:number, boost:boolean, lean?:boolean, hold?:boolean }
export const neutral = ():Input => ({forward:0,right:0,climb:0,turn:0,tilt:0,boost:false})
export const duration = 90

export type Route = 'centro' | 'corso'

// Seconds, east, altitude, south, compass heading and camera pitch.
const routes: Record<Route,number[][]> = {centro: [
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
], corso: [
  [0, -206, 290, -372, 337, -20],
  [8, -232, 271, -442, 338, -15],
  [16, -268, 254, -530, 338, -9],
  [25, -312, 249, -640, 338, -6],
  [34, -354, 249, -750, 339, -5],
  [43, -396, 250, -865, 340, -5],
  [51, -425, 255, -962, 343, -9],
  [59, -453, 250, -1066, 345, -6],
  [67, -480, 251, -1166, 342, -6],
  [75, -515, 261, -1265, 333, -13],
  [82, -560, 285, -1350, 285, -23],
  [90, -608, 322, -1432, 165, -21]
]}

export function tourPose(seconds:number,route:Route='centro'):Pose {
  const t=clamp(seconds,0,duration), frames=routes[route]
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

/** Where the game starts: the Crati and the Busento join in the middle, the old town climbs to the castle and the way ahead is free. */
export const departure:Pose={x:-35,y:325,z:-465,heading:155,pitch:-13}

/** Allowed interval along one axis (0 east, 1 south) around `at`, for a given position on the other. Parts that touch make one interval. */
function reach(area:Area,axis:0|1,other:number,at:number) {
  const spans=(area.parts ?? [area]).map(({x,z,width,depth})=>[[x,width/2],[z,depth/2]])
  const open=spans.filter(s=>Math.abs(other-s[1-axis][0])<=s[1-axis][1])
    .map(s=>[s[axis][0]-s[axis][1],s[axis][0]+s[axis][1]]).sort((p,q)=>p[0]-q[0])
  const joined:number[][]=[]
  for (const [from,to] of open) {
    const last=joined.at(-1)
    if (last && from<=last[1]+.001) last[1]=Math.max(last[1],to)
    else joined.push([from,to])
  }
  const away=([from,to]:number[])=>Math.max(from-at,at-to)
  return joined.reduce((p,q)=>away(q)<away(p)?q:p)
}
export function insideArea(area:Area,x:number,z:number):Point {
  if (contains(area,x,z)) return [x,z]
  const near=(area.parts ?? [area]).map((p):Point=>[clamp(x,p.x-p.width/2,p.x+p.width/2),clamp(z,p.z-p.depth/2,p.z+p.depth/2)])
  return near.sort((p,q)=>Math.hypot(p[0]-x,p[1]-z)-Math.hypot(q[0]-x,q[1]-z))[0]
}

/** Pitch that keeps the ground 333 m ahead in the middle of the view: -14° at 83 m, -37° at 250 m. */
const restingPitch=(height:number)=>-Math.atan(height/333)/rad

export type Airspace = { area:Area, floor:Ground, obstacle:Ground, footway?:Ground,
  available?:(x:number,z:number)=>boolean, approach?:(x:number,z:number)=>void }

export class Flight {
  pose:Pose = {...departure}
  speed = 0
  elapsed: number | null = null
  /** Second at which the guided flight was interrupted by hand. */
  paused: number | null = null
  detour=new Detour()
  route: Route = 'centro'
  completed=false
  warning = ''
  private vx=0
  private vy=0
  private vz=0
  private lean=false
  /** Degrees between the resting pitch and the one chosen by hand. */
  private correction=0
  airspace:Airspace
  walker:Walker|null=null

  constructor(floor: Ground, solids: Obstacle[], area=center) {
    this.airspace={area,floor,obstacle:spatialIndex(solids)}
  }
  get area() { return this.airspace.area }
  get floor() { return this.airspace.floor }
  get obstacle() { return this.airspace.obstacle }

  ceiling(x:number,z:number) {
    return Math.max(550,this.floor(x,z)+150,this.obstacle(x,z)+1.5)
  }

  private minimumAltitude(x:number,z:number) {
    return Math.max(this.floor(x,z)+2.5,this.obstacle(x,z)+1.5)
  }

  reset(start:number|Pose=departure,route:Route='centro',extraHeight=.5) {
    this.walker=null
    this.route=route
    this.pose=typeof start==='number'?tourPose(start,route):{...start}
    const p=this.pose
    p.y=Math.max(p.y,this.minimumAltitude(p.x,p.z)+extraHeight)
    this.stop()
  }

  private stop() {
    this.speed=this.vx=this.vy=this.vz=this.correction=0
    this.lean=false
    this.elapsed=this.paused=null
    this.detour=new Detour()
    this.completed=false
    this.warning=''
  }

  land(view:Omit<Pose,'y'>=this.pose) {
    const surface=this.airspace.footway
    const p=surface && landing(surface,view)
    if(!p) return false
    this.stop()
    this.pose=p
    this.walker=new Walker(surface,this.airspace.available,this.airspace.approach)
    return true
  }

  get guided() { return this.walker?this.walker.guided!==null:this.elapsed!==null }

  /** A tour left by hand waits as long as the player stays around. */
  get resumable() {
    const at=this.walker?this.walker.paused:this.paused
    if (at===null) return false
    const {x,z}=this.walker?walkAt(at):tourPose(at,this.route)
    return Math.hypot(this.pose.x-x,this.pose.z-z)<300
  }

  interrupt() {
    if (this.walker) this.walker.interrupt()
    else {
      this.paused=this.elapsed
      this.elapsed=null
    }
  }

  /** Continues the guided flight from where it was left. It glides back if it is near and nothing is in between, otherwise it jumps. */
  resume() {
    if (this.paused===null) return
    const at=this.paused, {route}=this, here={...this.pose}, there=tourPose(at,route)
    const metres=Math.hypot(here.x-there.x,here.y-there.y,here.z-there.z), seconds=1.5+metres/30
    this.reset(at,route)
    this.elapsed=at
    if (metres>120) return
    for (let t=0;t<seconds;t+=.05) {
      const p=tourPose(at+t,route), left=1-smooth(t/seconds)
      const x=p.x+left*(here.x-there.x), y=p.y+left*(here.y-there.y), z=p.z+left*(here.z-there.z)
      if (y<this.minimumAltitude(x,z)-.001) return
    }
    this.detour.ease(here,there)
    this.detour.glide(here,there,seconds)
    this.pose=here
  }

  look(yaw:number,pitch:number) {
    this.pose.heading+=yaw
    this.pose.pitch=clamp(this.pose.pitch+pitch,-88,75)
    if (this.guided) (this.walker??this).detour.look(yaw,pitch)
    else if (pitch) this.correction=this.pose.pitch-restingPitch(this.pose.y-this.floor(this.pose.x,this.pose.z))
  }

  private follow(from:number,to:number) {
    const p=this.pose, ground=this.floor(p.x,p.z)
    const goal=(y:number)=>restingPitch(y-ground)+this.correction
    // What is left over from slopes flown across, or from the view of a departure, fades with the metres climbed.
    const rest=(p.pitch-goal(from))*Math.exp(-Math.abs(to-from)/40)
    p.pitch=clamp(goal(to)+rest,-88,75)
  }

  step(dt:number,k:Input) {
    this.warning=''
    this.completed=false
    if (this.walker) {
      this.speed=this.walker.step(dt,k,this.pose)
      return
    }
    if (this.elapsed!==null && (k.forward || k.right || k.climb)) this.interrupt()
    if (this.elapsed!==null) {
      this.look(k.turn*dt*78,k.tilt*dt*57)
      const elapsed=Math.min(duration,this.elapsed+dt), next=tourPose(elapsed,this.route)
      if (this.airspace.available?.(next.x,next.z)===false) {
        this.airspace.approach?.(next.x,next.z)
        this.speed=0
        return
      }
      const p=this.detour.step(next,dt,k.hold)
      if (this.airspace.available?.(p.x,p.z)===false) {
        this.airspace.approach?.(p.x,p.z)
        this.speed=0
        return
      }
      this.elapsed=elapsed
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
    // The choice lasts while the drone slows down after the command.
    if (k.climb) this.lean=!!k.lean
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
    for (let i=0;i<steps;i++) {
      let x=p.x+this.vx*h, z=p.z+this.vz*h
      const [west,east]=reach(this.area,0,p.z,p.x)
      if (x<west || x>east) {
        this.warning='Limite dell’area di volo'
        this.vx=0
        x=clamp(x,west,east)
      }
      const pass=(ex:number,ez:number)=>{
        if (this.airspace.available?.(ex,ez)===false) {
          this.airspace.approach?.(ex,ez)
          this.warning='Caricamento della zona…'
          return false
        }
        if (this.obstacle(ex,ez)+1.5<=p.y+.001) return true
        this.warning='Ostacolo · Prendi quota'
        return false
      }
      if (pass(x,p.z)) p.x=x
      else this.vx=0
      const [north,south]=reach(this.area,1,p.x,p.z)
      if (z<north || z>south) {
        this.warning='Limite dell’area di volo'
        this.vz=0
        z=clamp(z,north,south)
      }
      if (pass(p.x,z)) p.z=z
      else this.vz=0
      const min=this.minimumAltitude(p.x,p.z), max=this.ceiling(p.x,p.z)
      const y=p.y+this.vy*h, from=Math.max(p.y,min)
      p.y=clamp(y,min,max)
      if (this.lean) this.follow(from,p.y)
      if (y<min || y>max) {
        this.vy=0
        if (k.climb) this.warning=y>max?'Quota massima':'Quota minima'
      }
    }
    this.speed=Math.hypot(this.vx,this.vy,this.vz)
  }
}
