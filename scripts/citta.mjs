// Usage: node scripts/citta.mjs <output folder> [telefono|computer]
//        node scripts/citta.mjs --impronta   prints the name of the city in .cache/citta/, which changes with what it depends on
// Builds the city, one version for phones and one for computers, and writes it as blocks (see src/blocchi/formato.ts).
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import { openSite } from './cantiere.mjs'
import { code, counts, prune, reuse, reuseLater } from './riuso.mjs'
import { encodePage, encodeTexture, previewSheet, registerFonts } from './tele.mjs'

const root=fileURLToPath(new URL('..',import.meta.url))

/** `choose` picks the data to build from, `finish` adds to the scene before it is written: see scripts/tratto.mjs. */
export async function prepare(mobile,{choose,finish,legacy=false}={}) {
  registerFonts()
  const site=await openSite(mobile)
  try {
    const load=async names=>Object.assign({},...await Promise.all(names.map(name=>site.load(`/src/${name}.ts`))))
    const {compact,digest,distant,drawMap,pack,packCollisionSectors,skyFile,trim,writeBlocks,cutStreets,square,plantCell}=await load([
      'compact','mappa','blocchi/formato','blocchi/impacchetta','blocchi/lontano','blocchi/scrivi','blocchi/volta','blocchi/strade','blocchi/settore','vegetation'])
    const {scene,lamps,span,streets,lanes,plants,covered,map,solids}=await site.city(choose && (data=>choose(data,site)))
    await finish?.(scene,solids,site)
    await distant(scene,mobile)
    trim(scene)
    await compact(scene)
    const {index,files}=await writeBlocks(scene,encodeTexture,mobile?undefined:encodePage)
    const add=(role,bytes,extension='bin')=>{
      const file=`${role}-${digest(bytes)}.${extension}`
      files.set(file,bytes)
      return file
    }
    const keep=(role,bytes,extension)=>{ index.files[role]=add(role,bytes,extension) }
    // Thirds of a millimetre are lost in the place of a tree, nothing in the roads.
    const rounded=plants.map(plant=>plant.map(v=>Math.round(v*1024)/1024))
    const origin=rounded.reduce(([x,z],p)=>[Math.min(x,p[0]),Math.min(z,p[2])],[Infinity,Infinity])
    const trees={side:8*plantCell,origin:rounded.length?origin:[0,0],files:{}}, treeTiles=new Map()
    const plantFile=numbers=>add('piante',pack({},new Map([['float:40',{numbers:Float32Array.from(numbers)}]])))
    for (const plant of rounded) {
      const key=square(trees,plant[0],plant[2]).join()
      if (!treeTiles.has(key)) treeTiles.set(key,[])
      treeTiles.get(key).push(...plant)
    }
    for (const [key,list] of treeTiles) trees.files[key]=plantFile(list)
    const roads=cutStreets(streets), collision=packCollisionSectors(solids,legacy)
    for (const [key,bytes] of roads.tiles) roads.region.files[key]=add('strade',bytes)
    for (const [key,bytes] of collision.tiles) collision.region.files[key]=add('ostacoli',bytes)
    index.regions={collisions:collision.region,trees,treeCount:plants.length,streets:roads.region}
    index.orthophotos=Object.fromEntries(['city','corso','collegamento','nord','est','rende'].map(name=>[name,add('ortofoto',previewSheet(name),'webp')]))
    const laneHeader={lanes:lanes.map(({kind,width,path})=>[kind,width,path.length])}
    const lanePoints={numbers:Int32Array.from(lanes.flatMap(({path})=>path.flat()),v=>Math.round(4*v))}
    keep('strade',pack({...laneHeader,offsetSize:streets.offsets.length,dataSize:streets.segments.length},new Map([
      ['long:4',{numbers:roads.starts}],['long:8',lanePoints],
    ])))
    keep('luci',pack({span},new Map([['long:16',{numbers:lamps}]])))
    keep('collisioni',collision.relief)
    keep('coperto',covered)
    keep('cielo',skyFile(solids.ground,solids.structures,(parts,make)=>reuse('cielo',[code('src/blocchi/volta.ts','src/cielo.ts'),...parts],make)))
    const tile=createCanvas(1,1)
    drawMap(tile,map)
    keep('mappa',encodeTexture(tile,75).bytes,'webp')
    const old=legacy?{...index,regions:undefined,orthophotos:undefined,files:{...index.files,
      collisioni:add('collisioni',collision.legacy),
      piante:plantFile(rounded.flat()),
      strade:add('strade',pack(laneHeader,new Map([
        ['long:4',{numbers:streets.offsets}],['float:32',{numbers:streets.segments}],['long:8',lanePoints],
      ]))),
    }}:undefined
    const level=9, zlib=`gzip ${level} ${process.versions.zlib}`
    await Promise.all([...files].filter(([file])=>file.endsWith('.bin')).map(async ([file,bytes])=>
      files.set(file,await reuseLater('blocchi',[zlib,bytes],()=>promisify(gzip)(bytes,{level})))))
    return {index,files,old}
  } finally { await site.close() }
}

