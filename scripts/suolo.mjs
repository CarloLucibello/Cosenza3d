// The ground of the original city or one extra sheet, every metre: node --experimental-strip-types scripts/suolo.mjs OUT [extension]
import { readFileSync, writeFileSync } from 'node:fs'
import { classTile, extensions, originalCity } from '../src/areas.ts'
import { landscape, westGround } from '../src/geo.ts'
import { rampGround } from '../src/westRoads.ts'
import { streetTerrain } from '../src/sedeStradale.ts'

const data=name=>readFileSync(new URL('../public/data/'+name,import.meta.url))
const json=name=>JSON.parse(data(name+'.json')).network
const dem=name=>{
  const buf=data(name+'.bin')
  return new Int16Array(buf.buffer,buf.byteOffset,buf.byteLength/2)
}
const network=JSON.parse(data('network.json'))
const sheet=extensions.find(e=>e.id===process.argv[3])
const added=sheet?extensions.map(({id,tile})=>({...JSON.parse(data(id+'.json')),tile,heights:dem(id)})):[]
const historic=landscape(dem('terrain'),dem('valley'),network.rivers,dem('collegamento'),dem('nord'),dem('est'),dem('rende'),added)
const west=json('ovest'), link=json('collegamento'), upper=json('nord'), east=json('est'), suburb=json('rende')
const styles=process.argv.includes('--styles')?JSON.parse(readFileSync(0,'utf8')):JSON.parse(data('marciapiedi.json')).styles
const terrain=streetTerrain(westGround(dem('ovest'),historic.ground),[network,link,west,upper,east,suburb,...added.map(d=>d.network)],
  [...styles,...added.flatMap(d=>d.styles)])
const ground=rampGround(terrain.ground)

const city=sheet?.tile??originalCity
const left=city.x-city.width/2, north=city.z-city.depth/2, cols=city.width+1, rows=city.depth+1
const heights=new Float32Array(cols*rows)
for (let i=0;i<heights.length;i++) heights[i]=ground(left+i%cols,north+Math.floor(i/cols))
writeFileSync(process.argv[2],heights)
const borders=sheet && classTile.parts.map(({x,z,width,depth},i)=>[["collegamento","nord","est","rende"][i],x-width/2,z-depth/2,x+width/2,z+depth/2])
console.log(JSON.stringify({left,north,cols,rows,borders}))
