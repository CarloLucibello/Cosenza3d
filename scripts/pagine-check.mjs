// After npm run build. A real WebGL upload, two overlapping neighbourhoods, late replies and an unavailable server.
import assert from 'node:assert/strict'
import { launch } from './browser.mjs'
import { go, openGame, parsePose, serve } from './misure.mjs'

const host=await serve(process.env.DIST||'dist'), browser=await launch(), errors=[]
const far='220,300,-840,175,-16', duomo='piedi:471', corso='-494,254,-1115,350,-12', between='-546,260,-1275,336,-15'
const state=page=>page.evaluate(()=>{
  const {blocks,renderer,scene}=window.sim
  const {resident,bytes,transferred,failures}=blocks.pages
  const photo=scene.getObjectByName('photostone').material.map
  return {resident,bytes,transferred,failures,textures:renderer.info.memory.textures,
    photo:photo.isCompressedTexture?'dettaglio':'anteprima'}
})
const move=async (page,pose)=>{
  await go(page,parsePose(pose))
  return state(page)
}
try {
  const single=await openGame(browser,host.url,{errors,prepare:async page=>{
    await page.route('**/citta/indice-*.json',async route=>{
      const response=await route.fetch(), index=await response.json()
      index.pages=index.pages.filter(p=>p.width===256 && p.height===248)
      await route.fulfill({response,json:index})
    })
  }})
  const photo=await move(single.page,duomo)
  assert.equal(photo.photo,'dettaglio')
  assert.equal(photo.resident.length,1)
  assert.equal((await move(single.page,far)).bytes,0)
  console.log('Solo campione fotografico del Duomo · byte letti',photo.transferred,'residenti',photo.bytes)
  await single.context.close()

  const {page,context}=await openGame(browser,host.url,{errors})
  const base=await move(page,far)
  assert.equal(base.bytes,0)
  const shared=await move(page,corso)
  assert.equal(shared.resident.length,2)
  const signs=shared.resident.find(p=>p.refs===2), facade=shared.resident.find(p=>p.refs===1)
  assert.ok(signs && facade)
  assert.ok(facade.bytes<signs.bytes)
  const both=await move(page,between)
  assert.ok(both.resident.length>1)
  assert.ok(both.resident.some(p=>p.file===signs.file))
  const back=await move(page,corso)
  assert.deepEqual(back.resident,shared.resident)
  assert.equal(back.transferred,both.transferred)
  assert.equal(back.textures,shared.textures)
  console.table([base,shared,both,back].map(({resident,bytes,transferred,textures})=>({pagine:resident.length,bytes,transferred,textures})))

  for (let lap=0;lap<3;lap++) {
    await page.evaluate(h=>window.sim.setTime(h),lap%2?17:9)
    const near=await move(page,duomo)
    assert.equal(near.photo,'dettaglio')
    assert.ok(near.resident.length>=2)
    assert.equal(near.failures,0)
    const away=await move(page,far)
    assert.equal(away.photo,'anteprima')
    assert.equal(away.bytes,0)
    assert.equal(away.textures,base.textures)
  }
  assert.deepEqual(errors,[])

  const waiting=Promise.withResolvers()
  let hold=true
  await page.route('**/citta/pagina-*.ktx2',async route=>{
    if (!hold) return route.fulfill({status:503,body:''})
    await waiting.promise
    await route.continue()
  })
  const before=await state(page)
  const asked=page.waitForRequest('**/citta/pagina-*.ktx2')
  await page.evaluate(()=>window.sim.visit({x:90,y:270,z:38,heading:123,pitch:-12}))
  await asked
  assert.equal((await state(page)).photo,'anteprima')
  await move(page,far)
  waiting.resolve()
  await page.waitForFunction(n=>{
    const {transferred,inFlight}=window.sim.blocks.pages
    return transferred>n && !inFlight
  },before.transferred)
  assert.equal((await state(page)).bytes,0)
  hold=false
  const failed=await move(page,duomo)
  assert.ok(failed.failures>0)
  assert.equal(failed.bytes,0)
  assert.equal(failed.photo,'anteprima')
  assert.ok(errors.every(e=>e.includes('503')),errors.join('\n'))
  await context.close()

  const requests=[]
  const phone=await openGame(browser,host.url,{phoneMode:true,errors,prepare:async page=>{
    page.on('request',req=>{ if (/\/(?:pagina-.*\.ktx2|pagine-.*\.js)$/.test(req.url())) requests.push(req.url()) })
  }})
  await go(phone.page,parsePose(duomo))
  await go(phone.page,parsePose(between))
  assert.deepEqual(requests,[])
  assert.equal(await phone.page.evaluate(()=>window.sim.blocks.pages),undefined)
  await phone.context.close()
  assert.ok(errors.every(e=>e.includes('503')),errors.join('\n'))
  console.log('Pagine OK · condivisione, tre giri, cambio di luce, salto in attesa, HTTP 503 e telefono')
} finally {
  await browser.close()
  await host.close()
}
