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
const dark:[number,Hour][]=[
  [-18,{sky:[.18,.285,.64],ground:[.13,.17,.32],zenith:[.0055,.012,.07],horizon:[.029,.032,.074],glow:[.029,.032,.074],rose:[.013,.018,.075],lit:[.04,.052,.105],shade:[.0125,.017,.058],
    near:[.008,.013,.036],far:[.029,.031,.072],glare:[0,0,0],dusk:1,mirror:[.06,.1,.235]}],
  [-12,{sky:[.215,.335,.73],ground:[.145,.185,.34],zenith:[.0065,.0145,.08],horizon:[.034,.037,.08],glow:[.05,.04,.075],rose:[.02,.024,.085],lit:[.038,.046,.095],shade:[.014,.018,.063],
    near:[.012,.019,.054],far:[.031,.036,.082],glare:[.012,.006,.0],dusk:1,mirror:[.066,.11,.25]}]
]
const risen:[number,Hour]=[19,{sky:[1.6,1.7,2],ground:[1.29,1.02,.74],zenith:[.14,.31,.66],horizon:[.55,.6,.68],glow:[1.15,.7,.36],rose:[.55,.5,.5],lit:[1.05,.8,.6],shade:[.58,.58,.63],
  near:[.208,.31,.435],far:[.54,.6,.665],glare:[.52,.29,.09],dusk:.95,mirror:[.96,.93,.9]}]
// In the evening the air is warm and full of dust. A light with less green than red and blue turns walls and asphalt to mauve.
const evening:[number,Hour][]=[...dark,
  [-7,{sky:[.34,.46,.84],ground:[.2,.205,.3],zenith:[.015,.043,.165],horizon:[.05,.072,.175],glow:[.46,.15,.04],rose:[.12,.075,.14],lit:[.2,.085,.09],shade:[.028,.037,.1],
    near:[.021,.036,.09],far:[.052,.07,.15],glare:[.17,.06,.0],dusk:1,mirror:[.07,.1,.21]}],
  [-3,{sky:[.76,.8,1.16],ground:[.45,.38,.37],zenith:[.032,.085,.265],horizon:[.16,.165,.27],glow:[.84,.22,.03],rose:[.38,.16,.115],lit:[.8,.21,.08],shade:[.1,.092,.165],
    near:[.056,.072,.14],far:[.15,.15,.23],glare:[.36,.12,.0],dusk:1,mirror:[.18,.19,.29]}],
  [1,{sky:[1.38,1.3,1.33],ground:[.92,.67,.49],zenith:[.06,.135,.33],horizon:[.35,.32,.35],glow:[1.2,.32,.035],rose:[.72,.36,.15],lit:[1.3,.42,.12],shade:[.25,.205,.24],
    near:[.115,.122,.18],far:[.33,.285,.3],glare:[.5,.19,.0],dusk:1,mirror:[.42,.37,.38]}],
  [6,{sky:[1.5,1.39,1.36],ground:[1.22,.82,.52],zenith:[.097,.222,.46],horizon:[.5,.5,.5],glow:[1.32,.42,.06],rose:[.86,.54,.24],lit:[1.4,.6,.23],shade:[.44,.375,.37],
    near:[.19,.2,.25],far:[.49,.455,.43],glare:[.62,.22,.0],dusk:1,mirror:[.77,.69,.63]}],
  [13,{sky:[1.62,1.57,1.66],ground:[1.34,.98,.66],zenith:[.12,.285,.6],horizon:[.5,.56,.6],glow:[1.3,.57,.17],rose:[.78,.53,.31],lit:[1.3,.77,.42],shade:[.53,.5,.52],
    near:[.205,.285,.38],far:[.53,.55,.56],glare:[.64,.28,.04],dusk:1,mirror:[.92,.86,.79]}],
  risen
]
// The air of the dawn is cold and clean, with mist down in the valley.
const morning:[number,Hour][]=[...dark,
  [-7,{sky:[.31,.49,.92],ground:[.185,.21,.31],zenith:[.015,.05,.175],horizon:[.05,.09,.2],glow:[.4,.21,.1],rose:[.1,.11,.2],lit:[.18,.125,.13],shade:[.027,.042,.105],
    near:[.021,.039,.095],far:[.053,.08,.165],glare:[.13,.06,.01],dusk:1,mirror:[.066,.11,.23]}],
  [-3,{sky:[.68,.88,1.36],ground:[.42,.42,.46],zenith:[.035,.115,.3],horizon:[.15,.225,.37],glow:[.8,.38,.15],rose:[.32,.26,.27],lit:[.72,.4,.26],shade:[.09,.125,.2],
    near:[.055,.086,.165],far:[.14,.19,.29],glare:[.3,.15,.04],dusk:1,mirror:[.165,.21,.33]}],
  [1,{sky:[1.15,1.36,1.77],ground:[.84,.74,.64],zenith:[.06,.175,.41],horizon:[.3,.41,.55],glow:[1.12,.63,.3],rose:[.66,.48,.38],lit:[1.12,.66,.43],shade:[.24,.29,.38],
    near:[.11,.165,.26],far:[.3,.375,.47],glare:[.4,.24,.08],dusk:1,mirror:[.42,.48,.59]}],
  [6,{sky:[1.32,1.49,1.8],ground:[1.14,.96,.78],zenith:[.1,.255,.55],horizon:[.45,.57,.69],glow:[1.18,.74,.4],rose:[.78,.6,.47],lit:[1.12,.77,.55],shade:[.44,.49,.58],
    near:[.17,.245,.36],far:[.45,.525,.61],glare:[.46,.28,.11],dusk:1,mirror:[.76,.81,.9]}],
  [13,{sky:[1.48,1.64,1.96],ground:[1.27,1.03,.81],zenith:[.125,.295,.63],horizon:[.51,.6,.71],glow:[1.13,.79,.48],rose:[.66,.59,.54],lit:[1.1,.82,.62],shade:[.54,.56,.63],
    near:[.195,.285,.41],far:[.52,.585,.665],glare:[.48,.29,.11],dusk:1,mirror:[.9,.91,.94]}],
  risen
]

