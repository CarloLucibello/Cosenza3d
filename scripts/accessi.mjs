// node --experimental-strip-types scripts/accessi.mjs [--telefono]
import { gzipSync } from 'node:zlib'
import { openSite } from './cantiere.mjs'

const site=await openSite(process.argv.includes('--telefono'))
try {
  const {accessDestination,approach,osservaAccessi}=await site.load('/src/accessi.ts')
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

  function walk(at,from,end,s=0) {
    const n=Math.ceil((end-from)/.14)
    let h=after(...at(from,s)), worst=0
    if (!Number.isFinite(h)) return {p:at(from,s),h,rise:Infinity}
    for (let i=1;i<=n;i++) {
      const p=at(from+i*(end-from)/n,s), y=after(...p)
      const rise=Math.abs(y-h)
      if (!Number.isFinite(rise) || rise>.36) return {p,h,y,rise}
      worst=Math.max(worst,rise)
      h=y
    }
    return {worst}
  }

  let worst=0,broken=0,marciapiede=0,strada=0,senzaArrivo=0,oltreLaScala=0
  const sentieri={marciapiede:0,strada:0,metri:0}
  for (const {door,steps,path} of ramps) {
    const at=approach(door), end=steps.at(-1).to
    const foot=walk(at,.5,end+.35)
    if (foot.worst===undefined) {
      console.error('Interruzione sulla scala',door.id,foot)
      broken++
    } else worst=Math.max(worst,foot.worst)
    const arrival=accessDestination(at,end,end+5,solids.sidewalk)
    if (!arrival) senzaArrivo++
    else if (walk(at,.5,arrival.to+.09).worst===undefined) oltreLaScala++
    else if (arrival.tipo==='marciapiede') marciapiede++
    else strada++
    if (!path) continue
    sentieri[path.ends[1].tipo]++
    sentieri.metri+=path.ends[1].to-path.from
    for (const [lane,entry] of path.ends.entries()) {
      const route=walk(at,path.from+.04,entry.to+.08,(lane-1)*path.half)
      if (route.worst!==undefined) continue
      console.error('Interruzione sul raccordo pavimentato',door.id,route)
      broken++
      break
    }
  }
  sentieri.metri=Math.round(sentieri.metri*10)/10
  console.log({arriviEntro5m:{marciapiede,strada,senzaArrivo,oltreLaScala},sentieri})
  console.log({interruzioni:broken,saltoMassimoCm:Math.round(worst*100)})
  if (broken) process.exitCode=1
} finally {
  await site.close()
}
