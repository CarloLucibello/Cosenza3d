// Usage: node scripts/alberi-atlante.mjs [preview.png]
// Paints public/data/branches.webp: 4 x 4 tiles of 256 px, each a spray of twigs with 40-100 small leaves, to be mapped on cards
// of about 1.3 m (a leaf of 20 px is then 10 cm). Straight alpha; src/foglie.ts bleeds the colours and builds the mipmaps at load time.
// The stem of every spray is at the bottom of its tile, except the willow (top) and the reed (bottom). Tile order: `tiles` in src/foglie.ts.
import { writeFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'

const TILE=256, COLUMNS=4, DESIGN=360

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
  // A shadow on the leaves underneath, not on the empty tile: it gives the spray depth.
  g.save()
  g.globalCompositeOperation='source-atop'
  g.translate(x+1.4,y+2.2)
  g.rotate(angle)
  g.beginPath()
  shapes[shape](g,l,w)
  g.fillStyle='rgba(6,16,4,.5)'
  g.fill()
  g.restore()
  g.save()
  g.translate(x,y)
  g.rotate(angle)
  const grad=g.createLinearGradient(0,0,0,-l)
  grad.addColorStop(0,hsl(h-5,s,light-10))
  grad.addColorStop(.5,hsl(h,s,light))
  grad.addColorStop(1,hsl(h+5,s-4,light+9))
  g.beginPath()
  shapes[shape](g,l,w)
  g.fillStyle=grad
  g.fill()
  g.lineWidth=.6
  g.strokeStyle=hsl(h-6,s,light-9)
  g.stroke()
  if (vein) {
    g.beginPath()
    g.moveTo(0,0); g.lineTo(0,-l*.9)
    g.lineWidth=.8
    g.strokeStyle=hsl(h+6,s-14,light+(rand()<.5?14:-15))
    g.stroke()
  }
  g.restore()
}

/** A curved stem as a polyline from (x,y) with heading `a` (0 is up), returning its points. */
function stem(g,x,y,a,length,width,bend,color,rand) {
  const steps=Math.max(4,Math.round(length/8)), points=[[x,y,a]]
  let px=x, py=y, t=a
  for (let i=1;i<=steps;i++) {
    t+=bend/steps
    px+=Math.sin(t)*length/steps; py-=Math.cos(t)*length/steps
    points.push([px,py,t])
  }
  for (let i=1;i<points.length;i++) {
    g.beginPath()
    g.moveTo(points[i-1][0],points[i-1][1]); g.lineTo(points[i][0],points[i][1])
    g.lineWidth=Math.max(.8,width*(1-.65*i/steps))
    g.lineCap='round'
    g.strokeStyle=color
    g.stroke()
  }
  return points
}

/**
 * A leafy spray: a main stem with lateral twigs on alternate sides, shorter towards the tip, each twig with leaves on its second half.
 * `spec.leaf(g,x,y,heading,rand,t)` paints the leaves at one node.
 */
function spray(g,spec,rand) {
  const main=stem(g,DESIGN/2,DESIGN-14,(rand()-.5)*.3,spec.length,spec.width,(rand()-.5)*.7,spec.twig,rand)
  const laterals=spec.laterals
  for (let i=0;i<laterals;i++) {
    const t=.1+.85*i/(laterals-1), [x,y,a]=main[Math.min(main.length-1,Math.round(t*(main.length-1)))]
    const side=i%2?1:-1, turn=side*(spec.angle[0]+rand()*(spec.angle[1]-spec.angle[0]))
    const length=spec.length*spec.reach*Math.pow(1-t,.7)*(.7+.5*rand())+14
    const points=stem(g,x,y,a+turn,length,spec.width*.55,-side*(.2+rand()*.5),spec.twig,rand)
    for (let k=Math.floor(points.length*spec.from);k<points.length;k++) {
      const [px,py,pa]=points[k]
      if (k===points.length-1 || rand()<spec.along) spec.leaf(g,px,py,pa,rand,t)
    }
    // A short twig from the middle, which makes the outline less regular.
    if (spec.sub && rand()<spec.sub) {
      const [sx,sy,sa]=points[Math.floor(points.length*.45)]
      const subs=stem(g,sx,sy,sa-side*(.6+rand()*.5),length*.45,spec.width*.4,side*.3,spec.twig,rand)
      spec.leaf(g,subs.at(-1)[0],subs.at(-1)[1],subs.at(-1)[2],rand,t)
      if (subs.length>3) spec.leaf(g,subs[subs.length-3][0],subs[subs.length-3][1],subs[subs.length-3][2],rand,t)
    }
  }
  spec.leaf(g,main.at(-1)[0],main.at(-1)[1],main.at(-1)[2],rand,1)
}

