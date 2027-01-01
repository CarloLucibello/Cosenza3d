// Usage: DIST=<build> node scripts/volo-libero.mjs [output.json]
// Load of the scene with the settings of a phone, or with DESKTOP=1 of a computer, on a grid of free poses over the playable area: draw calls,
// triangles and estimated geometry and texture memory (bytes requested from WebGL, as in phone.mjs). STEP=1100 is the distance between the
// points of the grid in metres.
// The poses are the points of a regular grid inside `city` at three heights, each looking in eight directions. A height lower than 25 m above
// the ground is raised to it; one under the roof of a building (flight.obstacle) is left out. Prints the worst 10 in the form of views.mjs.
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { city, inset } from '../src/areas.ts'
import { launch } from './browser.mjs'
import { go, ground, openGame, serve } from './misure.mjs'
import { computerLimits, limits as phoneLimits } from './phone.mjs'

const dist=process.env.DIST||'dist', step=Number(process.env.STEP||1100), desktop=!!process.env.DESKTOP
const profile=desktop?'computer':'telefono', limits=desktop?computerLimits:phoneLimits
const out=process.argv[2]||'.cache/misure/volo-libero'+(desktop?'-computer':'')+'.json'
const heights=[[260,-8],[360,-15],[480,-24]], headings=[0,45,90,135,180,225,270,315]
const MB=bytes=>Math.round(bytes/1e6)

const points=[]
for (let x=city.x-city.width/2+step/2;x<city.x+city.width/2;x+=step) {
  for (let z=city.z-city.depth/2+step/2;z<city.z+city.depth/2;z+=step) if (inset(city,x,z)>=100) points.push([Math.round(x),Math.round(z)])
}
const host=await serve(dist), browser=await launch()
const errors=[]
try {
  const {page,context}=await openGame(browser,host.url,{phoneMode:!desktop,errors})
  const views=[]
  let skipped=0
  const started=Date.now()
  for (const [x,z] of points) {
    const {floor,roof}=await ground(page,x,z), taken=new Set()
    for (const [height,pitch] of heights) {
      const y=Math.round(Math.max(height,floor+25))
      if (taken.has(y)) continue
      taken.add(y)
      if (roof!==null && roof+2>y) { skipped+=headings.length; continue }
      for (const heading of headings) {
        const r=await go(page,{kind:'fly',x,y,z,heading,pitch})
        // The flight raised the pose: the roof is not in flight.obstacle yet.
        if (r.pose.y>y+.5) { skipped+=headings.length; break }
        views.push({x,y,z,heading,pitch,calls:r.calls,peakCalls:r.peakCalls,triangles:r.triangles,textures:r.memory?.textures,geometries:r.memory?.geometries,blocks:r.blocks})
      }
    }
  }
  const final=await page.evaluate(()=>window.gpuBytes())
  await context.close()
  const max=key=>views.reduce((best,v)=>v[key]>best[key]?v:best)
  const pose=v=>`${v.x},${v.y},${v.z},${v.heading},${v.pitch}`
  const score=v=>Math.max(v.calls/limits.calls,v.triangles/limits.triangles)
  const worst=views.slice().sort((p,q)=>score(q)-score(p)).slice(0,10)
  const summary={views:views.length,skipped,positions:points.length,seconds:Math.round((Date.now()-started)/1000),
    maxCalls:{value:max('calls').calls,pose:pose(max('calls'))},maxPeakCalls:{value:max('peakCalls').peakCalls,pose:pose(max('peakCalls'))},
    maxTriangles:{value:max('triangles').triangles,pose:pose(max('triangles'))},
    memoryMB:{textures:MB(final.textures),geometries:MB(final.geometries)},
    maxMemoryMB:{textures:MB(Math.max(...views.map(v=>v.textures??0))),geometries:MB(Math.max(...views.map(v=>v.geometries??0)))},
    limits}
  await mkdir(dirname(out),{recursive:true})
  await writeFile(out,JSON.stringify({dist,profile,step,heights,headings,summary,worst:worst.map(pose),views,errors:[...new Set(errors)]},null,1)+'\n')
  console.log(`${views.length} viste (${skipped} saltate: sotto il tetto di un edificio) su ${points.length} punti, ${summary.seconds} s · ${profile} · ${dist}`)
  console.log('Massimi · chiamate',summary.maxCalls.value,'('+summary.maxCalls.pose+')','con le ombre',summary.maxPeakCalls.value,
    '· triangoli',summary.maxTriangles.value,'('+summary.maxTriangles.pose+')')
  console.log('Memoria stimata (MB) dopo tutte le viste · texture',summary.memoryMB.textures,'geometrie',summary.memoryMB.geometries,
    '· massimo in una vista',summary.maxMemoryMB.textures,summary.maxMemoryMB.geometries)
  console.log('Limiti di phone.mjs per il '+profile,limits)
  console.log('Le 10 peggiori (chiamate/limite o triangoli/limite):')
  worst.forEach((v,i)=>console.log(` peggiore-${i+1}=${pose(v)}   chiamate ${v.calls}  triangoli ${v.triangles}`))
  console.log('Catturale con:'+(desktop?'':' PHONE=1')+' DIST='+dist+' node scripts/views.mjs <cartella>',worst.map((v,i)=>`"peggiore-${i+1}=${pose(v)}"`).join(' '))
  if (errors.length) console.log('Errori della pagina:',[...new Set(errors)].slice(0,5))
} finally {
  await browser.close()
  await host.close()
}
