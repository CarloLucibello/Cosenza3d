import { city } from './areas.ts'
import { insideArea, type Pose } from './flight.ts'
import { clamp, rad, type Ground } from './geo.ts'

export type Pixel = {x:number,y:number}
export type Frame = {width:number,height:number,fov:number}
export type Spot = {x:number,y:number,z:number}

/** Altitude of the camera at most, and its distance at least from what is under the finger. */
export const highest=4200, nearest=6
/** Pitch of the map when it opens. */
export const resting=-47

const scaleOf=({height,fov}:Frame)=>2*Math.tan(fov*rad/2)/height
const distance=(a:Spot,b:Spot)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
/** Degrees from -180 to 180. */
export const wrap=(angle:number)=>angle-360*Math.round(angle/360)

/** The pose that has `at` in the middle of the view, `away` metres ahead. */
export function facing(at:Spot,away:number,heading=0,pitch=resting):Pose {
  const flat=away*Math.cos(pitch*rad)
  return {x:at.x-flat*Math.sin(heading*rad),y:at.y-away*Math.sin(pitch*rad),z:at.z+flat*Math.cos(heading*rad),heading,pitch}
}

export const start=(floor:Ground)=>facing({x:20,y:floor(20,25),z:25},780)

/** Metres along the view from the camera to a point. */
function depth(eye:Pose,at:Spot) {
  const flat=Math.sin(eye.heading*rad)*(at.x-eye.x)-Math.cos(eye.heading*rad)*(at.z-eye.z)
  return flat*Math.cos(eye.pitch*rad)+(at.y-eye.y)*Math.sin(eye.pitch*rad)
}

/** What shows at a pixel: the first point where the ray goes below `top`, the ground or what stands on it. In the sky, the point at `reach` metres. */
export function touched(eye:Pose,frame:Frame,pixel:Pixel,top:Ground,reach=9000):Spot & {sky:boolean} {
  const scale=scaleOf(frame), u=(pixel.x-frame.width/2)*scale, v=(pixel.y-frame.height/2)*scale
  const sin=Math.sin(eye.pitch*rad), cos=Math.cos(eye.pitch*rad), ahead=cos+v*sin
  const sh=Math.sin(eye.heading*rad), ch=Math.cos(eye.heading*rad), length=Math.hypot(1,u,v)
  const dx=(ahead*sh+u*ch)/length, dy=(sin-v*cos)/length, dz=(u*sh-ahead*ch)/length
  const at=(t:number)=>({x:eye.x+t*dx,y:eye.y+t*dy,z:eye.z+t*dz})
  const room=(t:number)=>eye.y+t*dy-top(eye.x+t*dx,eye.z+t*dz)
  let near=0, far=0
  for (let free=room(0);free>0;free=room(far)) {
    if (far>=reach) return {...at(reach),sky:true}
    near=far
    // A metre at a time among the houses, longer steps where not even a 90 m tower on a 45° slope could be in the way.
    far=Math.min(reach,near+Math.max(1,(free-90)/2))
  }
  for (let i=0;i<8;i++) {
    const t=(near+far)/2
    if (room(t)>0) near=t
    else far=t
  }
  return {...at(far),sky:false}
}

/** Whether nothing stands between the camera and a point, up to `margin` metres from it. */
export function sees(eye:Spot,at:Spot,top:Ground,margin=2) {
  const away=distance(eye,at)
  for (let d=0;d<away-margin;d+=1.5) {
    const k=d/away
    if (eye.y+k*(at.y-eye.y)<top(eye.x+k*(at.x-eye.x),eye.z+k*(at.z-eye.z))) return false
  }
  return true
}

/** Slides the camera over the ground so that the held point follows the finger. Towards the horizon, where a pixel is worth hundreds of metres, it follows more slowly. What is held counts as at `least` metres off. */
export function pan(eye:Pose,frame:Frame,from:Pixel,to:Pixel,held:Spot,least=nearest/2):Pose {
  const scale=scaleOf(frame), away=Math.max(least,depth(eye,held))
  const sin=-Math.sin(eye.pitch*rad), cos=Math.cos(eye.pitch*rad)
  const ahead=away*(to.y-from.y)*scale/Math.max(.25,sin+(to.y-frame.height/2)*scale*cos)
  const side=scale*(away*(from.x-to.x)+(to.x-frame.width/2)*ahead*cos)
  const sh=Math.sin(eye.heading*rad), ch=Math.cos(eye.heading*rad)
  return {...eye,x:eye.x+ahead*sh+side*ch,z:eye.z-ahead*ch+side*sh}
}

