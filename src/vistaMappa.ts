import { city } from './areas.ts'
import { insideArea, type Flight, type Pose } from './flight.ts'
import { clamp, rad, type Ground } from './geo.ts'

export type Centre = {x:number,z:number,distance:number}
export type Pixel = {x:number,y:number}
export type Frame = {width:number,height:number,fov:number}
export const initial:Centre={x:20,z:25,distance:1030}
export const closest=200, farthest=2300
const pitch=-47, sin=Math.sin(-pitch*rad), cos=Math.cos(pitch*rad)

export function overview({x,z,distance}:Centre,floor:Ground):Pose {
  return {x,y:floor(x,z)+distance*sin,z:z+distance*cos,heading:0,pitch}
}

// Horizontal metres per metre of descent on the ray through a pixel. North stays up.
function ray({width,height,fov}:Frame,{x,y}:Pixel) {
  const scale=2*Math.tan(fov*rad/2)/height, v=(y-height/2)*scale
  return {x:(x-width/2)*scale/(sin+v*cos),z:(v*sin-cos)/(sin+v*cos)}
}

export function move(centre:Centre,frame:Frame,from:Pixel,to:Pixel,factor=1):Centre {
  const a=ray(frame,from), b=ray(frame,to)
  const d=centre.distance, distance=clamp(d*factor,closest,farthest)
  // Keep the ground under the pointer in place during a zoom, also on the far side of the tilted map.
  const [x,z]=insideArea(city,centre.x+sin*(d*a.x-distance*b.x),
    centre.z+cos*(d-distance)+sin*(d*a.z-distance*b.z))
  return {x,z,distance}
}

/** What shows at a pixel: the first point where the ray goes below `top`, the height of the ground or of what stands on it. */
export function pointAt(eye:Pose,frame:Frame,pixel:Pixel,top:Ground) {
  const direction=ray(frame,pixel)
  const clear=(depth:number)=>eye.y-depth>top(eye.x+depth*direction.x,eye.z+depth*direction.z)
  // A metre at a time, because bisection alone could jump over a house.
  const step=1/Math.max(1,Math.hypot(direction.x,direction.z))
  let far=step
  while (far<eye.y && clear(far)) far+=step
  let near=far-step
  for (let i=0;i<6;i++) {
    const depth=(near+far)/2
    if (clear(depth)) near=depth
    else far=depth
  }
  return {x:eye.x+far*direction.x,z:eye.z+far*direction.z}
}

export function closeUp({x,z}:{x:number,z:number},flight:Flight,wide=false):Pose {
  const ground=flight.floor(x,z), back=wide?98:52
  const y=Math.max(ground+(wide?75:56),flight.floor(x,z+back)+32,flight.obstacle(x,z+back)+15)
  return {x,y,z:z+back,heading:0,pitch:-Math.atan2(y-ground-(wide?10:0),back)/rad}
}
