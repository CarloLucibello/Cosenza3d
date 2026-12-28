// The raster of the classes of the ground as bytes, for the scripts that build the city: see src/classi.ts for the layout.
import { readFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { classGrid } from '../src/classi.ts'

export async function readClasses() {
  const image=await loadImage(readFileSync(new URL('../public/data/suolo.webp',import.meta.url)))
  const {columns,rows}=classGrid
  if (image.width!==columns || image.height!==rows) throw new Error('suolo.webp non ha le dimensioni di classGrid')
  const canvas=createCanvas(columns,rows), g=canvas.getContext('2d')
  g.drawImage(image,0,0)
  const {data}=g.getImageData(0,0,columns,rows)
  return Uint8Array.from({length:columns*rows},(_,i)=>data[4*i])
}
