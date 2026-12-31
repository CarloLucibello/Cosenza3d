import * as THREE from 'three'
import { random, type Point } from '../geo.ts'
import { freeAfterUpload, onPhone } from '../telefono.ts'

/**
 * Shop windows and signs of the Corso on one picture: 24 windows of 256 x 256 px, then 16 signs of 512 x 64. Forms, tints and light from the
 * photographs of 8 March 2026; goods and names are invented. Reflections of street and sky are painted, never the sun.
 */
const W=2048, H=1024, cell=256, rows=3, signRow=64
export const WINDOWS=24, SIGNS=16, LETTERS=6
/** Windows that suit each sign, so that a café shows no coats. */
export const STOCK=[[0,7,4],[5,6],[14,2],[8,23],[9,22],[1,4,20],[11],[10,15],[16,19],[6,19],[7,3],[15,2],[16,3],[0,21],[5,20],[17,23]]
type G=CanvasRenderingContext2D
type Rect=[number,number,number,number]

/** Texture coordinates of a window or sign: [left, bottom, right, top]. */
export function region(kind:'window'|'sign',index:number):Rect {
  const [x,y,w,h]:Rect=kind==='window'?[index%8*cell,Math.floor(index/8)*cell,cell,cell]:[index%4*512,rows*cell+Math.floor(index/4)*signRow,512,signRow], m=kind==='window'?3:4
  return [(x+m)/W,1-(y+h-m)/H,(x+w-m)/W,1-(y+m)/H]
}
export const corners=([l,b,r,t]:Rect,from=0,to=1):Point[]=>[[l+(r-l)*from,b],[l+(r-l)*to,b],[l+(r-l)*to,t],[l+(r-l)*from,t]]

