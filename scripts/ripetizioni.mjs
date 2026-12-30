import {mkdir,writeFile} from 'node:fs/promises'
import {letteraAl,stradaVicina,usaStrade} from '../src/prospetto.ts'

const distance=([x,z],[u,v])=>Math.hypot(u-x,v-z)

// Project the midpoint onto a road in front of the wall, at most 16 m from the kerb.
function project({a,b,normal:[nx,nz]}) {
  const x=(a[0]+b[0])/2, z=(a[1]+b[1])/2
  const road=stradaVicina([x+2*nx,z+2*nz])
  if (!road) return
  const [u,v]=road.at, d=Math.hypot(u-x,v-z)
  if (d-road.width/2<=16 && (u-x)*nx+(v-z)*nz>=d*.5) return road
}

// Read the same exceptions as the shader. Ignore colour, signs, shutters and the random seed.
export function disegno(bays) {
  const order=bays[0].flip?[...bays].reverse():bays
  const columns=order.map(({ground,column,top,exceptions=[],floors})=>{
    const saved=exceptions.slice(0,7)
    return ground+Array.from({length:floors},(_,i)=>letteraAl(column,top,saved,floors-1-i)).join('')
  })
  return {aperture:columns.join('|'),ritmo:order.map(b=>Math.round(b.width*10)).join('|')}
}

// Split road segments at the projections. Consecutive ways share a node even if their directions differ.
export function confronta(roads,fronts,limit=100) {
  const nodes=new Map(), cuts=new Map()
  function node(point) {
    const key=point.join()
    if (!nodes.has(key)) nodes.set(key,{point,edges:[],indices:[]})
    return nodes.get(key)
  }
  for (const [i,{road,segment,at}] of fronts.entries()) {
    if (!fronts[i].edificio) throw new Error('Fronte senza edificio: '+fronts[i].id)
    const key=[road,segment].join(), n=node(at)
    if (!cuts.has(key)) cuts.set(key,[])
    cuts.get(key).push(n)
    n.indices.push(i)
  }
  for (const [road,[line,width]] of roads.entries()) {
    if (width<3.5) continue
    for (let k=0;k+1<line.length;k++) {
      const a=line[k], mid=cuts.get([road,k].join())??[]
      mid.sort((u,v)=>distance(a,u.point)-distance(a,v.point))
      let prev=node(a)
      for (const next of [...mid,node(line[k+1])]) {
        if (prev===next) continue
        const d=distance(prev.point,next.point)
        prev.edges.push([next,d])
        next.edges.push([prev,d])
        prev=next
      }
    }
  }
  let pairs=0, similar=0
  const repeats=[]
  for (const [i,a] of fronts.entries()) {
    const start=node(a.at), best=new Map([[start,0]]), queue=[start]
    for (const current of queue) for (const [next,step] of current.edges) {
      const d=best.get(current)+step
      if (d<=limit && d<(best.get(next)??Infinity)) {
        best.set(next,d)
        queue.push(next)
      }
    }
    for (const [n,d] of best) for (const j of n.indices) {
      const b=fronts[j]
      if (j<=i || a.edificio===b.edificio) continue
      pairs++
      if (a.aperture!==b.aperture) continue
      similar++
      if (a.ritmo===b.ritmo) repeats.push({a,b,metri:+d.toFixed(2)})
    }
  }
  return {pairs,similar,repeats}
}

export async function misura() {
  const {openSite}=await import('./cantiere.mjs'), {registerFonts}=await import('./tele.mjs')
  registerFonts()
  const site=await openSite(false)
  const {osservaFronti}=await site.load('/src/palazzi.ts')
  const built=[]
  try {
    osservaFronti((id,index,wall,bays,edificio)=>built.push({id,index,wall,edificio,...disegno(bays)}))
    const {map:{roads}}=await site.city()
    usaStrade(roads)
    const fronts=[]
    for (const {wall,...front} of built) {
      const on=project(wall)
      if (on) fronts.push({...front,road:on.road,segment:on.segment,at:on.at})
    }
    if (!fronts.length) throw new Error('Nessun fronte sulla rete stradale')
    const {pairs,similar,repeats}=confronta(roads,fronts)
    const summary={fronti:built.length,suStrada:fronts.length,edifici:new Set(fronts.map(f=>f.edificio)).size,
      coppie:pairs,stesseAperture:similar,ancheStessoRitmo:repeats.length}
    await mkdir('.cache/metro',{recursive:true})
    await writeFile('.cache/metro/facciate.json',JSON.stringify({...summary,ripetizioni:repeats},null,2)+'\n')
    console.table(summary)
    console.log('Ripetizioni entro 100 m in .cache/metro/facciate.json')
  } finally {
    osservaFronti()
    await site.close()
  }
}
