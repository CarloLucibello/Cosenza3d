// node --experimental-strip-types scripts/accessi.mjs [--telefono]
import { gzipSync } from 'node:zlib'
import { openSite } from './cantiere.mjs'

const site=await openSite(process.argv.includes('--telefono'))
try {
  const {approach,osservaAccessi}=await site.load('/src/accessi.ts')
  const {packSolids}=await site.load('/src/blocchi/impacchetta.ts')
  const {openSolids}=await site.load('/src/blocchi/collisioni.ts')
  const {city,contains}=await site.load('/src/areas.ts')
  let survey,ramps,added
  osservaAccessi((s,r,t)=>{ survey=s; ramps=r; added=new Set(t) })
  const {scene,solids}=await site.city()
  const bytes=packSolids(solids)
  const without=packSolids({...solids,structures:solids.structures.filter(s=>!added.has(s))})
  const before=openSolids(without).footway, after=openSolids(bytes).footway
  const doors=survey.entries.filter(({at})=>contains(city,...at))
  const served=ramps.flatMap(r=>r.row)
  let triangles=0
  scene.traverse(m=>{
    if (m.name==='Accessi') triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3
  })
  console.log({stimati:doors.length,suScarpata:survey.cliffs,raccordi:ramps.length,serviti:served.length,
    pedate:[...added].filter(s=>s.tread).length,triangoli:triangles,byteGzip:gzipSync(bytes).length-gzipSync(without).length})

  function count(entries,footway) {
    let impraticabili=0,salto=0
    for (const door of entries) {
      const h=footway(...approach(door)(.55))
      if (!Number.isFinite(h)) impraticabili++
      else if (Math.abs(h-door.level)>.36) salto++
    }
    return {impraticabili,salto}
  }
  console.table({prima:count(doors,before),dopo:count(doors,after),
    servitiPrima:count(served,before),servitiDopo:count(served,after)})

  // Follow each approach on the same compressed surface and at the same maximum stride as the game.
  let worst=0,broken=0
  for (const {door,steps} of ramps) {
    const at=approach(door), end=steps.at(-1).to+.35, n=Math.ceil((end-.5)/.14)
    let h=after(...at(.5))
    for (let i=1;i<=n;i++) {
      const p=at(.5+i*(end-.5)/n), y=after(...p)
      const rise=Math.abs(y-h)
      if (!Number.isFinite(rise) || rise>.36) {
        console.error('Interruzione',door.id,p,h,y)
        broken++
        break
      }
      worst=Math.max(worst,rise)
      h=y
    }
  }
  console.log({interruzioni:broken,saltoMassimoCm:Math.round(worst*100)})
  if (broken) process.exitCode=1
} finally {
  await site.close()
}
