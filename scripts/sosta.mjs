// node --experimental-strip-types scripts/sosta.mjs [--telefono] [cartella]
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openSite } from './cantiere.mjs'
import { route, threshold } from './percorsi-accessi.mjs'

const mobile=process.argv.includes('--telefono'), profile=mobile?'telefono':'computer'
const dir=process.argv.slice(2).find(a=>!a.startsWith('--'))??'.cache/sosta/'+profile
mkdirSync(dir,{recursive:true})
const save=(name,data)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(data)+'\n')

async function measure(original) {
  const site=await openSite(mobile)
  try {
    const {accessDestination,approach,osservaAccessi}=await site.load('/src/accessi.ts')
    const {packSolids}=await site.load('/src/blocchi/impacchetta.ts')
    const {openSolids}=await site.load('/src/blocchi/collisioni.ts')
    const {city,contains}=await site.load('/src/areas.ts')
    let doors,garages,vehicles,moves
    const inside=d=>contains(city,...d.at)
    osservaAccessi(survey=>{
      doors=survey.entries.filter(inside)
      garages=survey.garages.filter(inside)
    })
    const {solids}=await site.city({original,record(cars,changes) { vehicles=new Set(cars); moves=changes }})
    const positions=[...vehicles].map(({ring})=>ring[0].map((v,k)=>(v+ring[2][k])/2))
    save(original?'prima':'dopo',positions)
    const {sidewalk}=solids
    const {footway}=openSolids(packSolids(solids))
    const driveways=garages.map(g=>{
      const at=approach(g)
      return [.55,1,1.5,2,2.5].every(t=>Number.isFinite(footway(...at(t))))
    })
    const without=original && openSolids(packSolids({...solids,furniture:solids.furniture.filter(o=>!vehicles.has(o))})).footway
    const thresholds=doors.map(d=>threshold(d,approach(d),footway))
    const sample=original && doors.map((d,i)=>{
      if (thresholds[i].center) return
      const y=without(...approach(d)(.55))
      if (Number.isFinite(y)) return {level:Math.abs(y-d.level)<=.36}
    })
    const destination=(at,a,b,s)=>accessDestination(at,a,b,sidewalk,s)
    console.log(original?'Prima':'Dopo',{profilo:profile,aperture:doors.length,auto:positions.length,spostate:moves.length,
      centroOccupato:thresholds.filter(t=>!t.center).length,senzaVarco:thresholds.filter(t=>!t.open.length).length})
    return {doors,garages,driveways,positions,moves,thresholds,sample,approach,footway,destination}
  } finally {
    await site.close()
  }
}

const before=await measure(true),after=await measure(false)
if (before.positions.length!==after.positions.length || JSON.stringify(before.doors)!==JSON.stringify(after.doors) ||
    JSON.stringify(before.garages)!==JSON.stringify(after.garages)) {
  throw new Error('Il confronto richiede le stesse auto e le stesse aperture')
}
save('spostamenti',after.moves)
const closedGarages=before.garages.filter((_,i)=>before.driveways[i] && !after.driveways[i])
console.log({autorimesse:before.driveways.length,passiPrimaLiberi:before.driveways.filter(Boolean).length,oraOstruiti:closedGarages.length})
const losses=[],cases=[]
const clear=t=>t.open[0]===0
const ok=r=>r.status==='percorribile'
for (const [i,door] of before.doors.entries()) {
  const a=before.thresholds[i],b=after.thresholds[i]
  if ((a.center && !b.center) || (clear(a) && !clear(b)) || (a.open.length && !b.open.length)) losses.push(door)
  // Include neighbouring entrances whose search area could meet either car footprint.
  const near=([x,z])=>(x-door.at[0])**2+(z-door.at[1])**2<15**2
  if (!before.sample[i] && !after.moves.some(m=>near(m.before) || near(m.after))) continue
  const prima=route(door,before),dopo=route(door,after)
  cases.push({door,campione:!!before.sample[i],inQuota:before.sample[i]?.level,varcoPrima:!!a.open.length,varcoDopo:!!b.open.length,
    centroLibero:b.center,centroPraticabile:clear(b),prima,dopo})
}
save('percorsi',cases)
function report(group) {
  const count=fn=>group.filter(fn).length
  return {aperture:group.length,centroLibero:count(d=>d.centroLibero),centroPraticabile:count(d=>d.centroPraticabile),
    varcoDopo:count(d=>d.varcoDopo),prima:count(d=>ok(d.prima)),dopo:count(d=>ok(d.dopo)),
    marciapiede:count(d=>d.dopo.arrival==='marciapiede'),strada:count(d=>d.dopo.arrival==='strada'),
    persi:count(d=>ok(d.prima) && !ok(d.dopo))}
}
const sample=cases.filter(d=>d.campione),closed=sample.filter(d=>d.inQuota && !d.varcoPrima)
console.table({campione:report(sample),senzaVarco:report(closed),portoni:report(closed.filter(d=>'PQF'.includes(d.door.type))),
  vicine:report(cases.filter(d=>!d.campione))})
const lost=cases.filter(d=>ok(d.prima) && !ok(d.dopo))
if (losses.length || lost.length || closedGarages.length) {
  console.error('Soglie peggiorate',losses,'Percorsi persi',lost.map(d=>d.door),'Passi ostruiti',closedGarages)
  process.exitCode=1
}
