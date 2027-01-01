// What the build writes about a lamp and the game reads.
import type { Point } from './geo.ts'
/** `bare` lamps have no post, `road` ones stand along the roads outside the city: close by, only their light on the ground is left. */
export const lampKinds=['street','hung','globe','bare','road','flood','far','beacon'] as const
export const tints=['place','amber','white','violet','red'] as const
export type Lamp={
  kind:typeof lampKinds[number]
  /** Where the light is, in metres. */
  at:[number,number,number]
  /** Metres that it reaches on the ground. */
  radius?:number
  strength?:number
  /** Without one, the colour of the lamps of that part of the city. */
  tint?:typeof tints[number]
  /** Where a slope begins, that the light must not climb: which way, in sixteenths of a turn from x to z, and metres to it. */
  bank?:[turn:number,distance:number]
}
const usualRadius={street:24,hung:20,globe:14,bare:20,road:23,flood:9,far:0,beacon:0}
/** The distance of a bank that is not there. */
const open=31

export const reach=({kind,radius=usualRadius[kind]}:Lamp)=>radius
/** Decimetres, then all the rest in one number. */
export const packLamp=(lamp:Lamp)=>{
  const {kind,at,strength=kind==='globe'?.65:1,tint='place',bank=[0,open]}=lamp
  return [...at.map(v=>Math.round(v*10)),lampKinds.indexOf(kind)|Math.min(255,Math.round(reach(lamp)*4))<<3|Math.min(31,Math.round(strength*16))<<11|
    tints.indexOf(tint)<<16|bank[0]<<19|(open-Math.min(open,Math.round(bank[1])))<<23]
}
export const openLamp=(words:ArrayLike<number>,i:number)=>{
  const bits=words[4*i+3]
  return {x:words[4*i]/10,y:words[4*i+1]/10,z:words[4*i+2]/10,kind:bits&7,radius:(bits>>3&255)/4,strength:(bits>>11&31)/16,tint:bits>>16&7,
    turn:bits>>19&15,bank:bits>>23?open-(bits>>23):Infinity}
}

/**
 * The bridge of Calatrava at night, which src/luci.ts lights by formula: the start of its axis and its direction, its length, half its width, the
 * heights of the two ends, and where the mast stands.
 */
export type Span={ west:Point, along:Point, length:number, half:number, ends:[number,number], crown:number, foot:number, height:number }
