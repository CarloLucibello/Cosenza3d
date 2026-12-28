import assert from 'node:assert/strict'
import { test } from 'node:test'
import { tavola } from '../scripts/materiali/tavola.mjs'

const layout={
  atlasWidth:16,atlasHeight:8,padding:1,tiles:{muro:{count:2}},
  tile:(_,i)=>({x:8*i,y:0,width:8,height:8}),
}
const foto={width:10,height:10,data:new Uint8ClampedArray(400)}
const mean=[132,87,68], mask=[1,7,1,7,1,7]
const genera=(masks,immagine=foto)=>tavola(immagine,{muro:{mean,masks}},layout).getContext('2d').getImageData(0,0,16,8).data
for (let y=0;y<10;y++) for (let x=0;x<10;x++)
  foto.data.set([80+3*x,40+x+y,125-y,255],4*(10*y+x))

test('compensa un gradiente per canale, conserva i dettagli ed estende la trama nei bordi',()=>{
  const piano=genera([mask])
  for (let i=0;i<piano.length;i+=4) assert.deepEqual([...piano.slice(i,i+4)],[...mean,255])
  const macchia=structuredClone(foto)
  macchia.data[4*(10*4+4)]=25
  const conSegno=genera([mask],macchia)
  const rosso=(x,y)=>conSegno[4*(16*y+x)]
  assert.ok(rosso(3,3)<rosso(2,2)-10)
  for (let y=0;y<8;y++) {
    assert.equal(rosso(0,y),rosso(1,y))
    assert.equal(rosso(6,y),rosso(7,y))
    for (let x=0;x<8;x++) assert.equal(rosso(x,y),rosso(x+8,y))
  }
})

test('rigetta le selezioni vuote, invertite o fuori dalla foto anche sul secondo lato',()=>{
  assert.throws(()=>genera([]),/Numero di maschere/)
  assert.throws(()=>genera([[0,6,2,7,8,7]]),/invertita/)
  assert.throws(()=>genera([mask,[0,6,1,7,2,10]]),/fuori immagine/)
  assert.throws(()=>genera([[0,6,1,7,0,null]]),/non valida/)
})
