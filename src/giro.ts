import { clamp, smooth } from './numeri.ts'
import type { Pose } from './flight.ts'

/** Seconds for which the view stays where it was turned by hand, before it goes back to the one of the tour. */
const hold=3

const turn=(degrees:number)=>((degrees+180)%360+360)%360-180

/** How far a guided tour is from its own pose: the view turned by hand, and the way back to the route after a stop. */
export class Detour {
  private heading=0
  private pitch=0
  private still=0
  private offset={x:0,y:0,z:0}
  private back=0
  private length=0

  get turned() { return this.heading!==0 || this.pitch!==0 }

  look(yaw:number,pitch:number) {
    if (!yaw && !pitch) return
    this.heading=turn(this.heading+yaw)
    this.pitch+=pitch
    this.still=0
  }

  /** The view starts from the one of `here` and turns at once to the one of the tour. */
  ease(here:Omit<Pose,'y'>,there:Omit<Pose,'y'>) {
    this.heading=turn(here.heading-there.heading)
    this.pitch=here.pitch-there.pitch
    this.still=hold
  }

  /** The place too starts from `here`, and is back on the route after `seconds`. */
  glide(here:Pose,there:Pose,seconds:number) {
    this.offset={x:here.x-there.x,y:here.y-there.y,z:here.z-there.z}
    this.back=0
    this.length=seconds
  }

  /** The pose of the tour, moved by what is left of the detour. While the view is `held` it does not turn back. */
  step(tour:Pose,dt:number,held=false):Pose {
    this.still=held?0:this.still+dt
    const fade=Math.exp(-1.6*dt*smooth((this.still-hold)/1.5))
    this.heading*=fade
    this.pitch*=fade
    if (this.still>hold && Math.hypot(this.heading,this.pitch)<.01) this.heading=this.pitch=0
    const pitch=clamp(tour.pitch+this.pitch,-88,75)
    this.pitch=pitch-tour.pitch
    this.back+=dt
    const {x,y,z}=this.offset, left=this.back<this.length?1-smooth(this.back/this.length):0
    return {x:tour.x+x*left,y:tour.y+y*left,z:tour.z+z*left,heading:tour.heading+this.heading,pitch}
  }
}
