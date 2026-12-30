import { rad } from './geo.ts'

const f=1/298.257223563, n=f/(2-f), scale=.9996*6378137/(1+n)*(1+n**2/4+n**4/64)
const back=[
  n/2-2*n**2/3+37*n**3/96-n**4/360,
  n**2/48+n**3/15-437*n**4/1440,
  17*n**3/480-37*n**4/840,
  4397*n**4/161280
]
const conformal=[
  2*n-2*n**2/3-2*n**3+116*n**4/45,
  7*n**2/3-8*n**3/5-227*n**4/45,
  56*n**3/15-136*n**4/35,
  4279*n**4/630
]

/** Metres of the game → UTM 33N (EPSG:32633) → WGS 84, the inverse of `cityPosition` in src/geo.ts. */
export function gpsAt(x:number,z:number) {
  const xi=(4349660-z)/scale, eta=(x+608550-500000)/scale
  let north=xi, east=eta
  back.forEach((k,i)=>{
    const m=2*(i+1)
    north-=k*Math.sin(m*xi)*Math.cosh(m*eta)
    east-=k*Math.cos(m*xi)*Math.sinh(m*eta)
  })
  const chi=Math.asin(Math.sin(north)/Math.cosh(east))
  const latitude=chi+conformal.reduce((sum,k,i)=>sum+k*Math.sin(2*(i+1)*chi),0)
  return {latitude:latitude/rad,longitude:15+Math.atan2(Math.sinh(east),Math.cos(north))/rad}
}

/** As maps and searches accept it: latitude first, to about a metre. */
export function gpsLabel(x:number,z:number) {
  const {latitude,longitude}=gpsAt(x,z)
  return latitude.toFixed(5)+', '+longitude.toFixed(5)
}
