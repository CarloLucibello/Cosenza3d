import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { launch, launchProfile } from './browser.mjs'
import { go, tools } from './misure.mjs'
import { checkLimits, measureComputer, measurePhone } from './phone.mjs'
import extensions from '../src/estensioni.json' with {type:'json'}

const args=process.argv.slice(2)
const out=process.env.FLIGHT_OUTPUT || '.cache/flight'
await mkdir(out,{recursive:true})
const host=await preview({build:{outDir:process.env.DIST||'dist'},preview:{host:'127.0.0.1',port:4183,strictPort:false,open:false}})
const url=host.resolvedUrls.local[0]+'?check=1'
const browser=await launch()
const errors=[]
async function open(query='',context) {
  const page=context?await context.newPage():await browser.newPage({viewport:{width:1440,height:900}})
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()) })
  page.on('pageerror',err=>errors.push(String(err)))
  await page.goto(url+query,{waitUntil:'domcontentloaded'})
  return page
}
const ready=page=>page.waitForFunction(()=>document.body.dataset.ready==='true')
const loading=(page,screen)=>page.waitForFunction(screen=>{
  const bar=document.querySelector(screen+' #loading-progress')
  return bar?.offsetWidth>0 && bar.position>0 && bar.position<1 &&
    document.querySelector('#loading-percent').textContent===bar.value+'%'
},screen)
const pose=page=>page.evaluate(()=>window.sim.flight.pose)
const arrival=page=>page.locator('#panel').waitFor({state:'hidden'})
const westRequests=page=>page.evaluate(()=>performance.getEntriesByType('resource')
  .filter(resource=>new URL(resource.name).pathname.endsWith('/ovest.webp')).length)
const shot=(page,name)=>page.screenshot({path:join(out,name+'.jpg'),quality:92})
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))

// A point of the large map, given in metres. `district` is the area on show, as in src/areas.ts.
async function mapPixel(page,x,z,district) {
  return await page.locator('#atlas').evaluate((canvas,{x,z,district})=>{
    district??=window.sim.flight.area
    const r=canvas.getBoundingClientRect(), scale=Math.min(canvas.width/(district.width+120),canvas.height/(district.depth+120))
    const shown=Math.min(r.width/canvas.width,r.height/canvas.height)*scale
    return [r.x+r.width/2+(x-district.x)*shown,r.y+r.height/2+(z-district.z)*shown]
  },{x,z,district})
}
const tapMap=async (page,...point)=>page.mouse.click(...await mapPixel(page,...point))

// Address and coordinates of the player, and of the point under a long press.
async function mapPoint(page,hold=async (x,y)=>{
  await page.mouse.move(x,y)
  await page.mouse.down()
  await sleep(500)
  await page.mouse.up()
}) {
  const corso={x:-375,z:-975,width:750,depth:1050}, words=()=>page.locator('#point b').allTextContents()
  await page.click('#mini')
  await page.locator('#areas button').filter({hasText:'Corso Mazzini'}).click()
  await page.waitForFunction(()=>!/Ricerca|Nessuna/.test(document.querySelector('#point b').textContent))
  const here=await words(), at=await mapPixel(page,-542,-1356,corso)
  await hold(...at)
  assert.ok(await page.locator('#panel').isVisible(),'Leggere un punto non fa partire il volo')
  const [address,gps]=await words()
  assert.match(address,/^(Corso|Via|Viale|Piazza) .+ \d+/)
  const [lat,lon]=gps.split(', ').map(Number)
  assert.ok(Math.hypot((lat-39.30180)*111e3,(lon-16.25264)*86e3)<4,gps)
  assert.ok(await page.locator('#spot').isVisible())
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{async writeText(text){window.copied=text}}}))
  for (const [i,value] of [address,gps].entries()) {
    await page.locator('#point button').nth(i).click()
    assert.match((await words())[i],/^(Copiato|Via|Corso|Viale|Piazza|\d)/)
    assert.equal(await page.evaluate(()=>window.copied),value)
  }
  await page.keyboard.press('Escape')
  await page.locator('#panel').waitFor({state:'hidden'})
  console.log('Punto della mappa OK · '+here.join(' · ')+' · '+address)
}

async function largeMap(page) {
  await mapPoint(page)
  const start=await pose(page), closed=()=>page.locator('#panel').waitFor({state:'hidden'})
  await page.click('#mini')
  assert.equal(await page.locator('#locations').getByText(/guidat[ao]/i).count(),0)
  await tapMap(page,-592,-1420)
  await closed()
  assert.deepEqual([(await pose(page)).x,(await pose(page)).z],[-545,-1350],'Il punto di Piazza Bilotti')
  await page.click('#mini')
  // The caption of Vaglio Lise is written above its dot.
  await tapMap(page,26,-3162-90)
  await closed()
  assert.deepEqual([(await pose(page)).x,(await pose(page)).z],[-118,-3150],'La scritta di Vaglio Lise')
  await page.click('#mini')
  const [x,z]=[-2880,340], [px]=await mapPixel(page,x,z), [aside]=await mapPixel(page,x+100,z)
  const metresPerPixel=100/(aside-px)
  await tapMap(page,x,z)
  await closed()
  const p=await pose(page), a=p.heading*Math.PI/180
  // Click coordinates are rounded to whole pixels.
  assert.ok(Math.hypot(p.x+110*Math.sin(a)-x,p.z-110*Math.cos(a)-z)<2*metresPerPixel,'Un punto qualsiasi finisce davanti al drone')
  assert.ok(p.pitch<-25)
  await page.click('#mini')
  await tapMap(page,1250,-5600)
  assert.match(await page.locator('#locate-status').textContent(),/fuori dall’area/)
  await page.locator('#travel button').last().click()
  await page.locator('#areas').getByRole('button',{name:'Centro storico',exact:true}).click()
  const oldTown={x:0,z:0,width:1000,depth:1000}
  await tapMap(page,77,48,oldTown)
  await closed()
  await page.waitForFunction(()=>window.sim.flight.walker && document.querySelector('#location').textContent==='Piazza Duomo')
  await page.getByRole('heading',{name:'Ora sei a piedi'}).waitFor()
  assert.deepEqual(await page.locator('#tip-body kbd').allTextContents(),['W','A','S','D','↑','←','↓','→'])
  await page.click('#tip-close')
  await page.click('#mini')
  assert.equal(await page.locator('#locations').getByText(/guidat[ao]/i).count(),0)
  await page.locator('#areas').getByRole('button',{name:'Centro storico',exact:true}).click()
  await tapMap(page,-150,120,oldTown)
  await closed()
  const foot=await pose(page)
  assert.ok(Math.hypot(foot.x+150,foot.z-120)<50 && await page.evaluate(()=>!!window.sim.flight.walker),'A piedi si parte vicino al punto toccato')
  await page.keyboard.press('t')
  await page.keyboard.press('r')
  assert.deepEqual(await pose(page),start)
  console.log('Mappa grande OK · luoghi, scritte, punti qualsiasi in volo e a piedi, limite della città')
}

