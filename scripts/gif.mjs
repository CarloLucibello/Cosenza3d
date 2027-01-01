// Usage: node scripts/gif.mjs [output file, docs/volo/volo.gif]
// Films the start of the game and a short flight, frame by frame, for the README. Run it after `npm run build`; DIST=<folder> picks another build.
// The same build gives the same film: the clock of the page moves only between one frame and the next.
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { writeFile } from 'node:fs/promises'
import { preview } from 'vite'
import { launch } from './browser.mjs'

const startTime='18:30' // `daytime.start` in src/sun.ts: ?check alone keeps the hour of the comparisons
const out=process.argv[2] ?? 'docs/volo/volo.gif', limit=4e6
const width=640, height=360, fps=10, colours=96
// The film goes from `opening` to `seconds` after the first frame. Then the keys that go down or up.
const opening=.7, seconds=7.4, keys=[[3.2,'down','w'],[3.2,'down','Shift'],[3.4,'down','q'],[4.9,'up','q'],[5,'down','ArrowRight'],[5.9,'up','ArrowRight']]

async function film() {
  const host=await preview({build:{outDir:process.env.DIST||'dist'},preview:{host:'127.0.0.1',port:4195,strictPort:false,open:false}})
  const browser=await launch(), frames=[]
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    await page.addInitScript(()=>{
      const real=window.requestAnimationFrame.bind(window), waiting=[]
      let clock=null
      window.requestAnimationFrame=callback=>clock===null?real(callback):waiting.push(callback)
      window.advance=ms=>{
        clock??=performance.now()
        clock+=ms
        for (const callback of waiting.splice(0)) callback(clock)
      }
    })
    await page.goto(host.resolvedUrls.local[0]+'gioca.html?check=1&introduzione&ora='+startTime)
    await page.waitForFunction(()=>document.body.dataset.ready==='true')
    await page.addStyleTag({content:'*{transition:none!important}#coaching{display:none!important}'})
    await page.evaluate(()=>document.fonts.ready)
    // The frame already asked for still runs on the real clock.
    await page.evaluate(()=>window.advance(0))
    await page.waitForTimeout(100)
    for (let i=0;i<seconds*fps;i++) {
      for (const [at,what,key] of keys) if (Math.round(at*fps)===i) await page.keyboard[what](key)
      await page.evaluate(step=>{ for (let j=0;j<4;j++) window.advance(step/4) },1000/fps)
      if (i<opening*fps) continue
      const canvas=createCanvas(width,height), ink=canvas.getContext('2d')
      ink.imageSmoothingQuality='high'
      ink.drawImage(await loadImage(await page.screenshot()),0,0,width,height)
      frames.push(ink.getImageData(0,0,width,height).data)
    }
  } finally {
    await browser.close()
    await host.close()
  }
  return frames
}

const distance=(r,g,b,p,i)=>2*(r-p[3*i])**2+4*(g-p[3*i+1])**2+3*(b-p[3*i+2])**2

/** One palette for the whole film: the means of the groups of similar pixels. */
function palette(frames) {
  const sample=[]
  for (const [n,frame] of frames.entries()) for (let i=n*37%101;i<width*height;i+=101) sample.push(frame[4*i],frame[4*i+1],frame[4*i+2])
  const count=sample.length/3, p=new Float64Array(3*colours)
  for (let c=0;c<colours;c++) for (let k=0;k<3;k++) p[3*c+k]=sample[3*Math.floor(c*.618034%1*count)+k]
  for (let round=0;round<14;round++) {
    const sums=new Float64Array(4*colours)
    for (let i=0;i<count;i++) {
      const [r,g,b]=[sample[3*i],sample[3*i+1],sample[3*i+2]]
      let best=0, least=Infinity
      for (let c=0;c<colours;c++) { const d=distance(r,g,b,p,c); if (d<least) { least=d; best=c } }
      sums[4*best]+=r; sums[4*best+1]+=g; sums[4*best+2]+=b; sums[4*best+3]++
    }
    for (let c=0;c<colours;c++) if (sums[4*c+3]) for (let k=0;k<3;k++) p[3*c+k]=sums[4*c+k]/sums[4*c+3]
  }
  return Uint8Array.from(p,Math.round)
}

