// Usage: node scripts/erba-atlante.mjs [preview.png]
// Paints public/data/erba.webp: 4 x 4 tiles of 128 px of grass seen from the side, for the crossed cards of src/erba.ts. Every tile is a tuft of
// 25-40 thin strands (a blade is 2-4 mm wide on its card), not a few leaves. Tile order: `kinds` in src/erba.ts. Straight alpha.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'

const TILE=128, COLUMNS=4
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const hsl=(h,s,l)=>`hsl(${h} ${Math.max(0,Math.min(100,s))}% ${Math.max(0,Math.min(100,l))}%)`

/**
 * A blade from (x0,y0) to (x1,y1): a curve that tapers to the tip, darker at the root. `c0` and `c1` are [h,s,l].
 * The control point makes the blade arch away from the straight line by `bend` (a share of its length).
 */
function blade(g,x0,y0,x1,y1,bend,width,c0,c1) {
  const dx=x1-x0, dy=y1-y0, length=Math.hypot(dx,dy)||1, nx=-dy/length, ny=dx/length
  const cx=(x0+x1)/2+nx*bend*length, cy=(y0+y1)/2+ny*bend*length
  const grad=g.createLinearGradient(x0,y0,x1,y1)
  grad.addColorStop(0,hsl(...c0))
  grad.addColorStop(1,hsl(...c1))
  g.beginPath()
  g.moveTo(x0-nx*width/2,y0-ny*width/2)
  g.quadraticCurveTo(cx-nx*width*.35,cy-ny*width*.35,x1,y1)
  g.quadraticCurveTo(cx+nx*width*.35,cy+ny*width*.35,x0+nx*width/2,y0+ny*width/2)
  g.closePath()
  g.fillStyle=grad
  g.fill()
}

function head(g,x,y,angle,rand,straw) {
  // The seed head of a grass: a spike with short awns.
  g.save()
  g.translate(x,y); g.rotate(angle)
  g.beginPath(); g.ellipse(0,-6,2.2,7,0,0,Math.PI*2)
  g.fillStyle=hsl(42+rand()*8,straw?50:40,straw?62:50)
  g.fill()
  g.strokeStyle=hsl(44,40,70)
  g.lineWidth=.6
  for (let k=0;k<6;k++) { g.beginPath(); g.moveTo(0,-2-k*1.7); g.lineTo((k%2?1:-1)*2.8,-6-k*1.7); g.stroke() }
  g.restore()
}

/** Strands fanning from the foot of the tile. */
function strands(g,rand,{count,lowest,highest,lean,width,green,top,heads=0,spread=.8}) {
  for (let i=0;i<count;i++) {
    const x0=TILE/2+(rand()-.5)*TILE*spread, length=TILE*(lowest+rand()*(highest-lowest)), angle=(rand()-.5)*2*lean
    const x1=x0+Math.sin(angle)*length, y1=TILE-3-Math.cos(angle)*length
    const j=(rand()-.5)*10
    blade(g,x0,TILE-1,x1,y1,(rand()-.5)*.5,width*(.7+rand()*.6),[green[0]+j,green[1],green[2]-6],[top[0]+j,top[1],top[2]+(rand()-.5)*8])
    if (i<heads) head(g,x1,y1+2,Math.atan2(x1-x0,TILE-y1),rand,true)
  }
}