async function firstFlight(page) {
  const tip=page.getByRole('heading',{name:'Sei ai comandi del drone'}), shortcut=page.locator('#tutorial-start')
  const start=await pose(page)
  await tip.waitFor()
  assert.deepEqual(await page.locator('#tip-body kbd').allTextContents(),['W','A','S','D','↑','←','↓','→'])
  await shortcut.waitFor()
  await shortcut.waitFor({state:'hidden',timeout:20000})
  assert.ok(await tip.isVisible(),'Il promemoria resta dopo la scomparsa del pulsante')
  await page.click('#help')
  await page.getByRole('button',{name:'Avvia il tutorial',exact:true}).click()
  await page.getByRole('heading',{name:'1/3 · Muoviti'}).waitFor()
  assert.deepEqual(await pose(page),start)
  await page.keyboard.down('w')
  await page.waitForFunction(z=>window.sim.flight.pose.z>z+2,start.z)
  await page.keyboard.up('w')
  for (const name of ['2/3 · Guardati intorno','3/3 · Sali e scendi']) {
    await page.click('#tutorial-next')
    await page.getByRole('heading',{name}).waitFor()
  }
  assert.deepEqual(await page.locator('#tip-body kbd').allTextContents(),['↑','↓'])
  await page.getByRole('button',{name:'Fine',exact:true}).click()
  assert.ok(await page.locator('#control-tip').isHidden())
  await page.keyboard.press('r')
  console.log('Primi comandi OK · tastiera, durata del pulsante, tutorial dal menu e prova in volo libero')
}

// The drone from outside, the first time only. Any command goes straight into its camera and is obeyed.
async function introduction() {
  const context=await browser.newContext({viewport:{width:1440,height:900}})
  const page=await open('&introduzione',context), outside=()=>page.locator('#hud.outside')
  await ready(page)
  await outside().waitFor()
  await page.getByRole('status').filter({hasText:'Stai pilotando un drone sopra Cosenza'}).waitFor()
  const drone=()=>page.evaluate(()=>!!window.sim.scene.getObjectByName('Drone')), start=await pose(page)
  assert.ok(await drone())
  await page.keyboard.down('w')
  await outside().waitFor({state:'detached',timeout:1500})
  assert.ok(!await drone() && (await pose(page)).z>start.z+1,'Il comando che salta la scena muove già il drone')
  await page.keyboard.up('w')
  const game=new URL('gioca.html',page.url()).href
  for (const first of [true,false]) {
    await page.goto(game)
    await ready(page)
    assert.equal(await outside().count(),Number(first),'Chi torna non rivede l’introduzione')
    if (first) await outside().waitFor({state:'detached',timeout:20000})
  }
  await page.goto(game+'?luogo=marulla')
  await ready(page)
  assert.equal(await outside().count(),0)
  await context.close()
  console.log('Introduzione OK · drone da fuori, comandi subito attivi, una volta sola')
}

async function practice() {
  const page=await open('',await browser.newContext({viewport:{width:1440,height:900}})), card=page.locator('#control-tip')
  await ready(page)
  await card.waitFor()
  await page.keyboard.down('w')
  await sleep(2600)
  assert.ok(await card.isVisible(),'La scheda aspetta anche il secondo comando')
  await page.keyboard.down('ArrowRight')
  await card.waitFor({state:'hidden',timeout:5000})
  await page.context().close()
  console.log('Scheda dei comandi OK · si chiude da sola dopo la prova')
}

async function controls(page) {
  const start=await pose(page)
  await page.keyboard.down('w')
  await page.waitForFunction(z=>window.sim.flight.pose.z>z+2,start.z)
  await page.keyboard.up('w')
  await page.waitForFunction(()=>window.sim.flight.speed<.05)
  await page.keyboard.down('ArrowUp')
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(p=>{
    const q=window.sim.flight.pose
    return q.y>p.y+1 && q.heading>p.heading+2 && q.pitch<p.pitch
  },start)
  await page.keyboard.up('ArrowUp')
  await page.keyboard.up('ArrowRight')
  await page.waitForFunction(()=>window.sim.flight.speed<.05)
  const raised=await pose(page)
  await page.keyboard.down('ArrowDown')
  await page.waitForFunction(p=>{
    const q=window.sim.flight.pose
    return q.y<p.y-1 && q.pitch>p.pitch
  },raised)
  await page.keyboard.up('ArrowDown')
  assert.equal((await pose(page)).heading,raised.heading)
  await page.keyboard.press('r')
  await page.keyboard.down('e')
  await page.waitForFunction(y=>window.sim.flight.pose.y>y+1,start.y)
  await page.keyboard.up('e')
  await page.mouse.move(640,400)
  await page.mouse.down()
  await page.mouse.move(710,428,{steps:5})
  await page.mouse.up()
  assert.ok((await pose(page)).heading>start.heading+6)
  assert.ok(await page.evaluate(()=>!document.fullscreenElement),'Il mouse mantiene la finestra normale')
  await page.keyboard.press('r')
  assert.deepEqual(await pose(page),start)
  await page.click('#pins')
  assert.ok(await page.locator('#marks').isHidden())
  await page.click('#pins')
  await page.click('#mini')
  await page.locator('#locations button').filter({hasText:'Duomo'}).click()
  await arrival(page)
  assert.ok((await pose(page)).z>-50)
  await page.click('#home')
  for (const [label,x,z] of [['San Domenico',-135,-280],['San Francesco di Paola',76,-264],['Palazzo Arnone',226,-80],['Teatro Rendano',295,313],['Piazza Bilotti',-545,-1350],['Piazza XI Settembre',-398,-850]]) {
    await page.keyboard.press('m')
    if (z<-450) await page.locator('#areas button').filter({hasText:'Corso Mazzini'}).click()
    await page.locator('#locations button').filter({hasText:label}).click()
    await arrival(page)
    const p=await pose(page)
    assert.deepEqual([p.x,p.z],[x,z])
  }
  await page.waitForFunction(()=>document.querySelector('#location').textContent==='Piazza XI Settembre')
  await page.keyboard.press('m')
  await shot(page,'mappa-corso')
  await page.keyboard.press('m')
  await page.keyboard.press('Escape')
  const measure=page.locator('#content button').filter({hasText:'Prova prestazioni'})
  await measure.click()
  await page.waitForFunction(()=>window.sim.flight.elapsed>.25)
  await page.evaluate(()=>{window.sim.flight.elapsed=89.9})
  await page.waitForFunction(()=>document.querySelector('#title').textContent==='Prestazioni in volo')
  const report=await page.locator('#content').innerText()
  assert.ok(report.includes('FPS mediani') && !/NaN|Infinity/.test(report))
  assert.match(report,/Commit\s+(?:[0-9a-f]{7,}|Non disponibile)/)
  assert.match(report,/Versione\s+(?:\d+\.\d+\.\d+|di sviluppo)/)
  assert.ok(!report.includes('Altre risoluzioni'))
  await page.click('#resume')
  await page.click('#pause')
  await measure.click()
  await page.waitForFunction(()=>window.sim.flight.elapsed>.15)
  await page.click('#pause')
  assert.match(await page.locator('#version').innerText(),/^Versione (?:\d+\.\d+\.\d+|di sviluppo)/)
  const paused=await pose(page)
  await sleep(220)
  assert.deepEqual(await pose(page),paused)
  await page.click('#resume')
  await page.click('#stop-test')
  await page.locator('#route').waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>window.sim.flight.elapsed),null)
  await page.click('#home')
  assert.deepEqual(await pose(page),start)
  console.log('Desktop OK · pilotaggio, etichette, mappa, sei luoghi, pausa e pannello prestazioni')
}

// Many phones and laptops give a fragment shader 16 textures and no more: beyond them the material turns black.
async function textureUnits(page) {
  const [most,name]=await page.evaluate(()=>{
    const {renderer}=window.sim, gl=renderer.getContext(), samplers=new Set([gl.SAMPLER_2D,gl.SAMPLER_CUBE,gl.SAMPLER_3D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_2D_SHADOW])
    return renderer.info.programs.map(({program,cacheKey})=>{
      let units=0
      for (let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++) {
        const {type,size}=gl.getActiveUniform(program,i)
        if (samplers.has(type)) units+=size
      }
      return [units,cacheKey.slice(0,60)]
    }).sort((a,b)=>b[0]-a[0])[0]
  })
  assert.ok(most<=16,`Troppe texture in un materiale: ${most} · ${name}`)
  console.log('Texture per materiale OK · al massimo '+most)
}

