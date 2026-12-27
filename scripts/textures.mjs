// node scripts/textures.mjs .cache/foto/assets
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
  const leaves=await readFile(root+'/island_tree_03_leaves_diff_1k.png')
  const branches=await page.evaluate(async png=>{
    const canvas=document.createElement('canvas'), leaf=new Image()
    canvas.width=canvas.height=512
    leaf.src='data:image/png;base64,'+png
    await leaf.decode()
    const g=canvas.getContext('2d')
    g.imageSmoothingQuality='high'
    let seed=365
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const shapes=[[9,14,144,405],[155,14,196,399],[353,19,154,359],[523,39,156,346],[687,14,166,415],[0,580,199,413],[210,571,160,397],[421,598,170,407]]
    for (let tile=0;tile<4;tile++) {
      g.save()
      g.translate(tile%2*256+128,Math.floor(tile/2)*256+136)
      for (let j=0;j<20;j++) {
        const angle=(j+random())*2.4, radius=36+random()*54
        const dx=Math.cos(angle)*radius, dy=Math.sin(angle)*radius
        g.beginPath()
        g.moveTo(0,52)
        g.lineTo(dx,dy)
        g.lineWidth=2.2
        g.strokeStyle='#493f21'
        g.stroke()
        for (let k=0;k<11;k++) {
          g.save()
          const t=.28+k*.07, length=20+random()*17
          g.translate(t*dx,52+(dy-52)*t)
          g.rotate(Math.atan2(dx,52-dy)+(k%2?1:-1)*(.35+random()*.91))
          g.drawImage(leaf,...shapes[Math.floor(random()*shapes.length)],-length*.25,-length,length*.5,length)
          g.restore()
        }
      }
      g.restore()
    }
    return canvas.toDataURL('image/webp',.85).split(',')[1]
  },leaves.toString('base64'))
  await writeFile('public/data/branches.webp',Buffer.from(branches,'base64'))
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