function broadleaf({hue,size,shape,light,sat,twig='#4b3d2a',count=3}) {
  return {
    twig,length:130,width:3.2,laterals:19,angle:[.5,.95],reach:.72,from:.08,along:.9,sub:.9,
    leaf(g,x,y,a,rand) {
      for (let k=0;k<count+(rand()<.4?1:0);k++) {
        const l=size*(.8+rand()*.4)
        leaf(g,x,y,a+(rand()-.5)*2.4,l,l*(shape==='lobed'?.55:.36),shape,[hue+(rand()-.5)*16,sat+rand()*10,light+(rand()-.5)*16],true,rand)
      }
    }
  }
}

function narrow({hue,size,shape,light,sat,spread,twig='#3d3428',count=3}) {
  return {
    twig,length:130,width:3,laterals:19,angle:[.45,.9],reach:.68,from:.08,along:.9,sub:.9,
    leaf(g,x,y,a,rand) {
      for (let k=0;k<count;k++) {
        const l=size*(.8+rand()*.4)
        leaf(g,x,y,a+(rand()-.5)*spread,l,l*.2,shape,[hue+(rand()-.5)*12,sat+rand()*10,light+(rand()-.5)*14],true,rand)
      }
    }
  }
}

function needles(g,x,y,a,rand,count,length) {
  for (let k=0;k<count;k++) {
    const t=a+(rand()-.5)*1.7, l=length*(.7+rand()*.6)
    g.beginPath()
    g.moveTo(x,y)
    g.quadraticCurveTo(x+Math.sin(t)*l*.55,y-Math.cos(t)*l*.55,x+Math.sin(t+.22)*l,y-Math.cos(t+.22)*l)
    g.lineWidth=1.3
    g.lineCap='round'
    g.strokeStyle=hsl(100+(rand()-.5)*22,34+rand()*14,17+rand()*18)
    g.stroke()
  }
}

const pine=count=>({
  twig:'#4a3326',length:120,width:3.6,laterals:7,angle:[.7,1.15],reach:.8,from:.7,along:.1,sub:.7,
  leaf(g,x,y,a,rand) { needles(g,x,y,a,rand,count,36) }
})

function scale(g,x,y,a,rand) {
  for (let k=0;k<3;k++) {
    const t=a+(rand()-.5)*1.2, l=12+rand()*8
    g.save(); g.translate(x,y); g.rotate(t)
    g.beginPath(); g.ellipse(0,-l*.5,3.4+rand()*1.6,l*.5,0,0,Math.PI*2)
    g.fillStyle=hsl(140+(rand()-.5)*18,32+rand()*10,15+rand()*13)
    g.fill()
    g.restore()
  }
}
const cypress=wide=>({
  twig:'#31281d',length:wide?130:170,width:3,laterals:wide?13:15,angle:wide?[.6,.95]:[.35,.6],reach:wide?.7:.45,from:.1,along:.9,sub:.3,
  leaf:scale
})

const willow={
  twig:'#6a5a2e',
  leaf(g,x,y,a,rand) {
    const l=22+rand()*10
    leaf(g,x,y,a+(rand()-.5)*1.2,l,l*.13,'lance',[88+(rand()-.5)*14,26+rand()*10,44+(rand()-.5)*14],true,rand)
  }
}
function paintWillow(g,rand) {
  // Strands painted upright; the caller mirrors them so that they hang from the top of the tile.
  for (let k=0;k<9;k++) {
    const x=DESIGN/2+(k-4)*17+(rand()-.5)*8, length=170+rand()*90
    const points=stem(g,x,DESIGN-14,(rand()-.5)*.25,length,1.8,(rand()-.5)*.4,willow.twig,rand)
    for (let i=2;i<points.length;i++) {
      const [px,py,pa]=points[i]
      willow.leaf(g,px,py,pa+.5,rand,0); willow.leaf(g,px,py,pa-.5,rand,0)
    }
  }
}

