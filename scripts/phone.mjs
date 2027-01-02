import assert from 'node:assert/strict'

// Load of the scene with the settings for phones and for computers, measured along the two guided flights.
const times=[0,9,18,34,46,60,75,90]
export const phone={viewport:{width:844,height:390},deviceScaleFactor:3,isMobile:true,hasTouch:true}
export const computer={viewport:{width:1440,height:900},deviceScaleFactor:1}

// Bytes requested from WebGL. Drivers may use more, for padding or compression metadata.
export function countMemory() {
  const gl=WebGL2RenderingContext.prototype, sizes=new Map(), bound=new Map()
  let unit=0
  const wrap=(name,before)=>{
    const original=gl[name]
    gl[name]=function (...args) { before(...args); return original.apply(this,args) }
  }
  const texel=format=>({
    [gl.R8]:1,[gl.RG8]:2,[gl.R16F]:2,[gl.RGBA16F]:8,[gl.RGBA32F]:16,[gl.DEPTH_COMPONENT16]:2
  })[format]??4
  // Compressed formats by internal format: block width and height in texels, bytes per block.
  const blocks=new Map()
  const block=(w,h,bytes,...formats)=>formats.forEach(format=>blocks.set(format,[w,h,bytes]))
  block(4,4,8,0x8D64,0x9274,0x9275,0x9276,0x9277,0x9270,0x9271,0x83F0,0x83F1,0x8C4C,0x8C4D,0x8DBB,0x8DBC,0x8C00,0x8C02) // ETC1, ETC2, EAC R11, DXT1, RGTC1, PVRTC 4 bpp
  block(4,4,16,0x9278,0x9279,0x9272,0x9273,0x83F2,0x83F3,0x8C4E,0x8C4F,0x8E8C,0x8E8D,0x8E8E,0x8E8F,0x8DBD,0x8DBE) // ETC2 with alpha, EAC RG11, DXT3/5, BPTC, RGTC2
  block(8,4,8,0x8C01,0x8C03) // PVRTC 2 bpp
  ;[[4,4],[5,4],[5,5],[6,5],[6,6],[8,5],[8,6],[8,8],[10,5],[10,6],[10,8],[10,10],[12,10],[12,12]].forEach(([w,h],i)=>block(w,h,16,0x93B0+i,0x93D0+i)) // ASTC, linear and sRGB
  const levelBytes=(format,w,h)=>{ const b=blocks.get(format); return b?Math.ceil(w/b[0])*Math.ceil(h/b[1])*b[2]:w*h*texel(format) }
  const store=(kind,key,bytes)=>{ const object=bound.get(key); if (object) sizes.set(object,{kind,bytes}) }
  const faces=target=>target===gl.TEXTURE_CUBE_MAP?6:1
  wrap('activeTexture',u=>{unit=u})
  wrap('bindTexture',(target,texture)=>bound.set('t'+unit+target,texture))
  wrap('bindBuffer',(target,buffer)=>bound.set('b'+target,buffer))
  wrap('bindRenderbuffer',(target,buffer)=>bound.set('r',buffer))
  wrap('texStorage2D',(target,levels,format,w,h)=>{
    let bytes=0
    for (let i=0;i<levels;i++) bytes+=levelBytes(format,Math.max(1,w>>i),Math.max(1,h>>i))*faces(target)
    store('textures','t'+unit+target,bytes)
  })
  // Levels arrive one by one: the first starts the texture, the others add to it.
  wrap('compressedTexImage2D',(target,level,format,w,h)=>{
    const key='t'+unit+target, bytes=levelBytes(format,w,h)
    if (level) { const object=bound.get(key); if (object && sizes.has(object)) sizes.get(object).bytes+=bytes }
    else store('textures',key,bytes)
  })
  wrap('texImage2D',(target,level,format,w,h)=>{ if (!level && typeof w==='number') store('textures','t'+unit+target,w*h*texel(format)) })
  wrap('bufferData',(target,data)=>store('geometries','b'+target,typeof data==='number'?data:data.byteLength))
  wrap('renderbufferStorage',(_,format,w,h)=>store('textures','r',w*h*texel(format)))
  wrap('renderbufferStorageMultisample',(_,samples,format,w,h)=>store('textures','r',Math.max(1,samples)*w*h*texel(format)))
  for (const name of ['deleteTexture','deleteBuffer','deleteRenderbuffer']) wrap(name,object=>sizes.delete(object))
  window.gpuBytes=()=>{
    const total={textures:0,geometries:0}
    for (const {kind,bytes} of sizes.values()) total[kind]+=bytes
    return total
  }
  window.longTasks=[]
  new PerformanceObserver(list=>window.longTasks.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true})
}

