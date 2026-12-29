import { readFileSync, readdirSync } from 'node:fs'
import { landscape, westGround } from '../src/geo.ts'
import { rampGround } from '../src/westRoads.ts'
import { streetTerrain } from '../src/sedeStradale.ts'

const raw=name=>readFileSync(new URL('../public/data/'+name,import.meta.url))
export const json=name=>JSON.parse(raw(name+'.json'))
export const dem=name=>{
  const buf=raw(name+'.bin')
  return new Int16Array(buf.buffer,buf.byteOffset,buf.byteLength/2)
}

/** The ground and the waters of the whole city, as in src/main.ts. */
export const network=json('network'), link=json('collegamento'), district=json('ovest'), uptown=json('nord'), hillside=json('est'), suburb=json('rende')
export const historic=landscape(dem('terrain'),dem('valley'),network.rivers,dem('collegamento'),dem('nord'),dem('est'),dem('rende'))
const districts=[network,link.network,district.network,uptown.network,hillside.network,suburb.network]
export const {ground:survey,water,floor:waterFloor,bank,survey:lattice,rivers}=
  streetTerrain(westGround(dem('ovest'),historic.ground),districts,json('marciapiedi').styles)
export const ground=rampGround(survey), floor=(x,z)=>Math.max(ground(x,z),waterFloor(x,z))

export async function placesOf(name) {
  const places={}, folder=new URL('../src/places/'+name+'/',import.meta.url)
  for (const file of readdirSync(folder)) if (file.endsWith('.place.ts')) places[file]=(await import(new URL(file,folder))).default
  return places
}
