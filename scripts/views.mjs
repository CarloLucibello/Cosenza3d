// Usage: node scripts/views.mjs <output folder> [name=x,y,z,heading,pitch | name=seconds | name=corso:seconds | name=piedi:metres ...]
// With PHONE=1 the page has the size and the settings of a phone.
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { launch } from './browser.mjs'
import { phone } from './phone.mjs'

const tour=[0,9,18,26,34,41,46,52,60,68,75,82,90].map(t=>['volo-'+String(t).padStart(2,'0'),String(t)])
const [out='.cache/views',...list]=process.argv.slice(2)
const views=list.length?list.map(v=>v.split('=')):tour
await mkdir(out,{recursive:true})
const host=await preview({build:{outDir:process.env.DIST||'dist'},preview:{host:'127.0.0.1',port:4190,strictPort:false,open:false}})
const browser=await launch()
try {
  const page=await browser.newPage(process.env.PHONE?{...phone,deviceScaleFactor:1.35}:{viewport:{width:1440,height:900}})
  page.on('console',m=>{ if (['error','warning'].includes(m.type())) console.log(m.type(),m.text()) })
  page.on('pageerror',e=>console.log('pageerror',String(e)))
  await page.goto(host.resolvedUrls.local[0]+'?check=1&hud=0')
  await page.waitForFunction(()=>document.body.dataset.ready==='true')
  for (const [name,value] of views) {
    await page.evaluate(async value=>{
      const {flight,visit,walkAt}=window.sim
      if (value.startsWith('piedi:')) {
        const metres=Number(value.slice(6))
        await visit(0)
        if (!Number.isFinite(metres) || !flight.land(walkAt(metres))) throw new Error('Partenza a piedi non valida')
        return
      }
      const route=value.startsWith('corso:')?'corso':'centro', n=value.replace('corso:','').split(',').map(Number)
      const start=n.length===1?n[0]:{x:n[0],y:n[1],z:n[2],heading:n[3],pitch:n[4]}
      if (visit) return visit(start,route)
      if (typeof start==='number') flight.reset(start)
      else flight.pose=start
    },value)
    await page.waitForTimeout(150)
    await page.screenshot({path:join(out,name+'.jpg'),quality:90})
  }
  const info=await page.evaluate(()=>{
    const {render,memory}=window.sim.renderer.info
    return {calls:render.calls,triangles:render.triangles,...memory}
  })
  console.log(views.length+' viste in '+out,info)
} finally {
  await browser.close()
  await host.close()
}
