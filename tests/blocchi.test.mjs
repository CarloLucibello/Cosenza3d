import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { Blocks } from '../src/blocchi/flusso.ts'
import { beginnings, unpack } from '../src/blocchi/formato.ts'
import { readLights } from '../src/blocchi/leggi.ts'
import { trim, writeBlocks } from '../src/blocchi/scrivi.ts'
import { packPoses, unpackPoses } from '../src/blocchi/posa.ts'
import { compact } from '../src/compact.ts'

const wait=()=>new Promise(resolve=>setTimeout(resolve,20)), eye=x=>new THREE.Vector3(x,0,0)
const painted=()=>{ throw new Error('Nessuna tela da dipingere') }

/** A row of houses 400 m apart, each with a full version within 200 m and a plain one beyond, and a tower that always shows. */
async function town(houses=6,newcomer=false) {
  const scene=new THREE.Scene(), wall=new THREE.MeshLambertMaterial({color:0xaa8866}), lamp=new THREE.SphereGeometry(1,8,6)
  const add=(name,geometry,x,data={},cast=false)=>{
    const mesh=new THREE.Mesh(geometry.translate(x,0,0),wall)
    Object.assign(mesh,{name,castShadow:cast,receiveShadow:true})
    Object.assign(mesh.userData,data)
    scene.add(mesh)
  }
  if (newcomer) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(9,9,9).translate(1200,0,60),new THREE.MeshLambertMaterial({color:0x336699}))
    mesh.userData.range=150
    scene.add(mesh)
  }
  add('torre',new THREE.BoxGeometry(5,60,5),50)
  for (let i=0;i<houses;i++) {
    const x=400*i, zone=new THREE.Box3(new THREE.Vector3(x-10,-5,-10),new THREE.Vector3(x+10,5,10))
    add('casa '+i,new THREE.BoxGeometry(20,10,20,4,4,4),x,{zone,range:200},true)
    add('casa da lontano '+i,new THREE.BoxGeometry(20,10,20),x,{zone,beyond:200})
    const lamps=new THREE.InstancedMesh(lamp,wall,2)
    lamps.setMatrixAt(0,new THREE.Matrix4().makeTranslation(x,0,14)); lamps.setMatrixAt(1,new THREE.Matrix4().makeTranslation(x,0,-14))
    lamps.name='lampioni '+i
    Object.assign(lamps.userData,{zone,range:100})
    scene.add(lamps)
  }
  scene.updateMatrixWorld(true)
  const corners=new Map()
  scene.traverse(o=>{ if (o.isMesh && !o.isInstancedMesh) corners.set(o.name,points(o,o.geometry.attributes.position,o.geometry.index)) })
  trim(scene)
  await compact(scene)
  return {...await writeBlocks(scene,painted),corners}
}
// The corners of the triangles in the world, sorted: the order may change, not the triangles.
function points(mesh,position,index,fine) {
  const p=new THREE.Vector3(), list=[]
  for (let k=0;k<index.count;k++) {
    const i=index.getX(k), bits=fine?fine.data.array[4*i+3]:0
    p.fromBufferAttribute(position,i)
    if (fine) p.add(new THREE.Vector3(bits&31,(bits>>5)&31,(bits>>10)&31).divideScalar(32*65535))
    list.push(p.applyMatrix4(mesh.matrixWorld).toArray().map(v=>(Math.round(v*100)/100+0).toFixed(2)).join())
  }
  return list.sort()
}
const material=[new THREE.MeshLambertMaterial()]
async function game({index,files},read=async file=>unpack(files.get(file),beginnings)) {
  const scene=new THREE.Scene(), blocks=new Blocks(scene,index,material,read,{ask:100,drop:300})
  await blocks.open(unpack(files.get(index.blocks[0].file),beginnings))
  const shown=()=>scene.children.filter(o=>o.visible).map(o=>o.name).sort()
  return {scene,blocks,shown,go:async x=>{ blocks.update(eye(x)); await blocks.settled(); await wait(); blocks.seen(eye(x)) }}
}

