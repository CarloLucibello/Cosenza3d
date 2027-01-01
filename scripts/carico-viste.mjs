// DIST=<build> node scripts/carico-viste.mjs docs/places/viste-estensioni.txt
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { launch } from './browser.mjs'
import { go, openGame, parsePose, serve } from './misure.mjs'
import { computerLimits, limits } from './phone.mjs'

const lines=await readFile(process.argv[2],'utf8')
const views=lines.trim().split(/\r?\n/).map(line=>{
  const [name,pose]=line.split('=')
  return [name,parsePose(pose)]
})
const host=await serve(process.env.DIST||'dist'), browser=await launch(), errors=[]
try {
  for (const [profile,budget] of [['telefono',limits],['computer',computerLimits]]) {
    const {page,context}=await openGame(browser,host.url,{phoneMode:profile==='telefono',errors})
    const peak={}
    for (const [view,spec] of views) {
      const {calls,triangles,peakCalls,memory}=await go(page,spec)
      const values={calls,triangles,shadowFrameCalls:peakCalls,textures:memory.textures/1e6,geometries:memory.geometries/1e6}
      for (const [key,limit] of Object.entries(budget)) {
        const value=values[key]
        assert.ok(Number.isFinite(value),key)
        if (!peak[key] || value>peak[key].value) peak[key]={view,value,limit}
        if (value>limit) errors.push(`${profile} · ${view} · ${key} ${value} > ${limit}`)
      }
    }
    console.log(profile,views.length)
    console.table(peak)
    await context.close()
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  await host.close()
}
