// Usage: node scripts/views.mjs <output folder> [name=x,y,z,heading,pitch | name=seconds | name=corso:seconds | name=piedi:metres | name=walk:x,z,heading,pitch ...]
// With PHONE=1 the page has the size and the settings of a phone. PHONE=portrait captures the site vertically.
// Use name=pagina:fotografa.html?riferimento=settore-d1 for site pages, or name=pagina:gioca.html for the game with the HUD.
// name=avvio takes the first game frame with normal loading. name=avvio:mappa3d takes the first 3D map frame.
// Prefix a game pose with ombre: to capture the exact frame that redraws the shadow maps.
// name=prestazioni captures the results after a full 90-second flight.
// ORA=17:30 sets the time of day and GIORNO=2026-03-08 the date.
import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { launch } from './browser.mjs'
import { phone } from './phone.mjs'
import { timeQuery, tools } from './misure.mjs'

export { timeQuery }

const tour=[0,9,18,26,34,41,46,52,60,68,75,82,90].map(t=>['volo-'+String(t).padStart(2,'0'),String(t)])

async function siteView(page, base, value, path) {
  const target=new URL(value.slice(7),base)
  if (target.origin!==new URL(base).origin) throw new Error('URL della pagina non locale')
  await page.goto(target.href)
  if (await page.locator('#view').count()) {
    await page.waitForFunction(()=>document.body.dataset.ready==='true')
    if (!target.searchParams.has('mappa3d')) await page.waitForFunction(()=>performance.getEntriesByType('resource').some(
      entry=>entry.name.includes('/citta/mappa-') && performance.now()-entry.responseEnd>200,
    ))
  }
  if (new URL(page.url()).pathname.endsWith('/fotografa.html')) await page.locator('#photo-map[data-ready]').waitFor()
  await page.evaluate(async ()=>{
    await document.fonts.ready
    const images=[...document.images].filter(img=>img.hasAttribute('src'))
    for (const img of images) img.loading='eager'
    await Promise.all(images.map(img=>img.decode()))
  })
  await page.screenshot({path,quality:90})
}

async function firstView(page,base,params,path) {
  const view=new URL('gioca.html',base)
  view.search=params
  await page.goto(view.href)
  await page.waitForFunction(()=>window.firstGameFrame)
  const jpeg=await page.evaluate(()=>window.firstGameFrame)
  await writeFile(path,Buffer.from(jpeg,'base64'))
}

async function gameView(page, value) {
  await page.evaluate(async value=>{
    const {flight,visit,walkAt}=window.sim
    if (value.startsWith('piedi:')) {
      const metres=Number(value.slice(6))
      await visit(0)
      if (!Number.isFinite(metres) || !flight.land(walkAt(metres))) throw new Error('Partenza a piedi non valida')
      return window.sim.settle?.()
    }
    if (value.startsWith('walk:')) {
      const [x,z,heading,pitch]=value.slice(5).split(',').map(Number)
      await visit({x,y:flight.floor(x,z)+25,z,heading,pitch})
      if (![x,z,heading,pitch].every(Number.isFinite) || !flight.land({x,z,heading,pitch})) throw new Error('Partenza a piedi non valida')
      return window.sim.settle?.()
    }
    const route=value.startsWith('corso:')?'corso':'centro', n=value.replace('corso:','').split(',').map(Number)
    const start=n.length===1?n[0]:{x:n[0],y:n[1],z:n[2],heading:n[3],pitch:n[4]}
    if (visit) return visit(start,route)
    if (typeof start==='number') flight.reset(start)
    else flight.pose=start
  },value)
}

async function photoView(page, view) {
  const [width,height]=view.size
  await page.setViewportSize({width,height})
  await page.evaluate(async ({pose,fov,roll=0,centro,size})=>{
    const {camera,flight,scene,visit}=window.sim
    if (!camera) throw new Error('Esegui npm run build per aggiornare la modalità di cattura')
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const [x,y,z,heading,pitch]=pose, position={x,y,z,heading,pitch}
    await visit(position)
    // La quota della foto può essere sotto la distanza minima di volo.
    flight.pose=position
    flight.step=()=>{}
    camera.fov=fov
    // A photograph straightened afterwards has its optical centre away from the middle of the frame.
    if (centro) camera.setViewOffset(...size,(.5-centro[0])*size[0],(.5-centro[1])*size[1],...size)
    else camera.clearViewOffset()
    camera.updateProjectionMatrix()
    // Keep vegetation culling in sync with the photographic camera across visits.
    const update=window.sim.beforePhoto ??=scene.onBeforeRender
    scene.onBeforeRender=function (...args) {
      if (args[2]===camera) {
        camera.rotation.z=roll*Math.PI/180
        camera.updateMatrixWorld(true)
      }
      update.apply(this,args)
    }
  },view)
}

