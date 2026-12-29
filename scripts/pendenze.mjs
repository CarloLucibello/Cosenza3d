// Sample the axis and both sides of the same stretch of road before and after the correction.
// node --experimental-strip-types scripts/pendenze.mjs [1 m DTM over city, Float32, see docs/suolo.md]
import { readFileSync } from 'node:fs'
import { city,contains } from '../src/areas.ts'
import { landscape,sampleGrid,westGround } from '../src/geo.ts'
import { roadSpans } from '../src/roadSurface.ts'
import { gradeRoads,motorRoad,streetTerrain } from '../src/sedeStradale.ts'
import { rampGround } from '../src/westRamp.ts'
import { survey } from './cantiere.mjs'

const {network,district,link,uptown,hillside,suburb,pavements,heights}=survey()
const districts=[network,link.network,district.network,uptown.network,hillside.network,suburb.network]
const historic=landscape(heights.terrain,heights.valley,network.rivers,heights.collegamento,heights.nord,heights.est,heights.rende)
const {ground,survey:grid,roads}=streetTerrain(westGround(heights.ovest,historic.ground),districts)
const surface=rampGround(ground)
function reference(file) {
  const {buffer,byteLength,byteOffset}=readFileSync(file)
  const {x,z,width,depth}=city,cols=width+1,rows=depth+1
  if (byteLength!==cols*rows*4) throw new Error('Dimensione errata del DTM')
  return sampleGrid(new Float32Array(buffer,byteOffset,cols*rows),{x:x-width/2,z:z-depth/2,step:1,cols,rows})
}
const dtm=process.argv[2] && reference(process.argv[2])
function measure() {
  let sezioni=0,trasversali=0,longitudinali=0,estreme=0,gobbe=0
  let axis=0,sides=0,n=0
  for (const [i,road] of roads.entries()) {
    if (!motorRoad(pavements.styles[i])) continue
    for (const {x,z,dx,dz,length} of roadSpans(road)) {
      for (let d=2;d<=length-2;d+=4) {
        const a=x+d*dx,b=z+d*dz
        if (!contains(city,a,b)) continue
        const at=(s,t)=>surface(a+dx*s-dz*t,b+dz*s+dx*t)
        const tilt=Math.abs(at(0,road[1]/2)-at(0,-road[1]/2))/road[1]
        const along=Math.abs(at(2,0)-at(-2,0))/4
        sezioni++
        if (tilt>.17) trasversali++
        if (along>.30) longitudinali++
        if (tilt>.40 || along>.50) estreme++
        if (d>=3.5 && d+3.5<=length && Math.abs(at(0,0)-(at(-3.5,0)+at(3.5,0))/2)>.20) gobbe++
        if (dtm) {
          const error=t=>Math.abs(at(0,t)-dtm(a-dz*t,b+dx*t))
          const mid=error(0), pair=error(road[1]*.35)+error(-road[1]*.35)
          if (Number.isFinite(mid+pair)) {
            axis+=mid
            sides+=pair/2
            n++
          }
        }
      }
    }
  }
  return {sezioni,trasversali,longitudinali,estreme,gobbe,
    ...(dtm && {conDTM:n,asseCm:+(100*axis/n).toFixed(1),latiCm:+(100*sides/n).toFixed(1)})}
}
const prima=measure(), base=grid.heights.slice()
gradeRoads(grid,roads,pavements.styles)
const changes=grid.heights.map((y,i)=>Math.abs(y-base[i])).filter(d=>d>0).sort()
const dopo=measure()
console.table({prima,dopo})
console.log('Nodi modificati',changes.length,'mediana e massimo in metri',changes[changes.length>>1]?.toFixed(1),changes.at(-1)?.toFixed(1))
if (dopo.estreme>=prima.estreme/2 || dopo.trasversali>=prima.trasversali/2 || dopo.longitudinali>prima.longitudinali || dopo.gobbe>prima.gobbe)
  throw new Error('Controllare le pendenze stradali anomale')
