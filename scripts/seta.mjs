// npm run riferimenti -- --scarica seta-fronti
// node scripts/seta.mjs
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { cercaCampioni } from './materiali/campioni.mjs'
import { tavola } from './materiali/tavola.mjs'

const photo=JSON.parse(readFileSync('docs/riferimenti/rive-e-fondovalle.json')).foto.find(f=>f.id==='seta-fronti')
const bytes=readFileSync('.cache/riferimenti/rive-e-fondovalle/seta-fronti.jpg')
if (createHash('sha256').update(bytes).digest('hex')!==photo.sha256) throw Error('Foto del Lungocrati diversa dal catalogo')
const g=createCanvas(200,190).getContext('2d')
g.drawImage(await loadImage(bytes),-487,-461)
const pixels=g.getImageData(0,0,200,190)

// Escludi i cantonali, le colonne di aperture, la veranda e la parabola.
const escludi=[[0,5,0,189,0,189],[30,60,0,189,0,189],[62,102,0,189,0,189],
  [146,180,0,189,0,189],[99,135,0,47,0,47],[176,199,57,90,57,90]]
const masks=cercaCampioni(pixels,[7,28,97,145,97,145],6,{escludi})
const layout={atlasWidth:192,atlasHeight:192,padding:0,tiles:{intonaco:{count:32}},
  tile:(_,i)=>{
    const row=Math.floor(i/8)
    return {x:(i+row*row)%8*24,y:row*48,width:24,height:48}
  }}
const samples={intonaco:{mean:[218,218,218],masks}}
const atlas=tavola(pixels,samples,layout)
const context=atlas.getContext('2d')
context.fillStyle='rgba(218,218,218,.36)'
context.fillRect(0,0,atlas.width,atlas.height)
const file=atlas.toBuffer('image/webp',95)
writeFileSync('public/data/seta.webp',file)
console.log(masks.length,'campioni di intonaco',masks)
