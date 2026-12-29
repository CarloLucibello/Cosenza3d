// DIST=<build> node scripts/alberi-check.mjs
import assert from 'node:assert/strict'
import { tourPose } from '../src/flight.ts'
import { launch } from './browser.mjs'
import { go, openGame, serve } from './misure.mjs'

// Straddle a refresh of the instance buffers with two nearly identical frames.
async function crossing({heading,step}) {
  const {renderer,scene,flight}=window.sim, gl=renderer.getContext()
  const {drawingBufferWidth:w,drawingBufferHeight:h}=gl
  const trees=scene.getObjectByName('Alberi').userData, {far}=trees.sets
  const {x,z}=flight.pose, angle=heading*Math.PI/180
  const distance=trees.step??step
  async function frame(t) {
    flight.pose.x=x+t*Math.sin(angle)
    flight.pose.z=z-t*Math.cos(angle)
    await window.misure.frames(1)
    const pixels=new Uint8Array(w*h*4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    return {pixels,version:far.buffer.version}
  }
  const a=await frame(distance-.00005), b=await frame(distance+.00005)
  if (b.version!==a.version+1) throw new Error('Aggiornamento delle piante non rilevato')
  if (!a.pixels.some(Boolean) || !b.pixels.some(Boolean)) throw new Error('Fotogramma vuoto')
  let changed=0
  for (let i=0;i<a.pixels.length;i+=4) {
    const delta=Math.abs(a.pixels[i]-b.pixels[i])+Math.abs(a.pixels[i+1]-b.pixels[i+1])+Math.abs(a.pixels[i+2]-b.pixels[i+2])
    if (delta>3*25) changed++
  }
  return changed
}

const server=await serve(process.env.DIST||'dist'), browser=await launch()
try {
  for (const phoneMode of [false,true]) {
    const errors=[], {page,context}=await openGame(browser,server.url,{phoneMode,deviceScaleFactor:1.35,errors})
    await page.evaluate(()=>window.misure.freeze())
    const step=phoneMode?9:4, samples=[]
    for (const [route,times] of [['corso',[40,41,42,43,44,45,46,47,48,49,50]],['centro',[0,30,51,52,53,54,55,56,57,58,59,60,61]]]) {
      for (const t of times) {
        const p=tourPose(t,route), angle=p.heading*Math.PI/180
        await go(page,{kind:'fly',...p,x:p.x-step*Math.sin(angle),z:p.z+step*Math.cos(angle)})
        samples.push(await page.evaluate(crossing,{heading:p.heading,step}))
      }
    }
    assert.deepEqual(errors,[])
    console.log(phoneMode?'Telefono':'Computer',samples.length,'passaggi, pixel cambiati',samples.reduce((a,b)=>a+b,0),'massimo',Math.max(...samples))
    await context.close()
  }
} finally {
  await browser.close()
  await server.close()
}
