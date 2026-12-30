import { clamp } from './numeri.ts'

type Rgb=[number,number,number]
/** Colours in linear light, as they reach the camera with the exposure of that hour. */
export type Hour={
  /** Light from the sky and light bounced by the ground. */
  sky:Rgb, ground:Rgb
  /** The sky straight up, on the horizon away from the sun and on the horizon towards it. */
  zenith:Rgb, horizon:Rgb, glow:Rgb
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
  [-18,{sky:[.06,.086,.17],ground:[.034,.033,.044],zenith:[.0025,.0052,.0165],horizon:[.029,.028,.04],glow:[.029,.028,.04],lit:[.022,.02,.026],shade:[.007,.008,.015],
    near:[.0075,.0095,.02],far:[.028,.027,.039],glare:[0,0,0],dusk:1,mirror:[.013,.016,.031]}],
  [-12,{sky:[.082,.118,.235],ground:[.042,.043,.062],zenith:[.0035,.0075,.024],horizon:[.024,.026,.046],glow:[.034,.033,.056],lit:[.022,.024,.04],shade:[.009,.012,.024],
    near:[.009,.013,.029],far:[.026,.028,.048],glare:[.006,.005,.004],dusk:1,mirror:[.02,.026,.052]}],
  [-7,{sky:[.15,.22,.42],ground:[.075,.08,.12],zenith:[.011,.025,.08],horizon:[.044,.062,.14],glow:[.34,.14,.075],lit:[.13,.075,.1],shade:[.026,.035,.075],
    near:[.024,.037,.09],far:[.058,.075,.155],glare:[.2,.07,.0],dusk:1,mirror:[.055,.07,.14]}],
  [-3,{sky:[.38,.44,.72],ground:[.18,.17,.23],zenith:[.036,.07,.19],horizon:[.17,.165,.29],glow:[.85,.31,.09],lit:[.6,.22,.17],shade:[.085,.09,.165],
    near:[.065,.085,.17],far:[.15,.155,.26],glare:[.62,.2,.04],dusk:1,mirror:[.17,.17,.27]}],
  [1,{sky:[.86,.82,1.1],ground:[.46,.37,.37],zenith:[.075,.14,.32],horizon:[.36,.31,.41],glow:[1.15,.5,.15],lit:[1.05,.45,.23],shade:[.2,.18,.27],
    near:[.13,.155,.25],far:[.36,.3,.37],glare:[.88,.34,.1],dusk:1,mirror:[.42,.34,.38]}],
  [6,{sky:[1.35,1.28,1.6],ground:[.98,.74,.58],zenith:[.12,.22,.47],horizon:[.5,.46,.53],glow:[1.1,.7,.32],lit:[1.05,.7,.44],shade:[.4,.36,.42],
    near:[.19,.235,.34],far:[.53,.46,.47],glare:[.92,.44,.14],dusk:.9,mirror:[.74,.6,.56]}],
  [13,{sky:[1.5,1.62,1.95],ground:[1.2,.95,.7],zenith:[.15,.28,.58],horizon:[.5,.54,.62],glow:[1,.79,.5],lit:[1,.85,.66],shade:[.55,.53,.58],
    near:[.215,.29,.4],far:[.55,.56,.6],glare:[.72,.4,.14],dusk:.62,mirror:[.9,.83,.78]}]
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
