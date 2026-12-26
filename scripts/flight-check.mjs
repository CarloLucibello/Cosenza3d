import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { join } from 'node:path'

const args=process.argv.slice(2)
const out=process.env.FLIGHT_OUTPUT || '.cache/flight'
await mkdir(out,{recursive:true})
const host=await preview({preview:{host:'127.0.0.1',port:4183,strictPort:false,open:false}})
const url=host.resolvedUrls.local[0]+'?check=1'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
const errors=[]
async function open(touch=false) {
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},isMobile:touch,hasTouch:touch})
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()) })
  page.on('pageerror',err=>errors.push(String(err)))
  await page.goto(url)
  return page
}
const ready=page=>page.waitForFunction(()=>document.body.dataset.ready==='true')
const pose=page=>page.evaluate(()=>window.sim.flight.pose)
const shot=(page,name)=>page.screenshot({path:join(out,name+'.jpg'),quality:92})
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))

async function controls(page) {
  const start=await pose(page)
  await page.keyboard.down('w')
  await page.waitForFunction(z=>window.sim.flight.pose.z>z+2,start.z)
  await page.keyboard.up('w')
  await page.waitForFunction(()=>window.sim.flight.speed<.05)
  await page.keyboard.down('e')
  await page.waitForFunction(y=>window.sim.flight.pose.y>y+1,start.y)
  await page.keyboard.up('e')
  await page.mouse.move(640,400)
  await page.mouse.down()
  await page.mouse.move(710,428,{steps:5})
  await page.mouse.up()
  assert.ok((await pose(page)).heading>start.heading+6)
  await page.keyboard.press('r')
  assert.deepEqual(await pose(page),start)
  await page.click('#pins')
  assert.ok(await page.locator('#marks').isHidden())
  await page.click('#pins')
  await page.click('#mini')
  await page.locator('#content button').nth(1).click()
  assert.ok((await pose(page)).z>-50)
  await page.click('#home')
  await page.click('#guide')
  await page.waitForFunction(()=>window.sim.flight.elapsed>.15)
  await page.click('#pause')
  const paused=await pose(page)
  await sleep(220)
  assert.deepEqual(await pose(page),paused)
  await page.click('#resume')
  await page.keyboard.press('a')
  await page.click('#home')
  assert.deepEqual(await pose(page),start)
  console.log('Desktop: movimento, frenata, salita, sguardo, ritorno, etichette, mappa e pausa OK')
}

async function mobile() {
  const page=await open(true)
  await page.locator('#rotate[open]').waitFor()
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#rotate').isVisible())
  await shot(page,'verticale')
  await page.setViewportSize({width:844,height:390})
  await ready(page)
  await page.waitForFunction(()=>!document.querySelector('#rotate').open)
  await page.evaluate(()=>document.fonts.ready)
  await shot(page,'orizzontale')
  const pads=await page.locator('.stick').evaluateAll(nodes=>nodes.map(el=>{
    const b=el.getBoundingClientRect()
    return {x:b.x+b.width/2,y:b.y+b.height/2}
  }))
  const cd=await page.context().newCDPSession(page)
  const touch=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints})
  const start=await pose(page)
  await touch('touchStart',[{...pads[0],id:1}])
  await touch('touchStart',[{...pads[0],id:1},{...pads[1],id:2}])
  await touch('touchMove',[{x:pads[0].x,y:pads[0].y-28,id:1},{x:pads[1].x+19,y:pads[1].y-24,id:2}])
  await page.waitForFunction(p=>{
    const q=window.sim.flight.pose
    return q.y>p.y+1 && q.z>p.z+1 && q.heading>p.heading+2
  },start)
  await touch('touchEnd',[])
  await page.waitForFunction(()=>window.sim.flight.speed<.08)
  await page.tap('#home')
  assert.deepEqual(await pose(page),start)
  await page.tap('#guide')
  await page.waitForFunction(()=>window.sim.flight.elapsed>.15)
  await page.setViewportSize({width:390,height:844})
  await page.locator('#rotate[open]').waitFor()
  const frozen=await page.evaluate(()=>window.sim.flight.elapsed)
  await page.keyboard.down('w')
  await sleep(350)
  await page.keyboard.up('w')
  assert.equal(await page.evaluate(()=>window.sim.flight.elapsed),frozen)
  await page.setViewportSize({width:844,height:390})
  await page.waitForFunction(t=>window.sim.flight.elapsed>t+.1,frozen)
  assert.ok(await page.evaluate(()=>window.sim.flight.elapsed)<frozen+2)
  await page.tap('#guide')
  await page.tap('#help')
  assert.ok(await page.locator('#panel').isVisible())
  await page.tap('#close')
  await page.close()
  console.log('Touch emulato: blocco verticale, due leve simultanee, rientro, pausa per rotazione e ripresa OK')
}