async function start(browser,url,slowdown,errors,device=phone) {
  const context=await browser.newContext(device), page=await context.newPage()
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()) })
  await page.addInitScript(countMemory)
  if (slowdown>1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate',{rate:slowdown})
  await page.goto(url)
  await page.waitForFunction(()=>document.body.dataset.ready==='true',null,{timeout:120000})
  const startup=await page.evaluate(()=>({
    readyMs:Math.round(performance.getEntriesByName('flight-ready')[0].startTime),
    longestTaskMs:Math.round(Math.max(0,...window.longTasks)),
    transferMB:[...performance.getEntriesByType('resource'),...performance.getEntriesByType('navigation')].reduce((a,r)=>a+r.transferSize,window.sim.downloaded?.() ?? 0)/1e6
  }))
  return {context,page,startup}
}

const flight=(page,route,isComputer)=>page.evaluate(async ([route,isComputer])=>{
  const {visit,renderer,blocks,scene,camera}=window.sim, samples=[], memory={}
  const render=renderer.render
  let shadowCalls=0, shadowTriangles=0, peak=0
  renderer.render=function(object,eye) {
    if (eye===camera) {
      shadowCalls=renderer.info.render.calls
      shadowTriangles=renderer.info.render.triangles
    }
    return render.call(this,object,eye)
  }
  const frame=async ()=>{
    await new Promise(requestAnimationFrame)
    peak=Math.max(peak,renderer.info.render.calls)
  }
  for (let t=0;t<=90;t++) {
    await visit(t,route)
    // visit() does not wait for what a computer still adds: grass, detail pages and the western orthophoto.
    if (isComputer) {
      const grass=scene.getObjectByName('Erba')
      do await frame(); while (blocks.pending || grass?.userData.pending)
      await window.sim.waitForWest()
    }
    // Shadows and trees settle in the frames after a jump.
    for (let wait=0;wait<5;wait++) await frame()
    // A lost context counts nothing, and would pass any limit.
    if (renderer.getContext().isContextLost()) throw new Error('Contesto grafico perso: la misura non vale')
    const {calls,triangles}=renderer.info.render, bytes=window.gpuBytes()
    samples.push({t,calls:calls-shadowCalls,triangles:triangles-shadowTriangles})
    for (const k in bytes) memory[k]=Math.max(memory[k] ?? 0,bytes[k])
  }
  return {samples,peak,memory,failedPages:blocks.pages?.failures}
},[route,isComputer])

const median=list=>list.slice().sort((a,b)=>a-b)[list.length>>1]

// One page at a time: anything else running would lengthen the times.
async function startupTimes(browser,url,errors) {
  const startup={}
  for (const slowdown of [1,4]) {
    const runs=[]
    for (let i=0;i<3;i++) {
      const {context,startup}=await start(browser,url,slowdown,errors)
      runs.push(startup)
      await context.close()
    }
    startup['cpu'+slowdown+'x']=Object.fromEntries(Object.keys(runs[0]).map(k=>[k,median(runs.map(r=>r[k]))]))
  }
  console.table(startup)
  return startup
}

async function load(browser,url,route,errors,device) {
  const {page,context}=await start(browser,url,1,errors,device)
  const {samples,peak,memory:memoryMB,failedPages}=await flight(page,route,device===computer)
  await context.close()
  if (failedPages) errors.push('Pagine di dettaglio non caricate: '+failedPages)
  for (const k in memoryMB) memoryMB[k]=Math.round(memoryMB[k]/1e6)
  const worst=k=>Math.max(...samples.map(s=>s[k]))
  return {calls:worst('calls'),triangles:worst('triangles'),shadowFrameCalls:peak,memoryMB,at:samples.filter(s=>times.includes(s.t))}
}

// The two flights at once, each in its own page.
async function flights(browser,url,errors,device) {
  const routes=['centro','corso']
  const results=await Promise.all(routes.map(route=>load(browser,url,route,errors,device)))
  routes.forEach((route,i)=>{
    const {at,...worst}=results[i]
    console.log('Volo · '+route+(device===computer?' · computer':''),worst)
    console.table(at)
  })
  return Object.fromEntries(routes.map((route,i)=>[route,results[i]]))
}

/** `withTimes` false skips the startup, the only part that depends on how busy the computer is. */
export async function measurePhone(browser,url,errors,withTimes=true) {
  const startup=withTimes?await startupTimes(browser,url,errors):undefined
  return {startup,...await flights(browser,url,errors,phone)}
}

export const measureComputer=(browser,url,errors)=>flights(browser,url,errors,computer)

// Leave room for new places. For small changes compare with the measurements in docs/prova-di-volo.md. Memory is in MB.
export const limits={calls:300,triangles:1050000,shadowFrameCalls:520,textures:180,geometries:105}
export const computerLimits={calls:750,triangles:4000000,shadowFrameCalls:1650,textures:1000,geometries:300}

export function checkLimits({centro,corso},profile='telefono') {
  const most={telefono:limits,computer:computerLimits}[profile]
  for (const [route,{memoryMB,...load}] of Object.entries({centro,corso})) {
    const values={...load,...memoryMB}
    for (const [name,limit] of Object.entries(most)) {
      assert.ok(values[name]<=limit,`Scena troppo pesante per il ${profile} · volo ${route}, ${name}: ${values[name]}, limite ${limit}`)
    }
  }
}
