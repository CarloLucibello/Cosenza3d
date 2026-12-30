// Usage: DIST=<build> node --experimental-strip-types scripts/pesi.mjs [name=pose ...]
// What a frame is made of: draw calls and triangles of each layer (material, distance of its threshold) in each pass, and with TEMPO=1 the
// time of the GPU for each pass, at full size and with a sixteenth of the pixels, to tell the vertices from the pixels.
// A pose is as in confronta.mjs. Without poses it takes the heaviest points of the two guided flights. PHONE=0 uses the settings of a computer.
// VOLO=corso|centro samples a whole flight each second instead, and prints for each layer its largest share. JSON=<file> keeps the numbers.
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { unpack } from '../src/blocchi/formato.ts'
import { launch } from './browser.mjs'
import { go, openGame, parsePose, serve, warm } from './misure.mjs'

function weigh() {
  let log=null
  function layer(object,material) {
    const present=window.pesi.gates??=new WeakMap(), {blocks}=window.sim
    if (!present.has(object)) for (const list of blocks.present) for (const p of list) present.set(p.mesh,p)
    const p=present.get(object), base=p?.material??material, recipe=(base.userData.recipe??[]).map(([name])=>name).join('+')
    const gates=(p?.gates??[]).map(s=>(s>0?'<':'>')+blocks.index.gates[Math.abs(s)-1].at).join(' ')
    const name=object.name || object.parent?.name || ''
    return [name,recipe||(base.map?.name||(base.map?'tela':base.type.replace('Mesh','').replace('Material',''))),gates].filter(Boolean).join(' · ')
  }
  function hook() {
    const {renderer}=window.sim, draw=renderer.renderBufferDirect
    renderer.renderBufferDirect=function (camera,scene,geometry,material,object,group) {
      if (log) {
        const count=geometry.index?geometry.index.count:geometry.attributes.position.count
        const copies=object.isInstancedMesh?object.count:geometry.isInstancedBufferGeometry?geometry.instanceCount:1
        // The shadow of the district comes from a light with a colour, the sharp one from a black light.
        const pass=scene===null?(camera.right>400?'ombre larghe':'ombre vicine'):camera===window.sim.camera?'scena':'schermo'
        const key=pass+'|'+layer(object,material), row=log.get(key)??{calls:0,triangles:0,programs:new Set()}
        row.calls++
        if (!object.isLine) row.triangles+=count/3*copies
        log.set(key,row)
      }
      return draw.call(this,camera,scene,geometry,material,object,group)
    }
  }
  async function frame(shadows) {
    if (!window.pesi.hooked) { hook(); window.pesi.hooked=true }
    const {renderer}=window.sim
    window.pesi.gates=undefined
    if (shadows) renderer.shadowMap.needsUpdate=true
    log=new Map()
    await window.misure.frames(1)
    const rows=[...log].map(([key,{calls,triangles}])=>{ const [pass,name]=key.split('|'); return {pass,name,calls,triangles:Math.round(triangles)} })
    log=null
    return rows
  }
  /** Milliseconds of the GPU for each kind of pass, the median of some frames. A pass ends where the render target changes. */
  async function time(frames=40,shadows=false) {
    const {renderer}=window.sim, gl=renderer.getContext(), timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    if (!timer) return null
    const render=renderer.render, all=[]
    let index=0, now=[]
    renderer.render=function (...args) {
      const query=gl.createQuery(), camera=args[1]
      gl.beginQuery(timer.TIME_ELAPSED_EXT,query)
      render.apply(this,args)
      gl.endQuery(timer.TIME_ELAPSED_EXT)
      now.push({query,pass:camera===window.sim.camera?'scena':args[0].isScene?'ombre '+(camera.isPerspectiveCamera?index++:''):renderer.getRenderTarget()?'occlusione':'finale'})
    }
    for (let i=0;i<frames;i++) {
      if (shadows) renderer.shadowMap.needsUpdate=true
      now=[]; index=0
      await window.misure.frames(1)
      all.push(now)
    }
    renderer.render=render
    await window.misure.frames(6)
    const times={}
    for (const list of all.slice(4)) for (const {query,pass} of list) {
      for (let i=0;i<200 && !gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE);i++) await window.misure.frames(1)
      ;(times[pass]??=[]).push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6)
    }
    return Object.fromEntries(Object.entries(times).map(([k,v])=>[k,Math.round(1000*v.sort((a,b)=>a-b)[v.length>>1])/1000]))
  }
  window.pesi={frame,time}
}

/** Bytes of the geometries of each block by layer: name of the mesh, material, thresholds. Shared vertices count for the first mesh that uses them. */
async function blockWeights(dist,phoneMode) {
  const folder=join(dist,'citta')
  for (const file of (await readdir(folder)).filter(f=>f.startsWith('indice') || f.endsWith('.json'))) {
    const index=JSON.parse(await readFile(join(folder,file),'utf8'))
    if (!index.blocks || !!index.pages?.length===phoneMode) continue
    const recipes=new Map(index.materials.map(m=>[m.id,m.recipe?.map(([n])=>n).join('+')||m.type.replace('Mesh','').replace('Material','')]))
    return Promise.all(index.blocks.map(async ({file,bytes})=>{
      const {header,streams}=unpack(gunzipSync(await readFile(join(folder,file)))), layers={}, seen=new Set()
      for (const m of header.meshes) {
        const near=m.gates.map(s=>(s>0?'<':'>')+header.gates[Math.abs(s)-1].split(',')[0]).join(' ')
        const name=[m.name,recipes.get(header.materials[m.material]),near].filter(Boolean).join(' · ')
        let size=0
        if (!m.shared) {
          const {at,count}=header.geometries[m.geometry], key=JSON.stringify(at)
          if (!seen.has(key)) { seen.add(key); for (const id of Object.keys(at)) size+=count*Number(id.split(':')[1]) }
          size+=m.index[2]*Number(m.index[0].split(':')[1])
        }
        if (m.instances) size+=m.instances.count*(64+(m.instances.tint===undefined?0:12))
        layers[name]=(layers[name]??0)+size
      }
      return {bytes,layers,streams:Object.keys(streams).length}
    }))
  }
}