test('I blocchi restituiscono gli stessi triangoli negli stessi posti',async ()=>{
  const city=await town(), {scene,blocks}=await game(city)
  for (let i=0;i<6;i++) {
    blocks.update(eye(400*i))
    await blocks.settled()
    for (const mesh of scene.children) if (city.corners.has(mesh.name)) {
      const {position,fine}=mesh.geometry.attributes
      assert.deepEqual(points(mesh,position,mesh.geometry.index,fine),city.corners.get(mesh.name),mesh.name)
      city.corners.delete(mesh.name)
    }
  }
  assert.equal(city.corners.size,0)
})

test('Vicino si vede la versione completa, lontano quella semplice, e i blocchi lasciati indietro escono dalla memoria',async ()=>{
  const {scene,blocks,shown,go}=await game(await town())
  await go(0)
  assert.deepEqual(shown(),['casa 0',...[1,2,3,4,5].map(i=>'casa da lontano '+i),'lampioni 0','torre'])
  const start=blocks.bytes
  await go(2000)
  assert.deepEqual(shown(),['casa 5',...[0,1,2,3,4].map(i=>'casa da lontano '+i),'lampioni 5','torre'])
  assert.ok(!scene.children.some(o=>o.name==='casa 0'),'la prima casa è uscita')
  assert.ok(Math.abs(blocks.bytes-start)<start*.2)
  for (let lap=0;lap<3;lap++) for (const x of [0,1200,2000]) await go(x)
  assert.ok(Math.abs(blocks.bytes-start)<start*.2,'la memoria non cresce')
})

function band(mesh) {
  const shader={uniforms:{},fragmentShader:'#include <clipping_planes_fragment>'}
  mesh.material.onBeforeCompile(shader)
  return shader.uniforms.lodBand.value.toArray()
}

test('Le versioni di una casa si dividono i pixel senza cambiare il materiale delle altre',async ()=>{
  const {scene,blocks,go}=await game(await town(2))
  const mesh=name=>scene.getObjectByName(name)
  await go(195)
  const front=mesh('casa 0'), back=mesh('casa da lontano 0')
  const [a,b]=band(front)
  assert.ok(a===0 && b>0 && b<1)
  assert.deepEqual(band(back),[b,1])
  assert.ok(band(mesh('casa 1'))[1]<b)
  assert.equal(mesh('torre').material,material[0])
  const active=front.material
  blocks.cast(new THREE.Frustum())
  blocks.seen(eye(195))
  assert.equal(front.material,active)
  assert.deepEqual(band(front),[a,b])
  blocks.seen(eye(0))
  assert.ok(front.visible && !back.visible)
  assert.equal(front.material,material[0])
  blocks.seen(eye(210))
  assert.ok(!front.visible && back.visible)
  assert.equal(back.material,material[0])
})

test('Una casa fuori campo continua a proiettare la sua ombra e torna in vista girandosi',async ()=>{
  const {blocks,shown,go}=await game(await town(1))
  await go(0)
  const light=new THREE.Frustum(), view=new THREE.Frustum()
  view.planes[0].set(new THREE.Vector3(1,0,0),-11)
  blocks.seen(eye(0),100,view)
  assert.ok(!shown().includes('casa 0'))
  assert.ok(shown().includes('torre'))
  assert.deepEqual(blocks.cast(light).map(m=>m.name),['casa 0'])
  view.planes[0].set(new THREE.Vector3(-1,0,0),12)
  blocks.seen(eye(0),200,view)
  assert.ok(shown().includes('casa 0'))
  assert.ok(!shown().includes('torre'))
})

test('Se il dettaglio arriva tardi entra gradualmente anche a camera ferma',async ()=>{
  const {scene,blocks,shown}=await game(await town(1))
  const here=eye(0)
  blocks.seen(here,0)
  blocks.update(here)
  await wait()
  blocks.seen(here,1000)
  assert.ok(!shown().includes('casa 0') && shown().includes('casa da lontano 0'))
  blocks.seen(here,1160)
  assert.deepEqual(band(scene.getObjectByName('casa 0')),[0,.5])
  assert.deepEqual(band(scene.getObjectByName('casa da lontano 0')),[.5,1])
  blocks.seen(here,1320)
  assert.ok(shown().includes('casa 0') && !shown().includes('casa da lontano 0'))
})