const shades={
  cloth:['#26272e','#5f5b61','#c9c2b4','#7d2f35','#36455d','#b49a76','#8f8b88','#ded7c9'], warm:['#c9803d','#8b3f2c','#e2cfa4','#5d3a28','#d9a45c'],
  books:['#a8332c','#2f5b7c','#d8b14a','#3d6b4a','#e3dccb','#6c4a7a','#c86a35','#28303c'], pale:['#e9e4da','#d6c7b1','#c7b7c0','#b7c6c4','#f4f1ea'], bottles:['#c9a04a','#7f9c98','#d9cdb8','#8a5a7a','#e5e2da']
}
type Kind='moda'|'manichini'|'scarpe'|'saldi'|'profumi'|'bar'|'gioielli'|'libri'|'banca'|'sfitto'|'ottica'|'riflesso'|'porta'|'fiori'|'griglia'|'manifesti'
type Shop={ kind:Kind, back:[string,string], goods?:string[], frame:string, bars:number[], transom?:number, glare:number }
const SHOPS:Shop[]=[
  { kind:'manichini', back:['#e8ece8','#b9bdb6'], goods:shades.cloth, frame:'#2b2d30', bars:[], glare:.5 }, { kind:'moda', back:['#dfe5df','#a9ada4'], goods:shades.cloth, frame:'#33353a', bars:[.5], glare:.6 },
  { kind:'riflesso', back:['#5c6c74','#2b3236'], frame:'#8b8d8c', bars:[.36,.68], glare:1 }, { kind:'porta', back:['#cdd6d2','#7f8683'], goods:shades.cloth, frame:'#b9bab6', bars:[], transom:.2, glare:.7 },
  { kind:'saldi', back:['#aebab6','#6b7571'], goods:shades.cloth, frame:'#4a4b4d', bars:[], glare:.8 }, { kind:'scarpe', back:['#ebe3d3','#c0ae90'], goods:shades.warm, frame:'#6b4c36', bars:[.5], glare:.4 },
  { kind:'riflesso', back:['#7f949b','#3c484c'], frame:'#3a3d40', bars:[.5], transom:.22, glare:1.1 }, { kind:'manichini', back:['#f0e6da','#cbb7a2'], goods:shades.pale, frame:'#e4e1da', bars:[], glare:.4 },
  { kind:'profumi', back:['#f1f0ea','#cfd3ce'], goods:shades.bottles, frame:'#d9d7cf', bars:[.33,.66], glare:.5 }, { kind:'bar', back:['#7a5232','#3d291b'], goods:shades.bottles, frame:'#4b3425', bars:[.5], transom:.2, glare:.6 },
  { kind:'gioielli', back:['#4b2f38','#241a20'], goods:['#e6c36a','#ece8dc','#c9a04a'], frame:'#b08d4a', bars:[], glare:.6 }, { kind:'libri', back:['#d9c9a5','#8d7650'], goods:shades.books, frame:'#2f3a35', bars:[.5], transom:.18, glare:.5 },
  { kind:'banca', back:['#77898f','#39464b'], frame:'#a5a8a8', bars:[.5], glare:.9 }, { kind:'sfitto', back:['#b9b3a4','#8f887a'], frame:'#8d8b84', bars:[.5], glare:.7 },
  { kind:'ottica', back:['#eef3f3','#b8c8c9'], goods:['#2b2d33','#7d4a36','#35506b','#8c8f92'], frame:'#3b4a55', bars:[], glare:.5 }, { kind:'riflesso', back:['#46525a','#20272b'], frame:'#1f2326', bars:[.33,.66], glare:.9 },
  { kind:'moda', back:['#f1e4e2','#c9a4a3'], goods:['#d98a98','#f1e9e4','#7a3042','#2b2c33','#c9a08f'], frame:'#e9e5de', bars:[.62], glare:.4 }, { kind:'fiori', back:['#b7c4a5','#5b6b4a'], goods:['#c84a5a','#e3c14d','#f1ede3','#b65fa0','#e07b3a'], frame:'#35452f', bars:[], glare:.5 },
  { kind:'griglia', back:['#8f8a80','#4f4b45'], goods:shades.cloth, frame:'#5d5f60', bars:[], glare:.4 }, { kind:'manifesti', back:['#d5d9d6','#8f9794'], frame:'#7a7d7f', bars:[.5], glare:.6 },
  { kind:'porta', back:['#8f9a9b','#434b4d'], goods:shades.cloth, frame:'#2a2c2f', bars:[], transom:.24, glare:.9 }, { kind:'manichini', back:['#8c8f94','#4a4c52'], goods:shades.cloth, frame:'#202226', bars:[], glare:.8 },
  { kind:'bar', back:['#c79a62','#7a5532'], goods:shades.warm, frame:'#e2ddd0', bars:[.4], glare:.5 }, { kind:'profumi', back:['#d9e6e0','#9fb3ab'], goods:['#3f7a5c','#f1f0ea','#8fb9a4'], frame:'#ece9e1', bars:[.5], transom:.18, glare:.6 }
]
const SIGN:[text:string,ink:string,board:string|null,font:string][]=[
  ['LIVIA','#f2efe6','#232427','600 #px sans-serif'], ['Calzature Serena','#3b2a20','#dfd4bd','italic 600 #px serif'], ['OTTICA NOVA','#f5f5f1','#2f5674','700 #px sans-serif'], ['profumi e pelle','#4a3b30','#ece6d9','500 #px serif'],
  ['Caffè del Tiglio','#efd9a2','#4a2c1f','italic 700 #px serif'], ['TREND 21','#ffffff','#a3262c','800 #px sans-serif'], ['la libreria','#f3ead2','#2d4a3b','600 #px serif'], ['ARGENTI','#d9b667','#1f1d1f','500 #px serif'],
  ['bimbi','#ffffff','#5b9aa6','800 #px sans-serif'], ['TELEFONIA','#3a2f1c','#e3b24a','800 #px sans-serif'],
  ['MARÉA','#2a2b2d',null,'700 #px sans-serif'], ['Casa Bruna','#5a2b25',null,'italic 700 #px serif'], ['intimo','#6f6a62',null,'600 #px sans-serif'], ['ATELIER 9','#262322',null,'600 #px serif'], ['PELLETTERIE','#4b3a2a',null,'600 #px serif'], ['verde','#2f5a3f',null,'800 #px sans-serif']
]

