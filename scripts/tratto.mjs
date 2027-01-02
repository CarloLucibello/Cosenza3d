// Usage: npm run tratto -- <x0,z0,x1,z1 | edificio | luogo | via | coppia> [--margine 90] [--dist folder] [--telefono]
// Builds in a few seconds a game with only one stretch of the city, for views.mjs, confronti.mjs and ciclo.mjs with DIST=<folder>.
// Guide: docs/foto-citta/README.md
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { mkdir, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, workerData } from 'node:worker_threads'
import { Box3, Scene, Vector3 } from 'three'
import { indicizza, sagoma as base } from '../src/edifici.ts'
import { citta as rilievo } from './facciate/citta.mjs'
import { registro } from './registro.mjs'
import { quoteDelTratto } from './ciclo/misure.mjs'
import { write } from './citta.mjs'

const root=fileURLToPath(new URL('..',import.meta.url)), json=path=>JSON.parse(readFileSync(root+path,'utf8'))
// Walls look 60 m ahead for what stands in front of them (sguardoLibero in src/prospetto.ts).
export const margine=90

const boundsOf=points=>[0,1].map(i=>Math.min(...points.map(p=>p[i]))).concat([0,1].map(i=>Math.max(...points.map(p=>p[i]))))
/** Does the box of these points touch the rectangle, widened by `margin`? */
export function touches([x0,z0,x1,z1],points,margin=0) {
  const [a,b,c,d]=boundsOf(points)
  return a<=x1+margin && c>=x0-margin && b<=z1+margin && d>=z0-margin
}

function placeFiles(folder='src/places') {
  return readdirSync(root+folder,{withFileTypes:true}).flatMap(e=>e.isDirectory()?placeFiles(folder+'/'+e.name):e.name.endsWith('.place.ts')?[folder+'/'+e.name]:[])
}
const plain=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()

/** Streets called like this, with or without the first word. */
export const strade=name=>json('public/data/vie.json').filter(({nome})=>plain(nome)===plain(name) || plain(nome).endsWith(' '+plain(name)))

async function edificio(id) {
  const {edifici,ground}=rilievo(), indice=indicizza(registro(),edifici)
  const ids=new Set(indice.risolvi(id).flatMap(k=>indice.edifici.get(k).componenti??[k]))
  const points=edifici.filter(b=>ids.has(indice.perParte.get(b.id))).flatMap(b=>b.ring)
  const modelli=[...ids].map(k=>indice.edifici.get(k).modello).filter(Boolean)
  if (modelli.length) {
    const {landmarkModels}=await import('../src/landmarks.ts')
    for (const m of landmarkModels(new Scene(),ground))
      if (modelli.includes(m.id)) for (const o of m.ostacoli) points.push(...o.ring)
  }
  if (!points.length) throw new Error('Edificio senza contorno: '+id)
  return boundsOf(points)
}

/** The rectangle of a name: four numbers, a building, a comparison, a place or a street. */
export async function rettangolo(name) {
  const numbers=name.split(',').map(Number)
  if (numbers.length===4 && numbers.every(Number.isFinite)) return boundsOf([numbers.slice(0,2),numbers.slice(2)])
  if (/^E\d{6}$/.test(name)) return edificio(name)
  const pair=json('docs/riferimenti/confronti/issue-61.json').find(({id})=>id===name)
  if (pair) return daCamera(pair.camera)
  const files=placeFiles().filter(path=>path==='src/places/'+name+'.place.ts' || path.split('/').at(-1)===name+'.place.ts')
  if (files.length>1) throw new Error('Più modelli con questo nome: '+files.map(p=>p.slice('src/places/'.length,-'.place.ts'.length)).join(', '))
  const [file]=files
  if (file) {
    const {default:place}=await import(pathToFileURL(root+file))
    const ids=new Set([...place.replace,...Object.keys(place.reshape??{})])
    const points=rilievo().edifici.filter(b=>ids.has(b.id) || ids.has(base(b.id))).flatMap(b=>b.ring)
    if (points.length) return boundsOf(points)
    throw new Error(`${file} non dichiara sagome: indica il rettangolo x0,z0,x1,z1`)
  }
  const street=strade(name)
  if (street.length===1) return boundsOf(street[0].tratti.flat())
  throw new Error(street.length?`Più vie con questo nome: ${street.map(s=>s.nome).join(', ')}`:`Tratto sconosciuto: ${name}. Usa x0,z0,x1,z1, un ID di edificio, un luogo di src/places, una via o una coppia dei confronti`)
}

