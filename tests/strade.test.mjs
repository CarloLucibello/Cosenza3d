import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene } from 'three'
import { center, city, east, north, rende, west } from '../src/areas.ts'
import { cell, columns, marginStep, north as roadNorth, roadKindBits, roadKinds, west as roadWest } from '../src/roadShader.ts'
import { roadSpans, roadSurface } from '../src/roadSurface.ts'
import { spatialIndex } from '../src/ostacoli.ts'
import { streetDetails } from '../src/streets.ts'
import { catalogo } from '../scripts/riferimenti.mjs'
import { network, link, district, uptown, hillside, suburb, json, ground } from './citta.mjs'

const networks=[network,link.network,district.network,uptown.network,hillside.network,suburb.network]
const roads=networks.flatMap(n=>n.roads)
const data=json('marciapiedi')
const streets=roadSurface(roads,data)
const zebras=[]
for (const [i,s] of data.crossings) {
  for (const {x,z,dx,dz,crossings} of roadSpans(roads[i],[s])) for (const t of crossings)
    zebras.push({x:x+t*dx,z:z+t*dz,dx,dz,half:roads[i][1]/2,i})
}

test('In via Gravina la carreggiata supera lo spigolo senza entrare nel palazzo',()=>{
  const road=network.roads.find(([p])=>p.some(([x,z])=>Math.hypot(x-188.8,z+182.5)<.1))
  const walls=json('buildings').filter(b=>b.id.startsWith('666a118bbf6a46ab-0:')).map(({ring})=>({ring,top:1}))
  assert.ok(walls.length && road[1]===7.6)
  const blocked=spatialIndex(walls,road[1]/2)
  for (const {x,z,dx,dz,length} of roadSpans(road)) for (let d=0;d<length;d+=.25) {
    const u=x+d*dx, v=z+d*dz
    if (Math.hypot(u-170,v+201)<15) assert.equal(blocked(u,v),-Infinity)
  }
})

test('Su una curva il vertice condiviso riceve un solo attraversamento',()=>{
  const road=[[[0,0],[3,4],[3,4],[3,12]],6]
  const [first,second]=[...roadSpans(road,[5,8])]
  assert.deepEqual(first.crossings,[5])
  assert.equal(second.along,5)
  assert.deepEqual(second.crossings,[3])
  const branch=[[[3,12],[23,12]],4]
  const {clear}=roadSurface([road,branch],{styles:['avenue','street'],crossings:[[0,5],[0,8]]})
  assert.ok(!clear(road,[4,7],.5))
  assert.ok(!clear(branch,[5,12],.5))
  assert.ok(clear(branch,[12,12],.5))
  assert.ok(!clear(branch,[12000,0],.5))
})

test('Il profilo dei bordi distingue marciapiede, piazzale e terra sui due lati',()=>{
  const road=[[[0,0],[12,0],[24,0]],6]
  const {tables:{offsets,segments}}=roadSurface([road],{styles:['street'],crossings:[[0,2]]},{
    surface:(x,z)=>z>0?(x<12?'cemento':'ignoto'):x<12?'asfalto':'terra',
    sidewalk:(x,z)=>x<9 && z>3 && z<4?1:-Infinity,
  })
  const bucket=Math.floor((6-roadWest)/cell)+columns*Math.floor(-roadNorth/cell)
  const at=[...offsets.slice(offsets[bucket],offsets[bucket+1])].map(index=>index*4)
  assert.equal(at.filter(i=>segments[i+4]===0).length,1)
  const profiles=at.filter(i=>segments[i+4]>0).map(i=>{
    const profile=segments[i+6]>>roadKindBits, count=1+Math.ceil(segments[i+4]/marginStep)
    const samples=profile<16?Array(count).fill(profile):segments.subarray(profile-16,profile-16+count)
    return Array.from(samples,sample=>[sample&3,sample>>2])
  })
  assert.deepEqual(profiles[0],[[1,3],[1,3],[1,3],[0,2]])
  assert.ok(profiles[1].every(pair=>pair[0]===0 && pair[1]===2))
})

