// Shared by confronta.mjs, volo-libero.mjs and flusso-check.mjs: serve a build, open the game and move the drone to a pose.
// Works with the build that creates the city in the browser (visit() returns nothing) and with the one that streams blocks
// (visit() returns a promise, sim.blocks tells what is loaded).
import { preview } from 'vite'
import { countMemory, phone } from './phone.mjs'

/** `taken` is the local time of a photograph, as 2026-03-08T10:02. */
export function timeQuery(taken) {
  const [giorno,ora]=taken?.split('T')??[process.env.GIORNO,process.env.ORA]
  return (ora?'&ora='+ora:'')+(giorno?'&giorno='+giorno:'')
}

/** A static server for the build in `dist`. */
export async function serve(dist) {
  const host=await preview({build:{outDir:dist},preview:{host:'127.0.0.1',port:4190,strictPort:false,open:false}})
  return {url:host.resolvedUrls.local[0],close:()=>host.close()}
}

// Runs in the page before the game: window.misure moves the drone and waits until the picture is the final one.
export function tools() {
  const frames=n=>new Promise(resolve=>{ const tick=()=>--n>0?requestAnimationFrame(tick):resolve(); requestAnimationFrame(tick) })
  const blocks=()=>window.sim.blocks
  async function idle(limit=120000) {
    if (!blocks()) return 0
    const start=performance.now()
    await frames(3)
    while (blocks().pending>0) {
      if (performance.now()-start>limit) throw new Error('Blocchi ancora in attesa dopo '+limit/1000+' s')
      await frames(2)
    }
    return performance.now()-start
  }
  // The water and the finishing pass read the same uniform: with a constant the picture does not depend on when it is taken.
  function freeze() {
    const {scene,renderer}=window.sim, found=new Set()
    scene.traverse(o=>{
      for (const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]) {
        const u=renderer.properties.get(m).uniforms?.seconds
        if (u) found.add(u)
      }
    })
    for (const u of found) Object.defineProperty(u,'value',{configurable:true,get:()=>12.5,set(){}})
    return found.size
  }
  // A lost context leaves the last picture on the page, or an empty one: a capture or a count taken then would look like a result.
  function alive() {
    if (window.sim.renderer.getContext().isContextLost()) throw new Error('Contesto grafico perso: la misura non vale')
  }
  async function settle() {
    const {sim}=window
    alive()
    await idle()
    await frames(8)
    // The grass around a jump may take longer than these frames.
    while (sim.scene.getObjectByName('Erba')?.userData.pending) await frames(1)
    if (await sim.waitForWest?.()) while ((sim.westOpacity?.()??1)<1) await frames(2)
    const frozen=freeze()
    await frames(2)
    alive()
    return frozen
  }
  // Read the canvas in this same animation frame. A later screenshot misses one-frame glitches.
  async function redrawShadows() {
    const {renderer}=window.sim
    renderer.shadowMap.needsUpdate=true
    await frames(1)
    if (renderer.shadowMap.needsUpdate) throw new Error('Ombre non ridisegnate')
  }
  function pixels() {
    const gl=window.sim.renderer.getContext(), {drawingBufferWidth:w,drawingBufferHeight:h}=gl
    const data=new Uint8Array(w*h*4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
    if (!data.some(Boolean)) throw new Error('Fotogramma vuoto')
    return data
  }
  function changedPixels(a,b) {
    if (a.length!==b.length) throw new Error('Risoluzione cambiata tra due fotogrammi')
    let changed=0
    for (let i=0;i<a.length;i+=4) {
      const delta=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
      if (delta>3*25) changed++
    }
    return changed
  }
  async function shadowChanges() {
    const {renderer}=window.sim
    await redrawShadows()
    const a=pixels(), calls=renderer.info.render.calls
    await frames(1)
    if (calls<=renderer.info.render.calls) throw new Error('Manca il confronto con un fotogramma senza ricalcolo delle ombre')
    return changedPixels(a,pixels())
  }
  const round=p=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,Math.round(v*100)/100]))
  // The most draw calls in one frame while the picture settles: the frame that redraws the shadows has the most.
  function watchPeak() {
    const peak={calls:0}
    let running=true
    const tick=()=>{ peak.calls=Math.max(peak.calls,window.sim.renderer.info.render.calls); if (running) requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
    return {peak,stop:()=>{ running=false }}
  }
  async function go(spec) {
    const {flight,visit,walkAt}=window.sim
    const start=performance.now()
    const watch=watchPeak()
    if (spec.kind==='tour') await visit(spec.t,spec.route)
    else if (spec.kind==='fly') {
      const y=spec.agl===undefined?spec.y:flight.floor(spec.x,spec.z)+spec.agl
      await visit({x:spec.x,y,z:spec.z,heading:spec.heading,pitch:spec.pitch})
    } else {
      const w=spec.kind==='piedi'?walkAt(spec.metres):spec
      await visit({x:w.x,y:flight.floor(w.x,w.z)+25,z:w.z,heading:w.heading,pitch:w.pitch})
      await idle()
      if (!flight.land({x:w.x,z:w.z,heading:w.heading,pitch:w.pitch})) throw new Error('Partenza a piedi non valida')
    }
    const frozen=await settle()
    watch.stop()
    return {pose:round(flight.pose),walking:!!flight.walker,frozen,ms:Math.round(performance.now()-start),peakCalls:watch.peak.calls,...measure()}
  }
  function measure() {
    const {calls,triangles}=window.sim.renderer.info.render
    return {calls,triangles,memory:window.gpuBytes?.(),blocks:blocks()&&{loaded:blocks().loaded,bytes:blocks().bytes}}
  }
  // Height of the ground and of the roof of what stands at the point, if anything.
  function ground(x,z) {
    const {flight}=window.sim, roof=flight.obstacle(x,z)
    return {floor:flight.floor(x,z),roof:Number.isFinite(roof)?roof:null}
  }
  window.misure={frames,idle,freeze,alive,settle,redrawShadows,pixels,changedPixels,shadowChanges,go,measure,ground}
}

