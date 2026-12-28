// The cars alone, under the light of the game, from any side. Usage:
//   node --experimental-strip-types scripts/vetrina.mjs <folder> "name=models:az,el,d[:hour[:level[:paint[:heading[:fov]]]]]" ...
// models are indexes in src/auto/modelli.ts (0 utilitaria, 1 compatta, 2 crossover, 3 familiare, 4 furgoncino); az is the angle of the
// camera around the car from its nose (0) through its right side (90); level near|phone|mid|far; PHONE=1 for phone settings.
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { launch } from './browser.mjs'

const root=fileURLToPath(new URL('..',import.meta.url))
const [folder,...views]=process.argv.slice(2)
if (!folder || !views.length) throw new Error('Uso: vetrina.mjs <cartella> "nome=modelli:az,el,d[:ora[:livello[:vernice[:direzione[:fov]]]]]" ...')
await mkdir(folder,{recursive:true})
const server=await createServer({root,configFile:false,logLevel:'error',server:{port:0,host:'127.0.0.1'},optimizeDeps:{noDiscovery:true,include:['three']}})
await server.listen()
const port=server.config.server.port ?? server.httpServer.address().port
const browser=await launch()
try {
  const page=await browser.newPage()
  page.on('console',m=>{ if (true) console.log(m.type(),m.text()) })
  page.on('pageerror',e=>console.log('pageerror',e.message))
  await page.goto(`http://127.0.0.1:${port}/scripts/vetrina/index.html${process.env.RAW?'?raw':''}`)
  await page.waitForFunction(()=>window.ready===true,null,{timeout:120000})
  for (const view of views) {
    const [name,spec]=view.split('=')
    const [models,camera,hour='9',level='near',paint='f1f2ee',heading='0',fov='45']=spec.split(':')
    const [az,el,d,ty=.7,tx=0]=camera.split(',').map(Number)
    const size=process.env.SIZE?process.env.SIZE.split('x').map(Number):[1440,900]
    const pose={models:models.split(',').map(Number),paints:paint.split(',').map(h=>parseInt(h,16)),level,hour:Number(hour),az,el,d,fov:Number(fov),
      size,target:[tx,ty,0],gap:3.3,phone:!!process.env.PHONE,heading:Number(heading)}
    await page.evaluate(p=>window.show(p),pose)
    await page.locator('#view').screenshot({path:join(folder,name+'.png')})
    console.log(name)
  }
  console.log(JSON.stringify(await page.evaluate(()=>window.triangles)))
  if (process.env.DEBUG) console.log(JSON.stringify(await page.evaluate(()=>window.info())))
} finally {
  await browser.close()
  await server.close()
}
