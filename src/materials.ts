import * as THREE from 'three'
import { random } from './geo.ts'

const maps=new Map<string,THREE.CanvasTexture>()

export function surface(style:'roof'|'stone'|'plaster'|'modern') {
  if (typeof document==='undefined') return null
  if (maps.has(style)) return maps.get(style)!
  const rand=random(84744)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=style==='plaster'?1024:512
  const g=canvas.getContext('2d')!
  const rect=(color:string,x:number,y:number,w:number,h:number)=>{
    g.fillStyle=color
    g.fillRect(x,y,w,h)
  }
  rect('#faf9f7',0,0,canvas.width,canvas.height)
  if (style==='stone') {
    rect('#bcb7b1',0,0,512,512)
    for (let row=0;row<20;row++) {
      const y=row*25.6
      for(let x=-rand()*40;x<512;) {
        const w=30+rand()*53
        const l=Math.round(204+rand()*50)
        rect('rgb('+l+','+(l-3)+','+(l-6)+')',x+.6,y+.7,w-1.2,24.3)
        rect('#ffffff65',x+1,y+1,w-2,1.3)
        x+=w
      }
    }
  } else if (style==='roof') {
    for(let row=0;row<12;row++) for(let col=0;col<20;col++) {
      const x=col*25.6, y=row*512/12
      const tile=g.createLinearGradient(x,0,x+25.6,0)
      tile.addColorStop(0,'#b99987')
      tile.addColorStop(.4,'#e1cec1')
      tile.addColorStop(.6,'#fff9e9')
      tile.addColorStop(.94,'#d7c1af')
      tile.addColorStop(1,'#a89284')
      g.fillStyle=tile
      g.fillRect(x,y,26,43)
      rect('rgba(84,46,22,'+rand()*.16+')',x,y,26,43)
      rect('#fff5c872',x+3,y+1,19,1.5)
      rect('#7842257a',x+2,y+41,23,2)
    }
  } else {
    const modern=style==='modern'
    const size=canvas.width/8
    for(let row=0;row<8;row++) for(let col=0;col<8;col++) {
      g.save()
      g.translate(col*size,row*size)
      g.scale(size/128,size/128)
      const w=modern?58:42, x=64-w/2
      const blind=rand()<.22, top=modern?28:27+row%2*4, h=modern?63:68
      const tint=['#4a624f','#486860','#746252','#56544a','#576c59'][Math.floor(rand()*5)]
      if (row%3===0) {
        rect('#a79a9170',0,6,128,4)
        rect('#ffffff',0,0,128,5)
      }
      if (!modern && rand()<.06) {g.restore();continue}
      rect('#7b695b6b',x-4,top-5,w+10,h+12)
      rect('#fffcf2',x-5,top-6,w+10,h+10)
      rect('#322e2b',x,top,w,h)
      rect(blind?tint:rand()<.5?'#646e75':'#43515b',x+3,top+5,w-6,h-8)
      rect('#2b292a71',x,top,w,6)
      if (!blind) {
        rect('#cdc1ac',63,top+4,2,h-6)
        rect('#c1bbad',x+2,top+24,w-4,2)
        rect('#d5e0e62e',x+5,top+6,w/2-9,15)
      }
      if (!modern && !blind && rand()<.83) for (const a of [x-20,x+w+3]) {
        rect('#53443b66',a+2,top+3,17,h)
        rect(tint,a,top,17,h)
        for(let i=3;i<h-1;i+=5) rect('#282c2d80',a+2,top+i,13,1.3)
      }
      if (blind) for(let i=5;i<h;i+=6) rect('#2e3332',x+2,top+i,w-4,1.4)
      rect('#86797088',x-7,top+h+4,w+14,6)
      rect('#fff9ec',x-6,top+h,w+12,5)
      if (modern && row%2===0) {
        rect('#82878b',9,79,110,24)
        rect('#edecea',7,102,114,9)
      }
      g.restore()
    }
  }
  const pixels=g.getImageData(0,0,canvas.width,canvas.height)
  const data=pixels.data
  for(let i=0;i<data.length;i+=4) {
    const offset=(rand()-.5)*(style==='stone'?39:19)
    for(let j=0;j<3;j++) data[i+j]+=offset
  }
  g.putImageData(pixels,0,0)
  const texture=new THREE.CanvasTexture(canvas)
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping
  texture.colorSpace=THREE.SRGBColorSpace
  texture.anisotropy=4
  maps.set(style,texture)
  return texture
}

export function projectSurface(geometry: THREE.BufferGeometry, repeat:number) {
  const pos=geometry.getAttribute('position'), norm=geometry.getAttribute('normal')
  const uv=new Float32Array(pos.count*2)
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i)
    const flat=Math.abs(norm.getY(i))>.65
    uv[i*2]=(flat || Math.abs(norm.getX(i))<.7 ? x:z)/repeat
    uv[i*2+1]=(flat?z:y)/repeat
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2))
}