// Direction of the light that drew the shadows, towards the sun.
const sunlight=page=>page.evaluate(()=>{
  const sun=window.sim.scene.children.find(o=>o.isDirectionalLight)
  return sun.position.clone().sub(sun.target.position).normalize().toArray()
})

async function timeOfDay(page) {
  await textureUnits(page)
  const start=await pose(page)
  assert.ok((await sunlight(page))[0]>.5,'Alla partenza il sole è a est')
  await page.keyboard.press('o')
  assert.equal(await page.locator('#clock').textContent(),'9:00')
  for (let i=0;i<90;i++) await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('#clock').textContent(),'16:30')
  await sleep(400)
  assert.ok((await sunlight(page))[0]<-.5,'Le ombre seguono il cursore')
  assert.deepEqual(await pose(page),start,'Le frecce spostano il cursore, non la camera')
  await shot(page,'ora-del-giorno')
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#daytime').isHidden() && await page.locator('#panel').isHidden())
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(h=>window.sim.flight.pose.heading>h+1,start.heading)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('r')
  await page.click('#sun')
  const slider=await page.locator('#hour').boundingBox()
  await page.mouse.click(slider.x+2,slider.y+slider.height/2)
  assert.equal(await page.locator('#clock').textContent(),'0:00')
  // The lamps are on by night and off by day.
  const lamps=on=>page.waitForFunction(on=>window.sim.scene.getObjectByName('Luci').visible===on,on)
  await lamps(true)
  await page.locator('#moments button').filter({hasText:'Tramonto'}).click()
  await page.waitForFunction(()=>/^19:/.test(document.getElementById('clock').textContent))
  await sleep(700)
  assert.ok((await sunlight(page))[0]<-.9,'Al tramonto il sole è a ovest')
  await page.locator('#moments button').filter({hasText:'Notte'}).click()
  await page.waitForFunction(()=>document.getElementById('clock').textContent==='21:30')
  await sleep(700)
  assert.ok((await sunlight(page))[0]>.5,'La luna piena sale a est')
  await textureUnits(page)
  await shot(page,'notte')
  await page.locator('#moments button').filter({hasText:'Giorno'}).click()
  await page.waitForFunction(()=>document.getElementById('clock').textContent==='11:00')
  await lamps(false)
  await page.click('#sun')
  assert.ok(await page.locator('#daytime').isHidden())
  const late=await open('&ora=17:30')
  await ready(late)
  assert.ok((await sunlight(late))[0]<-.8)
  assert.equal(await late.locator('#clock').textContent(),'17:30')
  await late.close()
  console.log('Ora del giorno OK · tastiera, mouse, ombre e indirizzo')
}

function advanceFlight(page,steps,heading) {
  return page.evaluate(async ({steps,heading})=>{
    const f=window.sim.flight, input={forward:1,right:0,climb:0,turn:0,tilt:0,boost:true}
    const deadline=performance.now()+20_000
    if (heading!==undefined) f.pose.heading=heading
    for (let i=0;i<steps;i++) {
      f.step(.1,input)
      const waiting=f.warning==='Caricamento della zona…'
      if (waiting && performance.now()>deadline) throw new Error('Collisioni non disponibili durante il volo')
      if (waiting || i%30===0) await new Promise(requestAnimationFrame)
      if (waiting) i--
    }
    return f.pose
  },{steps,heading})
}

async function connectedCity(page) {
  const origin=await pose(page)
  const scene=await page.evaluate(()=>window.sim.scene.uuid)
  const area=await page.evaluate(()=>window.sim.flight.area)
  assert.ok(area.parts.some(p=>p.x===-1310 && p.z===-1130 && p.width===3620 && p.depth===3260))
  await page.evaluate(()=>window.sim.visit({x:-590,y:460,z:-1498,heading:0,pitch:-12}))
  await page.keyboard.down('w')
  await page.waitForFunction(()=>window.sim.flight.pose.z< -1500,null,{timeout:5000})
  await page.keyboard.up('w')
  const crossed=await advanceFlight(page,320,315)
  assert.ok(crossed.x< -840 && crossed.z< -1620,'Il volo raggiunge il precedente settore ovest')
  assert.equal(await page.evaluate(()=>window.sim.scene.uuid),scene)
  assert.deepEqual(await page.evaluate(()=>window.sim.flight.area),area)
  await page.evaluate(()=>window.sim.visit({x:-900,y:330,z:-2700,heading:0,pitch:-12}))
  const {z:reached}=await advanceFlight(page,1500)
  assert.ok(reached< -6650,'Il volo passa a nord e a Rende senza interruzioni: z='+reached)
  await page.evaluate(()=>window.sim.visit({x:400,y:420,z:100,heading:75,pitch:-12}))
  const {x:upstream}=await advanceFlight(page,900)
  assert.ok(upstream>1350,'Il volo passa a est senza interruzioni: x='+upstream)
  await page.keyboard.press('r')
  assert.deepEqual(await pose(page),origin)

  await page.keyboard.press('m')
  const tabs=page.locator('#areas button')
  const district=tabs.filter({hasText:'Città 2000'})
  const names=['Città 2000','Via degli Stadi','Marulla','Campo Scuola']
  assert.equal(await tabs.first().textContent(),'Tutta Cosenza')
  assert.equal(await tabs.first().getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('#atlas').count(),1)
  assert.equal(await page.locator('#locations button').count(),28+extensions.flatMap(e=>e.luoghi).length)
  await shot(page,'mappa-unica')
  for (const [i,name] of names.entries()) {
    if (i) await page.click('#mini')
    await district.click()
    assert.equal(await district.getAttribute('aria-pressed'),'true')
    await page.locator('#locations button').filter({hasText:name}).click()
    await arrival(page)
    const p=await pose(page)
    assert.ok(p.x<-840 && p.z<-1620)
    if (!i) {
      await page.waitForFunction(()=>document.querySelector('#location').textContent==='Città 2000')
      await page.keyboard.down('w')
      await page.waitForFunction(x=>window.sim.flight.pose.x>x+1,p.x,{timeout:5000})
      await page.keyboard.up('w')
    }
  }
  await page.keyboard.press('r')
  assert.deepEqual(await pose(page),origin)
  for (const [name,place] of [['Stazione di Vaglio Lise','Vaglio Lise'],['Torre Alta'],['Parco Nicholas Green'],['Piscina comunale']]) {
    await page.click('#mini')
    await tabs.filter({hasText:'Vaglio Lise'}).click()
    await page.locator('#locations button').filter({hasText:name}).click()
    await arrival(page)
    assert.ok((await pose(page)).z< -3000)
    await page.waitForFunction(name=>document.querySelector('#location').textContent===name,place??name,{timeout:5000})
    if (place) await shot(page,'vaglio-lise')
  }
  for (const name of ['Via Pietro Mascagni','Municipio di Rende','PalaPirossigeno','Stadio Marco Lorenzon']) {
    await page.click('#mini')
    await tabs.filter({hasText:/^Rende$/}).click()
    await page.locator('#locations button').filter({hasText:name}).click()
    await arrival(page)
    assert.ok((await pose(page)).z< -4300)
    await page.waitForFunction(name=>document.querySelector('#location').textContent===name,name,{timeout:5000})
    if (name==='Via Pietro Mascagni') await shot(page,'rende')
  }
  for (const name of ['Cimitero di Cosenza','Palasport di Casali','Stazione di Casali']) {
    await page.click('#mini')
    await tabs.filter({hasText:/^Casali e cimitero$/}).click()
    await page.locator('#locations button').filter({hasText:name}).click()
    await arrival(page)
    assert.ok((await pose(page)).x>500)
    await page.waitForFunction(name=>document.querySelector('#location').textContent===name,name,{timeout:5000})
    if (name==='Cimitero di Cosenza') await shot(page,'cimitero')
  }
  for (const {nome,luoghi:[first]} of extensions) {
    await page.click('#mini')
    await page.locator('#areas').getByRole('button',{name:nome,exact:true}).click()
    await page.locator('#locations button').filter({hasText:first.nome}).first().click()
    await arrival(page)
    const p=await pose(page)
    assert.ok(Math.hypot(p.x-first.x,p.z-first.z)<140,first.nome)
    if (first.pose) assert.deepEqual(p,first.pose,first.nome)
  }
  await page.keyboard.press('r')
  assert.deepEqual(await pose(page),origin)
  const direct=await open('&luogo=marulla&tour')
  await ready(direct)
  const parked=await pose(direct)
  assert.ok(parked.x<-2200)
  await direct.keyboard.press('g')
  assert.equal(await direct.evaluate(()=>window.sim.flight.elapsed),null)
  assert.deepEqual(await pose(direct),parked)
  const collision=Promise.withResolvers()
  await direct.route('**/citta/ostacoli-*.bin',async route=>{
    await collision.promise
    await route.continue()
  })
  try {
    await direct.keyboard.press('r')
    await direct.locator('#notice').filter({hasText:'Caricamento della zona…'}).waitFor()
    await direct.keyboard.press('p')
    await direct.getByRole('heading',{name:'Volo in pausa'}).waitFor()
  } finally { collision.resolve() }
  await direct.waitForFunction(({x,z})=>window.sim.flight.airspace.available(x,z),origin)
  assert.ok(await direct.locator('#panel').isVisible(),'L’arrivo dei dati non chiude la pausa')
  assert.deepEqual(await pose(direct),parked,'La pausa annulla il rientro ancora in caricamento')
  await direct.close()
  const bilotti=await open('&luogo=piazza-bilotti')
  await ready(bilotti)
  const p=await pose(bilotti)
  assert.deepEqual([p.x,p.z],[-545,-1350])
  await bilotti.close()
  console.log('Città connessa OK · attraversamento dal Corso a ovest, a nord, a Rende e a est, mappa unica, partenze e link diretti')
}

