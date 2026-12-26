import * as THREE from 'three'
import { random } from './geo.ts'

const maps=new Map<string,THREE.CanvasTexture>()

// Cells of the plaster atlas with a full-height window, where balconies belong.
export const frenchWindow=(col:number,row:number)=>(col*5+row*3)%8<3

const spots=`
  varying vec3 vSpot;
  float speck(vec2 p) {
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float patches(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(speck(i),speck(i+vec2(1.,0.)),f.x),mix(speck(i+vec2(0.,1.)),speck(i+1.),f.x),f.y);
  }
`
const ageing={
  tiles:`
    float worn=patches(vSpot.xz*.21)*.6+patches(vSpot.xz*.83)*.4;
    diffuseColor.rgb*=mix(.86,1.2,worn);
    diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.33))*vec3(1.12,1.02,.84),.45*smoothstep(.5,.85,patches(vSpot.xz*.37+40.)));
    #ifdef USE_MAP
      vec2 grid=vMapUv*vec2(20.,12.);
      float near=1.-smoothstep(.3,1.1,max(fwidth(grid.x),fwidth(grid.y)));
      float tone=speck(floor(grid))-.5;
      diffuseColor.rgb*=1.+near*tone*vec3(.36,.46,.52)+near*vec3(.0,-.01,-.02);
    #endif`,
  plaster:`
    float along=vSpot.x*.8+vSpot.z*.62;
    float worn=patches(vec2(along*.85,vSpot.y*.2))*.5+patches(vec2(along*.24,vSpot.y*.31)+17.)*.5;
    diffuseColor.rgb*=mix(vec3(.84,.82,.79),vec3(1.16,1.15,1.13),worn);
    #ifndef USE_MAP
      float grain=patches(vec2(along*2.6,vSpot.y*3.1))*.6+patches(vec2(along*7.3,vSpot.y*8.7))*.4;
      diffuseColor.rgb*=mix(.9,1.09,grain);
      float bare=smoothstep(.6,.72,patches(vec2(along*.31,vSpot.y*.43)+61.)*.75+grain*.25);
      vec2 course=vec2(along*1.7+floor(vSpot.y*3.4)*.5,vSpot.y*3.4), joint=abs(fract(course)-.5);
      float block=mix(.8,1.02,speck(floor(course)))*(1.-.16*smoothstep(.4,.48,max(joint.x,joint.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.93,.86,.77)*block,bare*(1.-smoothstep(.25,.8,fwidth(course.y))));
    #endif`,
}

// Stains and faded areas in world space, so repeated textures do not look tiled.
export function weather<T extends THREE.Material>(material:T,kind:keyof typeof ageing) {
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vSpot;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vSpot=(modelMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader=spots+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+ageing[kind])
  }
  material.customProgramCacheKey=()=>'weather-'+kind
  return material
}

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
    const w=512/20, h=512/12
    rect('#a08d7f',0,0,512,512)
    for(let row=0;row<12;row++) for(let col=0;col<20;col++) {
      const x=col*w, y=row*h+rand()*2.4
      const [r,k,b]=[[240,214,192],[252,236,216],[228,198,176],[222,206,190],[230,188,164],[246,224,202]][Math.floor(rand()*6)]
      const l=.9+rand()*.18, shade=(m:number)=>'rgb('+[r,k,b].map(v=>Math.round(v*l*m)).join(',')+')'
      const tile=g.createLinearGradient(x,0,x+w,0)
      tile.addColorStop(0,shade(.72))
      tile.addColorStop(.22,shade(.92))
      tile.addColorStop(.5,shade(1.06))
      tile.addColorStop(.76,shade(.95))
      tile.addColorStop(1,shade(.68))
      g.fillStyle=tile
      g.fillRect(x,y,w+.5,h+1)
      rect('rgba(255,246,226,.38)',x+w*.3,y+1,w*.42,1.6)
      rect('rgba(84,60,46,.42)',x+1,y+h-3,w-1.5,2.6)
      if (rand()<.12) rect('rgba(96,92,74,.35)',x+2,y+rand()*h*.6,w*.7,h*.3)
    }
  } else {
    const modern=style==='modern'
    const size=canvas.width/8
    for(let row=0;row<8;row++) for(let col=0;col<8;col++) {
      g.save()
      g.translate(col*size,row*size)
      g.scale(size/128,size/128)
      const french=!modern && frenchWindow(col,row)
      const w=modern?58:38+rand()*6, x=64-w/2
      const blind=rand()<(modern?.22:.3), top=modern?28:30, h=modern?63:french?86:58+rand()*6
      const tint=(modern?['#4a624f','#486860','#746252','#56544a','#576c59']:['#5d5f4c','#6b5644','#7a6652','#5a5148','#6f6a58','#4f5b50'])[Math.floor(rand()*(modern?5:6))]
      if (!modern) {
        for (let i=0;i<3;i++) {
          const stain=g.createLinearGradient(0,20,0,128)
          stain.addColorStop(0,'rgba(92,80,64,'+(.05+rand()*.12)+')')
          stain.addColorStop(1,'rgba(92,80,64,0)')
          g.fillStyle=stain
          g.fillRect(rand()*116,top+h*rand(),4+rand()*16,128)
        }
        if (row%4===1) {
          rect('#8a7d6c55',0,5,128,3)
          rect('#ffffff66',0,0,128,5)
        }
        if ((col*3+row*5)%13===0) {g.restore();continue}
      } else if (row%3===0) {
        rect('#a79a9170',0,6,128,4)
        rect('#ffffff',0,0,128,5)
      }
      rect('#7b695b6b',x-4,top-5,w+10,h+12)
      rect(modern?'#fffcf2':rand()<.6?'#efe8da':'#cfc4b2',x-5,top-6,w+10,h+10)
      rect('#322e2b',x,top,w,h)
      rect(blind?tint:rand()<.5?'#646e75':'#43515b',x+3,top+5,w-6,h-8)
      rect('#2b292a71',x,top,w,6)
      if (!blind) {
        rect('#cdc1ac',63,top+4,2,h-6)
        rect('#c1bbad',x+2,top+24,w-4,2)
        rect('#d5e0e62e',x+5,top+6,w/2-9,15)
      }
      if (!modern && !blind && rand()<.4) for (const a of [x-20,x+w+3]) {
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
