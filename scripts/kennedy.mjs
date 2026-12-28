// npm run riferimenti -- --scarica kennedy-torre
// node --experimental-strip-types scripts/kennedy.mjs
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { atlasWidth, atlasHeight, padding, tile, tiles } from '../src/corso/kennedy.ts'

const photo=JSON.parse(readFileSync('docs/riferimenti/bilotti.json')).foto.find(f=>f.id==='kennedy-torre')
const bytes=readFileSync('.cache/riferimenti/bilotti/kennedy-torre.jpg')
if (createHash('sha256').update(bytes).digest('hex')!==photo.sha256) throw Error('Foto di Piazza Kennedy diversa dal catalogo')
const image=await loadImage(bytes)
const crop=createCanvas(1650,2070).getContext('2d')
crop.drawImage(image,-2200,-310)
const pixels=crop.getImageData(0,0,1650,2070).data

// Rectified strips entirely in shade. Left and right x, top and bottom y at the left, then at the right.
// The mean sRGB colours set the white balance of the four finishes under the light in the game.
const samples={
  pier:{mean:[190,136,100],masks:[
    [441,505,62,331,68,335],[1241,1303,122,376,126,380],[441,507,384,660,388,664],
    [702,770,400,671,404,675],[1240,1302,429,695,433,699],[441,508,714,999,718,1002],
    [701,770,727,1009,730,1012],[1241,1302,753,1030,756,1033],[441,509,1726,2006,1727,2007],
    [701,770,1726,2006,1727,2007],
  ]},
  panel:{mean:[113,74,60],masks:[
    [516,689,262,340,270,349],[1064,1228,297,373,305,382],[518,689,597,673,605,681],
    [1065,1226,626,702,633,709],[518,689,933,1009,939,1015],[1065,1225,957,1031,962,1036],
  ]},
  head:{mean:[168,170,174],masks:[
    [521,688,387,436,394,444],[520,687,713,771,720,778],[1064,1226,740,795,746,802],
  ]},
  edge:{mean:[182,179,172],masks:[
    [442,765,345,368,361,384],[109,410,656,678,669,690],[450,764,679,700,692,713],
    [523,765,1020,1042,1028,1050],[1064,1296,714,733,724,743],[1090,1294,1372,1390,1376,1394],
  ]},
}
const canvas=createCanvas(atlasWidth,atlasHeight), g=canvas.getContext('2d')
const atlas=g.createImageData(atlasWidth,atlasHeight)
const lerp=(a,b,t)=>a+(b-a)*t
const clamp=(x,n)=>Math.max(0,Math.min(x,n-1))
function rectify(part,mask,index,mean) {
  const {x,y,width,height}=tile(part,index), w=width-2*padding, h=height-2*padding
  const [left,right,tl,bl,tr,br]=mask
  const values=new Float32Array(w*h)
  for (let k=0;k<3;k++) {
    // Fit a plane to the low-frequency light in each channel. Keep the joints, marks and local discolouration.
    let sum=0, dx=0, dy=0
    for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
      const u=(i+.5)/w, v=(j+.5)/h
      const sx=lerp(left,right,u), sy=lerp(lerp(tl,tr,u),lerp(bl,br,u),v)
      const p=4*(Math.floor(sy)*1650+Math.floor(sx))+k
      const row=q=>lerp(pixels[q],pixels[q+4],sx%1)
      const a=values[j*w+i]=lerp(row(p),row(p+6600),sy%1)
      sum+=a
      dx+=a*(u-.5)
      dy+=a*(v-.5)
    }
    dx*=12/(1-1/w**2)
    dy*=12/(1-1/h**2)
    for (let j=0;j<height;j++) for (let i=0;i<width;i++) {
      const u=clamp(i-padding,w), v=clamp(j-padding,h)
      const light=(sum+dx*((u+.5)/w-.5)+dy*((v+.5)/h-.5))/(w*h)
      const p=4*((y+j)*atlasWidth+x+i)
      atlas.data[p+k]=mean[k]*values[v*w+u]/light
      atlas.data[p+3]=255
    }
  }
}
for (const [part,{mean,masks}] of Object.entries(samples)) {
  if (masks.length!==tiles[part].count) throw Error('Numero di maschere errato · '+part)
  masks.forEach((mask,i)=>rectify(part,mask,i,mean))
}
g.putImageData(atlas,0,0)
writeFileSync('public/data/kennedy.webp',canvas.toBuffer('image/webp',95))