async function walking(page) {
  await page.keyboard.press('t')
  await page.waitForFunction(()=>window.sim.flight.walker && document.querySelector('#mode').textContent==='A piedi')
  assert.ok(await page.locator('#control-tip').isHidden(),'Il promemoria a piedi appare una volta sola')
  const start=await pose(page)
  await page.keyboard.down('e')
  await sleep(120)
  await page.keyboard.up('e')
  assert.deepEqual(await pose(page),start)
  await page.keyboard.down('ArrowUp')
  await page.keyboard.down('ArrowLeft')
  await page.waitForFunction(p=>{
    const q=window.sim.flight.pose
    return q.pitch>p.pitch+2 && q.heading<p.heading-2
  },start)
  await page.keyboard.up('ArrowUp')
  await page.keyboard.up('ArrowLeft')
  const looked=await pose(page)
  assert.deepEqual([looked.x,looked.y,looked.z],[start.x,start.y,start.z])
  await page.keyboard.down('ArrowDown')
  await page.waitForFunction(pitch=>window.sim.flight.pose.pitch<pitch-2,looked.pitch)
  await page.keyboard.up('ArrowDown')
  await page.keyboard.press('r')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>document.querySelector('#speed').textContent==='20')
  await page.keyboard.down('Shift')
  await page.waitForFunction(()=>document.querySelector('#speed').textContent==='30')
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await page.keyboard.press('r')
  assert.deepEqual(await pose(page),start)
  await page.keyboard.press('m')
  await shot(page,'mappa-piedi')
  await page.locator('#locations button').filter({hasText:'Piazza Duomo'}).click()
  await page.waitForFunction(()=>document.querySelector('#location').textContent==='Piazza Duomo')
  await shot(page,'piedi-duomo')
  await page.click('#pause')
  const paused=await pose(page)
  await sleep(150)
  assert.deepEqual(await pose(page),paused)
  await page.click('#resume')
  await page.mouse.move(700,400)
  await page.mouse.wheel(0,100)
  await page.waitForFunction(pitch=>window.sim.flight.pose.pitch<pitch,paused.pitch)
  const here=await pose(page)
  await page.click('#walk')
  const up=await pose(page)
  assert.ok(up.x===here.x && up.z===here.z && up.y>here.y)
  await page.click('#mini')
  await page.locator('#travel button').last().click()
  await page.locator('#areas button').filter({hasText:'Corso Mazzini'}).click()
  await page.locator('#locations button').filter({hasText:'Piazza Bilotti'}).click()
  await page.waitForFunction(()=>window.sim.flight.walker && window.sim.flight.pose.z<-1400)
  await shot(page,'piedi-bilotti')
  await page.click('#mini')
  await page.locator('#areas button').filter({hasText:'Città 2000'}).click()
  await page.locator('#locations button').filter({hasText:'Marulla'}).click()
  await arrival(page)
  assert.ok(await page.evaluate(()=>window.sim.flight.pose.x===-2430.62 && !!window.sim.flight.walker))
  for (const {nome,luoghi} of extensions) for (const place of luoghi) if (place.walk) {
    await page.click('#mini')
    await page.locator('#areas').getByRole('button',{name:nome,exact:true}).click()
    await page.locator('#locations button').filter({hasText:place.nome}).first().click()
    await arrival(page)
    const {x,z,heading,pitch}=await pose(page)
    assert.ok(Math.hypot(x-place.x,z-place.z)<.1,place.nome)
    assert.deepEqual({heading,pitch},place.walk,place.nome)
  }
  await page.keyboard.press('t')
  await page.keyboard.press('r')
  const direct=await open('&piedi=telesio&tour')
  await ready(direct)
  await direct.getByRole('heading',{name:'Ora sei a piedi'}).waitFor()
  assert.deepEqual(await direct.evaluate(()=>[window.sim.flight.guided,window.sim.flight.walker.distance]),[false,0])
  await direct.keyboard.press('t')
  await direct.getByRole('heading',{name:'Sei ai comandi del drone'}).waitFor()
  await direct.reload()
  await ready(direct)
  assert.ok(await direct.locator('#control-tip').isHidden(),'Il browser ricorda i promemoria già visti dopo il ricaricamento')
  await direct.close()
  console.log('A piedi OK · corsa, pausa, cambio zona, decollo e partenza diretta')
}