export async function captureViews(out, views, { photographic=false }={}) {
  await mkdir(out,{recursive:true})
  const host=await preview({build:{outDir:process.env.DIST||'dist'},preview:{host:'127.0.0.1',port:4190,strictPort:false,open:false}})
  try {
    const browser=await launch()
    try {
      const phoneMode=!photographic && process.env.PHONE
      const phoneOptions={...phone,deviceScaleFactor:1.35}
      if (phoneMode==='portrait') phoneOptions.viewport={width:390,height:844}
      const page=await browser.newPage(phoneMode?phoneOptions:{viewport:{width:1440,height:900}})
      await page.addInitScript(tools)
      if (views.some(([,view])=>view==='avvio' || typeof view==='string' && view.startsWith('avvio:'))) {
        await page.addInitScript(()=>{
          const mark=performance.mark.bind(performance)
          performance.mark=(name,options)=>{
            const entry=mark(name,options)
            if (name==='flight-ready') window.firstGameFrame=document.querySelector('#view').toDataURL('image/jpeg',.9).split(',')[1]
            return entry
          }
        })
      }
      let renderError
      page.on('console',m=>{
        if (m.type()==='error' && m.text().includes('THREE.WebGLProgram: Shader Error')) renderError ??= new Error(m.text())
        else if (['error','warning'].includes(m.type())) console.log(m.type(),m.text())
      })
      page.on('pageerror',e=>{ renderError ??= e })
      let playing=null
      const base=host.resolvedUrls.local[0]
      for (const [name,value] of views) {
        const path=join(out,name+'.jpg')
        if (!photographic && (value==='avvio' || value.startsWith('avvio:'))) {
          await firstView(page,base,value.slice(6),path)
          if (renderError) throw renderError
          playing=null
          continue
        }
        if (!photographic && value.startsWith('pagina:')) {
          await siteView(page,base,value,path)
          if (renderError) throw renderError
          playing=null
          continue
        }
        const measure=value==='prestazioni', shadows=!photographic && value.startsWith('ombre:')
        const query='?check=1'+(measure?'&dinamica':'&hud=0')+(photographic?timeQuery(value.scatto):timeQuery())
        if (playing!==query) {
          // A page opened in the narrow window left by a portrait photograph would load the phone version.
          if (photographic) await page.setViewportSize({width:1440,height:900})
          await page.goto(base+(photographic?'gioca.html':'')+query)
          await page.waitForFunction(()=>document.body.dataset.ready==='true')
          // Fix the wind before the first visit renders the shadows.
          if (!measure) await page.evaluate(()=>window.misure.freeze())
          playing=query
        }
        if (measure) {
          await page.click('#pause')
          await page.getByText('Prova prestazioni').click()
          await page.getByText('Prestazioni in volo').waitFor({timeout:150000})
          playing=null
        } else if (photographic) await photoView(page,value)
        else await gameView(page,shadows?value.slice(6):value)
        await page.waitForFunction(()=>!window.sim.blocks?.pages?.pending)
        if (!measure) await page.evaluate(()=>window.misure.settle())
        if (renderError) throw renderError
        if (shadows) {
          const jpeg=await page.evaluate(async ()=>{
            await window.misure.redrawShadows()
            return window.sim.renderer.domElement.toDataURL('image/jpeg',.9).split(',')[1]
          })
          await writeFile(path,Buffer.from(jpeg,'base64'))
        } else await page.screenshot({path,quality:90})
      }
      const info=playing?await page.evaluate(()=>{
        const {render,memory}=window.sim.renderer.info
        return {calls:render.calls,triangles:render.triangles,...memory}
      }):{}
      console.log(views.length+' viste in '+out,info)
    } finally {
      await browser.close()
    }
  } finally {
    await host.close()
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [out='.cache/views',...list]=process.argv.slice(2)
  const views=list.length?list.map(v=>{
    const at=v.indexOf('=')
    if (at<=0 || at===v.length-1) throw new Error('Vista non valida: '+v)
    return [v.slice(0,at),v.slice(at+1)]
  }):tour
  await captureViews(out,views)
}
