import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { city, contains, extensions } from '../src/areas.ts'
import { Flight } from '../src/flight.ts'
import { locationName } from '../src/map.ts'

const data = file => readFileSync(new URL('../public/data/'+file,import.meta.url))

test('I nuovi riquadri hanno suolo, strade, edifici e punti di partenza coerenti',()=>{
  for (const {id,tile,area,luoghi} of extensions) {
    const dem=data(id+'.bin'), {buildings,network,styles}=JSON.parse(data(id+'.json'))
    assert.equal(dem.length,2*(tile.width/5+1)*(tile.depth/5+1),id)
    assert.ok(data(id+'.webp').length && data('telefono/'+id+'.ktx2').length,id)
    assert.ok(buildings.length && network.roads.length,id)
    if (styles) assert.equal(styles.length,network.roads.length,id)
    for (const {x,z,width,depth} of area.parts) for (const dx of [-width/2,width/2]) for (const dz of [-depth/2,depth/2])
      assert.ok(contains(tile,x+dx,z+dz),id)
    for (const {nome,x,z} of luoghi) assert.ok(contains(area,x,z) && contains(city,x,z),nome)
  }
})

test('La SP241 segue la curva misurata e si raccorda fra i due fogli a Portapiana',()=>{
  const {roads}=JSON.parse(data('network.json'))
  const {network}=JSON.parse(data('portapiana.json'))
  const common=([x,z])=>z===860 && Math.abs(x-179.2)<.1
  const [north]=roads.find(([p])=>common(p.at(-1)))
  const [south]=network.roads.find(([p])=>common(p[0]))
  assert.deepEqual(north.at(-1),south[0])
  assert.ok(north.some(([x,z])=>z===800 && Math.abs(x-157.4)<.1))
  assert.ok(south.some(([x,z])=>z===867 && Math.abs(x-183.1)<.1))
})

test('Ogni partenza nelle nuove zone mostra il nome del luogo più vicino',()=>{
  for (const {luoghi} of extensions) for (const {nome,x,z} of luoghi) {
    assert.equal(locationName({x,z,y:0,heading:0,pitch:0}),nome)
  }
})

test('Il drone può prendere quota anche sopra un borgo più alto di 550 m',()=>{
  const flight=new Flight(()=>610,[])
  flight.reset({x:0,z:0,y:620,heading:0,pitch:0})
  const climb={forward:0,right:0,climb:1,turn:0,tilt:0,boost:true}
  for (let i=0;i<100;i++) flight.step(.1,climb)
  assert.equal(flight.pose.y,760)
  assert.equal(flight.warning,'Quota massima')
})