async function locate(page) {
  const start=await pose(page), url=page.url()
  const button=page.getByRole('button',{name:'Localizzami a piedi'}), status=page.locator('#locate-status')
  const bilotti={latitude:39.3022419984,longitude:16.2522336867,accuracy:8}
  await page.evaluate(()=>{
    const gps=navigator.geolocation, get=gps.getCurrentPosition
    gps.getCurrentPosition=success=>{
      gps.getCurrentPosition=get
      window.deliverPosition=coords=>success({coords})
    }
  })
  await page.keyboard.press('m')
  assert.equal(await status.textContent(),'')
  assert.equal(await page.evaluate(()=>typeof window.deliverPosition),'undefined','Aprire la mappa non richiede la posizione')
  await button.click()
  assert.ok(await button.isDisabled())
  await page.keyboard.press('Escape')
  await page.locator('#panel').waitFor({state:'hidden'})
  await page.keyboard.press('m')
  await page.evaluate(coords=>window.deliverPosition(coords),bilotti)
  assert.deepEqual(await pose(page),start,'Una richiesta precedente non cambia la nuova mappa')
  assert.ok(await button.isEnabled())
  for (const [code,message] of [[1,/negato/],[2,/non disponibile/],[3,/Tempo scaduto/]]) {
    await page.evaluate(code=>{
      const gps=navigator.geolocation, get=gps.getCurrentPosition
      gps.getCurrentPosition=(_,error)=>{ gps.getCurrentPosition=get; error({code}) }
    },code)
    await button.click()
    assert.match(await status.textContent(),message)
  }
  await page.context().setGeolocation({latitude:39.3029625646,longitude:16.2647602387,accuracy:5})
  await page.context().grantPermissions(['geolocation'],{origin:new URL(url).origin})
  await button.click()
  await page.getByText(/fuori dall’area esplorabile/).waitFor()
  assert.deepEqual(await pose(page),start)
  assert.equal(await page.evaluate(()=>window.sim.flight.walker),null)
  await page.context().setGeolocation(bilotti)
  await button.click()
  await page.locator('#panel').waitFor({state:'hidden'})
  await page.waitForFunction(()=>document.querySelector('#location').textContent==='Piazza Bilotti')
  const p=await pose(page)
  assert.ok(Math.hypot(p.x+578,p.z+1405)<.01)
  assert.equal(await page.locator('#mode').textContent(),'A piedi')
  assert.match(await page.locator('#notice').textContent(),/Piazza Bilotti .*±8 m/)
  assert.equal(page.url(),url)
  console.log('Localizzazione OK · chiusura, errori, limite della città e partenza a piedi a Piazza Bilotti')
}

async function photographHere(page) {
  await page.evaluate(()=>window.sim.visit(37))
  await page.evaluate(()=>{
    const flight=window.sim.flight, {x,z}=flight.pose
    flight.pose.y=Math.max(flight.floor(x,z)+2.5,flight.obstacle(x,z)+1.5)
  })
  await page.keyboard.press('l')
  const hour=await page.locator('#clock').textContent()
  for (const walking of [false, true]) {
    if (walking) {
      await locate(page)
      await page.evaluate(()=>{ window.sim.flight.pose.pitch=54; window.sim.flight.pose.heading=-37 })
      await page.keyboard.down('w')
      await page.waitForFunction(()=>window.sim.flight.walker.distance>1)
      await page.keyboard.up('w')
      await page.click('#pause')
    }
    const snapshot=await pose(page)
    const distance=await page.evaluate(()=>window.sim.flight.walker?.distance)
    await page.getByRole('button',{name:walking?'Fotografa qui':'Invia foto',exact:true}).click()
    await page.waitForURL(/fotografa\.html/)
    await page.locator('#photo-map[data-ready]').waitFor()
    const query=new URL(page.url()).searchParams
    assert.deepEqual(query.get('view').split(',').map(Number),[snapshot.x,snapshot.y,snapshot.z,snapshot.heading,snapshot.pitch])
    assert.equal(query.has('piedi'),walking)
    assert.equal(query.get('ora'),hour)
    if (walking) await page.reload()
    await page.getByRole('link',{name:'Torna al gioco'}).click()
    await page.waitForURL(/gioca\.html/)
    await ready(page)
    assert.equal(await page.evaluate(()=>!!window.sim.flight.walker),walking)
    assert.deepEqual(await pose(page),snapshot)
    assert.equal(await page.evaluate(()=>window.sim.flight.walker?.distance),distance)
    assert.equal(await page.locator('#clock').textContent(),hour)
    assert.equal(await page.locator('#pins').getAttribute('aria-pressed'),'false')
    assert.ok(await page.locator('#panel').isHidden())
  }
  await page.evaluate(()=>window.sim.visit(0))
  await page.keyboard.press('l')
  console.log('Invia foto OK · ritorno in volo e a piedi con vista, ora, etichette e distanza')
}

async function reportProblem(page) {
  const sent=[]
  await page.route('**/functions/v1/contributi/segnalazione',route=>{
    sent.push(route.request().postDataJSON())
    return route.fulfill({json:{codice:'C3D-COLLAUDO'}})
  })
  await page.click('#pause')
  await page.getByRole('button',{name:'Segnala un problema'}).click()
  const submit=page.getByRole('button',{name:'Invia segnalazione'})
  // A local build has no collection service and keeps the button disabled.
  await submit.evaluate(button=>{button.disabled=false})
  await page.getByLabel('Descrivi il problema').fill('Prova di invio')
  await submit.click()
  await page.locator('#panel').waitFor({state:'hidden'})
  await page.locator('#notice').filter({hasText:'Segnalazione ricevuta. Grazie!'}).waitFor()
  assert.deepEqual(sent.map(({descrizione})=>descrizione),['Prova di invio'])
  await page.click('#pause')
  assert.equal(await page.locator('#title').textContent(),'Volo in pausa')
  assert.ok(await page.locator('#close').isEnabled())
  await page.click('#resume')
  console.log('Segnalazione OK · il pannello si chiude e la conferma compare sopra la scena')
}

async function mobileResults(page) {
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'userAgentData',{value:{
      platform:'Android',
      async getHighEntropyValues() {
        return {model:'Pixel 10a',platformVersion:'17.0.0',fullVersionList:[{brand:'Google Chrome',version:'150.0.1.2'}]}
      }
    }})
    Object.defineProperty(navigator,'clipboard',{value:{async writeText(text){window.copied=text}}})
  })
  await page.tap('#pause')
  await page.locator('#content button').filter({hasText:'Prova prestazioni'}).tap()
  await page.waitForFunction(()=>window.sim.flight.elapsed>.25)
  const resolution=()=>page.locator('#view').evaluate(canvas=>canvas.width+' × '+canvas.height)
  const start=await resolution()
  // Return to the starting size, as when the browser toolbar appears briefly.
  await page.setViewportSize({width:568,height:300})
  await page.waitForFunction(()=>document.querySelector('#view').clientHeight===300)
  const at=await page.evaluate(()=>window.sim.flight.elapsed)
  await page.waitForFunction(t=>window.sim.flight.elapsed>t+.1,at)
  const other=await resolution()
  assert.notEqual(start,other)
  await page.setViewportSize({width:568,height:320})
  await page.evaluate(()=>{window.sim.flight.elapsed=89.8})
  await page.getByText('Pixel 10a').waitFor()
  assert.ok(await page.locator('#panel').evaluate(p=>p.scrollHeight===p.clientHeight && p.scrollWidth===p.clientWidth))
  await page.getByText('Copia risultati').tap()
  await page.getByText('Risultati copiati').waitFor()
  const copy=await page.evaluate(()=>window.copied)
  for (const value of ['Pixel 10a','Android 17','Chrome 150.0.1.2','Commit','FPS mediani','p95',start,'Altre risoluzioni · '+other]) {
    assert.ok(copy.includes(value),copy)
  }
  await page.tap('#resume')
}

async function treeShadows(page) {
  await page.evaluate(tools)
  await go(page,{kind:'tour',route:'centro',t:0})
  const changed=await page.evaluate(()=>window.misure.shadowChanges())
  assert.equal(changed,0,'Gli alberi sulle rive restano visibili nel fotogramma che ridisegna le ombre')
}

