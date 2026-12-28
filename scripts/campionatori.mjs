// Counts the texture units that the compiled shaders use: node scripts/campionatori.mjs   (PHONE=1 for the phone settings, DIST=<build>)
// Browsers give at least 16 per fragment shader; the ground, with the shadow maps that the lit materials add, must stay below.
import { preview } from 'vite'
import { launch } from './browser.mjs'
import { phone } from './phone.mjs'

const host=await preview({build:{outDir:process.env.DIST||'dist'},preview:{host:'127.0.0.1',port:4191,strictPort:false,open:false}})
const browser=await launch()
try {
  const page=await browser.newPage(process.env.PHONE?{...phone,deviceScaleFactor:1.35}:{viewport:{width:1440,height:900}})
  await page.goto(host.resolvedUrls.local[0]+'?check=1&hud=0')
  await page.waitForFunction(()=>document.body.dataset.ready==='true')
  const walk=[-487,-1521,4.4,0]
  await page.evaluate(async ([x,z,heading,pitch])=>{
    const {flight,visit,walkAt}=window.sim
    await visit({x,y:flight.floor(x,z)+25,z,heading,pitch})
    flight.land({x,z,heading,pitch})
    await window.sim.settle()
  },walk)
  await page.waitForTimeout(1500)
  const result=await page.evaluate(()=>{
    const {renderer}=window.sim, gl=renderer.getContext()
    const samplers=new Set([gl.SAMPLER_2D,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_CUBE,gl.SAMPLER_3D,gl.SAMPLER_2D_ARRAY,gl.INT_SAMPLER_2D,gl.UNSIGNED_INT_SAMPLER_2D])
    return renderer.info.programs.map(p=>{
      let n=0
      const count=gl.getProgramParameter(p.program,gl.ACTIVE_UNIFORMS)
      for (let i=0;i<count;i++) {
        const u=gl.getActiveUniform(p.program,i)
        if (samplers.has(u.type)) n+=u.size
      }
      return {key:String(p.cacheKey).slice(0,60),n,terrain:String(p.cacheKey).includes('terrain')}
    })
  })
  const terrain=result.filter(r=>r.terrain)
  console.log('programmi',result.length,'· massimo',Math.max(...result.map(r=>r.n)),'· terreno',terrain.map(r=>r.n).join(','),'· MAX_TEXTURE_IMAGE_UNITS',await page.evaluate(()=>window.sim.renderer.getContext().getParameter(0x8872)))
} finally {
  await browser.close()
  await host.close()
}
