import { supportsRecipe } from '../ricette.ts'
import { publicSite } from '../site/indirizzo.ts'
import { materialTypes, type Index } from './formato.ts'
import { digest } from './impronta.ts'
import { cityFiles, cityFormat, isCityManifest, phoneManifest, type CityFile, type CityManifest } from './manifesto.ts'

const activeKey='attiva'

function result<T>(request:IDBRequest<T>) {
  return new Promise<T>((resolve,reject)=>{
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
}

function finished(transaction:IDBTransaction) {
  return new Promise<void>((resolve,reject)=>{
    transaction.oncomplete=()=>resolve()
    transaction.onabort=()=>reject(transaction.error ?? new Error('Salvataggio della città interrotto'))
  })
}

function openCache() {
  const request=indexedDB.open('cosenza3d-citta-v'+cityFormat,1)
  request.onupgradeneeded=()=>{
    request.result.createObjectStore('files')
    request.result.createObjectStore('state')
  }
  return result(request)
}

function needed(bundle:CityManifest,city:CityManifest) {
  return Object.entries(city.files).filter(([path,file])=>{
    const local=bundle.files[path]
    // Blocks already have names tied to their decoded content, regardless of the gzip encoder.
    return !local || path.startsWith('data/') && local.hash!==file.hash
  })
}

const active=(db:IDBDatabase)=>result<unknown>(db.transaction('state').objectStore('state').get(activeKey))

async function installed(db:IDBDatabase,bundle:CityManifest) {
  const manifest=await active(db)
  if (!isCityManifest(manifest) || manifest.revision<bundle.revision || manifest.id===bundle.id) return
  const store=db.transaction('files').objectStore('files')
  const entries=await Promise.all(needed(bundle,manifest).map(async ([path,file])=>{
    const blob:unknown=await result(store.get(file.hash))
    if (!(blob instanceof Blob) || blob.size!==file.size) throw new Error('Risorse della città incomplete')
    return [path,blob] as const
  }))
  return {manifest,blobs:new Map(entries)}
}

async function download<T>(path:string,read:(response:Response)=>Promise<T>) {
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),60000)
  try {
    const response=await fetch(new URL(path,publicSite),{
      cache:'no-cache',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,
    })
    if (!response.ok) throw new Error('Risorsa della città non disponibile')
    return await read(response)
  } finally { clearTimeout(timer) }
}

async function save(db:IDBDatabase,path:string,file:CityFile) {
  const blob=await download(path+'?v='+file.hash,response=>response.blob())
  if (blob.size!==file.size || digest(new Uint8Array(await blob.arrayBuffer()))!==file.hash)
    throw new Error('Risorsa della città diversa da quella pubblicata')
  const transaction=db.transaction('files','readwrite')
  transaction.objectStore('files').put(blob,file.hash)
  await finished(transaction)
}

async function activate(db:IDBDatabase,city:CityManifest,keep:Set<string>) {
  const transaction=db.transaction(['files','state'],'readwrite')
  const files=transaction.objectStore('files'), state=transaction.objectStore('state')
  const previous=state.get(activeKey), keys=files.getAllKeys()
  let activated=false
  keys.onsuccess=()=>{
    if (isCityManifest(previous.result) && previous.result.revision>city.revision) return
    const present=new Set(keys.result)
    if ([...keep].some(key=>!present.has(key))) return
    state.put(city,activeKey)
    // The running scene holds its own Blob references, so it can still finish using the previous version.
    for (const key of present) if (!keep.has(String(key))) files.delete(key)
    activated=true
  }
  await finished(transaction)
  return activated
}

async function update(db:IDBDatabase,base:URL,bundle:CityManifest,current:CityManifest) {
  const city=await download(phoneManifest,response=>response.json() as Promise<unknown>)
  if (!isCityManifest(city) || city.revision<current.revision || city.id===current.id) return
  const files=needed(bundle,city), keep=new Set(files.map(([,file])=>file.hash))
  const present=new Set(await result(db.transaction('files').objectStore('files').getAllKeys()))
  const indexFile=files.find(([path])=>path===city.index)?.[1]
  let index:Index
  if (indexFile) {
    if (!present.has(indexFile.hash)) {
      await save(db,city.index,indexFile)
      present.add(indexFile.hash)
    }
    const blob=await result<Blob>(db.transaction('files').objectStore('files').get(indexFile.hash))
    index=JSON.parse(await blob.text())
  } else index=await (await fetch(new URL(city.index,base))).json()
  if (!index.blocks.length ||
      index.materials.some(({type,recipe})=>!materialTypes.some(known=>known===type) || recipe && !supportsRecipe(recipe)) ||
      [...cityFiles(city.index.slice('citta/'.length),index)].some(file=>!Object.hasOwn(city.files,'citta/'+file)) ||
      index.textures.some(texture=>texture.picture && !Object.hasOwn(city.files,'data/'+texture.picture+'.webp'))) return

  const missing=new Map<string,[string,CityFile]>()
  for (const entry of files) if (!present.has(entry[1].hash)) missing.set(entry[1].hash,entry)
  const queue=[...missing.values()]
  for (let i=0;i<queue.length;i+=3) {
    const batch=await Promise.allSettled(queue.slice(i,i+3).map(([path,file])=>save(db,path,file)))
    if (batch.some(entry=>entry.status==='rejected')) return
  }
  if (await activate(db,city,keep)) return city
}

export async function openPhoneCity(base:URL) {
  try {
    const bundled:unknown=await (await fetch(new URL(phoneManifest,base))).json()
    if (!isCityManifest(bundled)) return
    const db=await openCache()
    const saved=await installed(db,bundled).catch(()=>undefined)
    const launch=saved?.manifest ?? bundled, urls=new Map<string,string>()
    let current=launch, checking:Promise<string|undefined>|undefined
    return {
      id:launch.id,
      index:launch.index,
      url(path:string) {
        const url=new URL(path,base)
        const key=url.href.slice(base.href.length), blob=saved?.blobs.get(key)
        if (!blob) return url.href
        let cached=urls.get(key)
        if (!cached) urls.set(key,cached=URL.createObjectURL(blob))
        return cached
      },
      refresh() {
        return checking ??= update(db,base,bundled,current).then(city=>{
          if (!city) return
          current=city
          return city.id
        }).catch(()=>undefined).finally(()=>{ checking=undefined })
      },
    }
  } catch {
    // The package can always start if the WebView cannot open its storage.
    return undefined
  }
}
