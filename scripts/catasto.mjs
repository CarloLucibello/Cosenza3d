// Sagome vicine, dopo le sostituzioni. Stesso ordine di citta.ts e district.ts.
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { Scene } from 'three'

const root=pathToFileURL(resolve(process.argv[2]??'.')+'/')
const load=file=>import(new URL(file,root))
const {json,ground,district,link,uptown,hillside,suburb,placesOf}=await load('tests/citta.mjs')
const {city,contains,north,east,rende}=await load('src/areas.ts')
const {signedArea}=await load('src/buildings.ts')
const {houseKey}=await load('src/palazzi.ts')
const {addPlaces}=await load('src/places.ts')
const {addDuomo}=await load('src/duomo.ts')
const {addCastle}=await load('src/castle.ts')
const shapes=[]

function model(id,obstacles) {
  for (const {ring,holes,top,tread,overhead} of obstacles) {
    const base=ring.reduce((sum,p)=>sum+ground(...p),0)/ring.length
    if (!tread && top-base>=2) shapes.push({id,ring,holes,model:true,overhead})
  }
}

async function zone(folder,buildings,area,near=[]) {
  const modules={}, names=new Map()
  for (const [file,place] of Object.entries(await placesOf(folder))) {
    if (!place.replace.length) continue
    modules[file]={...place,build(...args) {
      const result=place.build(...args)
      for (const o of result.obstacles) names.set(o,place.name)
      return result
    }}
  }
  const extra=addPlaces(new Scene(),[...near,...buildings],ground,modules)
  for (const [name,obstacles] of Map.groupBy(extra.obstacles,o=>names.get(o))) model(name,obstacles)
  const inside=b=>contains(area,...b.ring[0])
  const kept=new Set(extra.buildings)
  const houses=area ? [...near.filter(inside),...buildings].filter(b=>kept.has(b)) : extra.buildings
  for (const b of houses) {
    const {ring,holes,roof,h}=b
    if (ring.length>=3 && Math.abs(signedArea(ring))>=3 && (roof || h>=2))
      shapes.push({id:houseKey(b),part:b.id,ring,holes})
  }
  return near.filter(b=>kept.has(b) && !inside(b))
}

model('Duomo',addDuomo(new Scene(),ground))
model('Castello',addCastle(new Scene(),ground))
await zone('',json('buildings'))
await zone('ovest',district.buildings)
const up=await zone('rende',suburb.buildings,rende,uptown.buildings)
const between=await zone('nord',up,north,link.buildings)
const rest=await zone('est',hillside.buildings,east,between)
await zone('collegamento',rest)
const bounds=city.parts.map(({x,z,width,depth})=>[x-width/2,z-depth/2,x+width/2,z+depth/2])
process.stdout.write(JSON.stringify({bounds,shapes}))
