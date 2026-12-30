import * as THREE from 'three'
import type { Pose } from './flight.ts'
import { quadcopter, lens, scale } from './drone.ts'
import { clamp, rad, smooth } from './geo.ts'

/** Seconds in which the drone is seen from outside, and then those in which the view enters its camera. */
const hold=1.7, enter=1.5, hurried=.45
/** Where the outside view starts: degrees to the right of the tail, metres behind the drone and above it. */
const start={side:27,behind:4.6,above:1.75}

/** The game starts behind the drone, then the view goes into its camera. The drone obeys all along, and any command hurries it up. */
export function introduction(scene:THREE.Scene,still:boolean) {
  const drone=quadcopter(), centre=new THREE.Vector3(), offset=new THREE.Vector3(), up=new THREE.Vector3(0,1,0)
  let time=0, turned=0, rate=1
  function command(e:Event) {
    if (rate>1 || e instanceof KeyboardEvent && ['Tab','Shift','Control','Alt','Meta'].includes(e.key)) return
    time=Math.max(time,hold)
    rate=Math.max(1.01,(hold+enter-time)/hurried)
  }
  const events=['pointerdown','keydown','wheel'] as const
  for (const name of events) window.addEventListener(name,command,{passive:true})
  scene.add(drone)

  function end() {
    for (const name of events) window.removeEventListener(name,command)
    drone.dispose()
  }
  /** Places the drone and moves the camera, already in the pose of the flight, away from it. False when the view is the one of the drone. */
  function step(dt:number,camera:THREE.PerspectiveCamera,{heading,pitch}:Pose) {
    // The first frames may be slow: they must not swallow the scene.
    time+=Math.min(dt,.1)*rate
    const t=clamp((time-hold)/enter)
    if (t>=1 || still && time>=hold) { end(); return false }
    const yaw=-heading*rad, away=still?1:1-t*t, side=start.side*(still?1:1-smooth(t))
    drone.rotation.set(-.035+.02*Math.sin(time*1.7),yaw,.03*Math.sin(time*1.3),'YXZ')
    centre.copy(lens).multiplyScalar(-scale).applyAxisAngle(up,yaw)
    drone.position.copy(camera.position).add(centre)
    drone.position.y+=.05*Math.sin(time*2.1)
    if (!still) drone.spin(turned+=dt*16)
    // Over the body on the way in, not through it.
    offset.set(0,start.above*away**.75,start.behind*away).applyAxisAngle(up,yaw+side*rad)
    camera.position.add(offset)
    camera.rotation.set((pitch+2*away)*rad,yaw+side*rad,0,'YXZ')
    return true
  }
  return {step,end}
}