/** Takes away what a camera inside the rectangle is too far to see. Returns how many meshes are left. */
export function sfronda(scene,[x0,z0,x1,z1],margin=margine) {
  scene.updateMatrixWorld(true)
  const box=new Box3(new Vector3(x0-margin,-1e4,z0-margin),new Vector3(x1+margin,1e4,z1+margin)), gap=new Vector3(), away=[]
  let left=0
  const distance=zone=>{
    const {min,max}=zone.isSphere?zone.getBoundingBox(new Box3()):zone
    return gap.set(Math.max(0,min.x-box.max.x,box.min.x-max.x),0,Math.max(0,min.z-box.max.z,box.min.z-max.z)).length()
  }
  const visit=o=>{
    const {range=Infinity,zone}=o.userData
    if (range<Infinity && distance(zone??new Box3().setFromObject(o))>range) { away.push(o); return }
    if (o.isMesh || o.isLineSegments) left++
    o.children.forEach(visit)
  }
  visit(scene)
  for (const o of away) o.removeFromParent()
  return left
}

/** What a camera sees within `depth` metres. */
export function daCamera({pose:[x,,z,heading],size:[w,h],fov},depth=90) {
  const half=Math.atan(Math.tan(fov*Math.PI/360)*w/h), a=heading*Math.PI/180
  return boundsOf([[x,z],...[-1,-.5,0,.5,1].map(k=>[x+Math.sin(a+k*half)*depth,z-Math.cos(a+k*half)*depth])])
}

/** Leaves the houses, floors and hedges near the rectangle. The ground, the roads and the trees stay whole: the heights of the models depend on them. */
export function sceglitratto(rect,margin=margine) {
  const far=[]
  const choose=(data,places)=>{
    const near=points=>touches(rect,points,margin)
    const all=[data.buildings,...['link','district','uptown','hillside','suburb'].map(k=>data[k].buildings)]
    // A place is drawn whole, or not at all.
    const kept=new Set(all.flat().filter(b=>near(b.ring)).map(b=>b.id)), known=new Map()
    for (const b of all.flat()) for (const id of new Set([b.id,base(b.id)])) known.set(id,[...known.get(id)??[],b.id])
    for (const {replace} of places) {
      const parts=replace.flatMap(id=>known.get(id)??[])
      if (parts.some(id=>kept.has(id))) for (const id of parts) kept.add(id)
    }
    const only=b=>kept.has(b.id), cut=district=>({...district,buildings:district.buildings.filter(only),context:[]})
    far.push(...all.flat().filter(b=>!only(b)))
    // The blocks around a district also cover houses that its neighbour draws in full.
    const centres=all.flat().filter(only).map(b=>{ const [x0,z0,x1,z1]=boundsOf(b.ring); return [[(x0+x1)/2,(z0+z1)/2]] })
    const context=['link','district','uptown','hillside','suburb'].flatMap(k=>data[k].context??[]).filter(([ring])=>!centres.some(c=>touches(boundsOf(ring),c)))
    return {data:{...data,only,beyond:undefined,link:cut(data.link),district:cut(data.district),uptown:cut(data.uptown),hillside:cut(data.hillside),suburb:cut(data.suburb),
      paving:data.paving.filter(p=>near(p.ring)),shrubs:data.shrubs?.filter(p=>near(p.ring))},far,context,known}
  }
  return choose
}