test('Finché il blocco non arriva resta la versione lontana, e anche se non arriva mai',async ()=>{
  const city=await town(), slow=[], {warn}=console
  const {blocks,shown}=await game(city,file=>new Promise((_,reject)=>slow.push({file,reject})))
  blocks.update(eye(0))
  blocks.seen(eye(0))
  assert.ok(shown().includes('casa da lontano 0') && !shown().includes('casa 0'))
  console.warn=()=>{}
  const asked=slow.length
  for (const {reject} of slow.splice(0)) reject(new Error('rete assente'))
  await blocks.settled()
  console.warn=warn
  blocks.seen(eye(0))
  assert.ok(shown().includes('casa da lontano 0'))
  assert.equal(blocks.failures,asked)
  blocks.update(eye(0))
  assert.equal(slow.length,0,'non richiede subito ciò che è appena mancato')
})

test('Senza il primo blocco la città non si apre',async ()=>{
  const {index}=await town(2), blocks=new Blocks(new THREE.Scene(),index,material,()=>{},{ask:100,drop:300})
  await assert.rejects(blocks.open(Promise.reject(new Error('rete assente'))),/rete assente/)
})

test('Chi fa ombra da solo resta finché la luce lo raggiunge, e la mappa si ridisegna quando arriva',async ()=>{
  const {blocks,scene}=await game(await town()), sun=new THREE.OrthographicCamera(-900,900,900,-900,0,2000)
  sun.position.set(0,1000,0); sun.lookAt(0,0,0); sun.updateMatrixWorld()
  const light=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse))
  blocks.update(eye(0))
  blocks.shine(light)
  blocks.cast(light)
  assert.equal(blocks.stale(performance.now(),true),false,'mancano ancora dei blocchi')
  await blocks.settled()
  assert.ok(['casa 0','casa 1','casa 2'].every(name=>scene.children.some(o=>o.name===name)))
  assert.ok(!scene.children.some(o=>o.name==='casa 4'),'fuori dalla luce')
  assert.equal(blocks.stale(performance.now(),false),true,'subito, anche in volo: la mappa era incompleta')
  blocks.cast(light)
  assert.deepEqual(scene.children.filter(o=>o.visible).map(o=>o.name).sort(),['casa 0','casa 1','casa 2'])
  assert.equal(blocks.stale(1e9,true),false)
})

test('La prima vista carica i dettagli inquadrati e lascia in coda quelli alle spalle',async ()=>{
  const scene=new THREE.Scene()
  for (const [name,z,range] of [['facciata',-80,230],['parapetto',-155,175],['dietro',80,230]]) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(6,4,3),material[0])
    mesh.name=name
    mesh.position.z=z
    mesh.userData.range=range
    scene.add(mesh)
  }
  const packed=await writeBlocks(scene,painted), opened=await game(packed)
  const camera=new THREE.PerspectiveCamera(59,1.6,.4,900)
  const view=new THREE.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  const start=eye(0)
  opened.blocks.startAt(start,[view],120)
  await opened.blocks.settled()
  opened.blocks.seen(start)
  assert.deepEqual(opened.shown(),['facciata','parapetto'])
  opened.blocks.finishStart()
  await opened.go(0)
  assert.deepEqual(opened.shown(),['dietro','facciata','parapetto'])
})

test('Le lampade restano accese dove sono',async ()=>{
  const scene=new THREE.Scene(), porch=new THREE.Group(), lamp=new THREE.PointLight(0xffe0b7,.55,6,2)
  porch.position.set(-60,380,300)
  porch.rotation.y=Math.PI/2
  lamp.position.set(-2,3,-34)
  scene.add(porch.add(lamp))
  const [made]=readLights((await writeBlocks(scene,painted)).index)
  assert.ok(made.position.distanceTo(lamp.getWorldPosition(new THREE.Vector3()))<.001)
  assert.deepEqual([made.color.getHex(),made.intensity,made.distance,made.decay],[0xffe0b7,.55,6,2])
})

test('Una casa in più, con un materiale nuovo, non cambia i blocchi delle altre',async ()=>{
  const names=async newcomer=>new Set((await town(6,newcomer)).files.keys()), [before,after]=[await names(false),await names(true)]
  assert.equal([...before].filter(name=>!after.has(name)).length,0)
  assert.equal(after.size,before.size+1)
})

