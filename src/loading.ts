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

async function decode(url:string) {
  if (!await (bitmaps??=flips())) return new THREE.TextureLoader().loadAsync(url)
  const response=await fetch(url)
  if (!response.ok) throw new Error('Dati mancanti · '+url)
  const texture=new THREE.Texture(await createImageBitmap(await response.blob(),options))
  // WebGL ignores flipY for bitmaps, which come already flipped.
  texture.flipY=false
  texture.needsUpdate=true
  return texture
}

/** Like TextureLoader, but decodes the image off the main thread. */
export async function loadTexture(url:string,manager:THREE.LoadingManager) {
  manager.itemStart(url)
  try { return await decode(url) } finally { manager.itemEnd(url) }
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
    await nextTask()
  }
}
