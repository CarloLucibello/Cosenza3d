// What the build writes about a lamp and the game reads.
export const lampKinds=['street','hung','globe','flood','far','beacon'] as const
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
}
const usualRadius={street:24,hung:20,globe:14,flood:9,far:0,beacon:0}

/** Decimetres, then kind, reach and strength in one number. */
export const packLamp=({kind,at,radius=usualRadius[kind],strength=kind==='globe'?.65:1,tint='place'}:Lamp)=>
  [...at.map(v=>Math.round(v*10)),lampKinds.indexOf(kind)|Math.min(255,Math.round(radius*4))<<3|Math.min(31,Math.round(strength*16))<<11|tints.indexOf(tint)<<16]
export const openLamp=(words:ArrayLike<number>,i:number)=>{
  const bits=words[4*i+3]
  return {x:words[4*i]/10,y:words[4*i+1]/10,z:words[4*i+2]/10,kind:bits&7,radius:(bits>>3&255)/4,strength:(bits>>11&31)/16,tint:bits>>16&7}
}