function figure(g:G,x:number,top:number,h:number,colors:string[],r:()=>number) {
  const pick=()=>colors[Math.floor(r()*colors.length)], w=h*.26
  g.fillStyle='#d8cfc3'; g.beginPath(); g.ellipse(x,top+h*.07,h*.045,h*.065,0,0,7); g.fill(); g.fillRect(x-h*.015,top+h*.12,h*.03,h*.05)
  g.fillStyle=pick(); g.beginPath(); g.moveTo(x-w*.46,top+h*.17); g.lineTo(x+w*.46,top+h*.17); g.lineTo(x+w*.36,top+h*.52); g.lineTo(x-w*.36,top+h*.52); g.fill()
  for (const s of [-1,1]) g.fillRect(x+s*w*.5-w*.09,top+h*.18,w*.18,h*.33)
  g.fillStyle=pick()
  if (r()<.5) { g.beginPath(); g.moveTo(x-w*.34,top+h*.5); g.lineTo(x+w*.34,top+h*.5); g.lineTo(x+w*.52,top+h*.82); g.lineTo(x-w*.52,top+h*.82); g.fill() } else for (const s of [-1,1]) g.fillRect(x+s*w*.18-w*.14,top+h*.5,w*.28,h*.42)
  g.fillStyle='#6b665f'; g.fillRect(x-w*.4,top+h*.96,w*.8,h*.03)
}
function shelves(g:G,colors:string[],r:()=>number,from:number,n:number,step:number,draw:(x:number,y:number,w:number,color:string)=>void,size:number) {
  for (let i=0;i<n;i++) {
    const y=from+i*step
    for (let x=14;x<242;) { const w=size*(.7+r()*.6); if (r()<.86) draw(x,y,w,colors[Math.floor(r()*colors.length)]); x+=w+size*.25 }
    g.fillStyle='rgba(50,42,34,.5)'; g.fillRect(8,y,240,3)
  }
}
/** Old clothes rail with garments of different length. */
function rail(g:G,colors:string[],r:()=>number,y:number) {
  g.fillStyle='#6a665f'; g.fillRect(16,y,224,3)
  for (let x=20;x<226;x+=11+r()*9) { const h=62+r()*46, w=9+r()*5; g.fillStyle=colors[Math.floor(r()*colors.length)]; g.beginPath(); g.moveTo(x,y+2); g.lineTo(x+w,y+9); g.lineTo(x+w*.9,y+h); g.lineTo(x-w*.4,y+h); g.lineTo(x-w*.5,y+9); g.fill() }
}

