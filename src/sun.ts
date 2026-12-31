import { clamp, rad } from './geo.ts'

/**
 * Local time in hours, over the whole day, in steps of five minutes. The game starts at half past six in the evening, with the low sun. With ?check, as in
 * every script, it is nine in the morning unless ?ora says otherwise: captures and measures stay comparable with those of the past.
 */
export const daytime={from:0,to:24,step:1/12,start:18.5,check:9}
const date='2026-04-22', latitude=39.292*rad, longitude=16.26

const rome=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',hour:'2-digit',hourCycle:'h23'})

export function clockTime(hour:number) {
  const minutes=Math.round(hour*60)
  return Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0')
}

/** Reads ?ora=9:30 and ?giorno=2026-03-08, the time and the date of a photograph. */
export function readTime(query:URLSearchParams) {
  const [,h,m='0']=query.get('ora')?.match(/^(\d{1,2})(?::([0-5]\d))?$/)??[]
  const day=query.get('giorno')??''
  return {
    hour:h===undefined?query.has('check')?daytime.check:daytime.start:clamp(Number(h)+Number(m)/60,daytime.from,daytime.to),
    day:/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day))?day:date
  }
}

/** Altitude and bearing of the sun over Cosenza, in radians, to about a hundredth of a degree. The altitude is negative at night. */
export function sunAt(hour:number,day=date) {
  const midnight=Date.parse(day), offset=Number(rome.format(midnight+12*3600e3))-12
  const days=(midnight+(hour-offset)*3600e3-Date.UTC(2000,0,1,12))/86400e3
  const anomaly=(357.529+.98560028*days)*rad
  const ecliptic=(280.459+.98564736*days+1.915*Math.sin(anomaly)+.02*Math.sin(2*anomaly))*rad, tilt=23.436*rad
  const ascension=Math.atan2(Math.cos(tilt)*Math.sin(ecliptic),Math.cos(ecliptic))
  const declination=Math.asin(Math.sin(tilt)*Math.sin(ecliptic))
  const angle=(280.46062+360.98564737*days+longitude)*rad-ascension
  const altitude=Math.asin(Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(angle))
  const bearing=Math.atan2(-Math.sin(angle),Math.tan(declination)*Math.cos(latitude)-Math.sin(latitude)*Math.cos(angle))
  return {altitude,bearing:(bearing+2*Math.PI)%(2*Math.PI)}
}

/** A full moon every night: opposite the sun, it rises at sunset, stands highest in the south around midnight and sets at dawn. */
export function moonAt(hour:number,day=date) {
  const {altitude,bearing}=sunAt(hour,day)
  return {altitude:-altitude,bearing:(bearing+Math.PI)%(2*Math.PI)}
}

export type Phase='Alba'|'Giorno'|'Tramonto'|'Notte'
/** An hour for each part of the day, on the steps of the cursor. */
export function moments(day=date):{name:Phase,hour:number}[] {
  const step=(hour:number)=>Math.round(hour/daytime.step)*daytime.step
  return [{name:'Alba',hour:step(hourOf(4,true,day))},{name:'Giorno',hour:11},{name:'Tramonto',hour:step(hourOf(3.8,false,day))},{name:'Notte',hour:step(Math.max(21.5,hourOf(-15,false,day)))}]
}
export function phaseAt(hour:number,day=date):Phase {
  const {altitude,bearing}=sunAt(hour,day), height=altitude/rad
  return height<-7?'Notte':height>10?'Giorno':bearing<Math.PI?'Alba':'Tramonto'
}

/** When the sun crosses an altitude, in degrees, before or after noon. Where it never does, the hour when it comes nearest. */
export function hourOf(degrees:number,morning:boolean,day=date) {
  // Midnight and noon by the sun come almost an hour late in summer.
  let [low,high]=morning?[.9,12.9]:[24,12.9]
  for (let i=0;i<24;i++) {
    const middle=(low+high)/2
    if (sunAt(middle,day).altitude<degrees*rad) low=middle
    else high=middle
  }
  return (low+high)/2
}
