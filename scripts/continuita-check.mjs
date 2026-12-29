// DIST=<build> node --experimental-strip-types scripts/continuita-check.mjs
import assert from 'node:assert/strict'
import { tourPose } from '../src/flight.ts'
import { launch } from './browser.mjs'
import { go, openGame, serve } from './misure.mjs'

// Keep the movement below a millimetre so the change of model or lighting stands out.
function across(name,[x,y,z,heading,pitch],axis) {
  const pose={x,y,z,heading,pitch}
  return {name,a:{...pose,[axis]:pose[axis]-.00005},b:{...pose,[axis]:pose[axis]+.00005}}
}
function corso(name,t,step=.000001,start) {
  const at=s=>tourPose(s,'corso')
  return {name,a:at(t-step),b:at(t+step),start:start && at(start)}
}

async function compare({a,b}) {
  const {flight}=window.sim, {frames,pixels,changedPixels}=window.misure
  Object.assign(flight.pose,a)
  await frames(3)
  const before=pixels()
  Object.assign(flight.pose,b)
  await frames(1)
  const after=pixels()
  await frames(2)
  return {changed:changedPixels(before,after),later:changedPixels(after,pixels()),size:after.length/4}
}

const server=await serve(process.env.DIST||'dist'), browser=await launch()
const results=[]
try {
  for (const phoneMode of [true,false]) {
    const errors=[], {page,context}=await openGame(browser,server.url,{phoneMode,deviceScaleFactor:1.35,errors})
    await page.evaluate(()=>window.misure.freeze())
    const cases=phoneMode?[
      across('Quota di 4 m',[-428,235.300003,-968,337,-11],'y'),
      corso('Strada laterale',16.81567055),
      across('Zona est',[102.81,382,180,90,-11],'x'),
      across('Accessori di facciata',[130,275,-45,193,-25],'z'),
    ]:[
      across('Confine nord del Corso',[-325,360,-1500,360,-22],'z'),
      corso('Ingresso sul Corso',8.79760218),
      corso('Ombre ravvicinate',47.38876944,.000015,46.1),
      corso('Pavimentazione in piazza',4.98370169),
    ]
    for (const pair of cases) {
      await go(page,{kind:'fly',...(pair.start??pair.a)})
      const {changed,later,size}=await page.evaluate(compare,pair)
      results.push({vista:pair.name,pixel:changed,totale:size,successivi:later})
    }
    await context.close()
    assert.deepEqual(errors,[])
  }
} finally {
  await browser.close()
  await server.close()
}
console.table(results)
for (const {vista,pixel,totale,successivi} of results) {
  assert.ok(pixel<.0015*totale,vista+' · variazione improvvisa')
  assert.equal(successivi,0,vista+' · la scena cambia a camera ferma')
}
