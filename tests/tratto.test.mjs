import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import * as THREE from 'three'
import { createCanvas } from '@napi-rs/canvas'
import { prune, reuse, reuseLater } from '../scripts/riuso.mjs'
import { encodePage, encodeTexture } from '../scripts/tele.mjs'
import { daCamera, rettangolo, sceglitratto, sfronda, touches } from '../scripts/tratto.mjs'

function store(t) {
  const folder=mkdtempSync(join(tmpdir(),'riuso-')), before=process.env.RIUSO
  process.env.RIUSO=folder
  t.after(()=>{ before===undefined?delete process.env.RIUSO:process.env.RIUSO=before; rmSync(folder,{recursive:true,force:true}) })
  return ()=>readdirSync(folder,{recursive:true,withFileTypes:true}).filter(e=>e.isFile())
}

test('Un risultato conservato torna uguale e non si ricalcola, a meno che cambi un ingresso',async t=>{
  const files=store(t)
  let calls=0
  const make=()=>({n:++calls,bytes:Buffer.from([1,2,3])})
  const first=reuse('prova',['a',Buffer.from([7])],make), again=reuse('prova',['a',Buffer.from([7])],make)
  assert.deepEqual(again,first)
  assert.equal(calls,1)
  reuse('prova',['a',Buffer.from([8])],make)
  // Parts are kept apart: joining their text gives the same letters.
  reuse('prova',['ab','c'],make)
  await reuseLater('prova',['a','bc'],async ()=>make())
  assert.equal(calls,4)
  assert.equal(files().length,4)
  assert.ok(files().every(e=>/^[0-9a-f]{40}$/.test(e.name)),'resta una bozza')
  const [{parentPath,name}]=files()
  utimesSync(join(parentPath,name),1,1)
  prune()
  assert.equal(files().length,3,'un file fermo da mesi resta')
})

test('Tele e pagine conservate sono quelle che darebbe il codificatore',async t=>{
  store(t)
  const canvas=createCanvas(16,8), g=canvas.getContext('2d')
  g.fillStyle='#b5651d'
  g.fillRect(2,1,9,5)
  const texture=new THREE.CanvasTexture(canvas), log=t.mock.method(console,'log',()=>{})
  const [tela,pagina]=[encodeTexture(texture),await encodePage(texture)]
  assert.deepEqual(encodeTexture(texture),tela)
  assert.deepEqual(await encodePage(texture),pagina)
  process.env.SENZA_RIUSO='1'
  t.after(()=>delete process.env.SENZA_RIUSO)
  assert.deepEqual(encodeTexture(texture),tela)
  assert.deepEqual(await encodePage(texture),pagina)
  assert.equal(log.mock.callCount(),0,'il codificatore scrive la sua diagnosi')
  g.fillRect(12,1,1,1)
  assert.ok(!encodeTexture(texture).bytes.equals(tela.bytes))
})

test('Un tratto si indica con le coordinate, un luogo, una via o una coppia',async ()=>{
  assert.deepEqual(await rettangolo('10,-20,-30,40'),[-30,-20,10,40])
  const [x0,z0,x1,z1]=await rettangolo('corso giuseppe mazzini')
  assert.ok(x0<-500 && x1>-300 && z0<-1200 && z1>-600)
  assert.ok(touches(await rettangolo('piazza-bilotti'),[[-576,-1392]],60))
  assert.ok(touches(await rettangolo('gaetano-scala'),[[191,-136]],40))
  await assert.rejects(rettangolo('via che non esiste'),/Tratto sconosciuto/)
  assert.deepEqual(daCamera({pose:[0,240,0,90,0],size:[100,100],fov:90},10).map(v=>+v.toFixed(1)),[0,-7.1,10,7.1])
})

test('Un tratto distingue le identità della stessa sagoma e legge le sostituzioni del modello',async ()=>{
  const via=await rettangolo('via-isonzo'), clinica=await rettangolo('E000030'), vicino=await rettangolo('E000026')
  assert.ok(touches(clinica,[[-454,-683]]) && !touches(vicino,[[-454,-683]]))
  assert.ok(via[0]<vicino[0] && via[2]>clinica[2])
  assert.ok(touches(await rettangolo('E000001'),[[121,70]]))
  assert.ok(touches(await rettangolo('E006464'),[[29,-3257]]))
  assert.ok(touches(await rettangolo('collegamento/planetario'),[[310,-824]]))
  await assert.rejects(rettangolo('cantieri'),/Più modelli/)
  await assert.rejects(rettangolo('E999999'),/Edificio assente/)
})

test('Restano le case vicine e i luoghi interi, le altre passano allo sfondo',()=>{
  const house=(id,x)=>({id,ring:[[x,0],[x+5,0],[x+5,5]],h:9}), none={buildings:[],context:[]}
  const data={buildings:[house('a-0',0),house('b-0:1',90),house('b-0:2',400),house('c-0',600)],link:{...none,buildings:[house('d-0',20),house('e-0',900)],context:[[[],4]]},
    district:none,uptown:none,hillside:none,suburb:none,paving:[{ring:[[0,0],[1,1]]},{ring:[[800,0],[801,1]]}]}
  const {data:near,far,context}=sceglitratto([0,0,10,10],80)(data,[{replace:['b-0']},{replace:['c-0']}])
  assert.equal(near.buildings,data.buildings,'il centro conserva l’elenco e sceglie con only')
  assert.deepEqual(data.buildings.filter(near.only).map(b=>b.id),['a-0','b-0:1','b-0:2'])
  assert.deepEqual(near.link.buildings.map(b=>b.id),['d-0'])
  assert.deepEqual(far.map(b=>b.id),['c-0','e-0'])
  assert.deepEqual([near.paving.length,context.length],[1,1])
})

test('Dalla scena esce solo ciò che dal tratto non si può vedere',()=>{
  const scene=new THREE.Scene(), box=x=>new THREE.Box3(new THREE.Vector3(x,0,0),new THREE.Vector3(x+1,1,1))
  for (const [name,userData] of Object.entries({vicino:{zone:box(50),range:20},lontano:{zone:box(200),range:20},grande:{zone:box(200),range:900},sfondo:{zone:box(200),beyond:20},terreno:{}}))
    scene.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial()),{name,userData}))
  assert.equal(sfronda(scene,[0,0,10,10],30),4)
  assert.deepEqual(scene.children.map(o=>o.name),['vicino','grande','sfondo','terreno'])
})