export function paintShop(g:G,shop:Shop,seed:number) {
  const r=random(911+seed*37), { goods=[] }=shop, sky=g.createLinearGradient(0,0,0,256)
  sky.addColorStop(0,shop.back[0]); sky.addColorStop(1,shop.back[1]); g.fillStyle=sky; g.fillRect(0,0,256,256)
  // Floor and back corner of the shop.
  if (shop.kind!=='riflesso') { g.fillStyle='rgba(60,50,40,.22)'; g.beginPath(); g.moveTo(0,256); g.lineTo(38,206); g.lineTo(218,206); g.lineTo(256,256); g.fill(); g.fillStyle='rgba(40,34,30,.12)'; g.fillRect(0,0,38,206); g.fillRect(218,0,38,206) }
  switch (shop.kind) {
    case 'manichini': rail(g,goods,r,70); for (const x of r()<.5?[62,150,206]:[78,176]) figure(g,x,52+r()*14,182,goods,r); break
    case 'moda': rail(g,goods,r,48); rail(g,goods,r,142); shelves(g,goods,r,246,1,20,(x,y,w,c)=>{ g.fillStyle=c; g.fillRect(x,y-12,w,12) },24); break
    case 'scarpe': shelves(g,goods,r,86,5,38,(x,y,w,c)=>{ g.fillStyle=c; g.beginPath(); g.ellipse(x+w/2,y-5,w/2,6,0,Math.PI,0); g.fill(); g.fillRect(x,y-6,w*.35,6) },19); break
    case 'profumi': shelves(g,goods,r,80,5,40,(x,y,w,c)=>{ g.fillStyle=c; const h=10+r()*15; g.fillRect(x,y-h,w,h); g.fillStyle='#8b8172'; g.fillRect(x+w*.3,y-h-4,w*.4,4) },10); break
    case 'libri': shelves(g,goods,r,84,5,38,(x,y,w,c)=>{ g.fillStyle=c; const h=18+r()*12; g.fillRect(x,y-h,w,h) },7); break
    case 'gioielli': shelves(g,goods,r,150,3,40,(x,y,w,c)=>{ g.fillStyle='#d8cbbb'; g.fillRect(x,y-20,w,20); g.fillStyle=c; g.beginPath(); g.ellipse(x+w/2,y-11,w*.3,6,0,0,7); g.lineWidth=2; g.strokeStyle=c; g.stroke() },20); break
    case 'ottica': shelves(g,goods,r,70,6,32,(x,y,w,c)=>{ g.strokeStyle=c; g.lineWidth=2.4; for (const s of [.25,.75]) { g.beginPath(); g.ellipse(x+w*s,y-7,w*.2,5,0,0,7); g.stroke() } },19); break
    case 'bar':
      shelves(g,goods,r,86,2,34,(x,y,w,c)=>{ g.fillStyle=c; const h=16+r()*10; g.fillRect(x,y-h,w,h); g.fillRect(x+w*.35,y-h-7,w*.3,7) },7)
      g.fillStyle='#e9dcc0'; for (const x of [50,128,206]) { g.beginPath(); g.ellipse(x,40,13,9,0,0,7); g.fill() }
      g.fillStyle='#5b3a26'; g.fillRect(12,158,232,60); g.fillStyle='#d8c7a6'; g.fillRect(8,150,240,9); break
    case 'fiori':
      for (let i=0;i<46;i++) { const x=14+r()*228, y=120+r()*96; g.fillStyle=r()<.5?'#4e6b3b':'#6f8b4c'; g.beginPath(); g.ellipse(x,y+8,11,15,r()*3,0,7); g.fill(); g.fillStyle=goods[Math.floor(r()*goods.length)]; g.beginPath(); g.ellipse(x,y,6,6,0,0,7); g.fill() }
      g.fillStyle='#7b7f7c'; for (const x of [20,76,132,188]) g.fillRect(x,214,44,36); break
    case 'saldi': case 'manifesti':
      if (shop.kind==='saldi') { rail(g,goods,r,60); figure(g,196,58,178,goods,r) }
      for (const [x,y,w,h] of shop.kind==='saldi'?[[30,92,84,128]]:[[18,60,92,132],[146,60,92,132]]) {
        g.fillStyle='#f3f0e8'; g.fillRect(x-3,y-3,w+6,h+6); g.fillStyle=shop.kind==='saldi'?'#a8242b':['#d8c22e','#3f7f8c'][x>100?1:0]; g.fillRect(x,y,w,h)
        g.fillStyle='#fff'; g.textAlign='center'; g.font='800 '+Math.round(w*.27)+'px sans-serif'; g.fillText('SALDI',x+w/2,y+h*.32,w*.86); g.font='800 '+Math.round(w*.36)+'px sans-serif'; g.fillText('-50%',x+w/2,y+h*.7,w*.86)
      }
      break
    case 'banca': g.fillStyle='rgba(228,236,236,.72)'; g.fillRect(0,92,256,78); g.fillStyle='#33607a'; g.fillRect(0,112,256,7); g.fillRect(0,124,256,3); break
    case 'sfitto':
      for (let i=0;i<9;i++) { g.fillStyle='rgba('+(120+r()*60|0)+','+(110+r()*56|0)+',96,.35)'; g.fillRect(r()*200,r()*190,40+r()*70,30+r()*60) }
      g.fillStyle='#e9c52f'; g.fillRect(84,92,88,52); g.fillStyle='#2b2620'; g.textAlign='center'; g.font='800 19px sans-serif'; g.fillText('AFFITTASI',128,124,80); break
    case 'porta':
      rail(g,goods,r,86); g.fillStyle='rgba(20,24,26,.34)'; g.fillRect(84,54,88,202)
      g.strokeStyle=shop.frame; g.lineWidth=6; g.strokeRect(84,54,88,204); g.fillStyle='#d9d9d5'; g.fillRect(156,132,4,54); g.fillStyle='rgba(255,255,255,.8)'; g.fillRect(100,150,26,18); break
    case 'griglia':
      rail(g,goods,r,90); g.strokeStyle='rgba(198,196,188,.85)'; g.lineWidth=2.2
      for (let x=-256;x<256;x+=17) { g.beginPath(); g.moveTo(x,0); g.lineTo(x+256,256); g.stroke(); g.beginPath(); g.moveTo(x+256,0); g.lineTo(x,256); g.stroke() }
      g.fillStyle='#a5a39b'; for (let y=0;y<52;y+=8) { g.fillStyle=y%16?'#8f8d86':'#aeaca4'; g.fillRect(0,y,256,8) } break
  }
  // The street opposite on the glass: a strip of sky, a house front with its windows, the paving below.
  const a=.16*shop.glare, pale=(k:number)=>'rgba(226,236,240,'+k.toFixed(3)+')'
  g.fillStyle=pale(a*1.6); g.beginPath(); g.moveTo(0,0); g.lineTo(256,0); g.lineTo(256,34+r()*30); g.lineTo(150,50+r()*22); g.lineTo(150,20+r()*20); g.lineTo(0,64+r()*20); g.fill()
  for (let i=0;i<5;i++) for (let j=0;j<3;j++) if (r()<.8) { g.fillStyle=r()<.5?pale(a*.9):'rgba(24,28,32,'+(a*1.5).toFixed(3)+')'; g.fillRect(12+i*50+r()*6,82+j*44,22,28) }
  g.fillStyle=pale(a); g.beginPath(); const x0=20+r()*120; g.moveTo(x0+70,0); g.lineTo(x0+120,0); g.lineTo(x0+30,256); g.lineTo(x0-20,256); g.fill()
  g.fillStyle=pale(a*.7); g.fillRect(0,216,256,40)
  // Frame, then the dust that gathers at the foot of the glass.
  g.fillStyle='rgba(116,104,88,.28)'; g.fillRect(0,240,256,10)
  g.fillStyle=shop.frame
  for (const x of [0,...shop.bars,1]) g.fillRect(Math.min(248,Math.max(0,x*256-4)),0,8,256)
  for (const y of [0,...(shop.transom?[shop.transom]:[]),1]) g.fillRect(0,Math.min(246,Math.max(0,y*256-4)),256,y===1?10:7)
}

