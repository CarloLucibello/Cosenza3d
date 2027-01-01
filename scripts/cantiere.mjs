// Runs the code that builds the city in Node: the modules of src/ through Vite, for import.meta.glob, with a canvas for the painted textures.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import { Texture } from 'three'
import { createServer } from 'vite'
import { extensions } from '../src/areas.ts'
import { gridOf } from '../src/classi.ts'
import { readTrees } from './alberi-dati.mjs'
import { readSurroundings } from './dintorni-dati.mjs'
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
  const paving=json('piazzali'), stalls=json('stalli')
  const prospetti=existsSync(root+'public/data/prospetti.json')?json('prospetti'):undefined
  const alberi=existsSync(root+'public/data/alberi.bin')?readTrees(data('alberi.bin')):undefined
  const shrubs=existsSync(root+'public/data/verde-basso.bin')?JSON.parse(gunzipSync(data('verde-basso.bin')).toString()):undefined
  const beyond=readSurroundings(data('dintorni.bin'))
  const cameras=JSON.parse(readFileSync(root+'docs/riferimenti/confronti/issue-61.json','utf8')).map(({camera})=>camera)
  const newDistricts=extensions.map(({id})=>({...json(id),id,heights:dem(id)}))
  return {heights,buildings,network,link,district,uptown,hillside,suburb,extensions:newDistricts,pavements,paving,stalls,prospetti,alberi,shrubs,beyond,cameras,lights:json('luci-valle')}
}

/**
 * `load('/src/citta.ts')` gives the exports of a module. The modules keep state: use one site for each version of the city, phone or computer.
 * `city(choose)` builds it from the data that `choose` leaves (scripts/tratto.mjs).
 */
export async function openSite(mobile) {
  globalThis.document??={createElement:()=>createCanvas(300,150)}
  const server=await createServer({root,configFile:false,appType:'custom',logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,watch:null,ws:false}})
  const load=path=>server.ssrLoadModule(path)
  const {setPhone}=await load('/src/telefono.ts'), {loadSurfaces}=await load('/src/materials.ts')
  setPhone(mobile)
  await loadSurfaces(async name=>Object.assign(new Texture(),{name}))
  async function city(choose=data=>data) {
    const data=survey()
    for (const [i,{id,tile}] of extensions.entries()) data.extensions[i].classes=await readClasses('suolo-'+id,gridOf(tile))
    const {identifica}=await load('/src/edifici.ts')
    const registro=JSON.parse(readFileSync(root+'dati/edifici.json','utf8'))
    const edifici=identifica(registro,data)
    return (await load('/src/citta.ts')).buildCity(await choose({...data,edifici,classes:await readClasses()}),mobile)
  }
  return {load,city,close:()=>server.close()}
}
