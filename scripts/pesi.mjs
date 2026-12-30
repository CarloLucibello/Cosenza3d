// Usage: DIST=<build> node --experimental-strip-types scripts/pesi.mjs [name=pose ...]
// What a frame is made of: draw calls and triangles of each layer (material, distance of its threshold) in each pass, and with TEMPO=1 the
// time of the GPU for each pass at two sizes, sixteen times the pixels in the second, to tell the vertices from the pixels.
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
  /**
   * Milliseconds of the GPU for each pass of a frame, at a size in pixels for each point of the screen. A pass is drawn four times in a row and the
   * least of many trials counts: the time of a single one would include the waits for the processor.
   */
  async function time(ratio) {
    const {renderer,camera}=window.sim, gl=renderer.getContext(), timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    if (!timer) return null
    const {render}=renderer, own=renderer.getPixelRatio(), {clientWidth:w,clientHeight:h}=renderer.domElement, passes=[], times={}, repeat=4
    renderer.setPixelRatio(ratio); renderer.setSize(w,h,false)
    await window.misure.frames(3)
    renderer.render=function (scene,eye) { passes.push([scene,eye,renderer.getRenderTarget()]); return render.call(this,scene,eye) }
    await window.misure.frames(1)
    renderer.render=render
    for (const [i,[scene,eye,target]] of passes.entries()) {
      const queries=[]
      for (let k=0;k<14;k++) {
        await window.misure.frames(1)
        const query=gl.createQuery()
        renderer.setRenderTarget(target)
        gl.beginQuery(timer.TIME_ELAPSED_EXT,query)
        for (let j=0;j<repeat;j++) render.call(renderer,scene,eye)
        gl.endQuery(timer.TIME_ELAPSED_EXT)
        renderer.setRenderTarget(null)
        gl.flush()
        queries.push(query)
      }
      let least=Infinity
      for (const query of queries) {
        for (let wait=0;wait<200 && !gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE);wait++) await window.misure.frames(1)
        least=Math.min(least,gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6/repeat)
      }
      times[eye===camera?'scena':target?'occlusione '+i:'finale']=Math.round(1e4*least)/1e4
    }
    renderer.setPixelRatio(own); renderer.setSize(w,h,false)
    return times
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
      kept[name].ms=await page.evaluate(()=>window.pesi.time(1))
      kept[name].large=await page.evaluate(()=>window.pesi.time(4))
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
    if (kept[name].ms) console.table({'ms GPU, 1 pixel per punto':kept[name].ms,'4 pixel per punto':kept[name].large})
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
