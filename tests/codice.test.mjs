import assert from 'node:assert/strict'
import test from 'node:test'
import { decode, encode } from '../src/blocchi/codice.ts'
import { random } from '../src/geo.ts'

const rand=random(5), whole=n=>Math.floor(rand()*n)
function same(array,channels,kind,starts) {
  const count=array.length/channels, bytes=encode(array,channels,kind,starts)
  assert.deepEqual(decode(bytes,count,channels,kind,new array.constructor(array.length),starts),array,kind)
  return bytes.length
}

test('Il codice dei blocchi restituisce gli stessi numeri',()=>{
  same(Uint16Array.from({length:4000},()=>whole(65536)),4,'short')
  same(Int8Array.from({length:4000},()=>whole(256)-128),4,'byte')
  same(Uint8Array.from({length:4000},()=>whole(256)),4,'byte')
  same(Int32Array.from({length:999},()=>whole(2**32)-2**31),3,'long')
  same(Float32Array.from({length:4000},()=>Math.round((rand()-.5)*9e4*8192)/8192),2,'float')
  same(Float32Array.from({length:4000},()=>(rand()-.5)*1e9),2,'float')
  same(new Float32Array(0),2,'float')
})

test('Gli indici tornano uguali anche lontano dall’ultimo vertice nuovo',()=>{
  for (const [make,vertices] of [[Uint16Array,65536],[Uint32Array,90000]]) {
    const lists=[vertices,50].map(n=>[...Array.from({length:n},(_,i)=>i),...Array.from({length:600},()=>whole(n))])
    same(make.from(lists.flat()),1,'index',[0,lists[0].length])
  }
})

test('Gli elementi ripetuti si scrivono una volta sola',()=>{
  const once=Uint16Array.from({length:400},()=>whole(65536)), many=Uint16Array.from({length:4000},(_,i)=>once[i%400])
  assert.ok(same(many,4,'short')<same(once,4,'short')+2*1000)
})
