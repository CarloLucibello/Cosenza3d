// The ground of the game over `city`, every metre, for scripts/marciapiedi.py: node --experimental-strip-types scripts/suolo.mjs OUT
import { readFileSync, writeFileSync } from 'node:fs'
import { city } from '../src/areas.ts'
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
const historic=landscape(dem('terrain'),dem('valley'),network.rivers,dem('collegamento'),dem('nord'),dem('est'),dem('rende'))
const west=json('ovest'), link=json('collegamento'), upper=json('nord'), east=json('est'), suburb=json('rende')
const styles=process.argv.includes('--styles')?JSON.parse(readFileSync(0,'utf8')):JSON.parse(data('marciapiedi.json')).styles
const terrain=streetTerrain(westGround(dem('ovest'),historic.ground),[network,link,west,upper,east,suburb],styles)
const ground=rampGround(terrain.ground)

const left=city.x-city.width/2, north=city.z-city.depth/2, cols=city.width+1, rows=city.depth+1
const heights=new Float32Array(cols*rows)
for (let i=0;i<heights.length;i++) heights[i]=ground(left+i%cols,north+Math.floor(i/cols))
writeFileSync(process.argv[2],heights)
console.log(JSON.stringify({left,north,cols,rows}))