/**
 * LZW that accepts a colour within `loss` of the right one when it makes a longer match, or the pixel already on show.
 * Without it a film of a city weighs three times as much.
 */
function compress(frame,shown,p,loss) {
  const same=colours, clear=128, bytes=[], next=new Int16Array(4096*(colours+1))
  let bits=0, held=0, size=8, codes=clear+2
  const write=code=>{ held|=code<<bits; bits+=size; while (bits>=8) { bytes.push(held&255); held>>=8; bits-=8 } }
  const reset=()=>{ next.fill(0); codes=clear+2; size=8 }
  const fits=(i,c)=>c===same?shown[i]>=0?distance(frame[4*i],frame[4*i+1],frame[4*i+2],p,shown[i]):Infinity:distance(frame[4*i],frame[4*i+1],frame[4*i+2],p,c)
  // In the sky and on other even surfaces a wrong colour shows more.
  const green=i=>frame[4*i+1]+.5*frame[4*i]
  const allowed=i=>loss*Math.min(1,.12+(Math.abs(green(i)-green(Math.max(0,i-1)))+Math.abs(green(i)-green(Math.max(0,i-width))))/40)
  const nearest=i=>{
    let best=0, least=Infinity
    for (let c=0;c<colours;c++) { const d=fits(i,c); if (d<least) { least=d; best=c } }
    return fits(i,same)<=Math.max(least,allowed(i)/3)?same:best
  }
  write(clear)
  reset()
  let node=-1
  for (let i=0;i<width*height;i++) {
    let colour=-1
    if (node<0) node=colour=nearest(i)
    else {
      let least=allowed(i), to=0
      for (let c=0;c<=colours;c++) {
        const child=next[node*(colours+1)+c]
        if (!child) continue
        const d=fits(i,c)
        if (d<least) { least=d; colour=c; to=child }
      }
      if (to) node=to
      else {
        write(node)
        colour=nearest(i)
        if (codes<4096) {
          next[node*(colours+1)+colour]=codes
          if (codes++===1<<size) size++
        } else { write(clear); reset() }
        node=colour
      }
    }
    if (colour!==same) shown[i]=colour
  }
  write(node)
  write(clear+1)
  if (bits) bytes.push(held&255)
  return bytes
}

function gif(frames,p,loss) {
  const word=n=>[n&255,n>>8], shown=new Int16Array(width*height).fill(-1)
  const parts=[Buffer.from('GIF89a'),Buffer.from([...word(width),...word(height),0xf6,0,0,...p,...new Array(3*(128-colours)).fill(0)]),
    Buffer.from([0x21,0xff,11,...Buffer.from('NETSCAPE2.0'),3,1,0,0,0])]
  for (const frame of frames) {
    const data=compress(frame,shown,p,loss)
    parts.push(Buffer.from([0x21,0xf9,4,5,...word(100/fps),colours,0,0x2c,0,0,0,0,...word(width),...word(height),0,7]))
    for (let i=0;i<data.length;i+=255) parts.push(Buffer.from([Math.min(255,data.length-i),...data.slice(i,i+255)]))
    parts.push(Buffer.from([0]))
  }
  return Buffer.concat([...parts,Buffer.from([0x3b])])
}

const frames=await film(), colour=palette(frames)
let loss=600, file
do { file=gif(frames,colour,loss); console.log(`tolleranza ${Math.round(loss)} · ${(file.length/1e6).toFixed(2)} MB`); loss*=1.5 } while (file.length>limit && loss<3e4)
await writeFile(out,file)
console.log(`${out} · ${frames.length} fotogrammi, ${width} × ${height}`)
