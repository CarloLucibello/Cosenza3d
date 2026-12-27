import { clamp, rad } from './geo.ts'

/** Local time in hours. Below 8 the hills around the lit district would have to cast shadows too. */
export const daytime={from:8,to:18,step:.25,start:9}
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
    hour:h===undefined?daytime.start:clamp(Number(h)+Number(m)/60,daytime.from,daytime.to),
    day:/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day))?day:date
  }
}

/** Altitude and bearing of the sun over Cosenza, in radians, to about a hundredth of a degree. */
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
  // On winter dates the sun may be too low, or already set.
  return {altitude:Math.max(altitude,8*rad),bearing:(bearing+2*Math.PI)%(2*Math.PI)}
}
