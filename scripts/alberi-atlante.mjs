// Usage: node scripts/alberi-atlante.mjs [preview.png]
// Paints public/data/branches.webp: 4 x 4 tiles of 256 px, each an airy spray: thin twigs that fan out over the whole tile, with leaves set
// along them singly and in pairs and the sky between them, so that a card never reads as one leaf. A card is about 1.1 m wide.
// Straight alpha; src/foglie.ts bleeds the colours and builds the mipmaps at load time. Tile order: `tiles` in src/foglie.ts.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'

const TILE=256, COLUMNS=4, MARGIN=6, ROOT=[128,TILE-5]

function random(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
const hsl=(h,s,l)=>`hsl(${(h+360)%360} ${Math.max(0,Math.min(100,s))}% ${Math.max(0,Math.min(100,l))}%)`

/** Leaf outlines from the base (0,0) to the tip (0,-l); w is the half width. */
const shapes={
  ovate(g,l,w) {
    g.moveTo(0,0)
    g.bezierCurveTo(-w*1.3,-l*.08,-w*.95,-l*.65,0,-l)
    g.bezierCurveTo(w*.95,-l*.65,w*1.3,-l*.08,0,0)
  },
  lobed(g,l,w) {
    g.moveTo(0,0)
    g.lineTo(-w*.5,-l*.12); g.lineTo(-w*1.15,-l*.4); g.lineTo(-w*.55,-l*.5)
    g.lineTo(-w*.6,-l*.8); g.lineTo(-w*.16,-l*.72); g.lineTo(0,-l)
    g.lineTo(w*.16,-l*.72); g.lineTo(w*.6,-l*.8); g.lineTo(w*.55,-l*.5)
    g.lineTo(w*1.15,-l*.4); g.lineTo(w*.5,-l*.12); g.closePath()
  },
  oval(g,l,w) {
    g.moveTo(0,0)
    g.bezierCurveTo(-w*1.35,-l*.15,-w*1.15,-l*.8,0,-l)
    g.bezierCurveTo(w*1.15,-l*.8,w*1.35,-l*.15,0,0)
  },
  lance(g,l,w) {
    g.moveTo(0,0)
    g.bezierCurveTo(-w*1.3,-l*.3,-w*.9,-l*.8,0,-l)
    g.bezierCurveTo(w*.9,-l*.8,w*1.3,-l*.3,0,0)
  },
  diamond(g,l,w) {
    g.moveTo(0,0)
    g.quadraticCurveTo(-w*1.5,-l*.5,0,-l)
    g.quadraticCurveTo(w*1.5,-l*.5,0,0)
  }
}

function leaf(g,x,y,angle,l,w,shape,[h,s,light],vein,rand) {
  // A shadow on the leaves underneath, not on the empty tile.
  g.save()
  g.globalCompositeOperation='source-atop'
  g.translate(x+1.2,y+1.8)
  g.rotate(angle)
  g.beginPath()
  shapes[shape](g,l,w)
  g.fillStyle='rgba(6,16,4,.45)'
  g.fill()
  g.restore()
  g.save()
  g.translate(x,y)
  g.rotate(angle)
  const grad=g.createLinearGradient(0,0,0,-l)
  grad.addColorStop(0,hsl(h-5,s,light-9))
  grad.addColorStop(.5,hsl(h,s,light))
  grad.addColorStop(1,hsl(h+5,s-4,light+8))
  g.beginPath()
  shapes[shape](g,l,w)
  g.fillStyle=grad
  g.fill()
  g.lineWidth=.5
  g.strokeStyle=hsl(h-6,s,light-8)
  g.stroke()
  if (vein && w>2.5) {
    g.beginPath()
    g.moveTo(0,0); g.lineTo(0,-l*.9)
    g.lineWidth=.7
    g.strokeStyle=hsl(h+6,s-14,light+(rand()<.5?13:-13))
    g.stroke()
  }
  g.restore()
}

/** The longest twig from the root at heading `a` (0 is up) that stays inside the tile. */
function reach(a) {
  const dx=Math.sin(a), dy=-Math.cos(a)
  let t=Infinity
  if (dx>.001) t=Math.min(t,(TILE-MARGIN-ROOT[0])/dx); else if (dx<-.001) t=Math.min(t,(MARGIN-ROOT[0])/dx)
  if (dy<-.001) t=Math.min(t,(MARGIN-ROOT[1])/dy)
  return t
}

function curve(g,x,y,a,length,width,bend,color) {
  const points=[], steps=Math.max(4,Math.round(length/9))
  let px=x, py=y, t=a
  points.push([px,py,t])
  for (let i=1;i<=steps;i++) {
    t+=bend/steps
    px+=Math.sin(t)*length/steps; py-=Math.cos(t)*length/steps
    points.push([px,py,t])
  }
  for (let i=1;i<points.length;i++) {
    g.beginPath()
    g.moveTo(points[i-1][0],points[i-1][1]); g.lineTo(points[i][0],points[i][1])
    g.lineWidth=Math.max(.7,width*(1-.7*i/steps))
    g.lineCap='round'
    g.strokeStyle=color
    g.stroke()
  }
  return points
}

/**
 * An airy spray. Twigs leave the root over the whole `spread`; each carries leaves from `from` to its tip, singly and in pairs, in a few
 * tones, a few of them seen edge-on, the last ones lit. `spec.leaf(g,x,y,heading,rand,tone,lit,along)` paints one leaf or tuft.
 */
function airy(g,spec,rand) {
  const n=spec.twigs, tones=spec.tones
  for (let i=0;i<n;i++) {
    const a=((i+.5)/n*2-1)*spec.spread+(rand()-.5)*.18, length=reach(a)*(.84+rand()*.16)
    const points=curve(g,ROOT[0],ROOT[1],a,length,spec.width,(rand()-.5)*.7,spec.twig)
    const nodes=[]
    for (let k=Math.floor(points.length*spec.from);k<points.length;k++) nodes.push([...points[k],k/(points.length-1)])
    // Short side twigs towards the tip, which make the outline out of twig ends.
    for (const t of [.45,.7]) {
      const [x,y,h]=points[Math.floor(t*(points.length-1))], side=rand()<.5?-1:1
      const q=curve(g,x,y,h+side*(.7+rand()*.5),Math.max(10,spec.side*length*(1-t)*1.4),spec.width*.55,-side*.3,spec.twig)
      q.slice(Math.floor(q.length*.35)).forEach(p=>nodes.push([...p,.85]))
    }
    for (const [x,y,h,along] of nodes) {
      if (x<MARGIN || x>TILE-MARGIN || y<MARGIN) continue
      const lit=along>.9 && rand()<.55
      const tone=lit?tones[tones.length-1]:tones[Math.floor(rand()*(tones.length-1))]
      spec.leaf(g,x,y,h,rand,tone,lit,along)
      // Pairs: the second leaf on the other side of the twig.
      if (rand()<spec.pairs) spec.leaf(g,x,y,h+(rand()<.5?-1:1)*(1.1+rand()*.6),rand,tones[Math.floor(rand()*tones.length)],false,along)
    }
  }
}

function broad({size,shape,tones,narrow=.36,pairs=.5,edge=.14}) {
  return {
    twigs:8,spread:1.15,width:2.8,twig:'#4a3b27',from:.28,side:.34,pairs,tones,
    leaf(g,x,y,a,rand,tone,lit,along) {
      const l=size*(.75+rand()*.5)*(1.1-.3*along), flat=rand()<edge?.28:1
      const [h,s,li]=tone
      leaf(g,x,y,a+(rand()-.5)*1.9,l,l*narrow*flat,shape,[h+(rand()-.5)*10,s+(rand()-.5)*8,li+(rand()-.5)*7+(lit?10:0)],true,rand)
    }
  }
}

function needle(g,x,y,a,rand,count,length,tone) {
  for (let k=0;k<count;k++) {
    const t=a+(rand()-.5)*1.5, l=length*(.7+rand()*.6)
    g.beginPath()
    g.moveTo(x,y)
    g.quadraticCurveTo(x+Math.sin(t)*l*.55,y-Math.cos(t)*l*.55,x+Math.sin(t+.22)*l,y-Math.cos(t+.22)*l)
    g.lineWidth=1.2
    g.lineCap='round'
    g.strokeStyle=hsl(tone[0]+(rand()-.5)*18,tone[1]+rand()*12,tone[2]+rand()*14)
    g.stroke()
  }
}
const pine=(count,length)=>({
  twigs:7,spread:1.2,width:3,twig:'#4a3326',from:.55,side:.3,pairs:0,tones:[[102,34,18],[108,38,25],[96,32,31]],
  leaf(g,x,y,a,rand,tone) { needle(g,x,y,a,rand,count,length,tone) }
})

function scales(g,x,y,a,rand,tone,size) {
  for (let k=0;k<3;k++) {
    const t=a+(rand()-.5)*1.1, l=size*(.7+rand()*.6)
    g.save(); g.translate(x,y); g.rotate(t)
    g.beginPath(); g.ellipse(0,-l*.5,l*.22,l*.5,0,0,Math.PI*2)
    g.fillStyle=hsl(tone[0]+(rand()-.5)*16,tone[1]+rand()*10,tone[2]+(rand()-.5)*10)
    g.fill()
    g.restore()
  }
}
/** A flame: the twigs stay close to the vertical and are covered with scales. */
const cypress=(width,size)=>({
  twigs:9,spread:width,width:2.6,twig:'#2c241a',from:.1,side:.3,pairs:.7,tones:[[142,32,21],[140,34,27],[136,36,34]],
  leaf(g,x,y,a,rand,tone) { scales(g,x,y,a,rand,tone,size) }
})

const willow={
  twig:'#6a5a2e',
  leaf(g,x,y,a,rand) {
    const l=17+rand()*8, tone=[[86,24,40],[90,28,46],[84,26,54]][Math.floor(rand()*3)]
    leaf(g,x,y,a+(rand()<.5?-1:1)*(.45+rand()*.6),l,l*.12,'lance',tone,true,rand)
  }
}
/** Strands painted upright over the whole width; the caller mirrors them so that they hang from the top of the tile. */
function paintWillow(g,rand) {
  const n=10
  for (let k=0;k<n;k++) {
    const x=MARGIN+12+(k+rand()*.5)*(TILE-2*MARGIN-24)/n, length=190+rand()*55
    const points=curve(g,x,TILE-MARGIN,(rand()-.5)*.12,length,1.5,(rand()-.5)*.2,willow.twig)
    for (let i=3;i<points.length;i++) {
      const [px,py,pa]=points[i]
      willow.leaf(g,px,py,pa,rand)
      if (rand()<.7) willow.leaf(g,px,py,pa,rand)
    }
  }
}

function paintReed(g,rand) {
  for (let k=0;k<18;k++) {
    const x=128+(rand()-.5)*70, a=(rand()-.5)*.9, l=190+rand()*50
    g.beginPath()
    g.moveTo(x-3.2,TILE-5)
    g.quadraticCurveTo(x+Math.sin(a)*l*.5,TILE-5-l*.6,x+Math.sin(a)*l*.9+a*40,TILE-5-l)
    g.quadraticCurveTo(x+Math.sin(a)*l*.5+5,TILE-5-l*.6,x+3.2,TILE-5)
    g.fillStyle=hsl(82+(rand()-.5)*24,34+rand()*16,34+rand()*20)
    g.fill()
  }
}

/** Painted tiles, in the order of the atlas. Tones are [hue, saturation, lightness]; the last one is for the lit tips. */
const tiles=[
  broad({size:22,shape:'ovate',pairs:.35,tones:[[104,34,26],[100,34,33],[96,36,40],[92,40,50]]}),
  broad({size:21,shape:'ovate',pairs:.35,tones:[[98,34,30],[94,36,38],[90,40,46],[84,44,56]]}),
  broad({size:24,shape:'lobed',narrow:.5,pairs:.25,tones:[[106,32,24],[100,32,31],[96,34,38],[90,38,48]]}),
  broad({size:23,shape:'lobed',narrow:.5,pairs:.25,tones:[[100,32,28],[96,34,35],[92,36,43],[86,40,53]]}),
  broad({size:20,shape:'oval',narrow:.3,pairs:.65,tones:[[118,26,15],[114,28,20],[108,30,27],[100,34,38]]}),
  broad({size:19,shape:'oval',narrow:.3,pairs:.65,tones:[[110,28,20],[104,30,26],[98,32,33],[92,36,44]]}),
  broad({size:15,shape:'lance',narrow:.17,pairs:.8,edge:.2,tones:[[92,9,30],[90,10,38],[88,9,46],[84,12,60]]}),
  broad({size:14,shape:'lance',narrow:.17,pairs:.8,edge:.2,tones:[[96,8,34],[92,9,42],[90,8,50],[86,10,64]]}),
  pine(14,32), pine(20,28), cypress(.2,15), cypress(.3,14),
  broad({size:20,shape:'oval',narrow:.34,pairs:.6,tones:[[108,32,24],[102,34,31],[96,36,39],[90,40,50]]}),
  broad({size:18,shape:'diamond',narrow:.3,pairs:.6,tones:[[96,34,34],[92,36,42],[88,38,50],[82,42,60]]}),
  willow, 'reed'
]

export function paintAtlas() {
  const atlas=createCanvas(TILE*COLUMNS,TILE*COLUMNS), g=atlas.getContext('2d')
  const stats=[]
  tiles.forEach((spec,i)=>{
    const rand=random(7919*(i+3)+11)
    const tile=createCanvas(TILE,TILE), t=tile.getContext('2d')
    t.lineJoin='round'
    if (spec==='reed') paintReed(t,rand)
    else if (spec===willow) {
      // Hanging strands, painted upright and mirrored so that they hang from the top of the tile.
      t.translate(0,TILE); t.scale(1,-1)
      paintWillow(t,rand)
    } else airy(t,spec,rand)
    g.drawImage(tile,i%COLUMNS*TILE,Math.floor(i/COLUMNS)*TILE)
    const data=tile.getContext('2d').getImageData(0,0,TILE,TILE).data
    let solid=0
    for (let k=3;k<data.length;k+=4) if (data[k]>=128) solid++
    stats.push(Math.round(100*solid/(TILE*TILE)))
  })
  atlas.coverage=stats
  return atlas
}

/** Lossy WebP with a coarser alpha than the default lossless one, which alone costs 250 kB: Pillow, through uv. */
function encode(atlas) {
  const folder=mkdtempSync(join(tmpdir(),'alberi-')), png=join(folder,'atlante.png'), webp=join(folder,'atlante.webp')
  writeFileSync(png,atlas.encodeSync('png'))
  const run=spawnSync('uv',['run','--no-project','--with','pillow','python','-c',
    `from PIL import Image; Image.open(${JSON.stringify(png)}).convert('RGBA').save(${JSON.stringify(webp)},quality=66,alpha_quality=45,method=6)`],{stdio:'inherit'})
  if (run.status===0) return readFileSync(webp)
  console.warn('uv non disponibile: WebP di napi-rs, più pesante')
  return atlas.encodeSync('webp',66)
}

if (process.argv[1]?.endsWith('alberi-atlante.mjs')) {
  const atlas=paintAtlas()
  const bytes=encode(atlas)
  writeFileSync(new URL('../public/data/branches.webp',import.meta.url),bytes)
  console.log('branches.webp',bytes.length,'byte, copertura % per riquadro',atlas.coverage.join(' '))
  if (process.argv[2]) {
    const preview=createCanvas(atlas.width,atlas.height), p=preview.getContext('2d')
    p.fillStyle='#8aa0b8'
    p.fillRect(0,0,atlas.width,atlas.height)
    p.drawImage(atlas,0,0)
    writeFileSync(process.argv[2],preview.encodeSync('png'))
    // The same at 64 and 32 px per tile, the size at which a spray must still read as a haze of dots.
    for (const side of [64,32]) {
      const small=createCanvas(side*COLUMNS,side*COLUMNS), s=small.getContext('2d')
      s.fillStyle='#8aa0b8'
      s.fillRect(0,0,small.width,small.height)
      s.imageSmoothingQuality='high'
      s.drawImage(atlas,0,0,small.width,small.height)
      writeFileSync(process.argv[2].replace('.png',`-${side}.png`),small.encodeSync('png'))
    }
  }
}
