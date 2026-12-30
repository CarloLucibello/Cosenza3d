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
  [-3,{sky:[.4,.41,.7],ground:[.24,.18,.21],zenith:[.036,.07,.19],horizon:[.17,.165,.29],glow:[.85,.31,.09],lit:[.6,.22,.17],shade:[.085,.09,.165],
    near:[.065,.085,.17],far:[.15,.155,.26],glare:[.62,.2,.04],dusk:1,mirror:[.17,.17,.27]}],
  [1,{sky:[1,.8,1.05],ground:[.62,.38,.33],zenith:[.075,.14,.32],horizon:[.36,.31,.41],glow:[1.15,.5,.15],lit:[1.05,.45,.23],shade:[.2,.18,.27],
    near:[.13,.155,.25],far:[.36,.3,.37],glare:[.88,.34,.1],dusk:1,mirror:[.42,.34,.38]}],
  [6,{sky:[1.55,1.24,1.42],ground:[1.2,.74,.5],zenith:[.12,.22,.47],horizon:[.6,.48,.47],glow:[1.15,.63,.22],lit:[1.1,.67,.37],shade:[.4,.36,.42],
    near:[.2,.225,.31],far:[.56,.44,.42],glare:[.98,.42,.09],dusk:.9,mirror:[.74,.6,.56]}],
  [13,{sky:[1.62,1.56,1.78],ground:[1.32,.95,.64],zenith:[.15,.28,.58],horizon:[.55,.54,.57],glow:[1.05,.76,.4],lit:[1.04,.84,.6],shade:[.55,.53,.58],
    near:[.215,.29,.4],far:[.57,.55,.555],glare:[.82,.42,.11],dusk:.62,mirror:[.9,.83,.78]}]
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
