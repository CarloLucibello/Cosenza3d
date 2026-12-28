// npm run riferimenti -- --scarica kennedy-torre
// node --experimental-strip-types scripts/kennedy.mjs [--proponi | --rivedi maschere.json]
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import * as layout from '../src/corso/kennedy.ts'
import { cercaCampioni } from './materiali/campioni.mjs'
import { tavola } from './materiali/tavola.mjs'

const {values:{proponi,rivedi}}=parseArgs({options:{proponi:{type:'boolean'},rivedi:{type:'string'}}})
if ((proponi && rivedi!==undefined) || rivedi==='') throw Error('Scegli --proponi oppure --rivedi maschere.json')
const photo=JSON.parse(readFileSync('docs/riferimenti/bilotti.json')).foto.find(f=>f.id==='kennedy-torre')
const bytes=readFileSync('.cache/riferimenti/bilotti/kennedy-torre.jpg')
if (createHash('sha256').update(bytes).digest('hex')!==photo.sha256) throw Error('Foto di Piazza Kennedy diversa dal catalogo')
const image=await loadImage(bytes)
const crop=createCanvas(1650,2070)
const g=crop.getContext('2d')
g.drawImage(image,-2200,-310)
const pixels=g.getImageData(0,0,crop.width,crop.height)

// Rectified strips entirely in shade. Left and right x, top and bottom y at the left, then at the right.
// The mean sRGB colours set the white balance of the four finishes under the light in the game.
const manuali={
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

const parts=Object.keys(layout.tiles)
const samples={}
const scelta=rivedi && JSON.parse(readFileSync(rivedi))
if (rivedi && (scelta?.foto!==photo.id || scelta.sha256!==photo.sha256 || !scelta.maschere))
  throw Error('La selezione deve riferirsi alla foto originale della torre')
for (const part of parts) {
  const {mean,masks}=manuali[part]
  const count=layout.tiles[part].count
  if (proponi) {
    const escludi=parts.filter(p=>p!==part).flatMap(p=>samples[p]?.masks??[manuali[p].masks[0]])
    samples[part]={mean,masks:cercaCampioni(pixels,masks[0],count,{escludi})}
  } else {
    if (!rivedi && masks.length!==count) throw Error('Numero di maschere errato per '+part)
    samples[part]={mean,masks:rivedi?scelta.maschere[part]:masks}
  }
}

const atlas=tavola(pixels,samples,layout).toBuffer('image/webp',95)
if (!proponi && !rivedi) {
  writeFileSync('public/data/kennedy.webp',atlas)
} else {
  const dir='.cache/materiali/kennedy/'+(proponi?'proposta':'rivista')
  mkdirSync(dir,{recursive:true})
  const maschere=Object.fromEntries(parts.map(p=>[p,samples[p].masks]))
  const scheda=JSON.stringify({foto:photo.id,sha256:photo.sha256,maschere})
  const pagina=readFileSync(new URL('./materiali/rivedi.html',import.meta.url),'utf8')
  writeFileSync(dir+'/maschere.json',scheda+'\n')
  writeFileSync(dir+'/rivedi.html',pagina.replace('/*SCHEDA*/',scheda))
  writeFileSync(dir+'/foto.jpg',crop.toBuffer('image/jpeg',96))
  writeFileSync(dir+'/kennedy.webp',atlas)
  for (const p of parts) console.log(p,maschere[p].length+'/'+layout.tiles[p].count,'ritagli distinti')
  console.log('Apri '+dir+'/rivedi.html')
}