/**
 * A game page for a build. `phoneMode` uses the size and the settings of a phone. `errors` collects what the page reports.
 * `init` are more functions to run in the page before the game, `prepare(page,context)` runs before the page opens.
 */
export async function openGame(browser,url,{phoneMode=false,deviceScaleFactor,errors=[],query='',init=[],prepare}={}) {
  const options=phoneMode?{...phone,...deviceScaleFactor&&{deviceScaleFactor}}:{viewport:{width:1440,height:900}}
  const context=await browser.newContext(options), page=await context.newPage()
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()) })
  await page.addInitScript(countMemory)
  await page.addInitScript(tools)
  for (const script of init) await page.addInitScript(script)
  await prepare?.(page,context)
  await page.goto(url+'gioca.html?check=1&hud=0'+timeQuery()+query)
  await page.waitForFunction(()=>document.body.dataset.ready==='true',null,{timeout:300000})
  return {page,context}
}

export const go=(page,spec)=>page.evaluate(spec=>window.misure.go(spec),spec)
export const ground=(page,x,z)=>page.evaluate(([x,z])=>window.misure.ground(x,z),[x,z])

// The pose that makes the western orthophoto load: every page starts with it, so that the ground looks the same wherever it goes next.
const westPose={kind:'fly',x:-1404,y:271,z:-2271,heading:117,pitch:-34}
export const warm=page=>go(page,westPose)

/**
 * A pose from the text of views.mjs, or `walk:x,z,heading,pitch`. In `x,y,z,heading,pitch` a y that starts with + is metres above the ground.
 * "seconds" and "corso:seconds" are points of the guided flights, "piedi:metres" of the guided walk.
 */
export function parsePose(text) {
  const bad=()=>new Error('Posa non valida: '+text)
  const numbers=list=>list.split(',').map(Number)
  if (text.startsWith('piedi:')) {
    const metres=Number(text.slice(6))
    if (!Number.isFinite(metres)) throw bad()
    return {kind:'piedi',metres}
  }
  if (text.startsWith('walk:')) {
    const [x,z,heading,pitch]=numbers(text.slice(5))
    if (![x,z,heading,pitch].every(Number.isFinite)) throw bad()
    return {kind:'walk',x,z,heading,pitch}
  }
  const route=text.startsWith('corso:')?'corso':'centro', parts=text.replace('corso:','').split(',')
  if (parts.length===1) {
    const t=Number(parts[0])
    if (!Number.isFinite(t)) throw bad()
    return {kind:'tour',t,route}
  }
  const agl=parts[1].startsWith('+')
  const [x,y,z,heading,pitch]=numbers(parts.join(',').replace('+',''))
  if (parts.length!==5 || route==='corso' || ![x,y,z,heading,pitch].every(Number.isFinite)) throw bad()
  return {kind:'fly',x,z,heading,pitch,...agl?{agl:y}:{y}}
}

/** The same pose as text for views.mjs (a walk becomes `walk:x,z,heading,pitch`). */
export function describe(spec) {
  const r=n=>Math.round(n*100)/100
  switch (spec.kind) {
    case 'tour': return (spec.route==='corso'?'corso:':'')+spec.t
    case 'piedi': return 'piedi:'+r(spec.metres)
    case 'walk': return 'walk:'+[spec.x,spec.z,spec.heading,spec.pitch].map(r).join(',')
    default: return [spec.x,spec.agl!==undefined?'+'+spec.agl:spec.y,spec.z,spec.heading,spec.pitch].map(r).join(',')
  }
}

/** Runs `tasks` (functions returning promises) with at most `jobs` at a time. */
export async function pool(tasks,jobs) {
  const results=[]
  let next=0
  await Promise.all(Array.from({length:Math.min(jobs,tasks.length)},async ()=>{
    while (next<tasks.length) {
      const i=next++
      results[i]=await tasks[i]()
    }
  }))
  return results
}
