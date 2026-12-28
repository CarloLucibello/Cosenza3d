import assert from 'node:assert/strict'
import test from 'node:test'
import { openSky, packSky, skyGrid, tall, wide } from '../src/cielo.ts'
import { skyFile } from '../src/blocchi/volta.ts'

const {columns,rows,step,west,north,levels,base}=skyGrid
const at=(plane,x,z)=>plane[Math.floor((z-north)/step)*columns+Math.floor((x-west)/step)]/levels
const box=(x0,z0,x1,z1,top)=>({ring:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],top})

test('Il file del cielo si rilegge senza perdite', () => {
  const shares=[0,1].map(c=>Uint8Array.from({length:columns*rows},(_,i)=>(i*7+c*3+(i>>9))%(levels+1)))
  const ground=Uint16Array.from({length:wide*tall},(_,i)=>(i*13)%900)
  const read=openSky(packSky(shares,ground))
  assert.deepEqual(read.shares,shares)
  assert.deepEqual(read.ground,ground)
})

test('In una strada stretta si vede meno cielo che in piazza, e più in alto se ne vede di più', () => {
  const street=[box(-60,-60,-4,60,base+70),box(4,-60,60,60,base+70)], {shares:[low,high],ground}=openSky(skyFile(()=>base+50,street))
  assert.ok(at(low,300,300)>.97)
  assert.ok(at(low,0,0)>.05 && at(low,0,0)<.35,String(at(low,0,0)))
  assert.ok(at(high,0,0)>at(low,0,0)+.1)
  // A wall takes the light of the street in front of it.
  assert.ok(Math.abs(at(low,-6,0)-at(low,0,0))<.12)
  assert.equal(ground[0]/2,50)
})