function paintReed(g,rand) {
  for (let k=0;k<18;k++) {
    const x=DESIGN/2+(rand()-.5)*70, a=(rand()-.5)*.9, l=190+rand()*100
    g.beginPath()
    g.moveTo(x-3.2,DESIGN-14)
    g.quadraticCurveTo(x+Math.sin(a)*l*.5,DESIGN-14-l*.6,x+Math.sin(a)*l*.9+a*50,DESIGN-14-l)
    g.quadraticCurveTo(x+Math.sin(a)*l*.5+5,DESIGN-14-l*.6,x+3.2,DESIGN-14)
    g.fillStyle=hsl(82+(rand()-.5)*24,34+rand()*16,34+rand()*20)
    g.fill()
  }
}

/** Painted tiles, in the order of the atlas. */
const tiles=[
  broadleaf({hue:104,size:13,shape:'ovate',light:34,sat:34}),
  broadleaf({hue:96,size:12,shape:'ovate',light:40,sat:36}),
  broadleaf({hue:106,size:17,shape:'lobed',light:33,sat:32}),
  broadleaf({hue:98,size:16,shape:'lobed',light:39,sat:34}),
  broadleaf({hue:118,size:11,shape:'oval',light:24,sat:26,count:4}),
  broadleaf({hue:104,size:10,shape:'oval',light:28,sat:30,count:4}),
  narrow({hue:88,size:15,shape:'lance',light:38,sat:9,spread:1.8,count:4}),
  narrow({hue:92,size:14,shape:'lance',light:44,sat:8,spread:2.0,count:4}),
  pine(16), pine(22), cypress(false), cypress(true),
  broadleaf({hue:100,size:13,shape:'oval',light:38,sat:30,count:4}),
  broadleaf({hue:92,size:12,shape:'diamond',light:44,sat:34,count:4}),
  willow, 'reed'
]

export function paintAtlas() {
  const atlas=createCanvas(TILE*COLUMNS,TILE*COLUMNS), g=atlas.getContext('2d')
  tiles.forEach((spec,i)=>{
    const rand=random(7919*(i+3))
    const design=createCanvas(DESIGN,DESIGN), d=design.getContext('2d')
    d.lineJoin='round'
    if (spec==='reed') paintReed(d,rand)
    else if (spec===willow) {
      // Hanging strands: painted upright, mirrored below so the stem is at the top of the tile.
      d.translate(0,DESIGN); d.scale(1,-1)
      paintWillow(d,rand)
    } else spray(d,spec,rand)
    // Fit the painted area into the tile, with a margin for the filtering.
    const data=d.getImageData(0,0,DESIGN,DESIGN).data
    let x0=DESIGN,y0=DESIGN,x1=0,y1=0
    for (let y=0;y<DESIGN;y++) for (let x=0;x<DESIGN;x++) if (data[(y*DESIGN+x)*4+3]>30) { x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y) }
    const w=x1-x0+1, h=y1-y0+1, fit=Math.min((TILE-14)/w,(TILE-12)/h,1.25)
    g.save()
    g.beginPath(); g.rect(i%COLUMNS*TILE,Math.floor(i/COLUMNS)*TILE,TILE,TILE); g.clip()
    g.imageSmoothingQuality='high'
    const ox=i%COLUMNS*TILE+(TILE-w*fit)/2, oy=Math.floor(i/COLUMNS)*TILE+(spec===willow?6:TILE-6-h*fit)
    g.drawImage(design,x0,y0,w,h,ox,oy,w*fit,h*fit)
    g.restore()
  })
  return atlas
}

if (process.argv[1]?.endsWith('alberi-atlante.mjs')) {
  const atlas=paintAtlas()
  const bytes=atlas.encodeSync('webp',80)
  writeFileSync(new URL('../public/data/branches.webp',import.meta.url),bytes)
  console.log('branches.webp',bytes.length,'byte')
  if (process.argv[2]) {
    const preview=createCanvas(atlas.width,atlas.height), p=preview.getContext('2d')
    p.fillStyle='#8aa0b8'
    p.fillRect(0,0,atlas.width,atlas.height)
    p.drawImage(atlas,0,0)
    writeFileSync(process.argv[2],preview.encodeSync('png'))
  }
}
