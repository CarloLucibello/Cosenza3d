import { random } from '../geo.ts'

export type Stone = 'rubble'|'ashlar'|'banded'|'cobble'
const size=512

// Seamless masonry canvases drawn here, so the castle does not depend on the shared textures.
export function paintStone(kind:Stone):HTMLCanvasElement|null {
  if (typeof document==='undefined') return null
  const rand=random({rubble:4177,ashlar:9013,banded:2207,cobble:6151}[kind])
  const pick=<T>(list:T[])=>list[Math.floor(rand()*list.length)]
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const g=canvas.getContext('2d')!
  const wrapped=(x:number,y:number,w:number,h:number,draw:(dx:number,dy:number)=>void)=>{
    for (const dx of [-size,0,size]) for (const dy of [-size,0,size])
      if (x+dx<size && x+dx+w>0 && y+dy<size && y+dy+h>0) draw(dx,dy)
  }
  const poly=(x:number,y:number,w:number,h:number,jitter:number,color:string,light=.3,dark=.35)=>{
    const j=()=>(rand()-.5)*jitter
    const p=[[x+j(),y+j()],[x+w/2+j(),y+j()*.5],[x+w+j(),y+j()],[x+w+j()*.5,y+h/2+j()],[x+w+j(),y+h+j()],[x+w/2+j(),y+h+j()*.5],[x+j(),y+h+j()],[x+j()*.5,y+h/2+j()]]
    wrapped(x-2,y-2,w+4,h+4,(dx,dy)=>{
      g.beginPath()
      p.forEach(([a,b],i)=>i?g.lineTo(a+dx,b+dy):g.moveTo(a+dx,b+dy))
      g.closePath()
      g.fillStyle=color
      g.fill()
      g.strokeStyle='rgba(255,247,225,'+light+')'
      g.lineWidth=1.4
      g.beginPath(); g.moveTo(p[0][0]+dx,p[0][1]+dy+.8); g.lineTo(p[2][0]+dx,p[2][1]+dy+.8); g.stroke()
      g.strokeStyle='rgba(28,22,16,'+dark+')'
      g.beginPath(); g.moveTo(p[6][0]+dx,p[6][1]+dy-.8); g.lineTo(p[4][0]+dx,p[4][1]+dy-.8); g.stroke()
    })
  }
  const tone=(hex:string,k:number)=>{
    const n=parseInt(hex.slice(1),16)
    const c=[n>>16,n>>8&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*k))))
    return 'rgb('+c.join(',')+')'
  }
  const stones=['#d9d2c3','#ccc5b5','#dfd9ca','#c0baab','#d3ccbc','#e3ddcf','#b6b1a3','#cac0ab','#d6cdb9','#c1b9a8']
  const courses=(y0:number,y1:number,h0:number,h1:number,mortar:string)=>{
    let y=y0
    while (y<y1-4) {
      const h=Math.min(y1-y,h0+rand()*(h1-h0))
      for (let x=-rand()*50;x<size;) {
        const w=16+rand()*38
        const color=rand()<.015?'#a8795f':rand()<.06?'#9c998f':pick(stones)
        poly(x+1,y+1+(rand()-.5)*3,w-2.2,h-2.2+(rand()-.5)*3,3.2,tone(color,.93+rand()*.14),.2,.3)
        x+=w
      }
      y+=h
    }
    void mortar
  }
  g.fillStyle='#9b9383'
  g.fillRect(0,0,size,size)
  if (kind==='rubble') courses(0,size+8,15,30,'')
  else if (kind==='banded') {
    const period=128
    for (let b=0;b<size/period;b++) {
      const y=b*period
      courses(y,y+84,18,30,'')
      g.fillStyle='#cfc2a8'
      g.fillRect(0,y+84,size,44)
      for (let r=0;r<4;r++) for (let x=-rand()*30;x<size;x+=32+rand()*5) {
        const w=29+rand()*4
        poly(x,y+85.5+r*11,w,9,1.6,tone(pick(['#a8644a','#9a5a42','#b0705a','#8f5440','#b57a62']),.88+rand()*.22),.18,.3)
      }
    }
    for (let i=0;i<30;i++) {
      const x=rand()*size, y=rand()*size, r=14+rand()*34
      g.fillStyle='rgba(222,212,190,'+(.12+rand()*.16)+')'
      g.beginPath(); g.ellipse(x,y,r,r*.7,rand()*3,0,7); g.fill()
    }
  } else if (kind==='ashlar') {
    const h=size/10
    for (let row=0;row<10;row++) {
      for (let x=-rand()*90;x<size;) {
        const w=78+rand()*70
        const color=pick(['#e0d6bf','#d8cdb4','#e4dbc6','#cfc3a8','#dcd1ba','#d3c8af','#ddd3bd'])
        poly(x+1.2,row*h+1.2,w-2.4,h-2.4,1.3,tone(color,.93+rand()*.12),.38,.3)
        for (let k=0;k<14;k++) {
          g.fillStyle='rgba(90,70,45,'+rand()*.12+')'
          g.fillRect(x+rand()*w,row*h+rand()*h,1+rand()*2,1+rand()*2)
        }
        x+=w
      }
    }
  } else {
    g.fillStyle='#8a8272'
    g.fillRect(0,0,size,size)
    const cell=27
    for (let r=0;r<size/cell+1;r++) for (let c=0;c<size/cell+1;c++) {
      const x=(c+(r%2)*.5)*cell+(rand()-.5)*6, y=r*cell+(rand()-.5)*6
      const rx=10+rand()*4, ry=8+rand()*4, a=rand()*3
      const color=tone(pick(['#bcb5a6','#aaa294','#cdc5b4','#968f82','#c3b9a5','#a39b8b','#d3cab8']),.9+rand()*.2)
      wrapped(x-rx,y-rx,2*rx,2*rx,(dx,dy)=>{
        g.fillStyle=color
        g.beginPath(); g.ellipse(x+dx,y+dy,rx,ry,a,0,7); g.fill()
        g.strokeStyle='rgba(255,248,230,.22)'
        g.lineWidth=1.3
        g.beginPath(); g.ellipse(x+dx,y+dy-.8,rx-1.2,ry-1.2,a,3.4,5.6); g.stroke()
      })
    }
  }
  if (kind!=='cobble') {
    const wet=(x:number,w:number,len:number,alpha:number)=>wrapped(x,0,w,size,(dx,dy)=>{
      const y=rand()*size
      const fade=g.createLinearGradient(0,y+dy,0,y+dy+len)
      fade.addColorStop(0,'rgba(48,38,28,0)')
      fade.addColorStop(.25,'rgba(48,38,28,'+alpha+')')
      fade.addColorStop(1,'rgba(48,38,28,0)')
      g.fillStyle=fade
      g.fillRect(x+dx,y+dy,w,len)
    })
    for (let i=0;i<34;i++) wet(rand()*size,2+rand()*9,60+rand()*180,.07+rand()*.12)
    for (let i=0;i<16;i++) {
      const x=rand()*size, y=rand()*size, r=10+rand()*30
      g.fillStyle=rand()<.5?'rgba(110,118,84,.07)':'rgba(236,228,206,.08)'
      g.beginPath(); g.ellipse(x,y,r,r*.7,rand()*3,0,7); g.fill()
    }
  }
  const pixels=g.getImageData(0,0,size,size), data=pixels.data
  for (let i=0;i<data.length;i+=4) {
    const offset=(rand()-.5)*14
    for (let j=0;j<3;j++) data[i+j]+=offset
  }
  g.putImageData(pixels,0,0)
  return canvas
}
