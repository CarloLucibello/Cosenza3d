// The painted textures at build time: the fonts of the signs and the files.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { GlobalFonts, Image, createCanvas } from '@napi-rs/canvas'
import { code, reuse, reuseLater, version } from './riuso.mjs'

const resolve=createRequire(import.meta.url).resolve
const faces=[[400,'normal'],[700,'normal'],[400,'italic'],[700,'italic']]
// What the painters ask for: Georgia, and the bare `serif` and `sans-serif`. No weight 500, which falls to 400 as with Arial.
// The latin subsets cover Italian text, « » and ·; a character outside them would fall back to a system font.
const families=[['gelasio','Georgia'],['tinos','serif'],['arimo','sans-serif']]
let registered

/** Puts our fonts under the names the painters use, even the generic ones, so that a sign is the same on every machine. Returns `{alias,weight,style,path}` of each face. */
export function registerFonts() {
  return registered??=families.flatMap(([name,alias])=>faces.map(([weight,style])=>{
    const path=resolve(`@fontsource/${name}/files/${name}-latin-${weight}-${style}.woff2`)
    if (!GlobalFonts.registerFromPath(path,alias,{weight,style})) throw new Error('Carattere non registrato · '+path)
    return {alias,weight,style,path}
  }))
}

// Lossless WebP keeps exact alpha and edges, but a noisy texture costs ~1 MB a megapixel: lossy is 3-4 times smaller.
// Lossy is allowed where nothing is cut out, the lossless file is not small already, and at most 0.6% of the texels
// change by more than 16/255: grain survives that, text and thin lines do not.
const small=64*1024, lossy=90, blemish=16, blemished=.006

const opaque=data=>{
  for (let i=3;i<data.length;i+=4) if (data[i]<255) return false
  return true
}

const recipe=version('@napi-rs/canvas')+code('scripts/tele.mjs'), pageRecipe=version('ktx2-encoder')+' '+recipe
const pageOptions={enableDebug:false,isUASTC:true,generateMipmap:true,isYFlip:true,isSetKTX2SRGBTransferFunc:true}

let encoder
/** The encoder prints every slice on the console it finds when it starts. */
async function silentEncoder() {
  if (encoder) return encoder
  const {NodeBasisEncoder}=await import('ktx2-encoder'), {log}=console
  encoder=new NodeBasisEncoder()
  console.log=()=>{}
  try { await encoder.init() } finally { console.log=log }
  return encoder
}

/** The same atlas at two resolutions. The compressed levels cannot be flipped at upload time. */
export async function encodePage(texture) {
  const file=texture.image?undefined:readFileSync(new URL('../public/data/'+texture.name+'.webp',import.meta.url))
  const {width,height}=texture.image??{width:0,height:0}
  return reuseLater('pagine',[pageRecipe,`${width} ${height}`,file??texture.image.data()],()=>makePage(texture.image,file))
}

async function makePage(image,file) {
  const source=image??new Image()
  if (file) source.src=file
  const {width,height}=source
  if (!width || !height || width%4 || height%4) throw new Error('Lati della pagina KTX2 non multipli di quattro')
  const small=createCanvas(width/4,height/4), g=small.getContext('2d')
  g.imageSmoothingQuality='high'
  g.drawImage(source,0,0,small.width,small.height)
  const canvas=createCanvas(width,height), full=canvas.getContext('2d')
  full.drawImage(source,0,0)
  const pixels=full.getImageData(0,0,width,height)
  const bytes=await (await silentEncoder()).encode(pixels.data,{...pageOptions,imageDecoder:()=>pixels})
  return {bytes,width,height,preview:encodeTexture(small).bytes}
}

/** The share of texels that the file changes by more than `blemish`, in the premultiplied bytes that blending uses. */
function damage(canvas,bytes) {
  const image=new Image(), back=createCanvas(canvas.width,canvas.height)
  image.src=bytes
  back.getContext('2d').drawImage(image,0,0)
  const a=canvas.data(), b=back.data()
  let bad=0
  for (let i=0;i<a.length;i+=4) if (Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>blemish) bad++
  return bad*4/a.length
}

/**
 * The file of a painted texture (or of a canvas): `{bytes,extension,quality}`, `quality` 100 being lossless. `quality` forces one.
 * The same pixels always give the same bytes.
 */
export function encodeTexture(texture,quality) {
  const canvas=texture.image??texture
  return reuse('tele',[recipe,`${canvas.width} ${canvas.height} ${quality}`,canvas.data()],()=>makeTexture(canvas,quality))
}

function makeTexture(canvas,quality) {
  const file=(quality)=>({bytes:canvas.encodeSync('webp',quality),extension:'webp',quality})
  if (quality!==undefined) return file(quality)
  const exact=file(100)
  if (exact.bytes.length<=small || !opaque(canvas.data())) return exact
  const cheap=file(lossy)
  return damage(canvas,cheap.bytes)<=blemished?cheap:exact
}

export function previewSheet(name,side=512) {
  const src=readFileSync(new URL('../public/data/'+name+'.webp',import.meta.url))
  return reuse('ortofoto',[recipe,String(side),src],()=>{
    const image=new Image()
    image.src=src
    const scale=side/Math.max(image.width,image.height)
    const canvas=createCanvas(Math.round(image.width*scale),Math.round(image.height*scale)), g=canvas.getContext('2d')
    g.imageSmoothingQuality='high'
    g.drawImage(image,0,0,canvas.width,canvas.height)
    return canvas.encodeSync('webp',82)
  })
}
