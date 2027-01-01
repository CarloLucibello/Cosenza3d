// The raster of the classes of the ground as bytes, for the scripts that build the city: see src/classi.ts for the layout.
import { readFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { classGrid } from '../src/classi.ts'

export async function readClasses(name='suolo',{columns,rows}=classGrid) {
  const image=await loadImage(readFileSync(new URL('../public/data/'+name+'.webp',import.meta.url)))
  if (image.width!==columns || image.height!==rows) throw new Error('Griglia del suolo non valida · '+name)
  const canvas=createCanvas(columns,rows), g=canvas.getContext('2d')
  g.drawImage(image,0,0)
  const {data}=g.getImageData(0,0,columns,rows)
  const classes=new Uint8Array(columns*rows)
  for (let i=0;i<classes.length;i++) classes[i]=data[4*i]
  return classes
}
