// Usage: node --experimental-strip-types scripts/scatti.mjs <build> [<build> ...]
// How the work is spread over the frames of a flight in real time, with the settings of a phone and the processor slowed down: draw calls, triangles,
// bytes sent to the GPU and milliseconds of JavaScript in each frame. A stutter is a frame far above the others.
// VOLO=corso|centro, SECONDI=90, CPU=4 is the slowdown. The first three numbers do not depend on how busy the computer is, the milliseconds do.
import { launch } from './browser.mjs'
import { openGame, serve } from './misure.mjs'

function meter() {
  const frames=window.scatti=[], gl=WebGL2RenderingContext.prototype
  let sent=0
  const size=data=>typeof data==='number'?0:data?.byteLength??0
  const wrap=(name,bytes)=>{ const original=gl[name]; gl[name]=function (...args) { sent+=bytes(args); return original.apply(this,args) } }
  wrap('bufferData',([,data])=>size(data))
  wrap('bufferSubData',([,,data,,length])=>length?length*data.BYTES_PER_ELEMENT:size(data))
  for (const name of ['texSubImage2D','texImage2D','compressedTexSubImage2D']) wrap(name,args=>{ const last=args.at(-1); return size(last) || (last?.width??0)*(last?.height??0)*4 })
  const request=window.requestAnimationFrame
  window.requestAnimationFrame=callback=>request.call(window,now=>{
    const before=sent, start=performance.now()
    callback(now)
    const info=window.sim?.renderer.info.render
    if (window.scattiOn && info) frames.push({now,ms:performance.now()-start,calls:info.calls,triangles:info.triangles,bytes:sent-before})
  })
}

const seconds=Number(process.env.SECONDI||90), route=process.env.VOLO||'corso', slowdown=Number(process.env.CPU||4)
const browser=await launch(), table={}
const at=(list,p)=>list[Math.min(list.length-1,Math.floor(p*list.length))]
try {
  for (const dist of process.argv.slice(2)) {
    const server=await serve(dist), errors=[]
    const {page,context}=await openGame(browser,server.url,{phoneMode:true,errors,init:[meter]})
    await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate',{rate:slowdown})
    const frames=await page.evaluate(async ([seconds,route])=>{
      const {flight,visit}=window.sim
      await visit(0,route)
      await window.misure.frames(20)
      flight.elapsed=0
      window.scattiOn=true
      await new Promise(resolve=>setTimeout(resolve,seconds*1000))
      window.scattiOn=false
      window.misure.alive()
      return window.scatti
    },[seconds,route])
    const gaps=frames.slice(1).map((f,i)=>f.now-frames[i].now)
    for (const [name,values,unit] of [['chiamate',frames.map(f=>f.calls),1],['triangoli',frames.map(f=>f.triangles),1],['kB inviati',frames.map(f=>f.bytes),1000],['ms di JavaScript',frames.map(f=>f.ms),1],['ms fra fotogrammi',gaps,1]]) {
      const sorted=values.slice().sort((a,b)=>a-b).map(v=>v/unit), round=v=>v>=100?Math.round(v):Math.round(v*10)/10
      table[name+' · '+dist]={mediana:round(at(sorted,.5)),p95:round(at(sorted,.95)),p99:round(at(sorted,.99)),massimo:round(sorted.at(-1)),fotogrammi:values.length}
    }
    // The heaviest frames, with when they come: where to look.
    if (process.env.PEGGIORI) console.table(frames.map(f=>({s:Math.round((f.now-frames[0].now)/100)/10,...f,now:undefined,ms:Math.round(f.ms*10)/10})).sort((a,b)=>b.ms-a.ms).slice(0,Number(process.env.PEGGIORI)))
    if (errors.length) console.log(dist,[...new Set(errors)].slice(0,3))
    await context.close()
    await server.close()
  }
} finally { await browser.close() }
console.table(Object.fromEntries(Object.entries(table).sort(([a],[b])=>a<b?-1:1)))
