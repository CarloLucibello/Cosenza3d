// Usage: node scripts/views.mjs <output folder> [name=x,y,z,heading,pitch | name=seconds | name=corso:seconds | name=piedi:metres ...]
// With PHONE=1 the page has the size and the settings of a phone. PHONE=portrait captures the site vertically.
// For pages outside the game use name=pagina:contribuisci.html?settore=d1
// REPORT_PHOTO=<file> attaches a photo to a screenshot of segnala.html.
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { launch } from './browser.mjs'
import { phone } from './phone.mjs'

const tour=[0,9,18,26,34,41,46,52,60,68,75,82,90].map(t=>['volo-'+String(t).padStart(2,'0'),String(t)])
const [out='.cache/views',...list]=process.argv.slice(2)
const views=list.length?list.map(v=>{
  const at=v.indexOf('=')
  if(at<=0 || at===v.length-1) throw new Error('Vista non valida: '+v)
  return [v.slice(0,at),v.slice(at+1)]
}):tour
await mkdir(out,{recursive:true})
const host=await preview({build:{outDir:process.env.DIST||'dist'},preview:{host:'127.0.0.1',port:4190,strictPort:false,open:false}})
const browser=await launch()
try {
  const phoneOptions={...phone,deviceScaleFactor:1.35}
  if (process.env.PHONE==='portrait') phoneOptions.viewport={width:390,height:844}
  const page=await browser.newPage(process.env.PHONE?phoneOptions:{viewport:{width:1440,height:900}})
  page.on('console',m=>{ if (['error','warning'].includes(m.type())) console.log(m.type(),m.text()) })
  page.on('pageerror',e=>console.log('pageerror',String(e)))
  let playing=false
  for (const [name,value] of views) {
    if (value.startsWith('pagina:')) {
      const target=new URL(value.slice(7),host.resolvedUrls.local[0])
      if (target.origin!==new URL(host.resolvedUrls.local[0]).origin) throw new Error('URL della pagina non locale')
      await page.goto(target.href)
      if (target.pathname.endsWith('/contribuisci.html')) await page.waitForFunction(()=>document.body.dataset.atlasReady==='true')
      const reportPhoto=target.pathname.endsWith('/segnala.html') && process.env.REPORT_PHOTO
      if (reportPhoto) {
        await page.locator('#photo-file').setInputFiles(reportPhoto)
        await page.locator('#photo-preview').waitFor({state:'visible'})
      }
      await page.evaluate(async ()=>{
        await document.fonts.ready
        const images=[...document.images].filter(img=>img.hasAttribute('src'))
        for(const img of images) img.loading='eager'
        await Promise.all(images.map(img=>img.decode()))
      })
      if (reportPhoto && process.env.PHONE) await page.evaluate(id=>{
        (document.getElementById(id) || document.getElementById('photo-section')).scrollIntoView({block:'start'})
      },target.hash.slice(1))
      await page.screenshot({path:join(out,name+'.jpg'),quality:90,fullPage:!!reportPhoto && !process.env.PHONE})
      playing=false
      continue
    }
    if (!playing) {
      await page.goto(host.resolvedUrls.local[0]+'?check=1&hud=0')
      await page.waitForFunction(()=>document.body.dataset.ready==='true')
      playing=true
    }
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
    if (await page.evaluate(()=>window.sim.waitForWest?.())) await page.waitForFunction(()=>(window.sim.westOpacity?.()??1)===1)
    await page.waitForTimeout(150)
    await page.screenshot({path:join(out,name+'.jpg'),quality:90})
  }
  const info=playing?await page.evaluate(()=>{
    const {render,memory}=window.sim.renderer.info
    return {calls:render.calls,triangles:render.triangles,...memory}
  }):{}
  console.log(views.length+' viste in '+out,info)
} finally {
  await browser.close()
  await host.close()
}
