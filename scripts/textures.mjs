// node scripts/textures.mjs .cache/foto/assets
// branches.webp is painted by scripts/alberi-atlante.mjs.
import { readFile, writeFile } from 'node:fs/promises'
import { FloatType } from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { launch } from './browser.mjs'

const root=process.argv[2]
const input=await readFile(root+'/kloofendal_48d_partly_cloudy_puresky_4k.hdr')
const {data,width,height}=new HDRLoader().setDataType(FloatType).parse(input.buffer.slice(input.byteOffset,input.byteOffset+input.length))
const pixels=Buffer.alloc(width*height*2)
let sun=0
for (let i=0;i<pixels.length;i+=4) {
  if (data[i+1]>data[sun+1]) sun=i
  for (let j=i;j<i+3;j++) {
    const v=data[j]*1.65
    const light=v<.55?v:1-.45*Math.exp((.55-v)/.45)
    pixels[j]=Math.round(255*(light<.0031308?12.92*light:1.055*light**(1/2.4)-.055))
  }
  pixels[i+3]=255
}
console.log('Sole (u, altezza in gradi)',(sun/4%width+.5)/width,90-(Math.floor(sun/4/width)+.5)*180/height)
const browser=await launch()
try {
  const page=await browser.newPage()
  const webp=await page.evaluate(async ({width,height,rgba})=>{
    const canvas=document.createElement('canvas')
    canvas.width=width
    canvas.height=height
    const bytes=await (await fetch('data:application/octet-stream;base64,'+rgba)).arrayBuffer()
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(bytes),width),0,0)
    return canvas.toDataURL('image/webp',.94).split(',')[1]
  },{width,height:height/2,rgba:pixels.toString('base64')})
  await writeFile('public/data/sky.webp',Buffer.from(webp,'base64'))
  for (const [file,name,size,quality] of [
    ['roof_09_diff','tiles',768,.87],
    ['roof_09_nor_gl','tiles-normal',512,.92],
    ['medieval_wall_02_diff','masonry',768,.87],
    ['medieval_wall_02_nor_gl','masonry-normal',512,.86],
    ['worn_mossy_plasterwall_diff','patina',768,.8],
    ['asphalt_02_diff','asphalt',768,.86],
    ['grass_path_2_diff','soil',768,.81]
  ]) {
    const source=await readFile(root+'/'+file+'_1k.jpg')
    const result=await page.evaluate(async ({jpg,size,quality})=>{
      const canvas=document.createElement('canvas'), image=new Image()
      canvas.width=canvas.height=size
      image.src='data:image/jpeg;base64,'+jpg
      await image.decode()
      const g=canvas.getContext('2d')
      g.imageSmoothingQuality='high'
      g.drawImage(image,0,0,size,size)
      return canvas.toDataURL('image/webp',quality).split(',')[1]
    },{jpg:source.toString('base64'),size,quality})
    await writeFile('public/data/'+name+'.webp',Buffer.from(result,'base64'))
  }
} finally {
  await browser.close()
}
