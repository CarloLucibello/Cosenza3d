import { clamp, dist, mix, rad, smooth, type Point } from '../geo.ts'

// OSM centreline adjusted to the clear space between the EUBUCCO facades.
export const telesio:Point[]=[
  [-78,-203.5],[-45,-194.5],[-32.6,-191.1],[-26.2,-188.7],[-9,-175],
  [4,-163],[17.1,-151.9],[23.4,-143.8],[29,-136.9],[41.7,-117.2],
  [53.7,-95.2],[64.4,-72.9],[72.5,-55.1],[75.5,-42.4],[75.6,-36.5],
  // Across Piazza Duomo it keeps to the street, between the steps and the terrace in front of the arches.
  [71.1,-13.7],[65.8,11.3],[65.6,20],[67.6,29.5],[70.8,35],[73.6,40],[77.6,46.4],
  [81.6,50.8],[86.6,56.6],[94.6,64.6],[99.8,68.8],[148.5,104.1],[167.3,122.1],
  [179.8,146.7],[189.7,164],[220,204],[252,247],[283.8,288.3]
]
// Along the right bank of the Busento, at least 3 m behind the wall of the survey.
export const riverside:Point[]=[
  [32.9,-282.7],[26.7,-281.3],[24.3,-277.3],[19.6,-272],[8.7,-262.1],
  [-4,-254.4],[-17.1,-244.6],[-34,-235],[-38.3,-232.5],[-47,-227.5],
  [-64.4,-217.1],[-73.2,-213],[-78,-209]
]
export const promenade:Point[]=[...riverside,...telesio,[284,301],[281,309],[274,318]]
const lengths=[0]
for(let i=1;i<promenade.length;i++) lengths.push(lengths[i-1]+dist(promenade[i-1],promenade[i]))
export const walkLength=lengths.at(-1)!

function pointAt(s:number):Point {
  s=clamp(s,0,walkLength)
  let i=1
  while (lengths[i]<s) i++
  const t=(s-lengths[i-1])/(lengths[i]-lengths[i-1])
  const a=promenade[i-1], b=promenade[i]
  return [mix(a[0],b[0],t),mix(a[1],b[1],t)]
}

export function walkAt(s:number) {
  const [x,z]=pointAt(s), a=pointAt(s-4), b=pointAt(s+4)
  const heading=Math.atan2(b[0]-a[0],a[1]-b[1])/rad
  const duomo=smooth(1-Math.hypot(x-80,z-48)/23)
  const rendano=smooth((s-walkLength+26)/26)
  const turn=(target:number)=>((target-heading+540)%360-180)
  return {x,z,heading:heading+duomo*turn(111)+rendano*turn(210),pitch:4+duomo*12+rendano*15}
}

export function nearestWalk(x:number,z:number) {
  let distance=Infinity, along=0
  for(let i=1;i<promenade.length;i++) {
    const [u,v]=promenade[i-1], dx=promenade[i][0]-u, dz=promenade[i][1]-v
    const t=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz))
    const d=Math.hypot(x-u-t*dx,z-v-t*dz)
    if(d<distance) {
      along=mix(lengths[i-1],lengths[i],t)
      distance=d
    }
  }
  return {distance,along}
}

export const walkStops=[
  {id:'confluenza',name:'Confluenza',at:0},
  {id:'telesio',name:'Corso Telesio',at:nearestWalk(-44,-194).along},
  {id:'duomo',name:'Piazza Duomo',at:nearestWalk(77,48).along},
  {id:'rendano',name:'Teatro Rendano',at:walkLength}
]
