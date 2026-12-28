import { createCanvas } from '@napi-rs/canvas'

const lerp=(a,b,t)=>a+(b-a)*t
const clamp=(x,n)=>Math.max(0,Math.min(x,n-1))

function rettifica(foto,mask,mean,atlas,destinazione,padding) {
  const pixels=foto.data
  const {x,y,width,height}=destinazione, w=width-2*padding, h=height-2*padding
  const [left,right,tl,bl,tr,br]=mask
  const values=new Float32Array(w*h)
  for (let k=0;k<3;k++) {
    // Fit a plane to the low-frequency light in each channel. Keep the joints, marks and local discolouration.
    let sum=0, dx=0, dy=0
    for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
      const u=(i+.5)/w, v=(j+.5)/h
      const sx=lerp(left,right,u), sy=lerp(lerp(tl,tr,u),lerp(bl,br,u),v)
      const p=4*(Math.floor(sy)*foto.width+Math.floor(sx))+k
      const row=q=>lerp(pixels[q],pixels[q+4],sx%1)
      const a=values[j*w+i]=lerp(row(p),row(p+4*foto.width),sy%1)
      sum+=a
      dx+=a*(u-.5)
      dy+=a*(v-.5)
    }
    dx*=12/(1-1/w**2)
    dy*=12/(1-1/h**2)
    for (let j=0;j<height;j++) for (let i=0;i<width;i++) {
      const u=clamp(i-padding,w), v=clamp(j-padding,h)
      const light=(sum+dx*((u+.5)/w-.5)+dy*((v+.5)/h-.5))/(w*h)
      const p=4*((y+j)*atlas.width+x+i)
      atlas.data[p+k]=light>0 ? mean[k]*values[v*w+u]/light : mean[k]
      atlas.data[p+3]=255
    }
  }
}

export function tavola(foto,maschere,{atlasWidth,atlasHeight,padding,tile,tiles}) {
  const canvas=createCanvas(atlasWidth,atlasHeight), g=canvas.getContext('2d')
  const atlas=g.createImageData(atlasWidth,atlasHeight)
  for (const [part,{count}] of Object.entries(tiles)) {
    const {mean,masks}=maschere[part]??{}
    if (!Array.isArray(masks) || !masks.length || masks.length>count)
      throw Error('Numero di maschere errato per '+part)
    if (!Array.isArray(mean) || mean.length!==3 || !mean.every(x=>Number.isFinite(x) && x>=0 && x<=255))
      throw Error('Colore medio non valido per '+part)
    for (let i=0;i<count;i++) {
      const mask=masks[i%masks.length]
      if (!Array.isArray(mask) || mask.length!==6 || !mask.every(Number.isFinite))
        throw Error('Maschera non valida per '+part)
      const [l,r,tl,bl,tr,br]=mask
      if (l<0 || l>=r || r>foto.width-1 || Math.min(tl,tr)<0 || tl>=bl || tr>=br || Math.max(bl,br)>foto.height-1)
        throw Error('Maschera fuori immagine o invertita per '+part)
      rettifica(foto,mask,mean,atlas,tile(part,i),padding)
    }
  }
  g.putImageData(atlas,0,0)
  return canvas
}
