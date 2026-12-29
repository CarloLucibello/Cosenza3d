// Runs the code that builds the city in Node: the modules of src/ through Vite, for import.meta.glob, with a canvas for the painted textures.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import { Texture } from 'three'
import { createServer } from 'vite'
import { readTrees } from './alberi-dati.mjs'
import { readClasses } from './suolo-leggi.mjs'

const root=fileURLToPath(new URL('..',import.meta.url)), data=name=>readFileSync(root+'public/data/'+name)
const json=name=>JSON.parse(data(name+'.json').toString())
function dem(name) {
  const {buffer,byteOffset,byteLength}=data(name+'.bin')
  return new Int16Array(buffer,byteOffset,byteLength/2)
}

export function survey() {
  const [buildings,network,link,district,uptown,hillside,suburb,pavements]=['buildings','network','collegamento','ovest','nord','est','rende','marciapiedi'].map(json)
  const heights=Object.fromEntries(['terrain','valley','collegamento','ovest','nord','est','rende'].map(name=>[name,dem(name)]))
  const paving=json('piazzali')
  const prospetti=existsSync(root+'public/data/prospetti.json')?json('prospetti'):undefined
  const alberi=existsSync(root+'public/data/alberi.bin')?readTrees(data('alberi.bin')):undefined
  const shrubs=existsSync(root+'public/data/verde-basso.bin')?JSON.parse(gunzipSync(data('verde-basso.bin')).toString()):undefined
  const cameras=JSON.parse(readFileSync(root+'docs/riferimenti/confronti/issue-61.json','utf8')).map(({camera})=>camera)
  // The cars read on the orthophoto, six bytes each (scripts/auto.py).
  const cars=existsSync(root+'public/data/auto.bin')?data('auto.bin'):null
  return {heights,buildings,network,link,district,uptown,hillside,suburb,pavements,paving,prospetti,alberi,shrubs,cameras,cars:cars&&{count:cars.length/6,bytes:Uint8Array.from(cars)}}
}

/** `load('/src/citta.ts')` gives the exports of a module. The modules keep state: use one site for each version of the city, phone or computer. */
export async function openSite(mobile) {
  globalThis.document??={createElement:()=>createCanvas(300,150)}
  const server=await createServer({root,configFile:false,appType:'custom',logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,watch:null,ws:false}})
  const load=path=>server.ssrLoadModule(path)
  const {setPhone}=await load('/src/telefono.ts'), {loadSurfaces}=await load('/src/materials.ts')
  setPhone(mobile)
  await loadSurfaces(async name=>Object.assign(new Texture(),{name}))
  return {load,city:async(parkingCheck)=>(await load('/src/citta.ts')).buildCity({...survey(),classes:await readClasses()},mobile,parkingCheck),close:()=>server.close()}
}
