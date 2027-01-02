import * as THREE from 'three'

const options:ImageBitmapOptions={imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'}
let bitmaps:Promise<boolean>|undefined

// Some browsers have createImageBitmap but ignore its options: try to flip two pixels.
async function flips() {
  if (typeof createImageBitmap!=='function') return false
  try {
    const pixels=new ImageData(new Uint8ClampedArray([255,0,0,255,0,0,255,255]),1,2)
    const canvas=document.createElement('canvas')
    canvas.width=1; canvas.height=2
    canvas.getContext('2d')!.putImageData(pixels,0,0)
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve))
    const bitmap=await createImageBitmap(blob!,options)
    const g=canvas.getContext('2d')!
    g.clearRect(0,0,1,2)
    g.drawImage(bitmap,0,0)
    bitmap.close()
    return g.getImageData(0,0,1,1).data[2]===255
  } catch { return false }
}

async function decode(url:string,halve:boolean) {
  if (!await (bitmaps??=flips())) return new THREE.TextureLoader().loadAsync(url)
  const response=await fetch(url)
  if (!response.ok) throw new Error('Dati mancanti · '+url)
  let bitmap=await createImageBitmap(await response.blob(),options)
  if (halve) {
    const half=await createImageBitmap(bitmap,{...options,imageOrientation:'from-image',resizeWidth:(bitmap.width+1)>>1,resizeHeight:(bitmap.height+1)>>1,resizeQuality:'high'})
    bitmap.close()
    bitmap=half
  }
  const texture=new THREE.Texture(bitmap)
  // WebGL ignores flipY for bitmaps, which come already flipped.
  texture.flipY=false
  texture.needsUpdate=true
  return texture
}

/** Like TextureLoader, but decodes the image off the main thread. */
export async function loadTexture(url:string,manager:THREE.LoadingManager,halve=false) {
  manager.itemStart(url)
  try { return await decode(url,halve) } finally { manager.itemEnd(url) }
}

export function within<T>(ms:number,promise:Promise<T>) {
  let timer:ReturnType<typeof setTimeout>|undefined
  return Promise.race([promise,new Promise<never>((_,reject)=>{ timer=setTimeout(reject,ms,new Error('Trascodifica senza risposta')) })])
    .finally(()=>clearTimeout(timer))
}

/** The KTX2 loader, if this browser can run its WASM transcoder and keep some compressed format in the GPU. */
async function openTranscoder(renderer:THREE.WebGLRenderer,manager:THREE.LoadingManager,phone:boolean) {
  try {
    if (typeof WebAssembly!=='object') throw new Error('WebAssembly non disponibile')
    const {KTX2Loader}=await import('three/addons/loaders/KTX2Loader.js')
    // The start waits for these textures; each worker holds a copy of the transcoder in memory until they are ready.
    const loader=new KTX2Loader(manager).setTranscoderPath(import.meta.env.BASE_URL+'basis/').setWorkerLimit(phone?3:2).detectSupport(renderer)
    const {astcHDRSupported,...formats}=loader.workerConfig
    // Keep opaque ETC1S sheets at 4 bits per texel on phones without ETC2 too. BC7 would double them.
    if (phone && !formats.etc2Supported && formats.dxtSupported && renderer.extensions.has('WEBGL_compressed_texture_s3tc_srgb'))
      loader.workerConfig.bptcSupported=false
    // Without a compressed format the textures would come out as RGBA8, as heavy as before.
    if (!Object.values(formats).some(Boolean)) throw new Error('Nessun formato di texture compressa supportato')
    // Starts the download of the transcoder now, so that the progress bar counts it from the beginning.
    const ready=loader.init()
    ready.catch(()=>{})
    const decode=async (buffer:ArrayBuffer)=>{
      await ready
      return new Promise<THREE.CompressedTexture>((resolve,reject)=>loader.parse(buffer,resolve,reject))
    }
    return {loader,decode}
  } catch (error) {
    console.warn('Texture compresse non disponibili · '+(error instanceof Error?error.message:error))
  }
}