async function contactShadows(page) {
  const {contrast,leak,noise}=await page.evaluate(async ()=>{
    const {renderer,scene,camera}=window.sim, gl=renderer.getContext()
    const x=Math.floor(gl.drawingBufferWidth/2), y=Math.floor(gl.drawingBufferHeight/2)
    // One frame with a grey wall at 12 m and a ledge 1 m in front, independent of the city textures.
    await new Promise((resolve,reject)=>{
      const after=scene.onAfterRender
      const timer=setTimeout(()=>reject(new Error('Fotogramma di prova delle ombre assente')),5000)
      scene.onAfterRender=(r,s,cam)=>{
        if (cam!==camera) return
        scene.onAfterRender=after
        clearTimeout(timer)
        const depth=d=>gl.clearBufferfv(gl.DEPTH,0,[(1-camera.near/d)/(1-camera.near/camera.far)])
        gl.clearBufferfv(gl.COLOR,0,[.4,.4,.4,1])
        depth(12)
        const box=gl.getParameter(gl.SCISSOR_BOX)
        gl.enable(gl.SCISSOR_TEST)
        gl.scissor(0,0,x,gl.drawingBufferHeight)
        depth(11)
        gl.scissor(...box)
        gl.disable(gl.SCISSOR_TEST)
        resolve()
      }
    })
    const pixels=new Uint8Array(16*128*4)
    gl.readPixels(x-8,y-64,16,128,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    const column=dx=>Array.from({length:128},(_,i)=>pixels[4*(i*16+8+dx)])
    const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
    const lit=mean(column(-8)), shadow=column(4)
    const noise=mean(shadow.slice(1).map((v,i)=>Math.abs(v-shadow[i])))
    return {contrast:lit-mean(shadow),leak:lit-mean(column(-1)),noise}
  })
  assert.ok(contrast>20,`Ombra assente dietro il bordo (contrasto ${contrast})`)
  assert.ok(Math.abs(leak)<4,`Ombra sul bordo in primo piano (${leak})`)
  assert.ok(noise<7,`Striature lungo il bordo (differenza media tra pixel adiacenti ${noise})`)
}

async function updates() {
  const context=await browser.newContext({viewport:{width:844,height:390}})
  let online='9.9.9'
  await context.route('**/versione.json',route=>route.fulfill({json:{versione:online}}))
  const page=await open('',context)
  await page.waitForURL(/[?&]v=9\.9\.9(&|$)/)
  await ready(page)
  assert.ok(await page.locator('#update').isHidden(),'Se la pagina nuova non arriva, il gioco parte lo stesso')
  online='9.9.10'
  const here={x:-300,y:300,z:-700,heading:20,pitch:-10}
  await page.evaluate(pose=>{
    window.sim.flight.reset(pose)
    document.dispatchEvent(new Event('visibilitychange'))
  },here)
  await page.click('#update')
  await page.waitForURL(/[?&]v=9\.9\.10(&|$)/)
  await ready(page)
  assert.deepEqual(await pose(page),here,'Il gioco aggiornato riparte da dove eri')
  await context.close()
  console.log('Aggiornamento OK · all’avvio, al ritorno nel gioco e senza ricaricamenti a vuoto')
}

async function fixedLevers(page,touch,[left,right]) {
  const settled=()=>page.waitForFunction(()=>window.sim.flight.speed<.02)
  const boxes=()=>page.locator('.stick').evaluateAll(nodes=>nodes.map(el=>{
    const box=e=>{ const b=e.getBoundingClientRect(); return [b.x,b.y,b.width,b.height] }
    const [x,y,w,h]=box(el), [a,b,c,d]=box(el.querySelector('.knob'))
    return {ring:[x,y,w,h],shadow:getComputedStyle(el).boxShadow,inside:a>=x-1 && b>=y-1 && a+c<=x+w+1 && b+d<=y+h+1}
  }))
  const rest=await boxes(), travel=rest[0].ring[2]/2
  const still=async ()=>{
    const now=await boxes()
    assert.deepEqual(now.map(b=>[b.ring,b.shadow]),rest.map(b=>[b.ring,b.shadow]),'Le leve restano ferme e della stessa misura')
    assert.ok(now.every(b=>b.inside),'Il pomello resta dentro la leva')
  }
  const boost=()=>page.locator('#left-stick').evaluate(el=>el.hasAttribute('data-boost'))
  // Beside the ring a finger turns the view and leaves the lever alone.
  const beside={x:left.x+90,y:left.y-60}, before=await pose(page)
  await touch('touchStart',[{...beside,id:6}])
  await touch('touchMove',[{x:beside.x+40,y:beside.y,id:6}])
  await page.waitForFunction(h=>window.sim.flight.pose.heading>h+5,before.heading)
  await still()
  await touch('touchEnd',[])
  assert.equal(await page.locator('.stick[data-active]').count(),0)
  await touch('touchStart',[{...left,id:6}])
  await touch('touchMove',[{x:left.x,y:left.y-travel,id:6}])
  await page.waitForFunction(()=>Math.abs(window.sim.flight.speed-18)<.3)
  assert.ok(!await boost())
  await still()
  await touch('touchMove',[{x:left.x,y:left.y-travel*1.5,id:6}])
  await page.waitForFunction(()=>window.sim.flight.speed>33)
  assert.ok(await boost(),'Oltre il bordo la leva accelera')
  await still()
  await shot(page,'leva-veloce')
  await touch('touchEnd',[])
  await settled()
  // A slightly crooked turn keeps the height.
  const level=await pose(page)
  await touch('touchStart',[{...right,id:7}])
  await touch('touchMove',[{x:right.x+48,y:right.y-14,id:7}])
  await page.waitForFunction(h=>window.sim.flight.pose.heading>h+15,level.heading)
  await touch('touchEnd',[])
  const turned=await pose(page)
  assert.ok(Math.abs(turned.y-level.y)<.05 && Math.abs(turned.pitch-level.pitch)<.01,'Ruotando la quota resta ferma')
}

async function mobile(phone) {
  const firstBlock=Promise.withResolvers()
  await phone.route('**/citta/blocco-*.bin',async route=>{
    await firstBlock.promise
    await route.continue()
  },{times:1})
  const page=await open('',phone)
  const help=page.getByText('Lo schermo non gira?',{exact:true}), instructions=page.locator('#turn-lock')
  try {
    await page.locator('#rotate[open]').waitFor()
    await page.keyboard.press('Escape')
    assert.ok(await page.locator('#rotate').isVisible())
    await loading(page,'#rotate')
    await shot(page,'verticale')
    assert.ok(await instructions.isHidden())
    await help.tap()
    assert.ok(await instructions.isVisible())
  } finally {firstBlock.resolve()}
  await ready(page)
  assert.ok(await page.locator('#rotate').isVisible())
  assert.equal(await page.locator('#rotate #loading-phase').innerText(),'Il gioco è pronto.')
  assert.ok(await page.locator('#control-tip').isHidden())
  await page.setViewportSize({width:844,height:390})
  await page.waitForFunction(()=>!document.querySelector('#rotate').open)
  await page.evaluate(()=>document.fonts.ready)
  await page.getByRole('heading',{name:'Sei ai comandi del drone'}).waitFor()
  assert.match(await page.locator('#tip-body').innerText(),/Leva destra per salire, scendere e girare/)
  await shot(page,'orizzontale')
  const full=page.getByRole('button',{name:'Schermo intero',exact:true})
  await full.waitFor()
  await page.tap('#pins')
  await page.waitForFunction(()=>document.fullscreenElement===document.documentElement)
  assert.ok(await page.locator('#marks').isHidden(),'Il primo tocco aziona anche il comando scelto')
  await page.tap('#pins')
  await page.tap('#tutorial-start')
  await page.getByRole('heading',{name:'1/3 · Muoviti'}).waitFor()
  assert.match(await page.locator('#tip-body').innerText(),/leva sinistra/)
  const sticks=()=>page.locator('.stick').evaluateAll(nodes=>nodes.map(el=>{
    const b=el.getBoundingClientRect()
    return {x:b.x+b.width/2,y:b.y+b.height/2}
  }))
  const pads=await sticks()
  const cd=await page.context().newCDPSession(page)
  const touch=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints})
  const start=await pose(page)
  await touch('touchStart',[{...pads[0],id:1}])
  await touch('touchStart',[{...pads[0],id:1},{...pads[1],id:2}])
  await touch('touchMove',[{x:pads[0].x,y:pads[0].y-46,id:1},{x:pads[1].x+33,y:pads[1].y-33,id:2}])
  await page.waitForFunction(p=>{
    const q=window.sim.flight.pose
    return q.y>p.y+1 && q.z>p.z+1 && q.heading>p.heading+2 && q.pitch<p.pitch
  },start)
  await touch('touchEnd',[])
  await page.waitForFunction(()=>window.sim.flight.speed<.08)
  await page.tap('#tutorial-next')
  await page.getByRole('heading',{name:'2/3 · Guardati intorno'}).waitFor()
  await page.tap('#tip-close')
  await fixedLevers(page,touch,pads)
  await page.tap('#home')
  assert.deepEqual(await pose(page),start)
  await page.getByRole('button',{name:'Esci dallo schermo intero',exact:true}).tap()
  await page.waitForFunction(()=>!document.fullscreenElement)
  await full.waitFor()
  await page.setViewportSize({width:390,height:844})
  await page.locator('#rotate[open]').waitFor()
  const frozen=await pose(page)
  await page.keyboard.down('w')
  await sleep(350)
  await page.keyboard.up('w')
  assert.deepEqual(await pose(page),frozen)
  await page.setViewportSize({width:844,height:390})
  await page.locator('#rotate').waitFor({state:'hidden'})
  await page.tap('#pins')
  await page.tap('#pins')
  assert.ok(await page.evaluate(()=>!document.fullscreenElement),'Dopo l’uscita, tocchi e rotazioni rispettano la scelta')
  await full.tap()
  await page.waitForFunction(()=>document.fullscreenElement===document.documentElement)
  await page.tap('#mini')
  await shot(page,'mappa-mobile')
  await page.keyboard.press('Escape')
  await mapPoint(page,async (x,y)=>{
    await touch('touchStart',[{x,y,id:8}])
    await sleep(500)
    await touch('touchEnd',[])
  })
  await page.tap('#mini')
  await tapMap(page,-1325,-3507)
  await arrival(page)
  assert.equal((await pose(page)).x,-1215,'Sulla mappa si tocca anche la piscina')
  await page.tap('#mini')
  await page.locator('#content button').filter({hasText:'Teatro Rendano'}).tap()
  await arrival(page)
  assert.equal((await pose(page)).x,295)
  await page.tap('#mini')
  await page.locator('#areas button').filter({hasText:'Città 2000'}).tap()
  const west=page.locator('#locations button').filter({hasText:'Città 2000'})
  await west.waitFor()
  await shot(page,'mappa-ovest-mobile')
  await west.tap()
  await arrival(page)
  assert.ok((await pose(page)).x<-1300)
  await page.setViewportSize({width:390,height:844})
  await page.locator('#rotate[open]').waitFor()
  await page.setViewportSize({width:568,height:320})
  await page.locator('#rotate').waitFor({state:'hidden'})
  await page.tap('#mini')
  await page.locator('#locations button').filter({hasText:'Campo Scuola'}).tap()
  await arrival(page)
  assert.ok((await pose(page)).x<-2600)
  await page.tap('#home')
  await shot(page,'compatto')
  const unreachable=()=>page.locator(':is(.stick,#walk,#home,#pause,#mini,#pins,#sun,#full,#contribute,#tip-close,#tutorial-start):visible').evaluateAll(nodes=>nodes.filter(el=>{
    const r=el.getBoundingClientRect()
    return r.left<0 || r.right>innerWidth || r.top<0 || r.bottom>innerHeight ||
      !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  }).map(el=>el.id))
  assert.deepEqual(await unreachable(),[],'Tutti i comandi sono accessibili a 568 × 320')
  await page.tap('#sun')
  const hour=await page.locator('#hour').boundingBox()
  await page.touchscreen.tap(hour.x+hour.width*.75,hour.y+hour.height/2)
  assert.match(await page.locator('#clock').textContent(),/^18:/)
  await sleep(700)
  assert.ok((await sunlight(page))[0]<-.8,'Il tocco sul cursore sposta il sole')
  await shot(page,'ora-mobile')
  await page.tap('#sun')
  const pitch=(await pose(page)).pitch
  await touch('touchStart',[{x:285,y:119,id:3}])
  await touch('touchMove',[{x:285,y:156,id:3}])
  await touch('touchEnd',[])
  assert.ok((await pose(page)).pitch<pitch-3)
  await page.tap('#help')
  assert.ok(await page.locator('#panel').isVisible())
  await page.tap('#close')
  await page.tap('#walk')
  await page.waitForFunction(()=>!!window.sim.flight.walker)
  await page.getByRole('heading',{name:'Ora sei a piedi'}).waitFor()
  assert.match(await page.locator('#tip-body').innerText(),/Leva destra per guardarti intorno/)
  assert.deepEqual(await unreachable(),[],'Il promemoria lascia accessibili i comandi touch')
  const here=await pose(page), [left,right]=await sticks()
  await touch('touchStart',[{...left,id:4}])
  await touch('touchStart',[{...left,id:4},{...right,id:5}])
  await touch('touchMove',[{x:left.x,y:left.y-54,id:4},{x:right.x,y:right.y-40,id:5}])
  await page.waitForFunction(p=>{
    const f=window.sim.flight
    return f.pose.pitch>p.pitch+2 && f.walker.distance>.2 && Math.round(f.speed*3.6)===20
  },here)
  await touch('touchEnd',[])
  await page.tap('#mini')
  await page.locator('#locations button').filter({hasText:'Piazza Duomo'}).tap()
  await arrival(page)
  await shot(page,'piedi-mobile')
  await page.tap('#tutorial-start')
  await page.tap('#tutorial-next')
  await page.getByRole('heading',{name:'2/2 · Guardati intorno'}).waitFor()
  await page.setViewportSize({width:320,height:568})
  await page.locator('#rotate[open]').waitFor()
  assert.ok(await instructions.isHidden(),'Dopo il ritorno in orizzontale l’aiuto si richiude')
  await help.tap()
  assert.match(await instructions.innerText(),/Rotazione automatica/)
  assert.ok(await instructions.evaluate(el=>innerHeight-el.getBoundingClientRect().bottom>=96),
    'L’aiuto aperto a 320 × 568 lascia spazio per un avviso in basso')
  assert.ok(await page.locator('#rotate').evaluate(d=>[...d.children].filter(e=>!e.hidden).every(e=>{
    const r=e.getBoundingClientRect()
    return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth
  })),'L’invito a ruotare il telefono si legge per intero')
  assert.match(await page.locator('#rotate').innerText(),/^Cosenza3d\nVersione (?:\d+\.\d+\.\d+|di sviluppo)\nRuota il telefono\n/)
  assert.ok(await page.locator('#rotate').evaluate(d=>{
    const boxes=[...d.children].filter(e=>!e.hidden).map(e=>e.getBoundingClientRect())
    return boxes.every((r,i)=>!i || r.top>=boxes[i-1].bottom)
  }),'Nome e versione non coprono l’invito')
  const stopped=await pose(page)
  await sleep(180)
  assert.deepEqual(await pose(page),stopped)
  await page.setViewportSize({width:568,height:320})
  await page.locator('#rotate').waitFor({state:'hidden'})
  await page.getByRole('heading',{name:'2/2 · Guardati intorno'}).waitFor()
  await page.tap('#tutorial-next')
  assert.ok(await page.locator('#control-tip').isHidden())
  await phone.setGeolocation({latitude:39.2926077008,longitude:16.2591122822,accuracy:4})
  await phone.grantPermissions(['geolocation'],{origin:new URL(url).origin})
  await page.tap('#mini')
  await page.tap('#locate')
  await page.locator('#panel').waitFor({state:'hidden'})
  await page.waitForFunction(()=>document.querySelector('#mode').textContent==='A piedi')
  const bank=await pose(page)
  const offset=Math.hypot(bank.x-30,bank.z+344)
  assert.ok(offset>0 && offset<=45.01,'Alla confluenza si parte dalla riva')
  assert.ok(await page.evaluate(()=>{
    const {walker,pose}=window.sim.flight
    return walker.guided===null && pose.y===walker.surface(pose.x,pose.z)+1.7
  }))
  await page.tap('#walk')
  assert.equal(await page.evaluate(()=>window.sim.flight.walker),null)
  await contactShadows(page)
  await textureUnits(page)
  await mobileResults(page)
  await treeShadows(page)
  await page.close()
  console.log('Touch emulato OK · avvio in verticale, schermo intero automatico e manuale, due leve, rientro, rotazione, mappa e sguardo')
}