let sheet:THREE.CanvasTexture|null|undefined
export function vetrine() {
  if (sheet!==undefined) return sheet
  if (typeof document==='undefined') return sheet=null
  const canvas=document.createElement('canvas'), k=onPhone()?.5:1
  canvas.width=W*k; canvas.height=H*k
  const g=canvas.getContext('2d')!
  const within=(x:number,y:number,w:number,h:number,draw:()=>void)=>{ g.save(); g.scale(k,k); g.beginPath(); g.rect(x,y,w,h); g.clip(); g.translate(x,y); draw(); g.restore() }
  SHOPS.forEach((shop,i)=>within(i%8*cell,Math.floor(i/8)*cell,cell,cell,()=>paintShop(g,shop,i)))
  SIGN.forEach(([text,ink,board,font],i)=>within(i%4*512,rows*cell+Math.floor(i/4)*signRow,512,signRow,()=>{
    if (board) { g.fillStyle=board; g.fillRect(0,0,512,signRow); g.fillStyle='rgba(255,255,255,.09)'; g.fillRect(0,0,512,5); g.fillStyle='rgba(0,0,0,.16)'; g.fillRect(0,signRow-6,512,6) }
    g.fillStyle=ink; g.font=font.replace('#','42'); g.textAlign='center'; g.textBaseline='middle'; g.fillText(text,256,signRow/2+1,440)
  }))
  sheet=freeAfterUpload(new THREE.CanvasTexture(canvas),canvas)
  sheet.userData.local=true; sheet.colorSpace=THREE.SRGBColorSpace; sheet.anisotropy=4
  return sheet
}