const lawn=seed=>g=>strands(g,random(seed),{count:44,lowest:.55,highest:1,lean:.5,width:3.2,green:[92,48,22],top:[96,52,40]})
const dry=seed=>g=>strands(g,random(seed),{count:30,lowest:.6,highest:.98,lean:.38,width:2.4,green:[84,34,30],top:[46,46,56],heads:12,spread:.7})
const tall=seed=>g=>strands(g,random(seed),{count:34,lowest:.55,highest:.98,lean:.34,width:2.6,green:[88,42,26],top:[84,38,50],heads:4,spread:.7})
const stalks=seed=>g=>{
  const rand=random(seed)
  strands(g,rand,{count:9,lowest:.45,highest:.95,lean:.45,width:2,green:[60,30,40],top:[44,40,58],heads:9,spread:.8})
  strands(g,rand,{count:8,lowest:.12,highest:.3,lean:.7,width:2.6,green:[90,30,28],top:[70,30,40]})
}
const rosette=seed=>g=>{
  const rand=random(seed)
  for (let i=0;i<9;i++) {
    const angle=-Math.PI/2+(i/8-.5)*2.6+(rand()-.5)*.3, length=TILE*(.28+rand()*.22)
    g.save(); g.translate(TILE/2+(rand()-.5)*14,TILE-4); g.rotate(angle+Math.PI/2)
    g.beginPath(); g.moveTo(0,0); g.bezierCurveTo(-9,-length*.3,-8,-length*.8,0,-length); g.bezierCurveTo(8,-length*.8,9,-length*.3,0,0)
    g.fillStyle=hsl(96+rand()*10,40,24+rand()*14); g.fill()
    g.beginPath(); g.moveTo(0,-2); g.lineTo(0,-length*.85); g.strokeStyle=hsl(90,30,48); g.lineWidth=.8; g.stroke()
    g.restore()
  }
  strands(g,rand,{count:3,lowest:.55,highest:.85,lean:.25,width:1.8,green:[70,30,36],top:[44,40,60],heads:3,spread:.3})
}
const flowers=(seed,colour)=>g=>{
  const rand=random(seed)
  strands(g,rand,{count:16,lowest:.25,highest:.55,lean:.5,width:2.6,green:[92,44,24],top:[96,48,40]})
  for (let i=0;i<6;i++) {
    const x0=TILE/2+(rand()-.5)*TILE*.7, length=TILE*(.45+rand()*.45), x1=x0+(rand()-.5)*30, y1=TILE-4-length
    blade(g,x0,TILE-1,x1,y1,(rand()-.5)*.3,1.8,[90,40,26],[92,44,38])
    g.beginPath(); g.arc(x1,y1,4.2+rand()*1.5,0,Math.PI*2); g.fillStyle=colour(i); g.fill()
    g.beginPath(); g.arc(x1,y1,1.6,0,Math.PI*2); g.fillStyle=hsl(46,80,52); g.fill()
  }
}
const daisy=i=>hsl(55,20,i%2?92:86), poppy=i=>hsl(i%3?4:50,i%3?72:80,i%3?46:52)

const tiles=[
  lawn(11),lawn(12),lawn(13),lawn(14), dry(21),dry(22),dry(23),dry(24),
  tall(31),tall(32), rosette(41),rosette(42), flowers(51,daisy),flowers(52,poppy), stalks(61),stalks(62)
]

export function paintGrass() {
  const atlas=createCanvas(TILE*COLUMNS,TILE*COLUMNS), g=atlas.getContext('2d')
  const stats=[]
  tiles.forEach((paint,i)=>{
    const tile=createCanvas(TILE,TILE), t=tile.getContext('2d')
    paint(t)
    g.drawImage(tile,i%COLUMNS*TILE,Math.floor(i/COLUMNS)*TILE)
    const data=t.getImageData(0,0,TILE,TILE).data
    let solid=0
    for (let k=3;k<data.length;k+=4) if (data[k]>=128) solid++
    stats.push(Math.round(100*solid/(TILE*TILE)))
  })
  atlas.coverage=stats
  return atlas
}

function encode(atlas) {
  const folder=mkdtempSync(join(tmpdir(),'erba-')), png=join(folder,'erba.png'), webp=join(folder,'erba.webp')
  writeFileSync(png,atlas.encodeSync('png'))
  const run=spawnSync('uv',['run','--no-project','--with','pillow','python','-c',
    `from PIL import Image; Image.open(${JSON.stringify(png)}).convert('RGBA').save(${JSON.stringify(webp)},quality=70,alpha_quality=60,method=6)`],{stdio:'inherit'})
  return run.status===0?readFileSync(webp):atlas.encodeSync('webp',70)
}

if (process.argv[1]?.endsWith('erba-atlante.mjs')) {
  const atlas=paintGrass(), bytes=encode(atlas)
  writeFileSync(new URL('../public/data/erba.webp',import.meta.url),bytes)
  console.log('erba.webp',bytes.length,'byte, copertura % per riquadro',atlas.coverage.join(' '))
  if (process.argv[2]) {
    const preview=createCanvas(atlas.width,atlas.height), p=preview.getContext('2d')
    p.fillStyle='#8a7b5c'
    p.fillRect(0,0,atlas.width,atlas.height)
    p.drawImage(atlas,0,0)
    writeFileSync(process.argv[2],preview.encodeSync('png'))
  }
}