test('Ciò che un blocco non può contenere ferma la build',async ()=>{
  const alone=mesh=>{ const scene=new THREE.Scene(); scene.add(mesh); return writeBlocks(scene,painted) }, box=()=>new THREE.BoxGeometry(1,1,1)
  const changed=new THREE.MeshLambertMaterial()
  changed.onBeforeCompile=()=>{}
  await assert.rejects(alone(new THREE.Mesh(box(),changed)),/ricetta/)
  const live=new THREE.Mesh(box(),new THREE.MeshLambertMaterial())
  live.onBeforeRender=()=>{}
  await assert.rejects(alone(live),/non si può scrivere/)
  await assert.rejects(alone(new THREE.Mesh(box(),new THREE.MeshStandardMaterial())),/non sa leggere/)
  await assert.rejects(alone(new THREE.Points(box())),/non contiene/)
  await assert.rejects(alone(new THREE.SpotLight()),/non contiene/)
  const broken=box()
  broken.computeBoundingSphere()
  broken.attributes.position.setY(0,NaN)
  await assert.rejects(alone(new THREE.Mesh(broken,new THREE.MeshLambertMaterial())),/non valide/)
})

test('Le matrici delle istanze si scrivono come pose e tornano uguali, o restano matrici se non sono rotazioni e scale',()=>{
  const rand=(seed=>()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296 })(4)
  const list=[]
  for (let i=0;i<50;i++) {
    // A car on a slope, and a lamp stretched along two axes.
    const m=new THREE.Matrix4().compose(new THREE.Vector3(-3000*rand(),250*rand(),-4300*rand()),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(.3*(rand()-.5),6.28*rand()-3.14,.3*(rand()-.5),'YXZ')),
      new THREE.Vector3(1+.4*rand()*(i%2),1+.5*rand()*(i%2),1))
    list.push(...m.elements)
  }
  const array=Float32Array.from(list), poses=packPoses(array,50), back=unpackPoses(poses,50)
  assert.ok(poses)
  for (let i=0;i<array.length;i++) assert.ok(Math.abs(back[i]-array[i])<(i%16>11?.006:.0006),String(i))
  const sheared=new THREE.Matrix4().makeShear(.3,0,0,0,0,0)
  assert.equal(packPoses(Float32Array.from(sheared.elements),1),null)
})

test('Le campate conservano i 96 bit del prospetto, il colore e le coordinate di trim in 20 byte',async ()=>{
  const scene=new THREE.Scene(), g=new THREE.BufferGeometry()
  const records=[[0xffffff,0x800000,0x8080ff,0xffff80],[9,0x123456,789,0x123456],[0,2,3,0]]
  const metres=[[8.6878662109375,-15.970947265625],[127.9998779296875,95.9998779296875],[0,-32]]
  g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, 1,0,0, 0,1,0],3))
  g.setAttribute('color',new THREE.Float32BufferAttribute([1,0,0, 0,1,0, 0,0,1],3))
  g.setAttribute('bay',new THREE.Float32BufferAttribute(records.flat(),4))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(metres.flat(),2))
  scene.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true})))
  trim(scene)
  await compact(scene)
  const {scene:result}=await game(await writeBlocks(scene,painted))
  const {bay,uv,color,wallHi}=result.children[0].geometry.attributes
  assert.equal(wallHi.data,color.data)
  assert.equal((bay.array.byteLength+uv.array.byteLength+color.array.byteLength)/3,20)
  for (let i=0;i<3;i++) {
    const rgb=[color.getX(i),color.getY(i),color.getZ(i)], j=rgb.indexOf(1)
    assert.equal(rgb.filter(Boolean).length,1)
    const x=bay.getX(i), y=bay.getY(i), z=bay.getZ(i), h=wallHi.getX(i)
    assert.deepEqual([x&0xffffff,y&0xffffff,z&0xffffff,(x>>>24)|(y>>>24)<<8|(z>>>24)<<16],records[j])
    assert.deepEqual([uv.getX(i)/8192+(h&15)*8,uv.getY(i)/8192+(h>>4)*8-32],metres[j])
  }
  g.attributes.uv.array[0]=128
  await assert.rejects(writeBlocks(scene,painted),/fuori griglia/)
  g.attributes.uv.array[0]=0
  g.attributes.bay.array[3]=2**24
  await assert.rejects(writeBlocks(scene,painted),/24 bit/)
})
