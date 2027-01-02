import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { trim, writeBlocks } from '../src/blocchi/scrivi.ts'
import { compact } from '../src/compact.ts'
import { aperture, city, loggia, righeConLoggia } from './aperture-misurate.mjs'

const scene=city(false,[...aperture,loggia],{rows:righeConLoggia})
trim(scene)
await compact(scene)
const {index,files}=await writeBlocks(scene,()=>({bytes:new Uint8Array(),extension:'png'}))
const blocks=index.blocks.map(({file})=>Buffer.from(files.get(file)).toString('base64'))
const out=resolve(process.argv[2]??'.cache/aperture-misurate')
await mkdir(out,{recursive:true})
const vite=await createServer({
  configFile:false,optimizeDeps:{noDiscovery:true,include:['three']},server:{host:'127.0.0.1',port:0,watch:null},
  plugins:[{name:'aperture-fixture',configureServer(server) {
    server.middlewares.use('/aperture-fixture',(_req,res)=>{
      res.setHeader('content-type','text/html')
      res.end('<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><link rel="icon" href="data:,"><title>Aperture misurate</title>')
    })
  }}],
})
let browser
try {
  await vite.listen()
  const {port}=vite.httpServer.address()
  const executablePath=process.env.CHROME_PATH
  browser=await chromium.launch({executablePath,...executablePath?{}:{channel:'chrome'},
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:720,height:300}})
  await page.goto(`http://127.0.0.1:${port}/aperture-fixture`)
  const errors=[]
  page.on('console',message=>{ if (message.type()==='error') errors.push(message.text()) })
  const {bounds,recess}=await page.evaluate(async ({index,blocks})=>{
    const THREE=await import('/node_modules/three/build/three.module.js')
    const { build, readMaterials }=await import('/src/blocchi/leggi.ts')
    const { beginnings, unpack }=await import('/src/blocchi/formato.ts')
    const { patchChunks }=await import('/src/compact.ts')
    const { uniform }=await import('/src/ricette.ts')
    await import('/src/materials.ts')
    patchChunks()
    uniform('cielo-luce').value=new THREE.Color('#a9d2fc')
    uniform('panorama-offset').value=0
    uniform('notte').value=0
    uniform('luci-accese').value=new THREE.Vector2()
    const texture=new THREE.DataTexture(new Uint8Array([155,197,245,255]),1,1)
    texture.needsUpdate=true
    uniform('panorama').value=texture
    uniform('insegne').value=texture
    const render=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
    render.setSize(720,300)
    document.body.append(render.domElement)
    const scene=new THREE.Scene()
    scene.background=new THREE.Color('#a9d2fc')
    scene.add(new THREE.AmbientLight(0xffffff,2))
    const camera=new THREE.OrthographicCamera(-3,3,1.25,-1.25,.1,80)
    camera.position.set(9,126.2,-28)
    camera.lookAt(9,126.2,0)
    const materials=readMaterials(index,index.textures.map(()=>texture),()=>texture,index.textures)
    const shared=[]
    const variants=blocks.flatMap(data=>{
      const block=unpack(Uint8Array.from(atob(data),c=>c.charCodeAt(0)),beginnings)
      return build(block,new Map(index.materials.map(({id},i)=>[id,materials[i]])),shared)
    })
    const gl=render.getContext()
    const row=new Uint8Array(4*720)
    const sizes={}, recess={}
    window.drawAperture=(name,x=9)=>{
      // Use the corresponding production material for the flat wall and for the real recess.
      scene.children.filter(o=>o.isMesh).forEach(o=>scene.remove(o))
      for (const mesh of variants.filter(m=>m.name===name || name==='Prospetti forati' && m.name==='Rilievi delle aperture')) {
        mesh.visible=true
        scene.add(mesh)
      }
      camera.position.x=x
      camera.lookAt(x,126.2,0)
      render.render(scene,camera)
    }
    for (const name of ['Prospetti','Prospetti forati']) {
      window.drawAperture(name)
      const darkBounds=(pixels,from,to)=>{
        const dark=[]
        for (let i=from;i<to;i++) if (pixels[4*i]<165) dark.push(i)
        return [dark[0],dark.at(-1)]
      }
      gl.readPixels(0,150,720,1,gl.RGBA,gl.UNSIGNED_BYTE,row)
      sizes[name]=[[80,300],[370,660]].map(([from,to],i)=>{
        const x=darkBounds(row,from,to)
        const column=new Uint8Array(4*300)
        gl.readPixels([155,470][i],0,1,300,gl.RGBA,gl.UNSIGNED_BYTE,column)
        const y=darkBounds(column,15,285)
        const lintel=new Uint8Array(4*30)
        gl.readPixels(x[0]-26,y[1]+8,30,1,gl.RGBA,gl.UNSIGNED_BYTE,lintel)
        if (lintel[4*22]<lintel[0]+3) throw Error(name+' · cornice mancante sopra la finestra '+(i+1))
        return [...x,...y]
      })
      window.drawAperture(name,4.5)
      const sample=(s,y)=>{
        const pixel=new Uint8Array(4)
        gl.readPixels(Math.round(360+(s-7.5)*120),Math.round(150+(y-126.2)*120),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        return pixel[0]
      }
      recess[name]={
        window:[sample(7.33,126.15),sample(7.97,126.15)],
        wall:[sample(6.95,126.15),sample(8.35,126.15),sample(7.35,125.5),sample(7.35,126.86)],
      }
    }
    return {bounds:sizes,recess}
  },{index,blocks})
  assert.deepEqual(errors,[])
  for (const [name,rectangles] of Object.entries(bounds)) {
    await page.evaluate(name=>window.drawAperture(name),name)
    await page.screenshot({path:resolve(out,`${name}.png`)})
    const expected=aperture.map(a=>[a.sinistra,a.destra,a.basso-124.95,a.alto-124.95].map(x=>Math.round(120*x)))
    for (let i=0;i<expected.length;i++) {
      const actual=rectangles[i]
      assert.ok(actual.every((v,k)=>Math.abs(v-expected[i][k])<=6),`${name} · ${JSON.stringify(actual)}`)
    }
    const {window,wall}=recess[name]
    assert.ok(Math.max(...window)+12<Math.min(...wall),`${name} · ${JSON.stringify(recess[name])}`)
  }
  console.log(bounds)
} finally {
  await browser?.close()
  await vite.close()
}
