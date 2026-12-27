// Browser check of the dynamic resolution, with a synthetic GPU: node scripts/risoluzione-check.mjs (after npm run build).
// requestAnimationFrame is replaced by a clock that advances by the interval a model gives for the size of the canvas,
// so that the frame times do not depend on the computer that runs the check.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launch } from './browser.mjs'
import { phone } from './phone.mjs'

const host=await preview({build:{outDir:process.env.DIST||'dist'},preview:{host:'127.0.0.1',port:4312,strictPort:false,open:false}})
const browser=await launch()
const vsync=1000/60
async function open(query,model) {
  const context=await browser.newContext({...phone,deviceScaleFactor:1.35}), page=await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()) })
  await page.addInitScript(model=>{
    let fake=1000, lastScale=null
    Object.assign(window,{__model:model,__log:[],__fake:()=>fake})
    window.requestAnimationFrame=cb=>setTimeout(()=>{
      const canvas=document.getElementById('view'), m=window.__model
      const cost=m.base+m.perMpx*(canvas?canvas.width*canvas.height/1e6:.6)
      fake+=Math.ceil(cost/m.vsync-1e-9)*m.vsync
      cb(fake)
      const r=window.sim?.resolution()
      if (r && r.scale!==lastScale) { lastScale=r.scale; window.__log.push([Math.round(fake/100)/10,r.scale,canvas.width]) }
    },0)
  },model)
  await page.goto(host.resolvedUrls.local[0]+'?check=1'+query)
  await page.waitForFunction(()=>document.body.dataset.ready==='true',null,{timeout:120000})
  return {page,context,errors}
}
const until=(page,seconds)=>page.waitForFunction(s=>window.__fake()>=s*1000,seconds,{timeout:300000,polling:200})
const log=page=>page.evaluate(()=>window.__log)
try {
  // 40 ms per frame at full size, 33 ms one step lower: the first step is enough.
  const slow={base:4,perMpx:60,vsync}
  {
    const {page,context,errors}=await open('&hud=0&dinamica',slow)
    await until(page,40)
    const changes=await log(page)
    assert.deepEqual(changes.map(c=>c[1]).slice(0,2),[1,.85],'deve scendere di un passo: '+JSON.stringify(changes))
    assert.ok(changes[1][0]<20,'deve decidere in pochi secondi: '+JSON.stringify(changes))
    assert.ok(changes[1][2]<changes[0][2],'il canvas deve rimpicciolirsi')
    assert.deepEqual(errors,[])
    await context.close()
    console.log('scende a',changes[1][1],'dopo',changes[1][0],'s:',JSON.stringify(changes))
  }
  // Without ?dinamica a ?check page stays as it is, whatever the speed.
  {
    const {page,context}=await open('&hud=0',slow)
    await until(page,40)
    assert.equal((await log(page)).length,1)
    await context.close()
  }
  // The pause panel shows the real resolution, and says when it changed.
  for (const [name,model,changed] of [['lenta',slow,true],['veloce',{base:3,perMpx:10,vsync},false]]) {
    const {page,context}=await open('&dinamica',model)
    await page.click('#pause')
    await page.click('text=Prova prestazioni')
    await page.waitForFunction(()=>document.querySelector('#content')?.textContent.includes('FPS mediani'),null,{timeout:300000,polling:300})
    const text=await page.innerText('#content'), width=(await log(page)).at(-1)[2]
    assert.equal(text.includes('Risoluzione più frequente'),changed,name+': '+text)
    assert.equal(text.includes('Altre risoluzioni · 1139 × 526'),changed,name+': '+text)
    assert.ok(text.includes(changed?'968 × 447':'1139 × 526'),name+': '+text)
    await context.close()
    console.log(name,'->',text.replace(/\n+/g,' | '),width)
  }
  // The HTML does not move when the canvas changes size.
  const rects=[]
  for (const scale of ['1','0.6']) {
    const {page,context}=await open('&scala='+scale,{base:3,perMpx:10,vsync})
    rects.push(await page.evaluate(()=>[...document.querySelectorAll('#hud button,#hud [id$=stick],#hud canvas,#view,#reticle')].map(e=>e.id+':'+['x','y','width','height'].map(k=>Math.round(e.getBoundingClientRect()[k]*10)/10))))
    await context.close()
  }
  assert.deepEqual(rects[0],rects[1],'l’interfaccia non deve muoversi')
  console.log('Risoluzione dinamica: controlli del browser superati')
} finally {
  await browser.close()
  await host.close()
}