/** Turns the camera around a point, which stays where it is on the screen. */
export function orbit(eye:Pose,at:Spot,yaw:number,tilt:number):Pose {
  const h=eye.heading*rad, t=tilt*rad, heading=eye.heading+yaw, turned=heading*rad
  const dx=eye.x-at.x, dy=eye.y-at.y, dz=eye.z-at.z
  const ahead=dx*Math.sin(h)-dz*Math.cos(h), side=dx*Math.cos(h)+dz*Math.sin(h)
  const flat=ahead*Math.cos(t)-dy*Math.sin(t)
  return {x:at.x+flat*Math.sin(turned)+side*Math.cos(turned),y:at.y+ahead*Math.sin(t)+dy*Math.cos(t),
    z:at.z-flat*Math.cos(turned)+side*Math.sin(turned),heading,pitch:eye.pitch+tilt}
}

/** Highest pitch of a view of something `away` metres off: from the street one can look up, from afar the map stays a map. */
export const shallowest=(away:number)=>35-55*clamp(Math.log10(away/30))-25*clamp(Math.log10(away/1000))

const scaled=(eye:Pose,at:Spot,k:number):Pose=>({...eye,x:at.x+k*(eye.x-at.x),y:at.y+k*(eye.y-at.y),z:at.z+k*(eye.z-at.z)})

/** Brings the camera towards a point, or away from it and then also upwards. The point stays where it is on the screen. */
export function zoom(eye:Pose,at:Spot,factor:number):Pose {
  const away=distance(eye,at)
  if (factor<1) return scaled(eye,at,Math.min(1,Math.max(factor,nearest/away)))
  if (eye.y>highest-1) return eye
  const pitch=Math.max(Math.min(eye.pitch,shallowest(factor*away)),eye.pitch-30*Math.log(factor))
  const far=orbit(scaled(eye,at,factor),at,0,pitch-eye.pitch)
  return far.y>highest?scaled(far,at,(highest-at.y)/(far.y-at.y)):far
}

/** The point seen in the same direction at `least` metres or more. */
export function beyond(eye:Spot,at:Spot,least:number):Spot {
  const k=Math.max(1,least/distance(eye,at))
  return {x:eye.x+k*(at.x-eye.x),y:eye.y+k*(at.y-eye.y),z:eye.z+k*(at.z-eye.z)}
}

/** Out of the houses behind it, towards the point it turns around. */
export function retract(eye:Pose,at:Spot,clear:Ground):Pose {
  const away=distance(eye,at)
  for (let d=away;d>Math.max(nearest,away/4);d--) {
    const p=scaled(eye,at,d/away)
    if (p.y>=clear(p.x,p.z)) return p
  }
  return eye
}

/** Over what is in the way, looking a little further down: 20° at most, and less if the view is already steep. */
export function lift(eye:Pose,y:number):Pose {
  if (eye.y>=y) return eye
  return {...eye,y,pitch:eye.pitch-20*(1-Math.exp((eye.y-y)/10))*clamp(1+eye.pitch/60)}
}

/** The ground that the view is about: ahead of the camera, but never farther than it is high. */
export function focus(eye:Pose,floor:Ground) {
  const far=Math.max(0,eye.y-floor(eye.x,eye.z))/Math.tan(clamp(-eye.pitch,45,90)*rad)
  return {x:eye.x+far*Math.sin(eye.heading*rad),z:eye.z-far*Math.cos(eye.heading*rad)}
}

/** Keeps the camera under its ceiling and that ground in the city. The camera can leave it only from high up: outside, the relief is not known to the collisions. */
export function within(pose:Pose,floor:Ground):Pose {
  const eye={...pose,y:Math.min(highest,pose.y)}, at=focus(eye,floor), [x,z]=insideArea(city,at.x,at.z)
  return {...eye,x:eye.x+x-at.x,z:eye.z+z-at.z}
}

/** A journey between two views, from 0 to 1. Its speed goes with the height, and a long one between two low views rises on the way. */
export function journey(from:Pose,to:Pose,floor:Ground) {
  const over=(p:Pose)=>Math.max(3,p.y-floor(p.x,p.z)), a=over(from), b=over(to), ratio=b/a
  const far=Math.hypot(to.x-from.x,to.z-from.z), rise=Math.max(0,.25*far-Math.max(a,b)), turn=wrap(to.heading-from.heading)
  const seconds=clamp(.6+.3*Math.log2(1+far/(a+b))+.12*Math.abs(Math.log2(ratio)),.6,2.4)
  const at=(s:number):Pose=>{
    const left=s>=1?0:Math.abs(ratio-1)<.01?1-s:(ratio**s-ratio)/(1-ratio)
    return {x:to.x+left*(from.x-to.x),y:to.y+left*(from.y-to.y)+rise*Math.sin(Math.PI*s)**2,z:to.z+left*(from.z-to.z),
      heading:from.heading+(1-left)*turn,pitch:to.pitch+left*(from.pitch-to.pitch)}
  }
  return {seconds,at}
}