async function benchmark(page,seconds,route) {
  const runtime=await page.evaluate(()=>{
    const gl=window.sim.renderer.getContext()
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    return {
      gpu:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      size:[gl.drawingBufferWidth,gl.drawingBufferHeight],
      readyMs:performance.getEntriesByName('flight-ready')[0].startTime,
      transferBytes:[...performance.getEntriesByType('resource'),...performance.getEntriesByType('navigation')].reduce((a,r)=>a+r.transferSize,window.sim.downloaded?.() ?? 0)
    }
  })
  console.log('Avvio misura',runtime)
  const progress=setInterval(async ()=>{
    const stats=await page.evaluate(()=>[window.sim.flight.elapsed,performance.memory?.usedJSHeapSize]).catch(()=>null)
    if (stats) console.log('Secondi di volo, byte heap JS',stats)
  },30000)
  try {
    const report=await page.evaluate(([seconds,route])=>new Promise(resolve=>{
      const {flight,renderer}=window.sim
      const samples=[], heaps=[]
      let last=0,start=0,restarts=0
      flight.reset(0,route)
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
        if (flight.elapsed===null) {flight.reset(0,route); flight.elapsed=0; restarts++}
        requestAnimationFrame(measure)
      }
      requestAnimationFrame(measure)
    }),[seconds,route])
    const result={browser:browser.version(),...runtime,...report}
    await writeFile(join(out,'performance-'+(route==='corso'?'corso-':'')+seconds+'.json'),JSON.stringify(result,null,2)+'\n')
    console.log(JSON.stringify(result))
  } finally {clearInterval(progress)}
}

