/** A picture with the numbers of its file: no colour profile, and transparent texels keep their colour. */
export async function picture(url:string,options:ImageBitmapOptions={}) {
  const response=await fetch(url)
  if (!response.ok) throw new Error('Dati mancanti · '+url)
  return createImageBitmap(await response.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none',...options})
}

/** A canvas to read a picture from, in the page or in a worker. */
export function easel(width:number,height:number) {
  const canvas=typeof document==='undefined'?new OffscreenCanvas(width,height):Object.assign(document.createElement('canvas'),{width,height})
  return canvas.getContext('2d',{willReadFrequently:true}) as CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D
}