type SharedTranscoder={ready:ReturnType<typeof openTranscoder>,users:number}
const transcoders=new WeakMap<THREE.WebGLRenderer,SharedTranscoder>()

/** Photos and local detail pages can arrive at the same time and use the same workers. */
export function transcoder(renderer:THREE.WebGLRenderer,manager:THREE.LoadingManager,phone=false) {
  let shared=transcoders.get(renderer)
  if (!shared) {
    shared={ready:openTranscoder(renderer,manager,phone),users:0}
    transcoders.set(renderer,shared)
  }
  const entry=shared
  entry.users++
  return {
    ready:entry.ready,
    dispose() {
      if (--entry.users>0) return
      transcoders.delete(renderer)
      void entry.ready.then(support=>support?.loader.dispose())
    },
  }
}

export interface Photos {
  /** `halve` only applies to the WebP files that stand in for a KTX2 file: it halves the sides. */
  load(name:string,halve?:boolean,phoneValley?:boolean):Promise<THREE.Texture>
  /** Frees the transcoder and its worker. Call it when all the textures are loaded. */
  dispose():void
}

/** Too large to keep uncompressed in the memory of any GPU: computers read data/computer/<name>.ktx2 too. */
const large=new Set(['valley'])

/**
 * Orthophotos and sky. Desktops read data/<name>.webp. Phones read data/telefono/<name>.ktx2, transcoded
 * in a worker to a format the GPU keeps compressed, and fall back to the WebP file at half the side
 * when that fails: no WebAssembly, no compressed format, a missing file, a transcoder that never answers.
 */
export function photos(renderer:THREE.WebGLRenderer,manager:THREE.LoadingManager,phone:boolean,
  locate=(path:string)=>import.meta.env.BASE_URL+path):Photos {
  let compressed:ReturnType<typeof transcoder>|undefined
  async function ktx2(name:string,support:NonNullable<Awaited<ReturnType<typeof openTranscoder>>>,phoneValley:boolean) {
    const url=locate('data/'+(phone||phoneValley?'telefono/':'computer/')+name+'.ktx2')
    manager.itemStart(url)
    let buffer:ArrayBuffer
    try {
      const response=await fetch(url)
      if (!response.ok) throw new Error('Dati mancanti · '+url)
      buffer=await response.arrayBuffer()
    } finally { manager.itemEnd(url) }
    return within(20000,support.decode(buffer))
  }
  return {
    async load(name,halve=true,phoneValley=false) {
      if (phone || large.has(name)) compressed??=transcoder(renderer,manager,phone)
      const support=phone || large.has(name)?await compressed?.ready:undefined
      if (support) {
        try { return await ktx2(name,support,phoneValley) } catch (error) {
          console.warn('Uso l’immagine WebP al posto della texture compressa · '+name+' · '+(error instanceof Error?error.message:error))
        }
      }
      return loadTexture(locate('data/'+name+'.webp'),manager,phone && halve)
    },
    dispose() {
      compressed?.dispose()
      compressed=undefined
    },
  }
}

// Not setTimeout, which hidden pages throttle.
export function nextTask() {
  const {scheduler}=globalThis as {scheduler?:{yield?:()=>Promise<void>}}
  if (scheduler?.yield) return scheduler.yield()
  return new Promise<void>(resolve=>{
    const {port1,port2}=new MessageChannel()
    port1.onmessage=()=>{port1.close(); resolve()}
    port2.postMessage(null)
  })
}

/** Sends the textures to the GPU one per task. Their settings must be final, and nothing may need the images again. */
export async function upload(renderer:THREE.WebGLRenderer,textures:THREE.Texture[]) {
  for (const texture of textures) {
    renderer.initTexture(texture)
    ;(texture.image as Partial<ImageBitmap>).close?.()
    // The transcoded levels are in the GPU now.
    if ((texture as THREE.CompressedTexture).isCompressedTexture) (texture as THREE.CompressedTexture).mipmaps=[]
    await nextTask()
  }
}
