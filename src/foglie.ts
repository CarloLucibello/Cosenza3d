import * as THREE from 'three'

/** The 4 x 4 tiles of public/data/branches.webp, painted by scripts/alberi-atlante.mjs. */
export const tiles = {
  lime:[0,1], plane:[2,3], holm:[4,5], olive:[6,7], pine:[8,9], cypress:[10,11], laurel:[12], poplar:[13], willow:[14], reed:[15]
} as const
const COLUMNS=4

/** Texture coordinates of a tile, with a margin that keeps the filtering inside it. */
export function tileRect(tile:number,margin=.012):[number,number,number,number] {
  const col=tile%COLUMNS, row=Math.floor(tile/COLUMNS), size=1/COLUMNS
  // Row 0 is the top of the picture, where v is largest.
  return [(col+margin)*size,1-(row+1-margin)*size,(col+1-margin)*size,1-(row+margin)*size]
}

const SOLID=128

/** Fills the colour of the texels that are mostly transparent from the nearest solid ones, so that filtering does not darken the edges. */
function bleed(data:Uint8ClampedArray,width:number,height:number) {
  let known=new Uint8Array(width*height)
  for (let i=0;i<known.length;i++) known[i]=data[i*4+3]>=SOLID?1:0
  for (let pass=0;pass<5;pass++) {
    const next=known.slice(), copy=data.slice()
    for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
      const i=y*width+x
      if (known[i]) continue
      let r=0, g=0, b=0, n=0
      for (let dy=-1;dy<=1;dy++) {
        const yy=y+dy
        if (yy<0 || yy>=height) continue
        for (let dx=-1;dx<=1;dx++) {
          const xx=x+dx
          if (xx<0 || xx>=width) continue
          const j=yy*width+xx
          if (known[j]) { r+=copy[j*4]; g+=copy[j*4+1]; b+=copy[j*4+2]; n++ }
        }
      }
      if (n) { data[i*4]=r/n; data[i*4+1]=g/n; data[i*4+2]=b/n; next[i]=1 }
    }
    known=next
  }
}

/** The share of texels of a tile that pass the alpha test once their alpha is multiplied by `gain`. */
function covered(alpha:Uint8Array,gain:number) {
  const limit=SOLID/gain
  let n=0
  for (let i=0;i<alpha.length;i++) if (alpha[i]>=limit) n++
  return n/alpha.length
}

/**
 * The mipmaps of an alpha-tested atlas. Plain averaging thins the leaves with the distance: here the colours are weighted by the alpha, and
 * the alpha of every tile is raised at each level until as many texels pass the test as at the first level.
 */
export function mipmaps(data:Uint8ClampedArray,width:number,height:number):THREE.CompressedTextureMipmap[] {
  const levels:THREE.CompressedTextureMipmap[]=[{data:new Uint8Array(data.buffer.slice(0)),width,height}]
  const side=width/COLUMNS, base:number[]=[]
  for (let t=0;t<COLUMNS*COLUMNS;t++) {
    const alpha=new Uint8Array(side*side)
    for (let y=0;y<side;y++) for (let x=0;x<side;x++) alpha[y*side+x]=data[(((Math.floor(t/COLUMNS)*side+y)*width)+t%COLUMNS*side+x)*4+3]
    base.push(covered(alpha,1))
  }
  for (let w=width,h=height,l=1;w>1 || h>1;l++) {
    const prev=levels[l-1], nw=Math.max(1,w>>1), nh=Math.max(1,h>>1), out=new Uint8Array(nw*nh*4)
    for (let y=0;y<nh;y++) for (let x=0;x<nw;x++) {
      let r=0, g=0, b=0, a=0
      for (let k=0;k<4;k++) {
        const sx=Math.min(w-1,x*2+(k&1)), sy=Math.min(h-1,y*2+(k>>1)), i=(sy*w+sx)*4, al=prev.data[i+3]
        r+=prev.data[i]*al; g+=prev.data[i+1]*al; b+=prev.data[i+2]*al; a+=al
      }
      const o=(y*nw+x)*4
      if (a>0) { out[o]=r/a; out[o+1]=g/a; out[o+2]=b/a }
      out[o+3]=a/4
    }
    // Tiles are square: at the last levels one texel stands for several of them.
    const tileSide=nw/COLUMNS
    if (tileSide>=1) {
      for (let t=0;t<COLUMNS*COLUMNS;t++) {
        const x0=t%COLUMNS*tileSide, y0=Math.floor(t/COLUMNS)*tileSide, alpha=new Uint8Array(tileSide*tileSide)
        for (let y=0;y<tileSide;y++) for (let x=0;x<tileSide;x++) alpha[y*tileSide+x]=out[((y0+y)*nw+x0+x)*4+3]
        let lo=.25, hi=8
        for (let i=0;i<14;i++) {
          const mid=(lo+hi)/2
          if (covered(alpha,mid)<base[t]) lo=mid; else hi=mid
        }
        for (let y=0;y<tileSide;y++) for (let x=0;x<tileSide;x++) {
          const o=((y0+y)*nw+x0+x)*4+3
          out[o]=Math.min(255,out[o]*hi)
        }
      }
    }
    levels.push({data:out,width:nw,height:nh})
    w=nw; h=nh
  }
  return levels
}

/** The atlas of the leaves, as a texture whose alpha keeps the coverage at every distance. `halve` loads half the side, for phones. */
export async function foliage(url:string,manager:THREE.LoadingManager,halve=false) {
  manager.itemStart(url)
  try {
    const response=await fetch(url)
    if (!response.ok) throw new Error('Dati mancanti · '+url)
    const bitmap=await createImageBitmap(await response.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none',
      ...halve?{resizeWidth:512,resizeHeight:512,resizeQuality:'high'}:{}})
    const canvas=document.createElement('canvas')
    canvas.width=bitmap.width; canvas.height=bitmap.height
    const g=canvas.getContext('2d',{willReadFrequently:true})!
    g.drawImage(bitmap,0,0)
    bitmap.close()
    const {data,width,height}=g.getImageData(0,0,canvas.width,canvas.height)
    bleed(data,width,height)
    // Rows run upwards, like the texture coordinates.
    const flipped=new Uint8ClampedArray(data.length)
    for (let y=0;y<height;y++) flipped.set(data.subarray(y*width*4,(y+1)*width*4),(height-1-y)*width*4)
    const levels=mipmaps(flipped,width,height)
    const texture=new THREE.DataTexture(levels[0].data,width,height,THREE.RGBAFormat)
    texture.mipmaps=levels
    texture.generateMipmaps=false
    texture.minFilter=THREE.LinearMipmapLinearFilter
    texture.magFilter=THREE.LinearFilter
    texture.anisotropy=4
    texture.flipY=false
    texture.needsUpdate=true
    return texture
  } finally {
    manager.itemEnd(url)
  }
}
