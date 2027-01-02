import assert from 'node:assert/strict'
import test from 'node:test'
import { unpack } from '../src/blocchi/formato.ts'
import { Sectors } from '../src/blocchi/settori.ts'
import { cutStreets, layStreetSector, streetTables } from '../src/blocchi/strade.ts'
import { columns, roadKindBits, rows, unloadedRoad } from '../src/roadShader.ts'
import { Flight, neutral } from '../src/flight.ts'

test('Due settori con lo stesso file usano ciascuno le proprie coordinate',async()=>{
  const region={side:512,origin:[0,0],files:{'0,0':'stesso.bin','1,0':'stesso.bin'}}
  const loaded=[]
  const tiles=new Sectors(region,async (_file,x)=>{ loaded.push(x); return x })
  assert.equal(tiles.ready(510,15,4),false)
  await Promise.all([tiles.require(510,15,4),tiles.require(510,15,4)])
  assert.deepEqual(loaded,[0,512])
  assert.equal(tiles.at(510,15),0)
  assert.equal(tiles.at(512,15),512)
  assert.ok(tiles.ready(510,15,4))
})

test('Una strada al confine legge gli stessi tratti, piazzali e cigli nei due settori',()=>{
  const begin=columns*rows+1, offsets=new Float32Array(begin+4), segments=new Float32Array(24)
  offsets.fill(begin,0,32)
  offsets[32]=begin+2
  offsets.fill(begin+4,33,begin)
  offsets.set([-4,0,-4,0],begin)
  segments.set([7,9,1,0,4,3,2+(24<<roadKindBits),11])
  segments.set([63,7],8)
  segments.set([0,2,4,8,1,2,0,1,0,0,2,4],12)
  const {tiles,starts}=cutStreets({offsets,segments})
  const table=streetTables({header:{lanes:[],offsetSize:offsets.length,dataSize:segments.length},streams:{'long:4':Int32Array.from(starts)}})
  assert.deepEqual([...table.offsets.subarray(begin)],[unloadedRoad,unloadedRoad,unloadedRoad,unloadedRoad])
  layStreetSector(table,unpack(tiles.get('1,0')))
  assert.deepEqual([...table.offsets.subarray(begin)],[unloadedRoad,unloadedRoad,-4,0])
  layStreetSector(table,unpack(tiles.get('0,0')))
  assert.deepEqual(table.offsets,offsets)
  assert.deepEqual(table.segments,segments)
})

test('Il drone aspetta gli ostacoli prima di entrare in un settore',()=>{
  const flight=new Flight(()=>220,[])
  let arrived=false, asked=false
  flight.airspace.available=x=>arrived || x<3
  flight.airspace.approach=()=>{ asked=true }
  flight.reset({x:0,y:300,z:0,heading:90,pitch:0})
  const forward={...neutral(),forward:1}
  for (let i=0;i<10;i++) flight.step(.1,forward)
  assert.ok(asked)
  assert.ok(flight.pose.x<3)
  arrived=true
  for (let i=0;i<10;i++) flight.step(.1,forward)
  assert.ok(flight.pose.x>3)
})
