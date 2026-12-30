import { clamp } from './numeri.ts'

type Rgb=[number,number,number]
/** Colours in linear light, as they reach the camera with the exposure of that hour. */
export type Hour={
  /** Light from the sky and light bounced by the ground. */
  sky:Rgb, ground:Rgb
  /** The sky straight up, on the horizon away from the sun and on the horizon towards it. */
  zenith:Rgb, horizon:Rgb, glow:Rgb
  /** What the glow turns to a hand above the horizon, before the blue. */
  rose:Rgb
  /** Clouds where the sun or the glow strikes them, and elsewhere. */
  lit:Rgb, shade:Rgb
  /** See `haze` in src/foschia.ts. */
  near:Rgb, far:Rgb, glare:Rgb
  /** How much of the panorama of the day has given way to these colours. */
  dusk:number
  /** What is left of the reflections of the panorama. */
  mirror:Rgb
}

/** From this altitude of the sun upwards, in degrees, the light is that of the day. */
export const fullDay=28

// By altitude of the sun, from the middle of the night to full day, which the caller supplies.
const keys:[number,Hour][]=[
  [-18,{sky:[.115,.185,.43],ground:[.082,.11,.21],zenith:[.0055,.012,.07],horizon:[.029,.032,.074],glow:[.029,.032,.074],rose:[.013,.018,.075],lit:[.04,.052,.105],shade:[.0125,.017,.058],
    near:[.008,.0125,.039],far:[.029,.03,.072],glare:[0,0,0],dusk:1,mirror:[.045,.075,.18]}],
  [-12,{sky:[.14,.225,.51],ground:[.092,.12,.23],zenith:[.0065,.0145,.08],horizon:[.034,.036,.08],glow:[.05,.04,.075],rose:[.02,.024,.085],lit:[.038,.046,.095],shade:[.014,.018,.063],
    near:[.011,.017,.052],far:[.03,.034,.082],glare:[.012,.006,.0],dusk:1,mirror:[.052,.086,.2]}],
  [-7,{sky:[.18,.27,.56],ground:[.1,.115,.2],zenith:[.015,.043,.165],horizon:[.045,.072,.19],glow:[.46,.14,.04],rose:[.105,.06,.165],lit:[.2,.08,.1],shade:[.026,.036,.105],
    near:[.02,.034,.09],far:[.05,.068,.155],glare:[.17,.055,.0],dusk:1,mirror:[.06,.085,.19]}],
  [-3,{sky:[.38,.41,.74],ground:[.23,.18,.24],zenith:[.032,.085,.265],horizon:[.13,.145,.31],glow:[.84,.2,.03],rose:[.33,.115,.16],lit:[.8,.18,.09],shade:[.085,.085,.19],
    near:[.05,.068,.15],far:[.125,.13,.24],glare:[.36,.11,.0],dusk:1,mirror:[.16,.17,.3]}],
  [1,{sky:[.95,.79,1.08],ground:[.6,.38,.34],zenith:[.055,.125,.33],horizon:[.28,.25,.4],glow:[1.2,.28,.032],rose:[.62,.22,.135],lit:[1.25,.32,.1],shade:[.22,.165,.26],
    near:[.1,.115,.2],far:[.27,.235,.32],glare:[.5,.17,.0],dusk:1,mirror:[.4,.33,.4]}],
  [6,{sky:[1.55,1.24,1.42],ground:[1.2,.74,.5],zenith:[.095,.2,.47],horizon:[.42,.38,.48],glow:[1.32,.36,.055],rose:[.72,.35,.2],lit:[1.35,.5,.21],shade:[.4,.31,.39],
    near:[.165,.19,.28],far:[.43,.37,.41],glare:[.62,.19,.0],dusk:1,mirror:[.74,.6,.56]}],
  [13,{sky:[1.62,1.56,1.78],ground:[1.32,.95,.64],zenith:[.125,.27,.6],horizon:[.5,.52,.58],glow:[1.3,.5,.16],rose:[.66,.43,.35],lit:[1.25,.72,.42],shade:[.5,.48,.55],
    near:[.2,.275,.39],far:[.53,.53,.56],glare:[.64,.27,.04],dusk:1,mirror:[.9,.83,.78]}],
  [19,{sky:[1.6,1.7,2],ground:[1.29,1.02,.74],zenith:[.14,.31,.66],horizon:[.55,.6,.68],glow:[1.15,.7,.36],rose:[.55,.5,.5],lit:[1.05,.8,.6],shade:[.58,.58,.63],
    near:[.208,.31,.435],far:[.54,.6,.665],glare:[.52,.29,.09],dusk:.95,mirror:[.96,.93,.9]}]
]

/** Colours for an altitude of the sun in degrees, under `day`, the values that hold from `fullDay` upwards. */
export function hourAt(altitude:number,day:Hour):Hour {
  if (altitude>=fullDay) return day
  const list:[number,Hour][]=[...keys,[fullDay,day]], after=Math.max(1,list.findIndex(([a])=>a>altitude))
  const [[a,from],[b,to]]=[list[after-1],list[after]], t=clamp((altitude-a)/(b-a),0,1)
  const between=(x:number|Rgb,y:number|Rgb)=>typeof x==='number'?x+((y as number)-x)*t:x.map((v,i)=>v+((y as Rgb)[i]-v)*t)
  return Object.fromEntries(Object.entries(from).map(([name,value])=>[name,between(value,to[name as keyof Hour])])) as unknown as Hour
}

// Hour, share of the windows and share of the shops with the light on.
const awake:[number,number,number][]=[[0,.17,.22],[1,.08,.18],[2.5,.035,.16],[5,.04,.16],[6.5,.2,.2],[8,.22,.5],[16,.3,.8],[18.5,.4,.92],[20.5,.46,.75],[22,.38,.4],[23,.27,.28],[24,.17,.22]]
/** How many windows and shops are lit at an hour of the clock, from 0 to 24. Each keeps its own order: those that go out last are always the same. */
export function awakeAt(hour:number):[windows:number,shops:number] {
  const after=Math.max(1,awake.findIndex(([h])=>h>=hour)), [[a,...from],[b,...to]]=[awake[after-1],awake[after]], t=clamp((hour-a)/(b-a),0,1)
  return [from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t]
}