async function city(out,name,rect,margin) {
  let rest, quote, alberi
  const warn=console.warn
  await write(out,name,{
    list:`indice-${name}.json`,
    async choose(data,site) {
      const places=(await Promise.all(placeFiles().map(path=>site.load('/'+path)))).map(m=>m.default)
      rest=sceglitratto(rect,margin)(data,places)
      // Places left out are not mistakes, ids that no footprint has are.
      console.warn=(text,file,id,...more)=>{ if (text!=='Sostituzione non applicata' || !rest.known.has(id)) warn(text,file,id,...more) }
      return rest.data
    },
    // The other houses are plain blocks, as in the game from afar.
    async finish(scene,{ground,structures,trunks=[]},site) {
      console.warn=warn
      quote=quoteDelTratto(rect,scene)
      alberi=trunks.filter(([x,,z])=>touches(rect,[[x,z]])).map(([x,,z,,h])=>[x,z,h].map(v=>+v.toFixed(1)))
      const [{addContext},{blockColours},{buildingObstacle}]=await Promise.all(['/src/context.ts','/src/palazzi.ts','/src/buildings.ts'].map(site.load)), colours=blockColours(rest.far)
      const [x0,z0,x1,z1]=rect
      // They hide the sky and stop the drone like the real ones.
      structures.push(...rest.far.map(b=>buildingObstacle(b,ground)))
      addContext(scene,[...rest.far.map(b=>[b.ring,b.h,colours(b)]),...rest.context],ground,{x:(x0+x1)/2,z:(z0+z1)/2},undefined,name==='telefono')
      sfronda(scene,rect,margin)
    },
  })
  return {quote,alberi}
}

/** The page and its code, which read the city from a fixed name. */
async function page(out) {
  const {build}=await import('vite')
  process.env.CITTA='indice'
  await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:false,copyPublicDir:false,rollupOptions:{input:['index.html','gioca.html']}}})
}

// The build writes two files of its own in data/.
async function link(from,to) {
  for (const name of readdirSync(from)) {
    if (existsSync(join(to,name))) await link(join(from,name),join(to,name))
    else await symlink(join(from,name),join(to,name))
  }
}

export async function tratto(rect,{margin=margine,dist,version='computer'}) {
  const draft=`${dist}-${process.pid}`
  await rm(draft,{recursive:true,force:true})
  await mkdir(draft,{recursive:true})
  const lap=async promise=>{ const start=performance.now(), value=await promise; return [+((performance.now()-start)/1000).toFixed(1),value] }
  const thread=new Promise((resolve,reject)=>new Worker(new URL(import.meta.url),{workerData:{page:draft},execArgv:process.execArgv}).on('error',reject).on('exit',code=>code?reject(new Error('Pagina non costruita')):resolve()))
  const [[citta,{quote,alberi}],[pagina]]=await Promise.all([lap(city(draft+'/citta',version,rect,margin)),lap(thread)])
  await link(root+'public',draft)
  await writeFile(draft+'/tratto.json',JSON.stringify({rettangolo:rect,margine:margin,versione:version,quote,alberi}))
  await rm(dist,{recursive:true,force:true})
  await rename(draft,dist)
  return {citta,pagina}
}

if (!isMainThread) await page(workerData.page)
else if (process.argv[1] && import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href) {
  const start=performance.now()
  // A rectangle may start with a minus sign, which parseArgs takes for an option.
  const isRect=text=>/^-?[\d.]+,/.test(text), args=process.argv.slice(2)
  const {values,positionals:names}=parseArgs({args:args.filter(a=>!isRect(a)),allowPositionals:true,options:{margine:{type:'string'},dist:{type:'string'},telefono:{type:'boolean'}}})
  const positionals=[...args.filter(isRect),...names]
  if (!positionals.length) throw new Error('Indica il tratto: x0,z0,x1,z1, un ID di edificio, un luogo di src/places, una via o una coppia dei confronti')
  const rects=await Promise.all(positionals.map(rettangolo)), rect=boundsOf(rects.flatMap(([a,b,c,d])=>[[a,b],[c,d]]))
  const dist=resolve(values.dist??'.cache/tratto/'+positionals.join('_').replace(/[^\w,.-]+/g,'-'))
  const {citta,pagina}=await tratto(rect,{margin:Number(values.margine??margine),dist,version:values.telefono?'telefono':'computer'})
  console.log(`Tratto X ${rect[0].toFixed(0)}…${rect[2].toFixed(0)} Z ${rect[1].toFixed(0)}…${rect[3].toFixed(0)}: città ${citta} s, pagina ${pagina} s, in tutto ${((performance.now()-start)/1000).toFixed(1)} s\nDIST=${dist}`)
}
