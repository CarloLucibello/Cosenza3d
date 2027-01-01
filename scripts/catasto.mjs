// Sagome vicine, dopo le sostituzioni. Stesso ordine di citta.ts e district.ts.
import { existsSync } from 'node:fs'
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
const buildings=json('buildings'), shapes=[], costruiti=[]
const dati={buildings,district,link,uptown,hillside,suburb}
let indice
// --progetto può indicare una revisione precedente all'introduzione del registro.
if (existsSync(new URL('src/edifici.ts',root))) {
  const {identifica}=await load('src/edifici.ts'), {registro}=await load('scripts/registro.mjs')
  indice=identifica(registro(),dati)
}

function model(id,obstacles,modello) {
  for (const {ring,holes,top,tread,overhead,edificio} of obstacles) {
    const base=ring.reduce((sum,p)=>sum+ground(...p),0)/ring.length
    if (!tread && top-base>=2)
      shapes.push({id,ring,holes,model:true,modello,overhead,edificio:edificio??indice?.perModello.get(modello)})
  }
}

async function zone(folder,buildings,area,near=[]) {
  const modules={}, names=new Map()
  for (const [file,place] of Object.entries(await placesOf(folder))) {
    if (indice) {
      modules[folder ? folder+'/'+file : file]=place
    } else if (place.replace.length) {
      modules[file]={...place,build(...args) {
        const result=place.build(...args)
        for (const o of result.obstacles) names.set(o,place.name)
        return result
      }}
    }
  }
  const extra=addPlaces(new Scene(),[...near,...buildings],ground,modules)
  if (indice) {
    costruiti.push(...extra.modelli)
    for (const m of extra.modelli) if (m.sostituisce.length) model(m.nome,m.ostacoli,m.id)
  } else {
    for (const [name,obstacles] of Map.groupBy(extra.obstacles,o=>names.get(o))) model(name,obstacles)
  }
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

if (indice) {
  const {landmarkModels}=await load('src/landmarks.ts')
  costruiti.push(...landmarkModels(new Scene(),ground))
  for (const m of costruiti) model(m.nome,m.ostacoli,m.id)
} else {
  const {addDuomo}=await load('src/duomo.ts'), {addCastle}=await load('src/castle.ts')
  model('Duomo',addDuomo(new Scene(),ground))
  model('Castello',addCastle(new Scene(),ground))
}
await zone('',buildings)
await zone('ovest',district.buildings)
const up=await zone('rende',suburb.buildings,rende,uptown.buildings)
const between=await zone('nord',up,north,link.buildings)
const rest=await zone('est',hillside.buildings,east,between)
await zone('collegamento',rest)
const bounds=city.parts.map(({x,z,width,depth})=>[x-width/2,z-depth/2,x+width/2,z+depth/2])
let relazioni
if (indice) {
  const {ontologia}=await load('scripts/ontologia.mjs')
  relazioni=ontologia(indice,[dati,district,link,uptown,hillside,suburb].flatMap(d=>d.buildings),costruiti)
}
process.stdout.write(JSON.stringify({bounds,shapes,relazioni}))
