// Usage: DIST=<build> node scripts/flusso-check.mjs [output.json]
// Trial of the streaming of the city with a slow network and a slow processor, as on a phone: flights at 18 and 35 m/s across the
// districts, the guided walk, jumps between the visits of the map and laps between four distant points to see whether memory keeps growing.
// Every second it records the blocks loaded and pending (sim.blocks), the geometry and texture memory (gpuBytes), the JS heap, the longest frame
// and the draw calls; for every jump the delay until no block is pending. The build that makes the city in the browser has no sim.blocks:
// the trial then measures what it can and says so.
// NETWORK=10,100 Mbit/s and ms of latency, CPU=4 slowdown, DESKTOP=1 the size of a computer, LAPS=5, CACHE=1 keeps the HTTP cache,
// THROTTLE_LOAD=1 throttles from the start (the default throttles after the city is ready), SCENARIOS=volo18,volo35,piedi,salti,giri.
// Exits with 1 when memory in lap LAPS is more than 5% (geometry, textures) or 10% (JS heap) above lap 2.
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { eastVisits, northVisits, corsoVisits, rendeVisits, visits, westVisits } from '../src/map.ts'
import { walkAt } from '../src/walk/route.ts'
import { launch } from './browser.mjs'
import { openGame, serve } from './misure.mjs'

const dist=process.env.DIST||'dist', out=process.argv[2]||'.cache/misure/flusso-check.json'
const [mbit,latency]=(process.env.NETWORK||'10,100').split(',').map(Number), cpu=Number(process.env.CPU||4)
const laps=Number(process.env.LAPS||5), phoneMode=!process.env.DESKTOP
const wanted=new Set((process.env.SCENARIOS||'volo18,volo35,piedi,salti,giri').split(','))
const at=(name,list)=>list.find(v=>(v.id??v.name)===name).pose

// Runs in the page before the game: the recorder, the autopilot and the jumps.
function streaming() {
  const sim=()=>window.sim
  const blocks=()=>sim().blocks
  const mb=n=>Math.round(n/1e5)/10
  let samples=[], marks=[], intervals=[], running=false, generation=0, previous=0, longest=0, frames=0, origin=0, lastSample=0, control=null, patched=false
  function sample(now) {
    const b=blocks(), g=window.gpuBytes?.(), {flight,renderer}=sim(), {calls,triangles}=renderer.info.render, p=flight.pose
    samples.push({t:Math.round((now-origin)/100)/10,loaded:b?.loaded??null,pending:b?.pending??null,blockMB:b?.bytes==null?null:mb(b.bytes),
      pageBytes:b?.pages?.bytes??0,
      geometryMB:g&&mb(g.geometries),textureMB:g&&mb(g.textures),heapMB:mb(performance.memory?.usedJSHeapSize??0),
      longestMs:Math.round(longest),frames,calls,triangles,x:Math.round(p.x),y:Math.round(p.y),z:Math.round(p.z)})
    longest=0; frames=0; lastSample=now
  }
  function frame(now,id) {
    if (!running || id!==generation) return
    if (previous) {
      intervals.push(now-previous)
      longest=Math.max(longest,now-previous)
    }
    previous=now; frames++
    if (now-lastSample>=1000) sample(now)
    requestAnimationFrame(t=>frame(t,id))
  }
  const start=()=>{
    samples=[]; marks=[]; intervals=[]; running=true; previous=0; longest=0; frames=0; origin=lastSample=performance.now()
    const id=++generation
    requestAnimationFrame(t=>frame(t,id))
  }
  const stop=()=>{ running=false; return {samples,marks,intervals} }
  const mark=label=>marks.push({t:Math.round((performance.now()-origin)/100)/10,label})
  performance.setResourceTimingBufferSize(10000)
  const resources=()=>({
    bytes:performance.getEntriesByType('resource').reduce((sum,r)=>sum+r.transferSize,sim().downloaded?.()??0),
    pages:blocks()?.pages?.transferred??0,
  })
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  const frames_=n=>new Promise(resolve=>{ const tick=()=>--n>0?requestAnimationFrame(tick):resolve(); requestAnimationFrame(tick) })
  // Moves the drone as a person would: the step of the flight gets the input of `control`.
  function patch() {
    if (patched) return
    patched=true
    const {flight}=sim(), original=flight.step
    flight.step=function (dt,k) { return original.call(this,dt,control?control(dt,k):k) }
  }
  async function jump(pose) {
    const {visit,flight}=sim()
    patch()
    control=null
    mark('salto')
    const t0=performance.now()
    await visit(pose)
    const t1=performance.now()
    let t2=t1
    if (blocks()) {
      await frames_(3)
      while (blocks().pending>0) {
        if (performance.now()-t0>300000) return {visitMs:Math.round(t1-t0),delayMs:null,timeout:true}
        await frames_(2)
      }
      t2=performance.now()
    }
    return {visitMs:Math.round(t1-t0),delayMs:blocks()?Math.round(t2-t0):null,pose:{x:Math.round(flight.pose.x),y:Math.round(flight.pose.y),z:Math.round(flight.pose.z)}}
  }
  // Straight legs between two points at 18 m/s, or 35 with `fast`, at a fixed height. A leg ends at 60 m from its target or when it is late.
  async function fly(legs,fast,height=300) {
    const {flight}=sim(), done=[]
    patch()
    for (const [from,to] of legs) {
      await jump({x:from[0],y:height,z:from[1],heading:0,pitch:-8})
      const length=Math.hypot(to[0]-from[0],to[1]-from[1]), limit=performance.now()+(length/(fast?35:18)*4+20)*1000
      mark('tratto')
      control=(dt,k)=>{
        const p=flight.pose
        p.heading=(Math.atan2(to[0]-p.x,p.z-to[1])*180/Math.PI+360)%360
        return {forward:1,right:0,climb:Math.max(-1,Math.min(1,(height-p.y)/15)),turn:0,tilt:0,boost:fast}
      }
      const t0=performance.now()
      while (Math.hypot(to[0]-flight.pose.x,to[1]-flight.pose.z)>60 && performance.now()<limit) await sleep(250)
      control=null
      done.push({length:Math.round(length),seconds:Math.round((performance.now()-t0)/100)/10,late:performance.now()>=limit})
    }
    return done
  }
  // The guided walk from its start, for `seconds`.
  async function walk(seconds) {
    const {flight,walkAt}=sim()
    const w=walkAt(0)
    await jump({x:w.x,y:flight.floor(w.x,w.z)+25,z:w.z,heading:w.heading,pitch:w.pitch})
    if (!flight.land(w)) throw new Error('Partenza a piedi non valida')
    flight.walker.guided=0
    mark('a piedi')
    const t0=performance.now()
    while (flight.walker?.guided!==null && flight.walker && performance.now()-t0<seconds*1000) await sleep(250)
    return {metres:Math.round(flight.walker?.distance??0),seconds:Math.round((performance.now()-t0)/100)/10}
  }
  const snapshot=()=>{
    const b=blocks(), g=window.gpuBytes?.()
    return {loaded:b?.loaded??null,blockMB:b?.bytes==null?null:mb(b.bytes),geometryMB:g&&mb(g.geometries),textureMB:g&&mb(g.textures),heapMB:mb(performance.memory?.usedJSHeapSize??0)}
  }
  window.flusso={start,stop,mark,jump,fly,walk,snapshot,resources,hasBlocks:()=>!!blocks(),sleep}
}