const versions={telefono:true,computer:false}
/** Writes one version. `list` fixes the name of its index, which otherwise changes with the content. */
export async function write(out,name,{list,...options}={}) {
  const start=performance.now(), {index,files,old}=await prepare(versions[name],{...options,legacy:name==='telefono' && !list})
  const indexName=text=>`indice-${createHash('sha256').update(text).digest('hex').slice(0,14)}.json`
  const text=JSON.stringify(index)
  list??=indexName(text)
  files.set(list,text)
  await mkdir(out,{recursive:true})
  for (const [file,bytes] of files) await writeFile(join(out,file),bytes)
  await writeFile(join(out,name+'.nome'),list)
  if (old) {
    const text=JSON.stringify(old), file=indexName(text)
    await writeFile(join(out,file),text)
    await writeFile(join(out,'telefono-v2.nome'),file)
  }
  prune()
  const MB=list=>(list.reduce((n,b)=>n+b.length,0)/1e6).toFixed(2)+' MB', of=start=>[...files].filter(([f])=>f.startsWith(start)).map(([,b])=>b)
  console.log(`Città · ${name}: ${index.blocks.length} blocchi, ${MB(of('blocco'))}, il primo ${MB([files.get(index.blocks[0].file)])}; ${of('tela').length} tele, ${MB(of('tela'))}; `+
    `alberi e strade ${MB([...of('piante'),...of('strade')])}; ${index.materials.length} materiali, ${index.gates.length} soglie; riusati ${counts().found} file su ${counts().found+counts().made}; ${((performance.now()-start)/1000).toFixed(1)} s`)
}

// Each version in a process of its own, with a stand-in for the page.
const writeAll=out=>Promise.all(Object.keys(versions).map(name=>new Promise((resolve,reject)=>spawn(process.execPath,[fileURLToPath(import.meta.url),out,name],{stdio:'inherit',env:{...process.env,UV_THREADPOOL_SIZE:'12'}})
  .on('error',reject).on('exit',code=>code?reject(new Error('Preparazione della città interrotta · '+name)):resolve()))))

/** The files the city depends on: this code, the data, and the modules reached from those that build it. Changing the interface does not touch it. */
export function sources() {
  const found=new Set(['package-lock.json','scripts/citta.mjs','scripts/cantiere.mjs','scripts/tele.mjs','scripts/riuso.mjs','scripts/suolo-leggi.mjs',
    'public/data/suolo.webp','public/data/duomo-stone.webp','public/data/kennedy.webp','public/data/seta.webp',
    'docs/riferimenti/confronti/issue-61.json','dati/edifici.json','src/estensioni.json',
    ...['city','corso','collegamento','nord','est','rende'].map(name=>'public/data/'+name+'.webp')])
  const folder=path=>readdirSync(root+path,{withFileTypes:true}).flatMap(e=>e.isDirectory()?folder(path+'/'+e.name):[path+'/'+e.name])
  const visit=path=>{
    if (found.has(path)) return
    found.add(path)
    const text=readFileSync(root+path,'utf8')
    for (const [,name] of text.matchAll(/from '(\.[^']+\.ts)'/g)) visit(join(dirname(path),name))
    for (const [,name] of text.matchAll(/localPhoto\('([^']+)'\)/g)) found.add('public/data/'+name+'.webp')
  }
  // The places come from import.meta.glob, which leaves no import to follow.
  for (const path of ['src/citta.ts','src/compact.ts','src/mappa.ts','src/blocchi/impacchetta.ts','src/blocchi/lontano.ts','src/blocchi/scrivi.ts','src/blocchi/strade.ts','src/blocchi/volta.ts',...folder('src/places')]) visit(path)
  for (const path of folder('public/data')) if (/\.(json|bin)$/.test(path)) found.add(path)
  for (const {id} of JSON.parse(readFileSync(root+'src/estensioni.json','utf8'))) found.add('public/data/suolo-'+id+'.webp')
  return [...found].sort()
}

function fingerprint() {
  const hash=createHash('sha256')
  for (const path of sources()) { hash.update(path); hash.update(readFileSync(root+path)) }
  return hash.digest('hex').slice(0,16)
}

/** The folder with the city of the present sources, prepared if it is not there yet. */
export async function city() {
  const store=root+'.cache/citta/', folder=store+fingerprint()
  if (!existsSync(folder)) {
    const draft=folder+'-'+process.pid
    await rm(draft,{recursive:true,force:true})
    await writeAll(draft)
    await rename(draft,folder)
    // Three versions are enough to go back and forth between branches. Drafts are left by builds that were stopped.
    const old=(await readdir(store)).map(name=>({name,time:statSync(store+name).mtimeMs})).sort((a,b)=>b.time-a.time)
    const drafts=old.filter(({name,time})=>name.includes('-') && time<Date.now()-36e5)
    for (const {name} of [...drafts,...old.filter(({name})=>!name.includes('-')).slice(3)]) await rm(store+name,{recursive:true,force:true})
  }
  return {folder,names:Object.fromEntries(Object.keys(versions).map(name=>[name,readFileSync(`${folder}/${name}.nome`,'utf8')]))}
}

if (import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [out,name]=process.argv.slice(2)
  if (!out) throw new Error('Indica la cartella in cui scrivere')
  if (out==='--impronta') console.log(fingerprint())
  else await (name?write(out,name):writeAll(out))
}