const phoneMode=process.env.PHONE!=='0', flight=process.env.VOLO
const poses=process.argv.slice(2).map(text=>{ const at=text.indexOf('='); return [text.slice(0,at),parsePose(text.slice(at+1))] })
if (flight) for (let t=0;t<=90;t++) poses.push([flight+' '+t,{kind:'tour',t,route:flight}])
if (!poses.length) for (const [route,times] of [['centro',[9,46,75]],['corso',[0,34,61,75]]]) for (const t of times) poses.push([route+' '+t,{kind:'tour',t,route}])

const weights=await blockWeights(process.env.DIST||'dist',phoneMode)
const memory=blocks=>{ const sum={}; for (const b of blocks) for (const [k,v] of Object.entries(weights[b].layers)) sum[k]=(sum[k]??0)+v; return Object.entries(sum).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,{MB:Math.round(v/1e4)/100}]) }
const server=await serve(process.env.DIST||'dist'), browser=await launch(), errors=[], kept={}
const add=(rows,by)=>{ const sum=new Map(); for (const r of rows) { const k=by(r), s=sum.get(k)??{calls:0,triangles:0}; s.calls+=r.calls; s.triangles+=r.triangles; sum.set(k,s) } return [...sum].sort((a,b)=>b[1].triangles-a[1].triangles) }
try {
  const {page}=await openGame(browser,server.url,{phoneMode,errors,init:[weigh],query:process.env.QUERY??''})
  await warm(page)
  const peaks=new Map()
  for (const [name,spec] of poses) {
    await go(page,spec)
    const still=await page.evaluate(()=>window.pesi.frame(false)), drawn=await page.evaluate(()=>window.pesi.frame(true))
    kept[name]={rows:[...still,...drawn.filter(r=>r.pass.startsWith('ombre'))]}
    kept[name].here=await page.evaluate(()=>window.sim.blocks.state.flatMap((s,b)=>s==='here'?[b]:[]))
    kept[name].gpu=await page.evaluate(()=>window.gpuBytes())
    if (process.env.TEMPO) {
      kept[name].ms=await page.evaluate(()=>window.pesi.time(40,true))
      kept[name].small=await page.evaluate(async ()=>{
        const {renderer}=window.sim, ratio=renderer.getPixelRatio(), {clientWidth:w,clientHeight:h}=renderer.domElement
        renderer.setPixelRatio(ratio/4); renderer.setSize(w,h,false)
        const times=await window.pesi.time(40,true)
        renderer.setPixelRatio(ratio); renderer.setSize(w,h,false)
        return times
      })
    }
    if (flight) for (const r of kept[name].rows) {
      const key=r.pass+' | '+r.name, p=peaks.get(key)
      if (!p || r.triangles>p.triangoli) peaks.set(key,{triangoli:r.triangles,chiamate:r.calls,a:name})
    }
    if (flight) continue
    console.log('\n'+name)
    console.table(Object.fromEntries(add(kept[name].rows,r=>r.pass)))
    console.table(Object.fromEntries(add(kept[name].rows,r=>r.pass+' | '+r.name).slice(0,Number(process.env.RIGHE||28))))
    console.log('Geometrie sulla GPU',Math.round(kept[name].gpu.geometries/1e5)/10,'MB, texture',Math.round(kept[name].gpu.textures/1e5)/10,'MB')
    console.table(Object.fromEntries(memory(kept[name].here).slice(0,Number(process.env.RIGHE||28))))
    if (kept[name].ms) console.table({'ms GPU':kept[name].ms,'con 1/16 dei pixel':kept[name].small})
  }
  if (flight) {
    const total=Object.entries(kept).map(([name,{rows}])=>({name,...Object.fromEntries(add(rows,r=>r.pass).flatMap(([p,s])=>[[p+' tri',s.triangles],[p+' ch',s.calls]]))}))
    console.table(total)
    const heaviest=Object.entries(kept).sort((a,b)=>b[1].gpu.geometries-a[1].gpu.geometries)[0]
    console.log('Più memoria a',heaviest[0],Math.round(heaviest[1].gpu.geometries/1e5)/10,'MB')
    console.table(Object.fromEntries(memory(heaviest[1].here).slice(0,40)))
    console.table(Object.fromEntries([...peaks].sort((a,b)=>b[1].triangoli-a[1].triangoli).slice(0,Number(process.env.RIGHE||60))))
  }
  if (process.env.JSON) await writeFile(process.env.JSON,JSON.stringify(kept))
  if (errors.length) console.log('Errori',[...new Set(errors)].slice(0,5))
} finally {
  await browser.close()
  await server.close()
}
