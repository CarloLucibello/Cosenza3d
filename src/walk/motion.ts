import { clamp, rad, type Ground } from '../geo.ts'
import type { Input, Pose } from '../flight.ts'
import { Detour } from '../giro.ts'
import { walkAt, walkLength } from './route.ts'

export const eyeHeight=1.7
type View=Omit<Pose,'y'>

export function landing(surface:Ground,view:View):Pose|undefined {
  const {x,z,heading,pitch}=view
  const pose=(x:number,z:number,y:number)=>({x,z,heading,pitch:clamp(pitch,-15,25),y:y+eyeHeight})
  const y=surface(x,z)
  if (Number.isFinite(y)) return pose(x,z,y)
  // Look for a free patch beside a roof or river, with room for the first step.
  for(let r=1;r<=45;r++) for(let i=0;i<8*r;i++) {
    const a=i*Math.PI/(4*r)
    const u=x+r*Math.sin(a), v=z-r*Math.cos(a), h=surface(u,v)
    if (Number.isFinite(h) && [surface(u+.6,v),surface(u-.6,v),surface(u,v+.6),surface(u,v-.6)]
      .every(other=>Math.abs(other-h)<.34)) return pose(u,v,h)
  }
}

export class Walker {
  surface:Ground
  guided:number|null=null
  /** Metre at which the guided walk was interrupted by hand. */
  paused:number|null=null
  detour=new Detour()
  distance=0
  private readonly available?:(x:number,z:number)=>boolean
  private readonly approach?:(x:number,z:number)=>void
  constructor(surface:Ground,available?:(x:number,z:number)=>boolean,approach?:(x:number,z:number)=>void) {
    this.surface=surface
    this.available=available
    this.approach=approach
  }

  follow(along:number,p:Pose) {
    this.guided=along
    this.paused=null
    this.detour.ease(p,walkAt(along))
  }

  interrupt() {
    this.paused=this.guided
    this.guided=null
  }

  step(dt:number,k:Input,p:Pose) {
    if(this.guided!==null && (k.forward || k.right)) this.interrupt()
    const speed=(k.boost?30:20)/3.6
    if(this.guided!==null) {
      const along=Math.min(walkLength,this.guided+speed*dt)
      const next=walkAt(along)
      if (this.available?.(next.x,next.z)===false) {
        this.approach?.(next.x,next.z)
        return 0
      }
      const y=this.surface(next.x,next.z)+eyeHeight
      this.detour.look(k.turn*dt*87,k.tilt*dt*64)
      if(Number.isFinite(y) && Math.abs(y-p.y)<.5) {
        this.distance+=along-this.guided
        this.guided=along===walkLength?null:along
        Object.assign(p,this.detour.step({...next,y},dt,k.hold))
        return this.guided===null?0:speed
      }
      this.guided=null
      return 0
    }
    p.heading+=k.turn*dt*87
    p.pitch=clamp(p.pitch+k.tilt*dt*64,-88,75)
    if(!k.forward && !k.right) return 0
    const angle=p.heading*rad, length=speed*dt/Math.max(1,Math.hypot(k.forward,k.right))
    const dx=length*(k.forward*Math.sin(angle)+k.right*Math.cos(angle))
    const dz=length*(-k.forward*Math.cos(angle)+k.right*Math.sin(angle))
    const n=Math.ceil(Math.hypot(dx,dz)/.14)
    const {x,z}=p
    const move=(u:number,v:number)=>{
      const y=this.surface(u,v)+eyeHeight
      if(!Number.isFinite(y) || Math.abs(y-p.y)>.36) return false
      p.x=u
      p.z=v
      p.y=y
      return true
    }
    for(let i=0;i<n;i++) {
      const u=p.x+dx/n, v=p.z+dz/n
      if (!move(u,v)) {
        if (dx) move(u,p.z)
        if (dz) move(p.x,v)
      }
    }
    const distance=Math.hypot(p.x-x,p.z-z)
    this.distance+=distance
    return distance/dt
  }
}
