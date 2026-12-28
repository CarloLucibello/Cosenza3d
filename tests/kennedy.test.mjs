import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { loadImage } from '@napi-rs/canvas'
import { atlasHeight, atlasWidth, padding, tile, tiles } from '../src/corso/kennedy.ts'
import block from '../src/corso/nord.ts'
import { palazzi } from '../src/corso/palazzo.ts'

test('La facciata fotografica di Piazza Kennedy usa una sola pagina locale, soltanto da vicino sul computer', async ()=>{
  const tower=block.palazzi[0], build=mobile=>palazzi([{replace:[],palazzi:[tower]}],()=>234,mobile)
  const pc=build(false), phone=build(true)
  assert.deepEqual(pc.obstacles,phone.obstacles)
  const faces=model=>model.object.children.filter(m=>m.name==='kennedy')
  assert.equal(faces(phone).length,0)
  assert.equal(faces(pc).length,1)
  const [mesh]=faces(pc), {map}=mesh.material
  assert.equal(map.userData.local,true)
  assert.equal(mesh.userData.range,900)
  const {width,height}=await loadImage(readFileSync('public/data/'+map.name+'.webp'))
  assert.deepEqual([width,height],[atlasWidth,atlasHeight])
  const {position,uv}=mesh.geometry.attributes
  assert.equal(uv.count,position.count)
  const counts={}
  for (let i=0;i<uv.count;i+=3) {
    const points=[i,i+1,i+2].map(j=>[uv.getX(j)*width,(1-uv.getY(j))*height])
    const part=Object.keys(tiles).find(key=>Array.from({length:tiles[key].count},(_,n)=>tile(key,n)).some(t=>
      points.every(([x,y])=>x>=t.x+padding && x<=t.x+t.width-padding && y>=t.y+padding && y<=t.y+t.height-padding)))
    assert.ok(part,'ogni triangolo deve rimanere dentro una sola maschera')
    counts[part]=(counts[part]??0)+1
  }
  assert.equal(counts.panel,6*2*2)
  assert.equal(counts.pier,6*6*2)
  assert.equal(counts.head,6*2*2)
  assert.ok(counts.edge>=6*3*2)
})