test('Le strisce di tutti gli estratti coincidono con gli assi e con i cartelli di via degli Stadi',()=>{
  assert.equal(zebras.length,data.crossings.length)
  assert.equal(new Set(zebras.map(({x,z})=>[Math.round(x*10),Math.round(z*10)].join())).size,zebras.length)
  let start=0
  for (const n of networks) {
    assert.ok(zebras.some(({i})=>i>=start && i<start+n.roads.length))
    start+=n.roads.length
  }
  for (const [k,[i,s]] of data.crossings.entries()) {
    assert.ok(s>=0 && (!k || i>data.crossings[k-1][0] || i===data.crossings[k-1][0] && s>data.crossings[k-1][1]))
    assert.notEqual(streets.kinds.get(roads[i]),'base')
  }
  const stadi=zebras.filter(({i})=>data.styles[i]==='stadi')
  assert.equal(stadi.length,district.network.zebra.length)
  for (const [a,b] of district.network.zebra)
    assert.ok(stadi.some(({x,z})=>Math.hypot(x-a,z-b)<.5))
})

test('I due cordoli di via degli Stadi scendono a 3 cm sulle strisce',()=>{
  const {x,z,dx,dz,half}=zebras.find(p=>Math.hypot(p.x+2065,p.z+2239)<1)
  const sides=new Set()
  for (const strip of data.strips) {
    let a=0,b=0,h=0
    for (let i=0;i<strip.length;i+=5) {
      a+=strip[i]; b+=strip[i+1]; h+=strip[i+4]
      const u=a/100-x, v=b/100-z, lateral=dx*v-dz*u
      if (Math.abs(dx*u+dz*v)<1.55 && Math.abs(Math.abs(lateral)-half)<.15) {
        assert.equal(h,3)
        sides.add(Math.sign(lateral))
      }
    }
  }
  assert.equal(sides.size,2)
})

test('Le strisce pedonali restano libere dai lampioni',()=>{
  const scene=new Scene(), areas=[center,city,west,north,rende,east]
  for (const [i,n] of networks.entries()) {
    const source=areas[i]===east?{...n,roads:[...network.roads,...n.roads]}:n
    streetDetails(scene,source,ground,()=>-Infinity,areas[i],false,undefined,streets)
  }
  const lamps=[]
  scene.traverse(o=>{ if (o.name==='Lampioni') lamps.push(o) })
  assert.ok(lamps.length)
  for (const mesh of lamps) for (let i=0;i<mesh.count;i++) {
    const [x,,z]=mesh.instanceMatrix.array.subarray(i*16+12,i*16+15)
    for (const p of zebras) {
      const u=x-p.x, v=z-p.z
      if (Math.abs(u*p.dx+v*p.dz)<1.7)
        assert.ok(Math.abs(v*p.dx-u*p.dz)>p.half+.11,`Lampione a ${x}, ${z} sul passaggio ${p.x}, ${p.z}`)
    }
  }
})

test('Il fondo in pietra cambia il disegno della strada, non ciò che le sta attorno',()=>{
  const road=[[[-1000,-500],[-990,-500]],5], tipo=surfaces=>roadSurface([road],{styles:['street'],crossings:[],surfaces})
  const kind=({tables:{segments}})=>roadKinds[segments[6]&31]
  assert.equal(kind(tipo()),'street')
  assert.equal(kind(tipo([[0,'fasce']])),'fasce')
  assert.equal(tipo([[0,'fasce']]).kinds.get(road),'street')
})

test('Ogni fondo letto indica foto del catalogo o ricevute e nel file delle strade ci sono solo fondi in pietra',()=>{
  const {vie,stimate}=JSON.parse(readFileSync('scripts/fondi_rilievi.json','utf8')), pietra=['fasce','cubetti','ciottoli','lastre']
  // A received photo is its series and number, as in letture.json.
  const letture=JSON.parse(readFileSync('scripts/raccolta/letture.json','utf8'))
  const foto=new Set([...catalogo().flatMap(z=>z.foto.map(f=>f.id)),...Object.entries(letture).flatMap(([serie,scatti])=>Object.keys(scatti).map(n=>serie+'/'+n))])
  for (const [via,{fondo,foto:ids}] of Object.entries(vie)) assert.ok(pietra.includes(fondo) && ids.length && ids.every(id=>foto.has(id)),via)
  assert.ok(pietra.includes(stimate.fondo))
  assert.ok(data.surfaces.length>50 && data.surfaces.every(([i,fondo])=>i<roads.length && pietra.includes(fondo)))
})