async function benchmark(page,seconds) {
  const runtime=await page.evaluate(()=>{
    const gl=window.sim.renderer.getContext()
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    return {
      gpu:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      size:[gl.drawingBufferWidth,gl.drawingBufferHeight],
      readyMs:performance.getEntriesByName('flight-ready')[0].startTime,
      transferBytes:[...performance.getEntriesByType('resource'),...performance.getEntriesByType('navigation')].reduce((a,r)=>a+r.transferSize,0)
    }
  })
  console.log('Avvio misura',runtime)
  const progress=setInterval(async ()=>{
    const stats=await page.evaluate(()=>[window.sim.flight.elapsed,performance.memory?.usedJSHeapSize]).catch(()=>null)
    if (stats) console.log('Secondi di volo, byte heap JS',stats)
  },30000)
  try {
    const report=await page.evaluate(seconds=>new Promise(resolve=>{
      const {flight,renderer}=window.sim
      const samples=[], heaps=[]
      let last=0,start=0,restarts=0
      flight.reset()
      flight.elapsed=0
      function measure(now) {
        if (!start) start=now
        if (last) samples.push(now-last)
        last=now
        const elapsed=(now-start)/1000
        if (elapsed>=heaps.length*15) heaps.push({
          seconds:Math.round(elapsed),heap:performance.memory?.usedJSHeapSize,
          textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,
          calls:renderer.info.render.calls,triangles:renderer.info.render.triangles
        })
        if (elapsed>=seconds || (flight.elapsed===null && seconds<=90)) {
          const sorted=samples.slice().sort((a,b)=>a-b)
          const percentile=p=>sorted[Math.ceil(p*sorted.length)-1]
          resolve({seconds:elapsed,frames:samples.length,medianFps:1000/percentile(.5),p95Ms:percentile(.95),maxMs:sorted.at(-1),over100ms:samples.filter(x=>x>100).length,restarts,heaps})
          return
        }
        if (flight.elapsed===null) {flight.reset(); flight.elapsed=0; restarts++}
        requestAnimationFrame(measure)
      }
      requestAnimationFrame(measure)
    }),seconds)
    const result={browser:browser.version(),...runtime,...report}
    await writeFile(join(out,'performance-'+seconds+'.json'),JSON.stringify(result,null,2)+'\n')
    console.log(JSON.stringify(result))
  } finally {clearInterval(progress)}
}

try {
  const page=await open()
  await ready(page)
  await page.evaluate(()=>document.fonts.ready)
  if (args.includes('--benchmark') || args.includes('--soak')) {
    await sleep(1000)
    await benchmark(page,args.includes('--soak')?600:90)
  } else {
    await controls(page)
    for (const [t,name] of [[0,'confluenza'],[37,'duomo'],[63,'castello'],[90,'panorama']]) {
      await page.evaluate(t=>{window.sim.flight.reset(t)},t)
      await sleep(300)
      await shot(page,name)
    }
    await page.close()
    await mobile()
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  await host.close()
}