async function desktop() {
  const page=await open()
  await loading(page,'#loading')
  await ready(page)
  assert.ok(await page.locator('#loading').isHidden())
  assert.equal(await page.locator('#loading progress').evaluate(bar=>bar.position),1)
  await page.evaluate(()=>document.fonts.ready)
  if (args.includes('--benchmark') || args.includes('--soak')) {
    await sleep(1000)
    await benchmark(page,args.includes('--soak')?600:90,args.includes('--corso')?'corso':'centro')
  } else {
    assert.equal(await westRequests(page),0,'Il centro storico parte senza richiedere l’ortofoto ovest')
    await firstFlight(page)
    await controls(page)
    await largeMap(page)
    await timeOfDay(page)
    await connectedCity(page)
    assert.ok(await page.evaluate(()=>window.sim.waitForWest()),'L’ortofoto diventa disponibile visitando la zona ovest')
    await page.waitForFunction(()=>window.sim.westOpacity()===1)
    assert.equal(await westRequests(page),1,'Le visite successive riusano l’ortofoto ovest')
    assert.equal(await page.evaluate(()=>window.sim.renderer.getContext().getError()),0,'L’ortofoto ovest viene caricata sulla GPU')
    await walking(page)
    await photographHere(page)
    await reportProblem(page)
    await introduction()
    await practice()
    await updates()
    for (const [t,name] of [[0,'confluenza'],[37,'duomo'],[63,'castello'],[90,'panorama']]) {
      await page.evaluate(t=>{window.sim.flight.reset(t)},t)
      await sleep(300)
      await shot(page,name)
    }
    await page.evaluate(()=>{document.querySelector('#hud').hidden=true})
    for (const [t,name,route] of [[0,'partenza'],[39,'piazza'],[75,'corte'],[25,'corso','corso'],[90,'bilotti','corso']]) {
      await page.evaluate(([t,route])=>{window.sim.flight.reset(t,route)},[t,route])
      await sleep(220)
      await shot(page,name)
    }
    await treeShadows(page)
    await page.close()
    const phone=await launchProfile({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
      userAgent:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'})
    try {await mobile(phone)} finally {await phone.close()}
  }
}

async function progressiveStart() {
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
  try {
    const page=await context.newPage()
    const fullSheets=[], missing='ortofoto-collaudo-nord.webp'
    let triedPreview=false
    await context.route('**/citta/indice-*.json',async route=>{
      const response=await route.fetch(), index=await response.json()
      index.orthophotos.nord=missing
      await route.fulfill({response,json:index})
    },{times:1})
    await context.route('**/citta/'+missing,route=>{
      triedPreview=true
      return route.fulfill({status:404,body:''})
    })
    await context.route('**/data/telefono/{nord,rende}.ktx2',route=>{
      fullSheets.push(new URL(route.request().url()).pathname.split('/').at(-1))
      return route.continue()
    })
    page.on('pageerror',error=>errors.push(String(error)))
    const game=new URL('gioca.html',url)
    await page.goto(game.href,{waitUntil:'domcontentloaded'})
    await ready(page)
    assert.ok(triedPreview)
    assert.deepEqual(fullSheets,['nord.ktx2'],'Tiene l’anteprima di Rende e recupera l’ortofoto del Nord')
    await page.tap('#mini')
    await page.getByRole('button',{name:'Rende',exact:true}).tap()
    await page.getByRole('button',{name:'A piedi',exact:true}).tap()
    await page.locator('#locations button').first().tap()
    await page.waitForFunction(()=>document.querySelector('#mode').textContent==='A piedi')
    await page.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/rende.ktx2')))
    assert.ok(fullSheets.includes('rende.ktx2'))
    assert.equal(await page.locator('#loading').isHidden(),true)
  } finally { await context.close() }
  console.log('Avvio progressivo OK · recupero dell’anteprima mancante e arrivo a piedi a Rende')
}

try {
  const flown=args.includes('--benchmark') || args.includes('--soak')
  const onlyPhone=args.includes('--phone') || args.includes('--phone-load'), onlyComputer=!onlyPhone && args.includes('--computer-load')
  if (!onlyPhone && !onlyComputer) await desktop()
  if (!flown && !onlyPhone && !onlyComputer) await progressiveStart()
  if (!flown) {
    // Together in the full run: these counts do not depend on how busy the computer is.
    const [onPhone,onComputer]=await Promise.all([
      onlyComputer?null:measurePhone(browser,url,errors,args.includes('--phone')),
      onlyPhone?null:measureComputer(browser,url,errors)
    ])
    if (onPhone) {
      await writeFile(join(out,'phone.json'),JSON.stringify(onPhone,null,2)+'\n')
      checkLimits(onPhone)
    }
    if (onComputer) {
      await writeFile(join(out,'computer.json'),JSON.stringify(onComputer,null,2)+'\n')
      checkLimits(onComputer,'computer')
    }
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  await host.close()
}
