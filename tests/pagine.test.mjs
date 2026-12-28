import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { createCanvas } from '@napi-rs/canvas'
import { read } from 'three/addons/libs/ktx-parse.module.js'
import { encodePage } from '../scripts/tele.mjs'
import { Blocks } from '../src/blocchi/flusso.ts'
import { beginnings, unpack } from '../src/blocchi/formato.ts'
import { Pages, pageBytes } from '../src/blocchi/pagine.ts'
import { writeBlocks } from '../src/blocchi/scrivi.ts'

const eye=x=>new THREE.Vector3(x,0,0)
const next=()=>new Promise(resolve=>setImmediate(resolve))
const compressed=()=>new THREE.CompressedTexture([4,2,1].map(width=>({width,height:width,data:new Uint8Array(16)})),4,4,THREE.RGBA_BPTC_Format)
const once=async pages=>{ pages.frame(); await next() }

async function town(limit,read) {
  const town=new THREE.Scene(), asks=[], uploads=[], released=[]
  const map=name=>Object.assign(new THREE.Texture(),{name,userData:{local:true}})
  const shared=map('insieme')
  for (const x of [0,300]) {
    const zone=new THREE.Sphere(eye(x),10)
    for (const texture of [shared,map('casa-'+x)]) {
      const wall=new THREE.MeshLambertMaterial({map:texture})
      for (const near of [true,false]) {
        const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),wall)
        mesh.position.x=x
        mesh.userData=near?{zone,range:260}:{zone,beyond:260}
        town.add(mesh)
      }
    }
  }
  const bytes=name=>new TextEncoder().encode(name)
  const {index,files}=await writeBlocks(town,assert.fail,async t=>({width:4,height:4,preview:bytes('mini-'+t.name),bytes:bytes(t.name)}))
  const file=name=>index.pages.find(p=>new TextDecoder().decode(files.get(p.file))===name).file
  const materials=index.materials.map(()=>new THREE.MeshLambertMaterial({map:new THREE.Texture()}))
  const initial=materials.map(m=>m.map)
  const source={
    async read(name,received) {
      asks.push(name)
      const texture=await (read?.(name)??compressed())
      texture.addEventListener('dispose',()=>released.push(name))
      received(files.get(name).byteLength)
      return texture
    },
    dispose() {},
  }
  const pages=new Pages(index,materials,source,t=>uploads.push(t),limit)
  const scene=new THREE.Scene()
  const get=async f=>unpack(files.get(f),beginnings)
  const blocks=new Blocks(scene,index,materials,get,{ask:70,drop:100})
  blocks.pages=pages
  await blocks.open(get(index.blocks[0].file))
  const visit=async x=>{
    blocks.update(eye(x))
    await blocks.settled()
    for (let i=0;i<5 && pages.pending;i++) await once(pages)
    blocks.seen(eye(x))
  }
  return {pages,blocks,visit,asks,uploads,released,index,materials,initial,file}
}

test('Una tavola locale si codifica in KTX2 sRGB fino a 1 × 1 e lascia un’anteprima WebP',async ()=>{
  const canvas=createCanvas(32,16)
  const {bytes,preview}=await encodePage(new THREE.CanvasTexture(canvas))
  const ktx=read(bytes)
  assert.deepEqual([ktx.pixelWidth,ktx.pixelHeight,ktx.levels.length],[32,16,6])
  assert.equal(ktx.dataFormatDescriptor[0].transferFunction,2)
  assert.equal(preview.toString('ascii',8,12),'WEBP')
  assert.equal(pageBytes(1024,1024),1398128)
})

test('Due isolati condividono una pagina, con una propria ciascuno e un solo invio alla GPU per fotogramma',async ()=>{
  const {blocks,pages,asks,uploads,released,visit,index,materials,initial,file}=await town()
  assert.deepEqual(index.pages.map(p=>p.users.length).sort(),[1,1,2])
  assert.ok(index.pages.every(p=>p.users.every(u=>u.block!==0)),'le copie lontane non chiedono le pagine')
  blocks.update(eye(0))
  await blocks.settled()
  await once(pages)
  assert.deepEqual(materials.map(m=>m.map),initial)
  assert.equal(uploads.length,0)
  await once(pages)
  assert.equal(uploads.length,1)
  await visit(0)
  assert.equal(pages.bytes,96)
  assert.equal(pages.transferred,13)
  assert.ok(uploads.every(t=>!t.mipmaps.length))
  const shared=file('insieme')
  await visit(150)
  assert.equal(pages.resident.find(p=>p.file===shared).refs,2)
  assert.equal(pages.bytes,144)
  await visit(300)
  assert.deepEqual(released,[file('casa-0')])
  assert.equal(pages.resident.find(p=>p.file===shared).refs,1)
  for (const x of [460,470,455,462,300]) await visit(x)
  assert.equal(asks.length,3,'nessuna seconda lettura sul confine')
  await visit(900)
  assert.equal(pages.bytes,0)
  assert.deepEqual(released.sort(),asks.sort())
  materials.forEach((m,i)=>assert.equal(m.map,initial[i]))
})

test('Un salto durante la decodifica scarta le risposte vecchie e riusa quelle ancora necessarie',async ()=>{
  const waiting=new Map()
  const {pages,visit,asks,uploads,released,file}=await town(undefined,key=>new Promise(resolve=>waiting.set(key,resolve)))
  await visit(0)
  await visit(300)
  for (const resolve of waiting.values()) resolve(compressed())
  await next()
  await once(pages)
  assert.deepEqual(released,[file('casa-0')])
  assert.equal(uploads.length,1)
  assert.equal(asks.filter(f=>f===file('insieme')).length,1)
  await visit(900)
  waiting.get(file('casa-300'))(compressed())
  await next()
  assert.equal(pages.bytes,0)
  assert.equal(released.length,3)
})

test('La memoria riservata limita anche le richieste, con ripiego immediato in caso di errore',async t=>{
  t.mock.method(console,'warn',()=>{})
  const {pages,visit,asks,materials,initial}=await town(48,()=>Promise.reject(new Error('rete assente')))
  await visit(0)
  assert.equal(asks.length,1)
  assert.equal(pages.failures,1)
  assert.equal(pages.pending,0)
  assert.equal(pages.bytes,0)
  materials.forEach((m,i)=>assert.equal(m.map,initial[i]))
  await visit(0)
  assert.equal(asks.length,2)
  assert.notEqual(asks[0],asks[1],'nessuna richiesta ripetuta durante l’attesa')
})