const stats=(samples,key)=>samples.map(s=>s[key]).filter(v=>v!==null&&v!==undefined)
const percentile=(list,q)=>list.length?list.slice().sort((a,b)=>a-b)[Math.min(list.length-1,Math.floor(q*list.length))]:null
function summarize(samples,extra={}) {
  const col=key=>stats(samples,key)
  return {seconds:samples.at(-1)?.t??0,maxPending:col('pending').length?Math.max(...col('pending')):null,maxLoaded:col('loaded').length?Math.max(...col('loaded')):null,
    maxBlockMB:col('blockMB').length?Math.max(...col('blockMB')):null,maxGeometryMB:Math.max(0,...col('geometryMB')),maxTextureMB:Math.max(0,...col('textureMB')),
    maxHeapMB:Math.max(0,...col('heapMB')),longestFrameMs:Math.max(0,...col('longestMs')),p95LongestMs:percentile(col('longestMs'),.95),
    medianFps:percentile(col('frames'),.5),maxCalls:Math.max(0,...col('calls')),maxTriangles:Math.max(0,...col('triangles')),...extra}
}

const host=await serve(dist), browser=await launch()
const errors=[]
const report={dist,phone:phoneMode,network:{mbit,latency},cpu,cache:!!process.env.CACHE,scenarios:{},leak:null}
try {
  let cdp
  const throttle=async ()=>{
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:!process.env.CACHE})
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency,downloadThroughput:mbit*125000,uploadThroughput:mbit*125000})
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu})
  }
  const {page,context}=await openGame(browser,host.url,{phoneMode,errors,init:[streaming],
    prepare:process.env.THROTTLE_LOAD&&(async (page,context)=>{ cdp=await context.newCDPSession(page); await throttle() })})
  if (!cdp) { cdp=await context.newCDPSession(page); await throttle() }
  await cdp.send('HeapProfiler.enable')
  const streams=await page.evaluate(()=>window.flusso.hasBlocks())
  report.streaming=streams
  if (!streams) console.log('Questa build non ha sim.blocks: misuro memoria, tempi dei fotogrammi e salti, ma non i blocchi.')
  const timed=async (name,run)=>{
    const before=await page.evaluate(()=>window.flusso.resources())
    await page.evaluate(()=>window.flusso.start())
    const result=await run()
    const {samples,marks,intervals}=await page.evaluate(()=>window.flusso.stop())
    const after=await page.evaluate(()=>window.flusso.resources())
    const transferMB=Math.round((after.bytes-before.bytes)/1e5)/10
    const detail={pageDownloadBytes:after.pages-before.pages,maxPageBytes:Math.max(0,...stats(samples,'pageBytes')),
      medianFrameMs:percentile(intervals,.5),p95FrameMs:percentile(intervals,.95)}
    report.scenarios[name]={summary:summarize(samples,{transferMB,...detail,...result?.summary}),detail:result?.detail,marks,samples}
    const s=report.scenarios[name].summary
    console.log(`${name.padEnd(8)} ${String(s.seconds).padStart(6)} s  in attesa max ${s.maxPending??'-'}  caricati max ${s.maxLoaded??'-'}  geometrie ${s.maxGeometryMB} MB  texture ${s.maxTextureMB} MB  heap ${s.maxHeapMB} MB  `+
      `fotogramma più lungo ${s.longestFrameMs} ms (p95 ${s.p95LongestMs})  fps mediani ${s.medianFps}  rete ${transferMB} MB`)
  }
  const legs=[[[-545,-1350],[-1380,-2260]],[[130,71],[880,170]],[[-600,-2500],[-860,-3400]]]
  if (wanted.has('volo18')) await timed('volo18',async ()=>({detail:await page.evaluate(legs=>window.flusso.fly(legs,false),legs)}))
  if (wanted.has('volo35')) await timed('volo35',async ()=>({detail:await page.evaluate(legs=>window.flusso.fly(legs,true),legs)}))
  if (wanted.has('piedi')) await timed('piedi',async ()=>({detail:await page.evaluate(()=>window.flusso.walk(60))}))
  const around=[visits[0].pose,at('marulla',westVisits),corsoVisits[4].pose,at('municipio-rende',rendeVisits),at('torre-alta',northVisits),at('cimitero',eastVisits),visits[2].pose,
    westVisits[0].pose,at('piscina',northVisits),at('palasport',eastVisits),corsoVisits[0].pose]
  if (wanted.has('salti')) await timed('salti',async ()=>{
    const jumps=[]
    for (const pose of around) {
      jumps.push(await page.evaluate(pose=>window.flusso.jump(pose),pose))
      await page.evaluate(()=>window.flusso.sleep(1500))
    }
    const delays=jumps.map(j=>j.delayMs).filter(d=>d!==null)
    return {detail:jumps,summary:{jumps:jumps.length,maxDelayMs:delays.length?Math.max(...delays):null,medianDelayMs:percentile(delays,.5),maxVisitMs:Math.max(...jumps.map(j=>j.visitMs))}}
  })
  if (wanted.has('giri')) {
    const corners=[visits[3].pose,at('marulla',westVisits),at('municipio-rende',rendeVisits),at('cimitero',eastVisits)]
    const rows=[]
    await timed('giri',async ()=>{
      for (let lap=1;lap<=laps;lap++) {
        const jumps=[]
        for (const pose of corners) {
          jumps.push(await page.evaluate(pose=>window.flusso.jump(pose),pose))
          await page.evaluate(()=>window.flusso.sleep(2000))
        }
        await cdp.send('HeapProfiler.collectGarbage')
        rows.push({lap,...await page.evaluate(()=>window.flusso.snapshot()),maxDelayMs:jumps.some(j=>j.delayMs!==null)?Math.max(...jumps.map(j=>j.delayMs??0)):null})
      }
      return {detail:rows,summary:{laps}}
    })
    console.table(rows)
    if (laps>=3) {
      const [two,last]=[rows[1],rows.at(-1)]
      const growth=(key,fraction,floor)=>two[key]!==null&&last[key]!==null&&last[key]-two[key]>Math.max(floor,fraction*two[key])
      const flags={geometryMB:growth('geometryMB',.05,3),textureMB:growth('textureMB',.05,3),heapMB:growth('heapMB',.1,10),loaded:growth('loaded',.1,5),blockMB:growth('blockMB',.05,3)}
      report.leak={lap2:two,lastLap:last,flags,growing:Object.keys(flags).filter(k=>flags[k])}
      console.log(report.leak.growing.length?'La memoria cresce tra il giro 2 e il giro '+laps+': '+report.leak.growing.join(', '):
        'Nessuna crescita tra il giro 2 e il giro '+laps+' (geometrie '+two.geometryMB+' > '+last.geometryMB+' MB, heap '+two.heapMB+' > '+last.heapMB+' MB)')
      if (report.leak.growing.length) process.exitCode=1
    }
  }
  report.errors=[...new Set(errors)]
  if (errors.length) console.log('Errori della pagina:',report.errors.slice(0,5))
  await context.close()
  await mkdir(dirname(out),{recursive:true})
  await writeFile(out,JSON.stringify(report,null,1)+'\n')
  console.log('Risultati in '+out)
} finally {
  await browser.close()
  await host.close()
}