const between=(from:Hour,to:Hour,t:number)=>Object.fromEntries(Object.entries(from).map(([name,x])=>{
  const y=to[name as keyof Hour]
  return [name,typeof x==='number'?x+((y as number)-x)*t:x.map((v,i)=>v+((y as Rgb)[i]-v)*t)]
})) as unknown as Hour

/** 1 in the morning, 0 in the afternoon. In winter the sun is low at noon too, and one light gives way to the other. */
export const dawnAt=(hour:number)=>clamp((14-hour)/4,0,1)

/** Colours for an altitude of the sun in degrees, under `day`, the values that hold from `fullDay` upwards. `dawn` says which end of the day it is. */
export function hourAt(altitude:number,day:Hour,dawn=0):Hour {
  if (altitude>=fullDay) return day
  const along=(keys:[number,Hour][])=>{
    const list:[number,Hour][]=[...keys,[fullDay,day]], after=Math.max(1,list.findIndex(([a])=>a>altitude)), [[a,from],[b,to]]=[list[after-1],list[after]]
    return between(from,to,clamp((altitude-a)/(b-a),0,1))
  }
  return dawn===0?along(evening):dawn===1?along(morning):between(along(evening),along(morning),dawn)
}

// Hour, share of the windows and share of the shops with the light on.
const awake:[number,number,number][]=[[0,.17,.22],[1,.08,.18],[2.5,.035,.16],[5,.04,.16],[6.5,.2,.2],[8,.22,.5],[16,.3,.8],[18.5,.4,.92],[20.5,.46,.75],[22,.38,.4],[23,.27,.28],[24,.17,.22]]
/** How many windows and shops are lit at an hour of the clock, from 0 to 24. Each keeps its own order: those that go out last are always the same. */
export function awakeAt(hour:number):[windows:number,shops:number] {
  const after=Math.max(1,awake.findIndex(([h])=>h>=hour)), [[a,...from],[b,...to]]=[awake[after-1],awake[after]], t=clamp((hour-a)/(b-a),0,1)
  return [from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t]
}
